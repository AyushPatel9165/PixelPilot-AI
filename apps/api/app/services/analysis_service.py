import uuid
from contextlib import contextmanager
from typing import Any, Iterator, Optional

from sqlalchemy.orm import Session

from app.db.database import utc_now
from app.models.analysis import Analysis

VALID_STATUSES = frozenset(
    {"queued", "running", "cancelling", "retrying", "completed", "failed", "cancelled"}
)
TERMINAL_STATUSES = frozenset({"completed", "cancelled"})
MAX_ATTEMPTS = 3

TRANSITIONS: dict[str, set[str]] = {
    # ``failed`` is reachable from ``queued`` so a job that never claimed the
    # run (validation error, crash before start) can still be recorded as a
    # failure instead of being stuck forever.
    "queued": {"running", "cancelled", "failed"},
    "running": {"completed", "failed", "cancelling", "retrying"},
    "failed": {"retrying"},
    "retrying": {"queued", "running"},
    "cancelling": {"cancelled"},
    "completed": set(),
    "cancelled": set(),
}


def _to_plain_value(value: Any) -> Any:
    """Convert ObservedObservation and nested structures to plain Python types for JSON serialization."""
    from app.schemas.analysis import ObservedObservation, NavigationItem

    if isinstance(value, ObservedObservation):
        return _to_plain_value(value.value)
    if isinstance(value, NavigationItem):
        return {
            "label": _to_plain_value(value.label),
            "href": _to_plain_value(value.href),
            "role": _to_plain_value(value.role),
        }
    if isinstance(value, dict):
        return {k: _to_plain_value(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_to_plain_value(item) for item in value]
    return value


def _validate_status(status: str) -> None:
    if status not in VALID_STATUSES:
        raise ValueError(f"Invalid analysis status: {status!r}")


def _validate_progress(progress: int) -> None:
    if isinstance(progress, bool) or not isinstance(progress, int) or not 0 <= progress <= 100:
        raise ValueError(f"progress must be an integer between 0 and 100, got {progress!r}")


@contextmanager
def _transaction_scope(db: Session, owns_transaction: bool) -> Iterator[None]:
    """Commit when this service owns the transaction; otherwise isolate the work in a savepoint."""
    if owns_transaction:
        db.begin()
        try:
            yield
            db.commit()
        except Exception:
            db.rollback()
            raise
        return

    if db.new or db.dirty or db.deleted:
        db.flush()
    savepoint = db.begin_nested()
    try:
        yield
        db.flush()
    except Exception:
        savepoint.rollback()
        raise


def _apply_status_change(
    analysis: Analysis,
    status: str,
    progress: int,
    result: Any,
    error_code: Optional[str],
    error_message: Optional[str],
) -> None:
    current = analysis.status
    is_transition = current != status

    if is_transition and status not in TRANSITIONS.get(current, set()):
        raise ValueError(f"Invalid status transition: {current!r} -> {status!r}")

    if current == status and status in TERMINAL_STATUSES:
        analysis.updated_at = utc_now()
        return

    if is_transition and status == "retrying":
        if analysis.attempt_number >= MAX_ATTEMPTS:
            raise ValueError(f"Cannot retry: maximum attempts ({MAX_ATTEMPTS}) reached")

    analysis.status = status
    analysis.progress = progress

    if is_transition and status == "retrying":
        analysis.attempt_number += 1

    if status == "running":
        if analysis.started_at is None:
            analysis.started_at = utc_now()
    elif status in TERMINAL_STATUSES:
        if analysis.finished_at is None:
            analysis.finished_at = utc_now()

    if status == "failed":
        if error_code is not None or error_message is not None:
            analysis.error_code = error_code
            analysis.error_message = error_message
    else:
        analysis.error_code = None
        analysis.error_message = None

    if result is not None:
        analysis.result = _to_plain_value(result)

    analysis.updated_at = utc_now()


class AnalysisService:
    @staticmethod
    def create_analysis(
        db: Session,
        project_id: uuid.UUID,
        mode: str,
        fixture_id: Optional[str] = None,
    ) -> Analysis:
        owns_transaction = not db.in_transaction()
        with _transaction_scope(db, owns_transaction):
            analysis = Analysis(
                project_id=project_id,
                mode=mode,
                fixture_id=fixture_id,
                status="queued",
                attempt_number=1,
                created_at=utc_now(),
                updated_at=utc_now(),
            )
            db.add(analysis)
        db.refresh(analysis)
        return analysis

    @staticmethod
    def get_analysis(db: Session, analysis_id: uuid.UUID) -> Optional[Analysis]:
        return db.query(Analysis).filter(Analysis.id == analysis_id).first()

    @staticmethod
    def update_analysis_status(
        db: Session,
        analysis_id: uuid.UUID,
        status: str,
        progress: int = 0,
        result: Any = None,
        error_code: Optional[str] = None,
        error_message: Optional[str] = None,
    ) -> Optional[Analysis]:
        _validate_status(status)
        _validate_progress(progress)

        owns_transaction = not db.in_transaction()
        analysis: Optional[Analysis] = None
        with _transaction_scope(db, owns_transaction):
            analysis = db.query(Analysis).filter(Analysis.id == analysis_id).first()
            if analysis is not None:
                _apply_status_change(
                    analysis,
                    status,
                    progress,
                    result,
                    error_code,
                    error_message,
                )
        if analysis is None:
            return None
        db.refresh(analysis)
        return analysis

    @staticmethod
    def list_project_analyses(db: Session, project_id: uuid.UUID) -> list[Analysis]:
        return (
            db.query(Analysis)
            .filter(Analysis.project_id == project_id)
            .order_by(Analysis.created_at.desc())
            .all()
        )