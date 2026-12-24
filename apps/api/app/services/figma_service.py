"""Figma REST API client — connection check and file metadata verification.

Token comes from the FIGMA_API_TOKEN environment setting and never leaves
the server: routes return only connection status and file metadata.
"""

from __future__ import annotations

import logging
import re
from typing import Any

import httpx

logger = logging.getLogger(__name__)

FIGMA_API_BASE = "https://api.figma.com"
TIMEOUT_SECONDS = 15.0
# Figma file URLs: /design/{key}/{name} or /file/{key}/{name}
_FILE_KEY_PATTERN = re.compile(
    r"figma\.com/(?:design|file|proto)/([A-Za-z0-9_-]+)"
)
_SAFE_FILE_KEY_RE = re.compile(r"^[A-Za-z0-9_-]{6,128}$")


class FigmaApiError(Exception):
    """Raised when the Figma API rejects a request (4xx/5xx/network)."""

    def __init__(self, message: str, status_code: int | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code


def extract_file_key(url: str) -> str | None:
    match = _FILE_KEY_PATTERN.search(url or "")
    return match.group(1) if match else None


def _headers(token: str) -> dict[str, str]:
    return {"X-Figma-Token": token}


def get_connection(token: str) -> dict[str, Any]:
    """GET /v1/me — proves the token works and identifies the account."""
    try:
        response = httpx.get(
            f"{FIGMA_API_BASE}/v1/me",
            headers=_headers(token),
            timeout=TIMEOUT_SECONDS,
        )
    except httpx.HTTPError as exc:
        logger.warning("Figma connection check failed: %s", type(exc).__name__)
        raise FigmaApiError(f"Could not reach the Figma API: {exc}") from exc
    if response.status_code in (401, 403):
        logger.warning("Figma token rejected with status %s", response.status_code)
        raise FigmaApiError(
            f"Figma rejected the token ({response.status_code}) — verify FIGMA_API_TOKEN.",
            status_code=response.status_code,
        )
    if response.status_code >= 400:
        logger.warning("Figma connection API returned %s", response.status_code)
        raise FigmaApiError(
            f"Figma API returned {response.status_code}.",
            status_code=response.status_code,
        )
    data = response.json()
    return {
        "handle": data.get("handle"),
        "email": data.get("email"),
        "id": data.get("id"),
    }


def get_file_metadata(token: str, file_key: str) -> dict[str, Any]:
    """GET /v1/files/{key}?depth=1 — name, version, last modified."""
    cleaned_key = (file_key or "").strip()
    if not _SAFE_FILE_KEY_RE.match(cleaned_key):
        raise FigmaApiError("Invalid Figma file key format.", status_code=400)
    try:
        response = httpx.get(
            f"{FIGMA_API_BASE}/v1/files/{cleaned_key}",
            headers=_headers(token),
            params={"depth": "1"},
            timeout=TIMEOUT_SECONDS,
        )
    except httpx.HTTPError as exc:
        logger.warning("Figma file verify failed for %s: %s", cleaned_key, type(exc).__name__)
        raise FigmaApiError(f"Could not reach the Figma API: {exc}") from exc
    if response.status_code in (401, 403):
        raise FigmaApiError(
            f"Figma denied file access ({response.status_code}) — check token file permissions.",
            status_code=response.status_code,
        )
    if response.status_code == 404:
        raise FigmaApiError(
            "Figma file not found (404) — check the file URL/key.",
            status_code=404,
        )
    if response.status_code >= 400:
        raise FigmaApiError(
            f"Figma API returned {response.status_code}.",
            status_code=response.status_code,
        )
    data = response.json()
    return {
        "name": data.get("name"),
        "last_modified": data.get("lastModified"),
        "version": data.get("version"),
        "thumbnail_url": data.get("thumbnailUrl"),
        "role": data.get("role"),
    }
