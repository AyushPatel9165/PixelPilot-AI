from fastapi import APIRouter

from app.api.routes import (
    activity,
    agents,
    analyses,
    design_manifests,
    export,
    figma,
    generations,
    pipeline,
    preview,
    projects,
    qa,
    stats,
)

api_router = APIRouter()
api_router.include_router(stats.router, tags=["stats"])
api_router.include_router(pipeline.router, prefix="/projects", tags=["pipeline"])
api_router.include_router(projects.router, prefix="/projects", tags=["projects"])
api_router.include_router(
    design_manifests.router,
    prefix="/projects",
    tags=["design-manifests"],
)
api_router.include_router(
    analyses.router,
    prefix="/projects",
    tags=["analyses"],
)
api_router.include_router(
    generations.router,
    prefix="/projects",
    tags=["generations"],
)
api_router.include_router(qa.router, prefix="/projects", tags=["qa"])
api_router.include_router(preview.router, prefix="/projects", tags=["preview"])
api_router.include_router(activity.router, prefix="/projects", tags=["activity"])
api_router.include_router(export.router, prefix="/projects", tags=["export"])
api_router.include_router(figma.router, tags=["figma"])
api_router.include_router(agents.router, tags=["agents"])
api_router.include_router(
    agents.project_router, prefix="/projects", tags=["agents"]
)
