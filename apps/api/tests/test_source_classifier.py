"""Unit tests for local URL source classification (website vs GitHub vs unsupported)."""

from app.services.source_classifier import classify_source


def test_github_profile_preserves_identity_and_scope_note():
    info = classify_source("https://github.com/AyushPatel9165")
    assert info["source_type"] == "github_profile"
    assert info["identity"] == "AyushPatel9165"
    assert info["suggested_name"] == "GitHub — AyushPatel9165"
    assert info["canonical_url"] == "https://github.com/AyushPatel9165"
    assert info["note"] and "profile page only" in info["note"].lower()
    assert "no repository source code" in info["note"].lower()


def test_github_repository_strips_git_suffix_and_preserves_owner_repo():
    info = classify_source("https://github.com/AyushPatel9165/PixelPilot-AI.git")
    assert info["source_type"] == "github_repository"
    assert info["identity"] == "AyushPatel9165/PixelPilot-AI"
    assert info["suggested_name"] == "AyushPatel9165/PixelPilot-AI"
    assert info["canonical_url"] == "https://github.com/AyushPatel9165/PixelPilot-AI"
    assert info["note"] and "not cloned" in info["note"].lower()


def test_github_organization_classified_distinctly():
    info = classify_source("https://www.github.com/orgs/openai/repositories")
    assert info["source_type"] == "github_organization"
    assert info["identity"] == "openai"
    assert info["suggested_name"] == "GitHub Org — openai"
    assert info["canonical_url"] == "https://github.com/orgs/openai"
    assert info["note"] and "organization page only" in info["note"].lower()


def test_github_reserved_paths_stay_website():
    for url in ("https://github.com/features", "https://github.com/pricing"):
        info = classify_source(url)
        assert info["source_type"] == "website"
        assert info["identity"] == "github.com"


def test_normal_website_classified_as_website():
    info = classify_source("https://www.stripe.com/payments?utm_source=test")
    assert info["source_type"] == "website"
    assert info["identity"] == "stripe.com"
    assert info["suggested_name"] == "Stripe"
    assert info["canonical_url"] == "https://www.stripe.com/payments"
    assert info["note"] is None


def test_unsupported_urls_classified_honestly():
    for bad in ("", "ftp://example.com", "https://user:pass@example.com", "not-a-url"):
        info = classify_source(bad, fallback_reference="Fallback")
        assert info["source_type"] == "unsupported", bad
        assert info["canonical_url"] is None
        assert info["note"]
