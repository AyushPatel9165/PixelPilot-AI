import logging
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import ValidationError
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

logger = logging.getLogger("pixelpilot_api")


class ProjectNotFoundError(Exception):
    def __init__(self, project_id: object) -> None:
        self.project_id = project_id
        super().__init__(f"Project {project_id} was not found.")


class ProjectPayloadValidationError(Exception):
    def __init__(self, errors: list[dict[str, Any]]) -> None:
        self.errors = errors
        super().__init__("The updated project is invalid.")


class DesignManifestNotFoundError(Exception):
    def __init__(
        self,
        project_id: object,
        manifest_id: object | None = None,
    ) -> None:
        self.project_id = project_id
        self.manifest_id = manifest_id
        super().__init__("The design manifest was not found.")


class DesignManifestValidationError(Exception):
    def __init__(self, errors: list[dict[str, Any]]) -> None:
        self.errors = errors
        super().__init__("The design manifest is invalid.")


class GenerationRunNotFoundError(Exception):
    def __init__(self, project_id: object, run_id: object) -> None:
        self.project_id = project_id
        self.run_id = run_id
        super().__init__("The generation run was not found.")


class QaRequiresGenerationError(Exception):
    """Raised when QA is requested without a completed code-generation run."""

    def __init__(self, project_id: object, detail: str | None = None) -> None:
        self.project_id = project_id
        requirement = detail or "completed code generation"
        super().__init__(
            f"Validation & QA requires {requirement}."
        )


class PipelineConflictError(Exception):
    """Raised when a pipeline run is already active for the project."""

    def __init__(self, project_id: object) -> None:
        self.project_id = project_id
        super().__init__("A pipeline run is already in progress for this project.")


class PipelineNotFoundError(Exception):
    """Raised when a pipeline run cannot be located for the project."""

    def __init__(self, project_id: object, run_id: object) -> None:
        self.project_id = project_id
        self.run_id = run_id
        super().__init__("The pipeline run was not found.")


class FigmaTokenNotConfiguredError(Exception):
    """Raised when a Figma call is attempted without a configured token."""

    def __init__(self) -> None:
        super().__init__(
            "Figma is not configured. Set FIGMA_API_TOKEN on the server "
            "(apps/api/.env) and restart the API."
        )


class FigmaSourceNotLinkedError(Exception):
    """Raised when a project has no linked Figma file to verify."""

    def __init__(self, project_id: object) -> None:
        self.project_id = project_id
        super().__init__(
            "No Figma file is linked to this project. Save a Figma file URL "
            "first, then verify."
        )


class ExportRequiresGenerationError(Exception):
    """Raised when a source export is requested before generation exists."""

    def __init__(self, project_id: object) -> None:
        self.project_id = project_id
        super().__init__(
            "No generated source exists yet. Run code generation first, "
            "then export."
        )


class PreviewRequiresBuildError(Exception):
    """Raised when Live Preview is requested before a build exists."""

    def __init__(self, project_id: object) -> None:
        self.project_id = project_id
        super().__init__(
            "The application has not been built yet. Run Validation & QA "
            "to build it, then open Live Preview."
        )


class AssetNotFoundError(Exception):
    """Raised when a preview asset cannot be located inside the build."""

    def __init__(self, project_id: object, asset_path: object) -> None:
        self.project_id = project_id
        self.asset_path = asset_path
        super().__init__("The requested preview asset was not found.")


class QANotFoundError(Exception):
    """Raised when a QA run cannot be located for the project."""

    def __init__(self, project_id: object, run_id: object) -> None:
        self.project_id = project_id
        self.run_id = run_id
        super().__init__("The QA run was not found.")


class QaConflictError(Exception):
    """Raised when a QA run is already active for the project."""

    def __init__(self, project_id: object) -> None:
        self.project_id = project_id
        super().__init__("A QA run is already in progress for this project.")


class DesignSystemRequiresAnalysisError(Exception):
    """Raised when design-system generation has no completed analysis."""

    def __init__(self, project_id: object) -> None:
        self.project_id = project_id
        super().__init__(
            "Run a website analysis to completion before generating the "
            "design system."
        )


def _validation_details(errors: list[dict[str, Any]]) -> list[dict[str, Any]]:
    details: list[dict[str, Any]] = []
    for error in errors:
        location = [
            part if isinstance(part, (str, int)) else str(part)
            for part in error.get("loc", ())
        ]
        details.append(
            {
                "loc": location,
                "msg": str(error.get("msg", "Invalid value.")),
                "type": str(error.get("type", "value_error")),
            },
        )
    return details


def install_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(ProjectNotFoundError)
    async def project_not_found_handler(
        request: Request,
        exc: ProjectNotFoundError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=404,
            content={"detail": "Project not found."},
        )

    @app.exception_handler(ProjectPayloadValidationError)
    async def project_payload_validation_handler(
        request: Request,
        exc: ProjectPayloadValidationError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content={
                "detail": "Updated project data is invalid.",
                "errors": _validation_details(exc.errors),
            },
        )

    @app.exception_handler(DesignManifestValidationError)
    async def design_manifest_validation_handler(
        request: Request,
        exc: DesignManifestValidationError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content={
                "detail": "Design manifest data is invalid.",
                "errors": _validation_details(exc.errors),
            },
        )

    @app.exception_handler(PipelineConflictError)
    async def pipeline_conflict_handler(
        request: Request,
        exc: PipelineConflictError,
    ) -> JSONResponse:
        return JSONResponse(status_code=409, content={"detail": str(exc)})

    @app.exception_handler(PipelineNotFoundError)
    async def pipeline_not_found_handler(
        request: Request,
        exc: PipelineNotFoundError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=404, content={"detail": "Pipeline run not found."}
        )

    @app.exception_handler(FigmaTokenNotConfiguredError)
    async def figma_token_not_configured_handler(
        request: Request,
        exc: FigmaTokenNotConfiguredError,
    ) -> JSONResponse:
        return JSONResponse(status_code=409, content={"detail": str(exc)})

    @app.exception_handler(FigmaSourceNotLinkedError)
    async def figma_source_not_linked_handler(
        request: Request,
        exc: FigmaSourceNotLinkedError,
    ) -> JSONResponse:
        return JSONResponse(status_code=409, content={"detail": str(exc)})

    from app.services.figma_service import FigmaApiError

    @app.exception_handler(FigmaApiError)
    async def figma_api_error_handler(
        request: Request,
        exc: FigmaApiError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=502,
            content={"detail": str(exc)},
        )

    @app.exception_handler(ExportRequiresGenerationError)
    async def export_requires_generation_handler(
        request: Request,
        exc: ExportRequiresGenerationError,
    ) -> JSONResponse:
        return JSONResponse(status_code=409, content={"detail": str(exc)})

    @app.exception_handler(PreviewRequiresBuildError)
    async def preview_requires_build_handler(
        request: Request,
        exc: PreviewRequiresBuildError,
    ) -> JSONResponse:
        return JSONResponse(status_code=409, content={"detail": str(exc)})

    @app.exception_handler(AssetNotFoundError)
    async def asset_not_found_handler(
        request: Request,
        exc: AssetNotFoundError,
    ) -> JSONResponse:
        return JSONResponse(status_code=404, content={"detail": str(exc)})

    @app.exception_handler(QANotFoundError)
    async def qa_not_found_handler(
        request: Request,
        exc: QANotFoundError,
    ) -> JSONResponse:
        return JSONResponse(status_code=404, content={"detail": "QA run not found."})

    @app.exception_handler(QaRequiresGenerationError)
    async def qa_requires_generation_handler(
        request: Request,
        exc: QaRequiresGenerationError,
    ) -> JSONResponse:
        return JSONResponse(status_code=409, content={"detail": str(exc)})

    @app.exception_handler(QaConflictError)
    async def qa_conflict_handler(
        request: Request,
        exc: QaConflictError,
    ) -> JSONResponse:
        return JSONResponse(status_code=409, content={"detail": str(exc)})

    @app.exception_handler(DesignManifestNotFoundError)
    async def design_manifest_not_found_handler(
        request: Request,
        exc: DesignManifestNotFoundError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=404,
            content={"detail": "Design manifest not found."},
        )

    @app.exception_handler(GenerationRunNotFoundError)
    async def generation_run_not_found_handler(
        request: Request,
        exc: GenerationRunNotFoundError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=404,
            content={"detail": "Generation run not found."},
        )

    @app.exception_handler(DesignSystemRequiresAnalysisError)
    async def design_system_requires_analysis_handler(
        request: Request,
        exc: DesignSystemRequiresAnalysisError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=409,
            content={"detail": str(exc)},
        )

    @app.exception_handler(RequestValidationError)
    async def request_validation_handler(
        request: Request,
        exc: RequestValidationError,
    ) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content={
                "detail": "Request validation failed.",
                "errors": _validation_details(exc.errors()),
            },
        )

    @app.exception_handler(IntegrityError)
    async def integrity_error_handler(
        request: Request,
        exc: IntegrityError,
    ) -> JSONResponse:
        logger.warning("Database integrity conflict on %s", request.url.path)
        return JSONResponse(
            status_code=409,
            content={"detail": "The request conflicts with existing data."},
        )

    @app.exception_handler(SQLAlchemyError)
    async def database_error_handler(
        request: Request,
        exc: SQLAlchemyError,
    ) -> JSONResponse:
        logger.exception("Database operation failed on %s", request.url.path)
        return JSONResponse(
            status_code=500,
            content={"detail": "A database error occurred."},
        )

    @app.exception_handler(Exception)
    async def unexpected_error_handler(
        request: Request,
        exc: Exception,
    ) -> JSONResponse:
        logger.exception("Unhandled server error on %s", request.url.path)
        return JSONResponse(
            status_code=500,
            content={"detail": "An unexpected server error occurred."},
        )
