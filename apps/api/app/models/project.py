from datetime import datetime
import uuid
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, Index, JSON, String, Uuid, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.db.database import UTCDateTime, utc_now

if TYPE_CHECKING:
    from app.models.analysis import Analysis



class Project(Base):
    __tablename__ = "projects"
    __table_args__ = (
        CheckConstraint(
            "source_type IN ('website_url', 'screenshot', 'figma')",
            name="ck_projects_source_type",
        ),
        CheckConstraint(
            "preferred_theme IN ('light', 'dark', 'both')",
            name="ck_projects_preferred_theme",
        ),
        CheckConstraint(
            "fidelity_preference IN ('close-reference', 'inspired-reference')",
            name="ck_projects_fidelity_preference",
        ),
        CheckConstraint("status = 'draft'", name="ck_projects_status"),
        CheckConstraint(
            "figma_connection_status IN ('not_requested', 'pending', 'connected', 'inaccessible', 'invalid')",
            name="ck_projects_figma_connection_status",
        ),
        Index("ix_projects_created_at", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    description: Mapped[str] = mapped_column(String(500), nullable=False, default="")
    source_type: Mapped[str] = mapped_column(String(20), nullable=False)
    source_url: Mapped[str | None] = mapped_column(String(2048), nullable=True)
    screenshot_metadata: Mapped[list[dict[str, object]]] = mapped_column(
        JSON,
        nullable=False,
        default=list,
    )
    figma_file_key: Mapped[str | None] = mapped_column(String(128), nullable=True)
    figma_file_url: Mapped[str | None] = mapped_column(String(2048), nullable=True)
    figma_node_id: Mapped[str | None] = mapped_column(String(128), nullable=True)
    figma_page_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    figma_version: Mapped[str | None] = mapped_column(String(128), nullable=True)
    figma_connection_status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="not_requested",
        server_default=text("'not_requested'"),
    )
    selected_devices: Mapped[list[str]] = mapped_column(JSON, nullable=False)
    preferred_theme: Mapped[str] = mapped_column(String(10), nullable=False)
    fidelity_preference: Mapped[str] = mapped_column(String(32), nullable=False)
    status: Mapped[str] = mapped_column(
        String(16),
        nullable=False,
        default="draft",
        server_default=text("'draft'"),
    )
    created_at: Mapped[datetime] = mapped_column(
        UTCDateTime(),
        nullable=False,
        default=utc_now,
    )
    updated_at: Mapped[datetime] = mapped_column(
        UTCDateTime(),
        nullable=False,
        default=utc_now,
        onupdate=utc_now,
    )

    analyses: Mapped[list["Analysis"]] = relationship(
        back_populates="project", cascade="all, delete-orphan"
    )

