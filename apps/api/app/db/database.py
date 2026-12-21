from collections.abc import Generator
from datetime import datetime, timezone
from pathlib import Path

from fastapi import Request
from sqlalchemy import DateTime, create_engine, event, text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.types import TypeDecorator

from app.core.logging import logger
from app.db.base import Base


class UTCDateTime(TypeDecorator[datetime]):
    """Store UTC instants portably and restore timezone awareness on reads."""

    impl = DateTime
    cache_ok = True

    def load_dialect_impl(self, dialect):
        return dialect.type_descriptor(DateTime(timezone=True))

    def process_bind_param(self, value: datetime | None, dialect):
        if value is None:
            return None
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        value = value.astimezone(timezone.utc)
        if dialect.name == "sqlite":
            return value.replace(tzinfo=None)
        return value

    def process_result_value(self, value: datetime | None, dialect):
        if value is None:
            return None
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Database:
    def __init__(self, database_url: str) -> None:
        self.database_url = database_url
        url = make_url(database_url)
        connect_args = {"check_same_thread": False} if url.get_backend_name() == "sqlite" else {}
        if url.get_backend_name() == "sqlite":
            # Wait up to 30s for a write lock instead of failing immediately.
            connect_args["timeout"] = 30
        self.engine = create_engine(
            url,
            connect_args=connect_args,
            pool_pre_ping=True,
        )
        if url.get_backend_name() == "sqlite":
            @event.listens_for(self.engine, "connect")
            def configure_sqlite(sqlite_connection, _record) -> None:
                cursor = sqlite_connection.cursor()
                cursor.execute("PRAGMA foreign_keys=ON")
                # WAL lets readers and the writer proceed concurrently and
                # removes the classic read-then-write lock upgrade deadlock.
                cursor.execute("PRAGMA journal_mode=WAL")
                cursor.execute("PRAGMA synchronous=NORMAL")
                cursor.close()
        self.session_factory = sessionmaker(
            bind=self.engine,
            autoflush=False,
            expire_on_commit=False,
        )

    def create_schema(self) -> None:
        url = make_url(self.database_url)
        if url.get_backend_name() == "sqlite" and url.database not in (None, ":memory:"):
            Path(url.database).expanduser().resolve().parent.mkdir(
                parents=True,
                exist_ok=True,
            )

        from app.models.project import Project  # noqa: F401
        from app.models.design_manifest import DesignManifest  # noqa: F401
        from app.models.analysis import Analysis  # noqa: F401
        from app.models.generation import GenerationRun  # noqa: F401
        from app.models.qa import QARun  # noqa: F401
        from app.models.pipeline import PipelineRun  # noqa: F401

        self._migrate_project_schema()
        Base.metadata.create_all(bind=self.engine)
        logger.info("Database schema is ready")

    def _migrate_project_schema(self) -> None:
        url = make_url(self.database_url)
        if url.get_backend_name() != "sqlite":
            return

        with self.engine.begin() as connection:
            table_exists = connection.execute(
                text(
                    "SELECT 1 FROM sqlite_master "
                    "WHERE type = 'table' AND name = 'projects'"
                )
            ).first()
            if table_exists is None:
                return

            existing_columns = {
                row[1]
                for row in connection.execute(text("PRAGMA table_info(projects)"))
            }
            column_migrations = {
                "figma_file_key": "VARCHAR(128)",
                "figma_file_url": "VARCHAR(2048)",
                "figma_node_id": "VARCHAR(128)",
                "figma_page_name": "VARCHAR(255)",
                "figma_version": "VARCHAR(128)",
                "figma_connection_status": "VARCHAR(32) NOT NULL DEFAULT 'not_requested'",
            }
            for column_name, column_type in column_migrations.items():
                if column_name not in existing_columns:
                    connection.execute(
                        text(
                            f"ALTER TABLE projects ADD COLUMN {column_name} {column_type}"
                        )
                    )

            create_sql_row = connection.execute(
                text(
                    "SELECT sql FROM sqlite_master "
                    "WHERE type = 'table' AND name = 'projects'"
                )
            ).first()
            create_sql = str(create_sql_row[0]) if create_sql_row else ""
            if "'figma'" in create_sql:
                return

            connection.execute(text("ALTER TABLE projects RENAME TO projects_legacy"))
            connection.execute(text(
                """
                CREATE TABLE projects (
                    id CHAR(32) NOT NULL PRIMARY KEY,
                    name VARCHAR(80) NOT NULL,
                    description VARCHAR(500) NOT NULL,
                    source_type VARCHAR(20) NOT NULL,
                    source_url VARCHAR(2048),
                    screenshot_metadata JSON NOT NULL,
                    figma_file_key VARCHAR(128),
                    figma_file_url VARCHAR(2048),
                    figma_node_id VARCHAR(128),
                    figma_page_name VARCHAR(255),
                    figma_version VARCHAR(128),
                    figma_connection_status VARCHAR(32) NOT NULL DEFAULT 'not_requested',
                    selected_devices JSON NOT NULL,
                    preferred_theme VARCHAR(10) NOT NULL,
                    fidelity_preference VARCHAR(32) NOT NULL,
                    status VARCHAR(16) NOT NULL DEFAULT 'draft',
                    created_at DATETIME NOT NULL,
                    updated_at DATETIME NOT NULL,
                    CONSTRAINT ck_projects_source_type
                        CHECK (source_type IN ('website_url', 'screenshot', 'figma')),
                    CONSTRAINT ck_projects_preferred_theme
                        CHECK (preferred_theme IN ('light', 'dark', 'both')),
                    CONSTRAINT ck_projects_fidelity_preference
                        CHECK (fidelity_preference IN ('close-reference', 'inspired-reference')),
                    CONSTRAINT ck_projects_status CHECK (status = 'draft'),
                    CONSTRAINT ck_projects_figma_connection_status
                        CHECK (figma_connection_status IN (
                            'not_requested', 'pending', 'connected',
                            'inaccessible', 'invalid'
                        ))
                )
                """
            ))
            connection.execute(text(
                """
                INSERT INTO projects (
                    id, name, description, source_type, source_url,
                    screenshot_metadata, figma_file_key, figma_file_url,
                    figma_node_id, figma_page_name, figma_version,
                    figma_connection_status, selected_devices, preferred_theme,
                    fidelity_preference, status, created_at, updated_at
                )
                SELECT
                    id, name, description, source_type, source_url,
                    screenshot_metadata,
                    figma_file_key, figma_file_url, figma_node_id,
                    figma_page_name, figma_version,
                    COALESCE(figma_connection_status, 'not_requested'),
                    selected_devices, preferred_theme, fidelity_preference,
                    status, created_at, updated_at
                FROM projects_legacy
                """
            ))
            connection.execute(text("DROP TABLE projects_legacy"))
            connection.execute(text(
                "CREATE INDEX ix_projects_created_at ON projects (created_at)"
            ))

    def check_connection(self) -> bool:
        try:
            with self.engine.connect() as connection:
                connection.execute(text("SELECT 1"))
        except SQLAlchemyError:
            logger.exception("Database health check failed")
            return False
        return True

    def dispose(self) -> None:
        self.engine.dispose()


def get_db(request: Request) -> Generator[Session, None, None]:
    database: Database = request.app.state.database
    session = database.session_factory()
    try:
        yield session
    finally:
        session.close()
