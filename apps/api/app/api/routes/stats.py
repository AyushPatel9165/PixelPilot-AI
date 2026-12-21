"""Dashboard statistics endpoint (Screen 1 metrics)."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.schemas.common import ErrorResponse
from app.schemas.stats import DashboardStatsRead
from app.services.stats_service import build_dashboard_stats

router = APIRouter()

ERROR_RESPONSES = {
    500: {"model": ErrorResponse, "description": "Internal database or server error"},
}


@router.get(
    "/stats/dashboard",
    response_model=DashboardStatsRead,
    responses=ERROR_RESPONSES,
    summary="Get aggregated dashboard workflow metrics",
    description=(
        "Project, analysis, manifest, generation and QA counts derived "
        "from persisted records only — files_generated sums the latest "
        "completed run per project (regenerations are not double-counted)."
    ),
)
def get_dashboard_stats(session: Session = Depends(get_db)) -> DashboardStatsRead:
    return build_dashboard_stats(session)
