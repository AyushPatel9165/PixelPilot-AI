"""Analysis run records."""

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    CheckConstraint,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.database import UTCDateTime, utc_now


class Analysis(Base):
    """A queued or running design analysis for a project."""

    __tablename__ = "analyses"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    mode: Mapped[str] = mapped_column(String(32), nullable=False)
    fixture_id: Mapped[str | None] = mapped_column(String(128))
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="queued")
    progress: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    stage: Mapped[str | None] = mapped_column(String(128))
    attempt_number: Mapped[int] = mapped_column(
        Integer, nullable=False, default=1
    )
    retry_of_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("analyses.id", ondelete="SET NULL")
    )
    result: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    error_code: Mapped[str | None] = mapped_column(String(128))
    error_message: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        UTCDateTime(), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        UTCDateTime(), nullable=False, default=utc_now, onupdate=utc_now
    )
    started_at: Mapped[datetime | None] = mapped_column(UTCDateTime())
    finished_at: Mapped[datetime | None] = mapped_column(UTCDateTime())

    project: Mapped["Project"] = relationship(back_populates="analyses")

    __table_args__ = (
        UniqueConstraint("id", name="uq_analyses_id"),
        CheckConstraint(
            "status IN ('queued','running','cancelling','completed','failed','cancelled','retrying')",
            name="ck_analyses_status",
        ),
        CheckConstraint(
            "progress BETWEEN 0 AND 100",
            name="ck_analyses_progress",
        ),
        CheckConstraint(
            "attempt_number >= 1",
            name="ck_analyses_attempt_number",
        ),
        Index("ix_analyses_project_created", "project_id", "created_at"),
    )
