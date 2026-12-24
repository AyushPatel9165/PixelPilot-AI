"""One-input agent: website name or reference → automated Figma + code.

POST /agents/run resolves the reference to a live URL, creates a project,
submits the full pipeline (analysis → design → Figma → code → QA →
preview) and returns the run handle; the UI polls the pipeline. The
project-scoped design-validation report powers the delivery checklist.
"""

import re
from urllib.parse import urlparse

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.core.exceptions import ProjectNotFoundError
from app.services.url_security import get_hostname, is_safe_url
from app.db.database import get_db
from app.schemas.agent import AgentRunRead, AgentRunRequest
from app.schemas.design_validation import DesignValidationRead
from app.services import project_service
from app.services.design_validation import build_design_validation

router = APIRouter()
project_router = APIRouter()

_NAME_TLDS = (".com", ".io", ".ai", ".in", ".dev", ".app", ".co")
_SAFE_SCHEMES = {"http", "https"}
_SAFE_URL = re.compile(r"^https?://", re.IGNORECASE)


def _not_found() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail={
            "error": "project_not_found",
            "message": "The requested project was not found.",
        },
    )


def _invalid_reference(message: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        detail={
            "error": "invalid_reference",
            "message": message,
        },
    )


def _resolve_reference(reference: str) -> str:
    """Turn user input into a single live website URL.

    - Full URL → validate scheme + SSRF safety.
    - Bare name → probe common TLDs (HEAD,2.5s each); the first domain
      that answers wins. Nothing found →422 asking for the full URL.
    """
    if _SAFE_URL.match(reference):
        parsed = urlparse(reference)
        if parsed.scheme.lower() not in _SAFE_SCHEMES:
            raise _invalid_reference(
                "Only http(s) references are supported — "
                "give a URL starting with https://."
            )
        if not is_safe_url(reference):
            raise _invalid_reference(
                "The URL host could not be used safely (private or "
                "unresolvable host). Use a public website URL."
            )
        return reference.split("#")[0].rstrip("/") or reference

    # Bare name — reject anything that looks like a malformed URL.
    candidate_name = reference.strip().lower()
    if any(ch in candidate_name for ch in "@/\\ ?#"):
        raise _invalid_reference(
            f"'{reference}' is not a valid URL or website name."
        )
    # Strict charset: only letters, digits, dots and hyphens. Garbage
    # like '!!!bad!!!' must be rejected, not silently sanitised into a
    # different (possibly live) domain.
    if not re.fullmatch(r"[a-z0-9.-]+", candidate_name):
        raise _invalid_reference(
            f"'{reference}' is not a valid URL or website name."
        )
    safe_name = re.sub(r"[^a-z0-9.-]", "", candidate_name).strip(".-")
    if not safe_name or "." in safe_name:
        raise _invalid_reference(
            f"'{reference}' is not a valid URL or website name."
        )

    with httpx.Client(timeout=2.5, follow_redirects=True) as client:
        for tld in _NAME_TLDS:
            candidate = f"https://{safe_name}{tld}"
            if not is_safe_url(candidate):
                continue
            try:
                response = client.head(candidate)
            except httpx.HTTPError:
                continue
            # Any HTTP answer means the domain is live and served.
            return str(response.url).split("#")[0].rstrip("/")
    raise _invalid_reference(
        f"Could not resolve '{reference}' to a live website "
        f"(tried {', '.join(tld.lstrip('.') for tld in _NAME_TLDS)}). "
        "Provide the full URL instead."
    )


def _project_name(reference: str, url: str) -> str:
    from app.services.source_classifier import classify_source

    info = classify_source(url, fallback_reference=reference)
    return str(info.get("suggested_name") or "Website project")[:80]


@router.post(
    "/agents/run",
    response_model=AgentRunRead,
    status_code=status.HTTP_201_CREATED,
    responses={
        422: {
            "description": "The reference could not be resolved to a website",
            "content": {"application/json": {"example": {
                "error": "invalid_reference",
                "message": "Could not resolve 'shopify' to a live website.",
            }}},
        },
        500: {"description": "Unexpected server error"},
    },
    summary="Run the website → Figma + code agent",
    description=(
        "Give a website name (e.g. `stripe`) or a full reference URL — "
        "the agent resolves it, creates a project and runs the entire "
        "pipeline automatically. Returns the project and pipeline run "
        "handles to poll for progress."
    ),
)
def run_agent(
    payload: AgentRunRequest,
    request: Request,
    response: Response,
    session: Session = Depends(get_db),
) -> AgentRunRead:
    from app.services.source_classifier import classify_source

    website_url = _resolve_reference(payload.reference)
    classification = classify_source(website_url, fallback_reference=payload.reference)
    project_name = str(classification.get("suggested_name") or "Website project")[:80]

    project = project_service.create_project(
        session,
        project_service.ProjectCreate(
            name=project_name,
            website_url=website_url,
            screenshots=[],
            target_devices=["desktop"],
            theme_preference="light",
            design_fidelity="close-reference",
        ),
    )

    runner = getattr(request.app.state, "pipeline_runner", None)
    if runner is None:  # pragma: no cover - lifespan always installs it
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "error": "pipeline_unavailable",
                "message": "Pipeline runner is not initialized.",
            },
        )
    run = runner.submit(project.id, mode="restricted_live", fixture_id=None)

    response.headers["Location"] = f"/api/v1/projects/{project.id}"
    return AgentRunRead(
        project_id=project.id,
        name=project.name,
        website_url=website_url,
        mode="restricted_live",
        pipeline_run_id=run.id,
        source_type=classification.get("source_type"),
        canonical_url=classification.get("canonical_url"),
        source_identity=classification.get("identity"),
        source_note=classification.get("note"),
    )


@project_router.get(
    "/{project_id}/design-validation",
    response_model=DesignValidationRead,
    responses={
        404: {"description": "Project not found"},
    },
    summary="Design + delivery validation checklist",
    description=(
        "Well-formatted pass/warning/fail checklist across analysis, "
        "manifest, tokens, Figma payload, frame dimensions, code and QA — "
        "the agent's delivery report."
    ),
)
def get_design_validation(
    project_id: str,
    session: Session = Depends(get_db),
) -> DesignValidationRead:
    from uuid import UUID

    try:
        pid = UUID(project_id)
    except ValueError:
        raise _not_found()
    try:
        report = build_design_validation(session, pid)
    except ProjectNotFoundError:
        raise _not_found()
    return DesignValidationRead(**report)
