import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, ForeignKey, Index, JSON, String, Uuid, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.db.database import UTCDateTime, utc_now


class DesignManifest(Base):
    __tablename__ = "design_manifests"
    __table_args__ = (
        UniqueConstraint(
            "project_id",
            "content_hash",
            name="uq_design_manifests_project_hash",
        ),
        UniqueConstraint(
            "project_id",
            "version",
            name="uq_design_manifests_project_version",
        ),
        CheckConstraint("version >= 1", name="ck_design_manifests_version"),
        Index("ix_design_manifests_project_created", "project_id", "created_at"),
        Index("ix_design_manifests_project_version", "project_id", "version"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("projects.id", ondelete="CASCADE"),
        nullable=False,
    )
    version: Mapped[int] = mapped_column(nullable=False)
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    source_kind: Mapped[str] = mapped_column(String(32), nullable=False)
    source_id: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    manifest_payload: Mapped[dict[str, object]] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        UTCDateTime(),
        nullable=False,
        default=utc_now,
    )
