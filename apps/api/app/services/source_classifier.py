"""Classify input URLs (website vs GitHub profile/repo/org vs unsupported).

Pure, local classification — makes no external network calls and requires no
API tokens. Keeps GitHub profile/repository/organization identities intact
instead of collapsing every GitHub URL to the generic name "Github".
"""

from __future__ import annotations

import re
from typing import Literal
from urllib.parse import urlsplit, urlunsplit

SourceKind = Literal[
    "website",
    "github_profile",
    "github_repository",
    "github_organization",
    "unsupported",
]

_GITHUB_HOSTS = frozenset({"github.com", "www.github.com"})
_GITHUB_RESERVED_TOP = frozenset(
    {
        "about",
        "account",
        "blog",
        "collections",
        "contact",
        "customer-stories",
        "enterprise",
        "events",
        "explore",
        "features",
        "issues",
        "join",
        "login",
        "marketplace",
        "new",
        "notifications",
        "orgs",
        "pricing",
        "pulls",
        "search",
        "security",
        "settings",
        "signup",
        "site",
        "sponsors",
        "team",
        "topics",
        "trending",
    }
)


def classify_source(url: str, fallback_reference: str = "") -> dict[str, str | None]:
    """Return structured source classification metadata for a URL."""
    cleaned = (url or "").strip()
    if not cleaned:
        return {
            "source_type": "unsupported",
            "canonical_url": None,
            "identity": None,
            "suggested_name": (fallback_reference or "Unsupported source")[:80],
            "note": "Empty or missing URL.",
        }

    try:
        parts = urlsplit(cleaned)
    except ValueError:
        return {
            "source_type": "unsupported",
            "canonical_url": None,
            "identity": None,
            "suggested_name": (fallback_reference or "Unsupported source")[:80],
            "note": "Malformed URL could not be parsed.",
        }

    scheme = parts.scheme.lower()
    host = (parts.hostname or "").lower()
    if scheme not in ("http", "https") or not host or parts.username or parts.password:
        return {
            "source_type": "unsupported",
            "canonical_url": None,
            "identity": None,
            "suggested_name": (fallback_reference or "Unsupported source")[:80],
            "note": "Only public http(s) URLs without embedded credentials are supported.",
        }

    segments = [seg for seg in parts.path.split("/") if seg]

    if host in _GITHUB_HOSTS and segments:
        first = segments[0]
        first_lower = first.lower()

        if first_lower == "orgs" and len(segments) >= 2:
            org = segments[1]
            return {
                "source_type": "github_organization",
                "canonical_url": f"https://github.com/orgs/{org}",
                "identity": org,
                "suggested_name": f"GitHub Org — {org}"[:80],
                "note": (
                    "Public GitHub organization page only — repositories and "
                    "source code were not cloned or inspected."
                ),
            }

        if first_lower not in _GITHUB_RESERVED_TOP:
            if len(segments) >= 2:
                repo = re.sub(r"\.git$", "", segments[1])
                identity = f"{first}/{repo}"
                return {
                    "source_type": "github_repository",
                    "canonical_url": f"https://github.com/{identity}",
                    "identity": identity,
                    "suggested_name": identity[:80],
                    "note": (
                        "Public GitHub repository landing page only — repository "
                        "source code was not cloned or analyzed."
                    ),
                }
            return {
                "source_type": "github_profile",
                "canonical_url": f"https://github.com/{first}",
                "identity": first,
                "suggested_name": f"GitHub — {first}"[:80],
                "note": (
                    "Public GitHub profile page only — no repository source code "
                    "or authenticated API data was inspected."
                ),
            }

    canonical_path = parts.path.rstrip("/") if parts.path and parts.path != "/" else (parts.path or "")
    canonical = urlunsplit((scheme, host, canonical_path, "", ""))
    base_host = host.removeprefix("www.")
    label = base_host.split(":")[0].split(".")[0]
    label = re.sub(r"[-_]+", " ", label).strip()
    suggested = (label.title() if label else (fallback_reference or "Website project")).strip()
    return {
        "source_type": "website",
        "canonical_url": canonical,
        "identity": base_host,
        "suggested_name": suggested[:80] or "Website project",
        "note": None,
    }
