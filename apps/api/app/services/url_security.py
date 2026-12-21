import ipaddress
import socket
from urllib.parse import urlparse
from typing import Optional

def is_safe_url(url: str) -> bool:
    """
    Check if a URL is safe to crawl (SSRF protection).
    Blocks private IPs, loopback, and non-HTTP/HTTPS schemes.
    """
    try:
        parsed = urlparse(url)
        if parsed.scheme not in ("http", "https"):
            return False

        hostname = parsed.hostname
        if not hostname:
            return False

        # Check if it's already an IP address
        try:
            ip = ipaddress.ip_address(hostname)
            if ip.is_private or ip.is_loopback or ip.is_multicast or ip.is_link_local:
                return False
            return True
        except ValueError:
            # Not an IP, need to resolve hostname
            pass

        # Resolve hostname to IP
        try:
            # Note: This is a synchronous call. In a production async environment,
            # this should be handled carefully to avoid blocking.
            addr = socket.gethostbyname(hostname)
            ip = ipaddress.ip_address(addr)
            if ip.is_private or ip.is_loopback or ip.is_multicast or ip.is_link_local:
                return False
        except (socket.gaierror, ValueError):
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
