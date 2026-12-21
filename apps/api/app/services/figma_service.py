"""Figma REST API client — connection check and file metadata verification.

Token comes from the FIGMA_API_TOKEN environment setting and never leaves
the server: routes return only connection status and file metadata.
"""

from __future__ import annotations

import re
from typing import Any

import httpx

FIGMA_API_BASE = "https://api.figma.com"
TIMEOUT_SECONDS = 15.0
# Figma file URLs: /design/{key}/{name} or /file/{key}/{name}
_FILE_KEY_PATTERN = re.compile(
    r"figma\.com/(?:design|file|proto)/([A-Za-z0-9]+)"
)


class FigmaApiError(Exception):
    """Raised when the Figma API rejects a request (4xx/5xx/network)."""

    def __init__(self, message: str, status_code: int | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code


def extract_file_key(url: str) -> str | None:
    match = _FILE_KEY_PATTERN.search(url)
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
        raise FigmaApiError(f"Could not reach the Figma API: {exc}") from exc
    if response.status_code == 403:
        raise FigmaApiError("Figma rejected the token (403).", status_code=403)
    if response.status_code >= 400:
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
    try:
        response = httpx.get(
            f"{FIGMA_API_BASE}/v1/files/{file_key}",
            headers=_headers(token),
            params={"depth": "1"},
            timeout=TIMEOUT_SECONDS,
        )
    except httpx.HTTPError as exc:
        raise FigmaApiError(f"Could not reach the Figma API: {exc}") from exc
    if response.status_code == 403:
        raise FigmaApiError(
            "Figma denied file access (403) — check token file permissions.",
            status_code=403,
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
