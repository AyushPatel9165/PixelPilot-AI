from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.router import api_router
from app.api.routes.health import router as health_router
from app.core.config import Settings, get_settings
from app.core.exceptions import install_exception_handlers
from app.core.logging import configure_logging, logger
from app.db.database import Database
from app.services.analysis_runner import AnalysisRunner
from app.services.pipeline_runner import PipelineRunner
from app.services.qa_runner import QARunner


MAX_MANIFEST_REQUEST_BYTES = 2 * 1024 * 1024


def create_app(
    settings: Settings | None = None,
    database: Database | None = None,
) -> FastAPI:
    application_settings = settings or get_settings()
    application_database = database or Database(application_settings.database_url)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        configure_logging(application_settings.log_level)
        logger.info(
            "Starting %s version %s",
            application_settings.app_name,
            application_settings.app_version,
        )
        try:
            application_database.create_schema()
            runner = AnalysisRunner(application_database)
            # Reconcile jobs that were mid-flight when the previous process
            # exited so no analysis is stuck in a non-terminal state.
            recovered = runner.recover_stalled()
            if recovered:
                logger.warning("Recovered %d stalled analysis job(s)", recovered)
            app.state.analysis_runner = runner
            qa_runner = QARunner(application_database)
            # QA runs interrupted by a restart are failed at startup as well.
            qa_stalled = qa_runner.recover_stalled()
            if qa_stalled:
                logger.warning("Recovered %d stalled QA run(s)", qa_stalled)
            app.state.qa_runner = qa_runner
            pipeline_runner = PipelineRunner(application_database, runner)
            pipeline_stalled = pipeline_runner.recover_stalled()
            if pipeline_stalled:
                logger.warning(
                    "Recovered %s stalled pipeline run(s) at startup",
                    pipeline_stalled,
                )
            app.state.pipeline_runner = pipeline_runner
            yield
        finally:
            application_database.dispose()
            logger.info("Application database resources closed")

    app = FastAPI(
        title=application_settings.app_name,
        version=application_settings.app_version,
        description="Local-first project persistence API for PixelPilot AI.",
        docs_url="/docs",
        redoc_url="/redoc",
        debug=False,
        lifespan=lifespan,
    )
    app.state.settings = application_settings
    app.state.database = application_database
    # Routes that Depend(get_settings) must receive THIS app's settings
    # (tests build apps with custom Settings instances).
    app.dependency_overrides[get_settings] = lambda: application_settings
    app.add_middleware(
        CORSMiddleware,
        allow_origins=application_settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Accept", "Content-Type"],
    )

    @app.middleware("http")
    async def enforce_manifest_request_limit(request, call_next):
        is_manifest_request = (
            request.method == "POST"
            and request.url.path.startswith("/api/v1/projects/")
            and "/manifests" in request.url.path
        )
        if is_manifest_request:
            content_length = request.headers.get("content-length")
            if content_length:
                try:
                    if int(content_length) > MAX_MANIFEST_REQUEST_BYTES:
                        return JSONResponse(
                            status_code=413,
                            content={
                                "detail":
                                "Design manifest exceeds the 2 MB request limit."
                            },
                        )
                except ValueError:
                    pass
            body = await request.body()
            if len(body) > MAX_MANIFEST_REQUEST_BYTES:
                return JSONResponse(
                    status_code=413,
                    content={
                        "detail":
                        "Design manifest exceeds the 2 MB request limit."
                    },
                )
        return await call_next(request)
    app.include_router(health_router)
    app.include_router(api_router, prefix="/api/v1")
    install_exception_handlers(app)
    return app


app = create_app()
