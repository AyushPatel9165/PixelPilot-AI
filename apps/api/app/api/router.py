from fastapi import APIRouter

from app.api.routes import (
    activity,
    agents,
    analyses,
    design_manifests,
    export,
    figma,
    generations,
    health,
    pipeline,
    preview,
    projects,
    qa,
    stats,
)

api_router = APIRouter()
# Also mount health under /api/v1 so browser clients behind the /api proxy
# (Vite dev proxy, nginx in Docker) can probe it — the bare /health route
# registered in main.py stays for container healthchecks.
api_router.include_router(health.router, tags=["health"])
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
