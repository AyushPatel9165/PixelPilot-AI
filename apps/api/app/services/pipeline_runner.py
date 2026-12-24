"""One-click pipeline runner: analysis → design system → code → QA.

Each stage uses the same services the individual screens call, executed
sequentially in a background thread with per-stage progress persisted on
the run record. One pipeline per project at a time; stalled runs are
marked failed at startup.
"""

from __future__ import annotations

import shutil
import threading
import time
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.project import Project
from app.services import layout_engine
from app.core.exceptions import (
    PipelineConflictError,
    PipelineNotFoundError,
    ProjectNotFoundError,
)
from app.db.database import Database, utc_now
from app.models.generation import GenerationRun
from app.models.pipeline import PipelineRun
from app.models.project import Project
from app.models.qa import QARun
from app.schemas.pipeline import PipelineRunRead
from app.services import code_generator, design_system_service
from app.services.analysis_runner import AnalysisRunner
from app.services.design_validation import build_design_validation
from app.services.qa_runner import execute_qa

ANALYSIS_TIMEOUT_SECONDS = 180.0
_POLL_INTERVAL_SECONDS = 0.25

_STAGE_ORDER = ("analysis", "design-system", "code", "qa")


def _to_read(run: PipelineRun) -> PipelineRunRead:
    return PipelineRunRead.model_validate(run)


class PipelineRunner:
    def __init__(self, database: Database, analysis_runner: AnalysisRunner) -> None:
        self._database = database
        self._analysis_runner = analysis_runner
        self._lock = threading.Lock()
        self._active: dict[UUID, dict[str, Any]] = {}
        self._by_project: dict[UUID, UUID] = {}

    # ------------------------------------------------------------------ #
    # Submission
    # ------------------------------------------------------------------ #

    def submit(
        self,
        project_id: UUID,
        mode: str = "fixture",
        fixture_id: str | None = None,
    ) -> PipelineRunRead:
        with self._database.session_factory() as session:
            project = session.get(Project, project_id)
            if project is None:
                raise ProjectNotFoundError(project_id)

            if mode == "fixture":
                fixture_id = fixture_id or "landing-v1"
            else:
                fixture_id = None

            with self._lock:
                if project_id in self._by_project:
                    raise PipelineConflictError(project_id)

                run = PipelineRun(
                    project_id=project_id,
                    status="queued",
                    stage="analysis",
                    stages=[
                        {
                            "stage": name,
                            "status": "pending",
                            "detail": None,
                            "at": utc_now().isoformat(),
                        }
                        for name in _STAGE_ORDER
                    ],
                    mode=mode,
                    fixture_id=fixture_id,
                )
                session.add(run)
                session.commit()
                session.refresh(run)
                read = _to_read(run)
                run_id = run.id

                thread = threading.Thread(
                    target=self._execute,
                    args=(run_id, project_id, mode, fixture_id),
                    name=f"pipeline-{str(project_id)[:8]}",
                    daemon=True,
                )
                self._active[run_id] = {"thread": thread, "project_id": project_id}
                self._by_project[project_id] = run_id
                thread.start()
                return read

    # ------------------------------------------------------------------ #
    # Execution
    # ------------------------------------------------------------------ #

    def _set_stage(
        self,
        run_id: UUID,
        stage: str,
        status: str,
        detail: str | None = None,
        *,
        terminal_run: str | None = None,
        error_code: str | None = None,
        error_message: str | None = None,
    ) -> None:
        with self._database.session_factory() as session:
            run = session.get(PipelineRun, run_id)
            if run is None:
                return
            run.stage = stage  # type: ignore[assignment]
            # Build brand-new dicts: mutating JSON entries in place makes the
            # old and new values compare equal, so SQLAlchemy skips the UPDATE.
            updated: list[dict[str, Any]] = []
            for entry in run.stages or []:
                if entry.get("stage") == stage:
                    updated.append(
                        {
                            "stage": entry.get("stage", stage),
                            "status": status,
                            "detail": detail,
                            "at": utc_now().isoformat(),
                        }
                    )
                else:
                    updated.append(dict(entry))
            run.stages = updated
            if terminal_run:
                run.status = terminal_run
                run.finished_at = utc_now()
                if error_code:
                    run.error_code = error_code
                if error_message:
                    run.error_message = error_message[:2000]
            session.commit()

    def _execute(
        self,
        run_id: UUID,
        project_id: UUID,
        mode: str,
        fixture_id: str | None,
    ) -> None:
        stage = "analysis"
        try:
            with self._database.session_factory() as session:
                run = session.get(PipelineRun, run_id)
                if run is None:
                    return
                run.status = "running"
                run.started_at = utc_now()
                session.commit()

            # ---- Stage 1: Website analysis (background, polled) --------
            self._set_stage(run_id, "analysis", "running", f"mode: {mode}")
            analysis = self._analysis_runner.submit(
                project_id, mode, fixture_id
            )
            deadline = time.time() + ANALYSIS_TIMEOUT_SECONDS
            analysis_status = "queued"
            while time.time() < deadline:
                status = self._analysis_runner.get_status(analysis.id)
                analysis_status = (status or {}).get("status", "unknown")
                if analysis_status in ("completed", "failed", "cancelled"):
                    break
                time.sleep(_POLL_INTERVAL_SECONDS)
            if analysis_status != "completed":
                raise RuntimeError(
                    f"analysis ended as {analysis_status!r} — check the "
                    "Website Analysis stage for the error"
                )
            self._set_stage(run_id, "analysis", "completed", "analysis completed")

            # ---- Real layout capture (live websites only) -------------
            shutil.rmtree(layout_engine.LAYOUT_ROOT / str(project_id), ignore_errors=True)
            if mode == "restricted_live":
                with self._database.session_factory() as session:
                    website_url = session.get(Project, project_id).source_url
                if website_url:
                    try:
                        layout_engine.capture(website_url, str(project_id))
                    except Exception as exc:  # noqa: BLE001 - reported by validation
                        layout_engine.record_error(str(project_id), str(exc))

            # ---- Stage 2: Design system manifest ----------------------
            stage = "design-system"
            self._set_stage(
                run_id, stage, "running", "projecting manifest from analysis"
            )
            with self._database.session_factory() as session:
                response, created = design_system_service.generate_from_analysis(
                    session, project_id
                )
                detail = (
                    f"manifest v{response.version} created"
                    if created
                    else f"manifest v{response.version} unchanged (dedup)"
                )
            self._set_stage(run_id, stage, "completed", detail)

            # ---- Stage 3: Code generation -----------------------------
            stage = "code"
            self._set_stage(run_id, stage, "running", "projecting application")
            with self._database.session_factory() as session:
                generation = code_generator.generate_for_project(
                    session, project_id
                )
            if generation.status != "completed":
                raise RuntimeError(
                    f"code generation ended as {generation.status!r}: "
                    f"{generation.error_message or generation.error_code or ''}"
                )
            self._set_stage(
                run_id,
                stage,
                "completed",
                f"{generation.file_count} files generated",
            )

            # ---- Stage 4: Validation & QA (inline, same thread) --------
            stage = "qa"
            self._set_stage(run_id, stage, "running", "running checks")
            with self._database.session_factory() as session:
                generation_orm = session.get(
                    GenerationRun, generation.id
                )
                if generation_orm is None:  # pragma: no cover
                    raise RuntimeError("generation run disappeared")
                qa_run = QARun(
                    project_id=project_id,
                    generation_run_id=generation_orm.id,
                    status="running",
                    checks=[],
                    fixes_applied=[],
                    started_at=utc_now(),
                )
                session.add(qa_run)
                session.commit()
                session.refresh(qa_run)
                qa_id = qa_run.id

            checks, fixes, attempts = execute_qa(
                code_generator.GENERATED_ROOT / str(project_id),
                generation_orm,
                self._database.session_factory,
            )
            passed = sum(1 for c in checks if c["status"] == "passed")
            failed = sum(1 for c in checks if c["status"] == "failed")
            skipped = sum(1 for c in checks if c["status"] == "skipped")

            with self._database.session_factory() as session:
                qa_run = session.get(QARun, qa_id)
                if qa_run is not None:
                    qa_run.status = "completed"
                    qa_run.checks = checks
                    qa_run.fixes_applied = fixes
                    qa_run.fix_attempts = attempts
                    qa_run.passed_count = passed
                    qa_run.failed_count = failed
                    qa_run.skipped_count = skipped
                    qa_run.finished_at = utc_now()
                    session.commit()

            with self._database.session_factory() as session:
                delivery = build_design_validation(session, project_id)

            qa_detail = (
                f"{passed} passed, {failed} failed, {skipped} skipped"
                + (f", auto-fixes: {attempts}" if attempts else "")
            )
            delivery_status = delivery.get("status", "failed")
            if delivery_status == "failed":
                failing_labels = [
                    check["label"]
                    for check in delivery.get("checks", [])
                    if check.get("status") == "failed"
                ]
                summary_detail = f"{qa_detail} · delivery FAILED"
                message = (
                    "Delivery validation failed: "
                    + (", ".join(failing_labels) if failing_labels else "check report for details")
                )
                self._set_stage(run_id, stage, "completed", summary_detail)
                self._set_stage(
                    run_id,
                    stage,
                    "completed",
                    summary_detail,
                    terminal_run="failed",
                    error_code="DeliveryValidationFailed",
                    error_message=message,
                )
            elif delivery_status == "completed_with_warnings":
                summary_detail = f"{qa_detail} · delivery passed with warnings"
                self._set_stage(run_id, stage, "completed", summary_detail)
                self._set_stage(
                    run_id,
                    stage,
                    "completed",
                    summary_detail,
                    terminal_run="completed",
                )
            else:
                summary_detail = f"{qa_detail} · delivery passed"
                self._set_stage(run_id, stage, "completed", summary_detail)
                self._set_stage(
                    run_id,
                    stage,
                    "completed",
                    summary_detail,
                    terminal_run="completed",
                )

        except Exception as exc:  # noqa: BLE001 — failure persists on the run
            code = type(exc).__name__
            message = str(exc) or code
            self._set_stage(
                run_id,
                stage,
                "failed",
                message[:500],
                terminal_run="failed",
                error_code=code,
                error_message=message,
            )
        finally:
            with self._lock:
                self._active.pop(run_id, None)
                if self._by_project.get(project_id) == run_id:
                    self._by_project.pop(project_id, None)

    # ------------------------------------------------------------------ #
    # Introspection / recovery
    # ------------------------------------------------------------------ #

    def recover_stalled(self) -> int:
        with self._database.session_factory() as session:
            stalled = session.execute(
                select(PipelineRun).where(
                    PipelineRun.status.in_(("queued", "running"))
                )
            ).scalars().all()
            for run in stalled:
                run.status = "failed"
                run.error_code = "InterruptedRun"
                run.error_message = (
                    "Pipeline run was interrupted by a server restart"
                )
                run.finished_at = utc_now()
            session.commit()
            return len(stalled)


def get_latest_run(session: Session, project_id: UUID) -> PipelineRun | None:
    return session.execute(
        select(PipelineRun)
        .where(PipelineRun.project_id == project_id)
        .order_by(PipelineRun.created_at.desc(), PipelineRun.id.desc())
        .limit(1)
    ).scalar_one_or_none()


def get_run(session: Session, project_id: UUID, run_id: UUID) -> PipelineRun:
    run = session.execute(
        select(PipelineRun).where(
            PipelineRun.project_id == project_id,
            PipelineRun.id == run_id,
        )
    ).scalar_one_or_none()
    if run is None:
        raise PipelineNotFoundError(project_id, str(run_id))
    return run
