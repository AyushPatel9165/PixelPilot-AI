from dataclasses import FrozenInstanceError
from html.parser import HTMLParser
from urllib.parse import urlsplit

import pytest

from app.services.fixture_registry import (
    FixtureAssetNotFoundError,
    FixtureNotFoundError,
    get_fixture_asset,
    get_fixture_definition,
    list_fixture_ids,
)


class ResourceReferenceParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.references: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        for name, value in attrs:
            if name in {"href", "src", "action"} and value:
                self.references.append(value)


def test_registry_contains_only_the_fixed_landing_fixture() -> None:
    assert list_fixture_ids() == ("landing-v1",)
    assert get_fixture_definition("landing-v1").fixture_id == "landing-v1"


def test_unknown_fixture_and_asset_lookups_fail_explicitly() -> None:
    with pytest.raises(FixtureNotFoundError, match="Unknown fixture ID"):
        get_fixture_definition("not-registered")

    with pytest.raises(FixtureAssetNotFoundError, match="Unknown asset path"):
        get_fixture_asset("landing-v1", "/assets/missing.svg")


def test_fixture_definition_and_assets_are_immutable() -> None:
    fixture = get_fixture_definition("landing-v1")
    asset = get_fixture_asset("landing-v1", "/assets/illustration.svg")

    with pytest.raises(FrozenInstanceError):
        fixture.fixture_id = "changed"  # type: ignore[misc]
    with pytest.raises(TypeError):
        fixture.assets["/assets/new.svg"] = asset  # type: ignore[index]
    with pytest.raises(FrozenInstanceError):
        asset.media_type = "text/plain"  # type: ignore[misc]


def test_fixture_html_and_assets_have_no_external_dependencies() -> None:
    fixture = get_fixture_definition("landing-v1")
    parser = ResourceReferenceParser()
    parser.feed(fixture.html)

    for reference in parser.references:
        parsed = urlsplit(reference)
        assert not parsed.scheme
        assert not parsed.netloc
        if parsed.path:
            assert parsed.path in fixture.assets

    assert "@import" not in fixture.html.lower()
    assert "url(" not in fixture.html.lower()
    for asset in fixture.assets.values():
        body = asset.body.decode("utf-8")
        assert "url(" not in body.lower()
        assert "<script" not in body.lower()
