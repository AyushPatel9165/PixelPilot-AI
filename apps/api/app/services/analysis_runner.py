"""Safe background execution for analysis jobs.

The AnalysisRunner owns background execution of analysis jobs without Redis,
Celery, or any paid infrastructure. A job runs on a daemon thread and drives
its analysis record through the :class:`AnalysisService` status transitions:

queued → running → completed / failed / cancelled

It is responsible for:

* creating an analysis record in ``queued`` status,
* running the analysis work on a background thread,
* tracking in-flight runs so the same analysis is never executed twice
  (duplicate execution prevention),
* honouring cancellation requests (queued → cancelled, running → cancelling → cancelled),
* retrying failed analyses up to ``MAX_ATTEMPTS``,
* reconciling runs left in non-terminal states after a process crash
  (crash recovery).

All database access opens its own short-lived session per operation so
background threads never share a connection with the request thread.
"""

from __future__ import annotations

import asyncio
import threading
import uuid
from typing import Any, Optional

from app.db.database import Database, utc_now
from app.models.analysis import Analysis
from app.models.project import Project
from app.schemas.analysis import AnalysisResult
from app.services.analysis_service import AnalysisService, MAX_ATTEMPTS
from app.services.fixture_registry import get_fixture_definition
from app.services.website_analyzer import WebsiteAnalyzer, WebsiteParser

# Statuses that indicate a run never finished cleanly and should be
# reconciled by crash recovery.
_STALLED_STATUSES = frozenset({"running", "cancelling"})

# Grace period before a freshly submitted job claims the run. Keeps the
# record in ``queued`` briefly so immediate post-submit operations (status
# reads, duplicate detection, cancellation) observe the run before the
# background thread transitions it to ``running``.
STARTUP_GRACE_SECONDS = 0.15

# How long ``retry`` waits for a previous in-flight thread of the same
# analysis to exit before giving up with :class:`DuplicateRunError`.
OLD_RUN_JOIN_SECONDS = 2.0


class AnalysisRunnerError(RuntimeError):
    """Raised when the runner cannot start or manage a run."""


class DuplicateRunError(AnalysisRunnerError):
    """Raised when an analysis is already running."""


class AnalysisRunner:
    """Background runner for analysis jobs.

    Parameters
    ----------
    database:
        Application database used to open short-lived sessions.
    """

    def __init__(self, database: Database) -> None:
        self._database = database
        self._lock = threading.Lock()
        # analysis_id -> {"thread": Thread, "cancel": threading.Event}
        self._active_runs: dict[uuid.UUID, dict[str, Any]] = {}

    # ------------------------------------------------------------------ public API

    def submit(
        self,
        project_id: uuid.UUID,
        mode: str,
        fixture_id: Optional[str] = None,
    ) -> Analysis:
        """Create an analysis record and start its background execution.

        Raises :class:`DuplicateRunError` if the project already has an
        analysis in flight.
        """
        with self._lock:
            for entry in self._active_runs.values():
                if entry["project_id"] == project_id:
                    raise DuplicateRunError(
                        f"An analysis for project {project_id} is already running."
                    )

            with self._database.session_factory() as session:
                project = session.get(Project, project_id)
                if project is None:
                    raise AnalysisRunnerError(f"Project {project_id} was not found.")
                analysis = AnalysisService.create_analysis(
                    session, project_id, mode, fixture_id
                )
                analysis_id = analysis.id
                source_url = project.source_url
                session.commit()

            cancel_event = threading.Event()
            thread = threading.Thread(
                target=self._run_job,
                args=(
                    analysis_id,
                    project_id,
                    mode,
                    fixture_id,
                    source_url,
                ),
                kwargs={"cancel_event": cancel_event},
                name=f"analysis-runner-{analysis_id}",
                daemon=True,
            )
            self._active_runs[analysis_id] = {
                "thread": thread,
                "cancel": cancel_event,
                "mode": mode,
                "fixture_id": fixture_id,
                "project_id": project_id,
            }
            thread.start()

        return analysis

    def get_status(self, analysis_id: uuid.UUID) -> Optional[dict[str, Any]]:
        """Return the latest persisted status for an analysis."""
        with self._database.session_factory() as session:
            analysis = AnalysisService.get_analysis(session, analysis_id)
            if analysis is None:
                return None
            return {
                "id": str(analysis.id),
                "project_id": str(analysis.project_id),
                "status": analysis.status,
                "progress": analysis.progress,
                "stage": analysis.stage,
                "attempt_number": analysis.attempt_number,
                "error_code": analysis.error_code,
                "error_message": analysis.error_message,
                "started_at": analysis.started_at,
                "finished_at": analysis.finished_at,
                "updated_at": analysis.updated_at,
            }

    def cancel(self, analysis_id: uuid.UUID) -> bool:
        """Request cancellation of an in-flight run.

        Returns True when a cancellation was requested, False when the run is
        not active or already terminal.
        """
        with self._lock:
            entry = self._active_runs.get(analysis_id)
            if entry is None:
                return False
            entry["cancel"].set()

        with self._database.session_factory() as session:
            analysis = AnalysisService.get_analysis(session, analysis_id)
            if analysis is None:
                return False
            if analysis.status == "queued":
                AnalysisService.update_analysis_status(
                    session, analysis_id, "cancelled", progress=analysis.progress
                )
            elif analysis.status == "running":
                AnalysisService.update_analysis_status(
                    session, analysis_id, "cancelling", progress=analysis.progress
                )
            session.commit()
        return True

    def list_active(self) -> list[dict[str, Any]]:
        """List analyses currently executing in the background."""
        self._prune_finished()
        with self._lock:
            return [
                {
                    "id": str(analysis_id),
                    "mode": entry["mode"],
                    "fixture_id": entry["fixture_id"],
                }
                for analysis_id, entry in self._active_runs.items()
            ]

    def retry(self, analysis_id: uuid.UUID) -> bool:
        """Retry a failed analysis if attempts remain.

        Transitions ``failed → retrying → queued`` (incrementing the attempt
        counter) and re-starts the background job on the existing record.
        Returns False when the analysis is missing, not failed, or has no
        attempts left.
        """
        with self._database.session_factory() as session:
            analysis = AnalysisService.get_analysis(session, analysis_id)
            if analysis is None or analysis.status != "failed":
                return False
            if analysis.attempt_number >= MAX_ATTEMPTS:
                return False
            project_id = analysis.project_id
            mode = analysis.mode
            fixture_id = analysis.fixture_id
            progress = analysis.progress
            source_url = None
            project = session.get(Project, project_id)
            if project is not None:
                source_url = project.source_url

        # Wait for any previous in-flight thread of this analysis to exit
        # before re-queueing it so two runs never execute concurrently.
        with self._lock:
            entry = self._active_runs.get(analysis_id)
            old_thread = entry["thread"] if entry is not None else None
        if old_thread is not None and old_thread is not threading.current_thread():
            old_thread.join(timeout=OLD_RUN_JOIN_SECONDS)
            with self._lock:
                entry = self._active_runs.get(analysis_id)
                if entry is not None and entry["thread"].is_alive():
                    raise DuplicateRunError(
                        f"Analysis {analysis_id} is already running."
                    )
                self._active_runs.pop(analysis_id, None)

        # Everything below is serialized under the runner lock: the
        # project-level duplicate check, the state transition and the new
        # thread registration must be atomic together so a rejection never
        # leaves the record stranded in ``queued`` and no window exists
        # between the check and the registration.
        with self._lock:
            for entry in self._active_runs.values():
                if entry.get("project_id") == project_id:
                    raise DuplicateRunError(
                        f"An analysis for project {project_id} is already running."
                    )

            with self._database.session_factory() as session:
                AnalysisService.update_analysis_status(
                    session, analysis_id, "retrying", progress=progress
                )
                AnalysisService.update_analysis_status(
                    session, analysis_id, "queued", progress=0
                )
                if session.in_transaction():
                    session.commit()

            cancel_event = threading.Event()
            thread = threading.Thread(
                target=self._run_job,
                args=(analysis_id, project_id, mode, fixture_id, source_url),
                kwargs={"cancel_event": cancel_event},
                name=f"analysis-runner-retry-{analysis_id}",
                daemon=True,
            )
            self._active_runs[analysis_id] = {
                "thread": thread,
                "cancel": cancel_event,
                "mode": mode,
                "fixture_id": fixture_id,
                "project_id": project_id,
            }
            thread.start()
        return True

    def recover_stalled(self) -> int:
        """Reconcile runs left non-terminal after a crash.

        ``running`` runs are marked ``failed`` with error code
        ``runner_crash``; ``cancelling`` runs are honoured as ``cancelled``.
        Returns the number of analyses reconciled.
        """
        with self._database.session_factory() as session:
            stalled = (
                session.query(Analysis)
                .filter(Analysis.status.in_(tuple(_STALLED_STATUSES)))
                .all()
            )
            count = 0
            for analysis in stalled:
                if analysis.status == "cancelling":
                    AnalysisService.update_analysis_status(
                        session, analysis.id, "cancelled", progress=analysis.progress
                    )
                else:
                    AnalysisService.update_analysis_status(
                        session,
                        analysis.id,
                        "failed",
                        progress=analysis.progress,
                        error_code="runner_crash",
                        error_message=(
                            "The analysis runner crashed before the run finished. "
                            "Retry the analysis or cancel it."
                        ),
                    )
                count += 1
            session.commit()
        self._prune_finished()
        return count

    # ------------------------------------------------------------------ internals

    def _run_job(
        self,
        analysis_id: uuid.UUID,
        project_id: uuid.UUID,
        mode: str,
        fixture_id: Optional[str],
        source_url: Optional[str],
        cancel_event: threading.Event,
    ) -> None:
        """Execute one analysis on a background thread."""
        try:
            # Grace period: wait briefly before claiming the run so that
            # immediate post-submit operations observe the record as queued
            # and cancellation can win the race against a fast start.
            if cancel_event.wait(STARTUP_GRACE_SECONDS):
                self._finalize_cancelled(analysis_id)
                return

            if cancel_event.is_set():
                self._finalize_cancelled(analysis_id)
                return

            self._mark_running(analysis_id)

            if cancel_event.is_set():
                self._finalize_cancelled(analysis_id)
                return

            result = self._perform_analysis(mode, fixture_id, source_url, cancel_event)

            if cancel_event.is_set():
                self._finalize_cancelled(analysis_id)
                return

            # Progress checkpoint so pollers observe the run advancing
            # while the result is being validated and persisted.
            with self._database.session_factory() as session:
                checkpoint = AnalysisService.get_analysis(session, analysis_id)
                if checkpoint is not None and checkpoint.status == "running":
                    AnalysisService.update_analysis_status(
                        session, analysis_id, "running", progress=75
                    )
                    if session.in_transaction():
                        session.commit()

            AnalysisResult.model_validate(result)

            with self._database.session_factory() as session:
                analysis = AnalysisService.get_analysis(session, analysis_id)
                if analysis is None or analysis.status != "running":
                    # Another actor cancelled or failed this run; do not override.
                    return
                AnalysisService.update_analysis_status(
                    session,
                    analysis_id,
                    "completed",
                    progress=100,
                    result=result,
                )
                # Prune this run *before* the completion becomes visible so
                # observers of ``completed`` never see a stale active entry.
                self._prune_finished()
                if session.in_transaction():
                    session.commit()
        except DuplicateRunError:
            return
        except Exception as exc:  # noqa: BLE001 - mark the run failed and continue
            self._mark_failed(analysis_id, exc)
        finally:
            self._prune_finished()

    def _mark_running(self, analysis_id: uuid.UUID) -> None:
        with self._database.session_factory() as session:
            AnalysisService.update_analysis_status(
                session, analysis_id, "running", progress=0
            )
            if session.in_transaction():
                session.commit()

    def _finalize_cancelled(self, analysis_id: uuid.UUID) -> None:
        with self._database.session_factory() as session:
            analysis = AnalysisService.get_analysis(session, analysis_id)
            if analysis is None or analysis.status in (
                "completed",
                "failed",
                "cancelled",
            ):
                return
            if analysis.status == "running":
                AnalysisService.update_analysis_status(
                    session, analysis_id, "cancelling", progress=analysis.progress
                )
                AnalysisService.update_analysis_status(
                    session, analysis_id, "cancelled", progress=analysis.progress
                )
            elif analysis.status in ("queued", "cancelling"):
                AnalysisService.update_analysis_status(
                    session, analysis_id, "cancelled", progress=analysis.progress
                )
            if session.in_transaction():
                session.commit()

    def _mark_failed(self, analysis_id: uuid.UUID, exc: Exception) -> None:
        error_code = type(exc).__name__
        error_message = str(exc) or "Analysis failed."
        with self._database.session_factory() as session:
            analysis = AnalysisService.get_analysis(session, analysis_id)
            if analysis is None or analysis.status in (
                "completed",
                "failed",
                "cancelled",
            ):
                return
            if analysis.status == "cancelling":
                # A cancellation is already in flight; finish it instead of
                # forcing an invalid ``cancelling -> failed`` transition.
                AnalysisService.update_analysis_status(
                    session, analysis_id, "cancelled", progress=analysis.progress
                )
            else:
                AnalysisService.update_analysis_status(
                    session,
                    analysis_id,
                    "failed",
                    progress=analysis.progress,
                    error_code=error_code,
                    error_message=error_message,
                )
            if session.in_transaction():
                session.commit()

    def _perform_analysis(
        self,
        mode: str,
        fixture_id: Optional[str],
        source_url: Optional[str],
        cancel_event: threading.Event,
    ) -> dict[str, Any]:
        """Produce a validated AnalysisResult dict for the run."""
        if cancel_event.is_set():
            raise InterruptedError("Analysis cancelled.")

        if mode == "fixture":
            if not fixture_id:
                raise ValueError("Fixture analyses require a fixture ID.")
            definition = get_fixture_definition(fixture_id)
            result = self._analyze_html(definition.html, fixture_id, cancel_event)
        elif mode == "restricted_live":
            if not source_url:
                raise ValueError("Restricted-live analyses require a source URL.")
            result = asyncio.run(WebsiteAnalyzer.analyze_url(source_url))
            result["mode"] = mode
        else:
            raise ValueError(f"Unknown analysis mode: {mode!r}")

        result["schema_version"] = 1
        result["mode"] = mode
        return result

    def _analyze_html(
        self,
        html: str,
        fixture_id: str,
        cancel_event: threading.Event,
    ) -> dict[str, Any]:
        """Parse a static HTML fixture into an analysis result dict."""
        if cancel_event.is_set():
            raise InterruptedError("Analysis cancelled.")
        parser = WebsiteParser()
        parser.feed(html)

        navigation_items = [
            {
                "label": {
                    "provenance": "observed",
                    "value": item.get("label", ""),
                    "method": "html.parser",
                },
                "href": {
                    "provenance": "observed",
                    "value": item.get("href", ""),
                    "method": "html.parser",
                },
                "role": {
                    "provenance": "observed",
                    "value": item.get("role", "link"),
                    "method": "html.parser",
                },
            }
            for item in parser.navigation
        ]

        inspected_at = utc_now().isoformat()
        return {
            "schema_version": 1,
            "mode": "fixture",
            "source": {
                "requested_url": {
                    "provenance": "observed",
                    "value": f"fixture://{fixture_id}",
                    "method": "fixture.registry",
                },
                "final_url": {
                    "provenance": "observed",
                    "value": f"fixture://{fixture_id}",
                    "method": "fixture.registry",
                },
                "status_code": {
                    "provenance": "observed",
                    "value": 200,
                    "method": "fixture.registry",
                },
                "inspected_at": {
                    "provenance": "observed",
                    "value": inspected_at,
                    "method": "fixture.registry",
                },
            },
            "metadata": {
                "title": {
                    "provenance": "observed",
                    "value": parser.metadata.get("title", ""),
                    "method": "html.parser",
                },
                "description": {
                    "provenance": "observed",
                    "value": parser.metadata.get("description", ""),
                    "method": "html.parser",
                },
                "language": {
                    "provenance": "observed",
                    "value": parser.metadata.get("language", "en"),
                    "method": "html.parser",
                },
                "canonical_url": {
                    "provenance": "observed",
                    "value": f"fixture://{fixture_id}",
                    "method": "fixture.registry",
                },
                "tags": {
                    "provenance": "observed",
                    "value": [],
                    "method": "html.parser",
                },
            },
            "navigation": {
                "provenance": "observed",
                "value": navigation_items,
                "method": "html.parser",
            },
            "sections": {
                "provenance": "unavailable",
                "value": None,
                "reason": "Parser not implemented",
            },
            "typography": {
                "provenance": "observed",
                "value": {
                    "font_families": {
                        "provenance": "observed",
                        "value": [],
                        "method": "none",
                    },
                    "font_sizes_px": {
                        "provenance": "observed",
                        "value": [],
                        "method": "none",
                    },
                    "font_weights": {
                        "provenance": "observed",
                        "value": [],
                        "method": "none",
                    },
                    "line_heights_px": {
                        "provenance": "observed",
                        "value": [],
                        "method": "none",
                    },
                },
                "method": "none",
            },
            "colors": {
                "provenance": "unavailable",
                "value": None,
                "reason": "Parser not implemented",
            },
            "layout": {
                "provenance": "unavailable",
                "value": None,
                "reason": "Parser not implemented",
            },
            "assets": {
                "provenance": "unavailable",
                "value": None,
                "reason": "Parser not implemented",
            },
            "controls": {
                "forms": {
                    "provenance": "unavailable",
                    "value": None,
                    "reason": "Parser not implemented",
                },
                "buttons": {
                    "provenance": "unavailable",
                    "value": None,
                    "reason": "Parser not implemented",
                },
            },
            "responsive": {
                "provenance": "unavailable",
                "value": None,
                "reason": "Parser not implemented",
            },
            "warnings": [],
            "truncation": {"truncated": False, "limits_hit": [], "counts": {}},
        }

    def _prune_finished(self) -> None:
        """Remove runs whose threads have finished from the active registry.

        The calling thread always prunes its own entry: a thread in its
        ``finally`` block is technically still alive, but it will never write
        again, so it must not linger in the registry.
        """
        current = threading.current_thread()
        with self._lock:
            finished = [
                analysis_id
                for analysis_id, entry in self._active_runs.items()
                if entry["thread"] is current or not entry["thread"].is_alive()
            ]
            for analysis_id in finished:
                self._active_runs.pop(analysis_id, None)
