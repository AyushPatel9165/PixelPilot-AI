"""Agent activity endpoints: aggregated workflow event feed (Screen 9)."""

from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.schemas.activity import ActivityFeedRead
from app.schemas.common import ErrorResponse
from app.services.activity_service import build_activity_feed

router = APIRouter()

ERROR_RESPONSES = {
    404: {"model": ErrorResponse, "description": "Project not found"},
    500: {"model": ErrorResponse, "description": "Internal database or server error"},
}


@router.get(
    "/{project_id}/activity",
    response_model=ActivityFeedRead,
    responses=ERROR_RESPONSES,
    summary="Get the aggregated agent activity feed",
    description=(
        "Newest-first timeline of real workflow events across all stages: "
        "project creation, analyses, design-manifest versions, code-"
        "generation runs and QA reports. Events are derived from persisted "
        "records only."
    ),
)
def get_activity(
    project_id: UUID,
    limit: int = Query(default=100, ge=1, le=200),
    session: Session = Depends(get_db),
) -> ActivityFeedRead:
    return build_activity_feed(session, project_id, limit=limit)
