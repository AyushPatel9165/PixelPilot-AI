from dataclasses import dataclass
from types import MappingProxyType
from typing import Mapping


class FixtureNotFoundError(LookupError):
    """Raised when a fixture ID is not in the server-side registry."""


class FixtureAssetNotFoundError(LookupError):
    """Raised when an asset path is not registered for a fixture."""


@dataclass(frozen=True, slots=True)
class FixtureAsset:
    media_type: str
    body: bytes


@dataclass(frozen=True, slots=True)
class FixtureDefinition:
    fixture_id: str
    html: str
    assets: Mapping[str, FixtureAsset]


_LANDING_ASSETS = MappingProxyType(
    {
        "/assets/illustration.svg": FixtureAsset(
            media_type="image/svg+xml",
            body=(
                b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 120">'
                b'<rect width="240" height="120" rx="16" fill="#dbeafe"/>'
                b'<circle cx="72" cy="60" r="30" fill="#2563eb"/>'
                b'<path d="M125 42h78M125 60h58M125 78h68" '
                b'stroke="#1e3a8a" stroke-width="8" stroke-linecap="round"/>'
                b"</svg>"
            ),
        )
    }
)

_FIXTURE_REGISTRY: Mapping[str, FixtureDefinition] = MappingProxyType(
    {
        "landing-v1": FixtureDefinition(
            fixture_id="landing-v1",
            html="""<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="description" content="A synthetic example landing page.">
    <title>Northstar Studio — Synthetic Fixture</title>
    <style>
      :root { color-scheme: light; font-family: Arial, sans-serif; }
      body { margin: 0; color: #172554; background: #f8fafc; }
      header, main, footer { max-width: 64rem; margin: auto; padding: 1.5rem; }
      nav { display: flex; gap: 1rem; }
      .hero { display: grid; grid-template-columns: 1fr 1fr; gap: 2rem; }
      button { padding: .75rem 1rem; background: #2563eb; color: white; }
      @media (max-width: 600px) {
        .hero { grid-template-columns: 1fr; }
        nav { flex-wrap: wrap; }
      }
    </style>
  </head>
  <body>
    <header>
      <a href="#overview">Northstar Studio</a>
      <nav aria-label="Main navigation">
        <a href="#overview">Overview</a>
        <a href="#features">Features</a>
        <a href="#contact">Contact</a>
      </nav>
    </header>
    <main>
      <section id="overview" class="hero">
        <div>
          <h1>Build with clarity</h1>
          <p>A synthetic page for testing structured website analysis.</p>
          <button type="button">Explore features</button>
        </div>
        <img src="/assets/illustration.svg" alt="Abstract blue interface illustration">
      </section>
      <section id="features">
        <h2>Thoughtful tools</h2>
        <p>Every detail in this page is fictional and stored with the fixture.</p>
      </section>
      <section id="contact">
        <h2>Stay informed</h2>
        <form action="#contact" method="get">
          <label for="email">Email address</label>
          <input id="email" name="email" type="email" required>
          <button type="submit">Subscribe</button>
        </form>
      </section>
    </main>
    <footer><p>Northstar Studio synthetic fixture</p></footer>
  </body>
</html>
""",
            assets=_LANDING_ASSETS,
        )
    }
)


def list_fixture_ids() -> tuple[str, ...]:
    return tuple(_FIXTURE_REGISTRY)


def get_fixture_definition(fixture_id: str) -> FixtureDefinition:
    try:
        return _FIXTURE_REGISTRY[fixture_id]
    except KeyError as exc:
        raise FixtureNotFoundError(f"Unknown fixture ID: {fixture_id}") from exc


def get_fixture_asset(fixture_id: str, asset_path: str) -> FixtureAsset:
    fixture = get_fixture_definition(fixture_id)
    try:
        return fixture.assets[asset_path]
    except KeyError as exc:
        raise FixtureAssetNotFoundError(
            f"Unknown asset path for fixture {fixture_id}: {asset_path}"
        ) from exc
