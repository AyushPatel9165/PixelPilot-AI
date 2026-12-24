import pytest

from app.services.url_security import get_hostname, is_safe_url


@pytest.mark.parametrize(
    "url",
    [
        "http://127.0.0.1/",
        "http://127.0.0.1:8000/",
        "http://localhost/",
        "http://10.0.0.5/",
        "http://192.168.1.10/",
        "http://172.16.0.1/",
        "http://169.254.169.254/latest/meta-data/",
        "http://224.0.0.1/",
        "http://[::1]/",
        "http://[::ffff:127.0.0.1]/",
        "http://sub.localhost/",
        "http://0.0.0.0/",
        "https://user:pass@example.com/",
    ],
)
def test_blocks_private_and_special_addresses(url: str) -> None:
    assert is_safe_url(url) is False


@pytest.mark.parametrize(
    "url",
    [
        "file:///etc/passwd",
        "ftp://example.com/file",
        "javascript:alert(1)",
        "data:text/html,<script>alert(1)</script>",
        "not a url",
        "",
        "https://",
    ],
)
def test_blocks_non_http_and_unparseable_urls(url: str) -> None:
    assert is_safe_url(url) is False


@pytest.mark.parametrize(
    ("hostname", "resolved_ip", "expected"),
    [
        ("public.example.test", "93.184.216.34", True),
        ("internal.example.test", "10.0.0.7", False),
        ("metadata.example.test", "169.254.169.254", False),
        ("loopback.example.test", "127.0.0.1", False),
    ],
)
def test_blocks_resolved_private_addresses(
    monkeypatch: pytest.MonkeyPatch,
    hostname: str,
    resolved_ip: str,
    expected: bool,
) -> None:
    monkeypatch.setattr(
        "app.services.url_security.socket.gethostbyname",
        lambda _: resolved_ip,
    )
    assert is_safe_url(f"https://{hostname}/path") is expected


def test_blocks_unresolvable_hostnames(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def raise_gaierror(_hostname: str) -> str:
        raise OSError("no such host")

    monkeypatch.setattr(
        "app.services.url_security.socket.gethostbyname",
        raise_gaierror,
    )
    assert is_safe_url("https://does-not-exist.example.test/") is False


def test_blocks_invalid_resolved_ip(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(
        "app.services.url_security.socket.gethostbyname",
        lambda _: "not-an-ip",
    )
    assert is_safe_url("https://example.test/") is False


def test_get_hostname_extracts_host() -> None:
    assert get_hostname("https://example.com/path?q=1#frag") == "example.com"


def test_get_hostname_returns_none_when_missing() -> None:
    assert get_hostname("not a url") is None