import ipaddress
import socket
from urllib.parse import urlparse
from typing import Optional

def _is_disallowed_ip(ip: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
        return _is_disallowed_ip(ip.ipv4_mapped)
    return (
        ip.is_private
        or ip.is_loopback
        or ip.is_multicast
        or ip.is_link_local
        or ip.is_reserved
        or ip.is_unspecified
    )


def is_safe_url(url: str) -> bool:
    """
    Check if a URL is safe to crawl (SSRF protection).
    Blocks private, loopback, link-local, multicast, reserved, unspecified IPs,
    embedded credentials, localhost variants, and non-HTTP/HTTPS schemes.
    """
    try:
        parsed = urlparse(url)
        if parsed.scheme.lower() not in ("http", "https"):
            return False
        if parsed.username is not None or parsed.password is not None:
            return False

        hostname = (parsed.hostname or "").strip().lower().rstrip(".")
        if not hostname:
            return False
        if hostname == "localhost" or hostname.endswith(".localhost"):
            return False

        # Check if it's already an IP address
        try:
            ip = ipaddress.ip_address(hostname)
            return not _is_disallowed_ip(ip)
        except ValueError:
            # Not an IP, need to resolve hostname
            pass

        # Resolve hostname to IP
        try:
            # Note: This is a synchronous call. In a production async environment,
            # this should be handled carefully to avoid blocking.
            addr = socket.gethostbyname(hostname)
            ip = ipaddress.ip_address(addr)
            if _is_disallowed_ip(ip):
                return False
        except (OSError, ValueError):
            return False

        return True
    except Exception:
        return False

def get_hostname(url: str) -> Optional[str]:
    """Extract hostname from URL."""
    try:
        return urlparse(url).hostname
    except Exception:
        return None
