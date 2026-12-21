from typing import Literal

from fastapi import APIRouter, Request, Response
from pydantic import BaseModel

router = APIRouter()


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    database: Literal["connected", "unavailable"]
    version: str


@router.get(
    "/health",
    response_model=HealthResponse,
    responses={503: {"model": HealthResponse, "description": "Database unavailable"}},
    summary="Check API and database health",
)
def health(request: Request, response: Response) -> HealthResponse:
    database_connected = request.app.state.database.check_connection()
    response.status_code = 200 if database_connected else 503
    settings = request.app.state.settings
    return HealthResponse(
        status="ok" if database_connected else "degraded",
        database="connected" if database_connected else "unavailable",
        version=settings.app_version,
    )
