import httpx
from html.parser import HTMLParser
from typing import Optional, List, Dict, Any
from app.services.url_security import is_safe_url

class WebsiteParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.metadata = {"title": "", "description": "", "language": "en", "canonical_url": ""}
        self.navigation = []
        self.sections = []
        self._current_tag = ""
        self._current_data = ""

    def handle_starttag(self, tag, attrs):
        self._current_tag = tag
        attrs_dict = dict(attrs)

        if tag == "meta":
            name = attrs_dict.get("name", "").lower()
            content = attrs_dict.get("content", "")
            if name == "description":
                self.metadata["description"] = content
        elif tag == "title":
            pass
        elif tag == "a" and "href" in attrs_dict:
            self.navigation.append({"label": "", "href": attrs_dict["href"], "role": "link"})

    def handle_endtag(self, tag):
        if tag == "title":
            self.metadata["title"] = self._current_data
        self._current_tag = ""
        self._current_data = ""

    def handle_data(self, data):
        self._current_data += data.strip()

class WebsiteAnalyzer:
    @staticmethod
    async def analyze_url(url: str) -> Dict[str, Any]:
        if not is_safe_url(url):
            raise ValueError("Unsafe URL")

        async with httpx.AsyncClient(follow_redirects=True) as client:
            response = await client.get(url)
            response.raise_for_status()

            parser = WebsiteParser()
            parser.feed(response.text)

            return {
                "source": {
                    "requested_url": {"provenance": "observed", "value": url, "method": "httpx"},
                    "final_url": {"provenance": "observed", "value": str(response.url), "method": "httpx"},
                    "status_code": {"provenance": "observed", "value": response.status_code, "method": "httpx"},
                    "inspected_at": {"provenance": "observed", "value": "now", "method": "httpx"},
                },
                "metadata": {
                    "title": {"provenance": "observed", "value": parser.metadata["title"], "method": "html.parser"},
                    "description": {"provenance": "observed", "value": parser.metadata["description"], "method": "html.parser"},
                    "language": {"provenance": "observed", "value": parser.metadata["language"], "method": "html.parser"},
                    "canonical_url": {"provenance": "observed", "value": parser.metadata["canonical_url"], "method": "html.parser"},
                    "tags": {"provenance": "observed", "value": [], "method": "html.parser"},
                },
                "navigation": {"provenance": "observed", "value": parser.navigation, "method": "html.parser"},
                "sections": {"provenance": "observed", "value": [], "method": "html.parser"},
                "typography": {"provenance": "observed", "value": {"font_families": [], "font_sizes_px": [], "font_weights": [], "line_heights_px": []}, "method": "none"},
                "colors": {"provenance": "observed", "value": [], "method": "none"},
                "layout": {"provenance": "observed", "value": [], "method": "none"},
                "assets": {"provenance": "observed", "value": [], "method": "none"},
                "controls": {"forms": {"provenance": "observed", "value": [], "method": "none"}, "buttons": {"provenance": "observed", "value": [], "method": "none"}},
                "responsive": {"provenance": "observed", "value": [], "method": "none"},
                "warnings": [],
                "truncation": {"truncated": False, "limits_hit": [], "counts": {}}
            }
