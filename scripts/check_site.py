"""Check artifact paths and document references without network requests."""

from html.parser import HTMLParser
from pathlib import Path
import re
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1] / "dist"


class SiteDocument(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.id_refs = []
        self.urls = []
        self.errors = []
        self.h1_count = 0

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        identifier = attrs.get("id")
        if identifier:
            if identifier in self.ids:
                self.errors.append(f"Duplicate id: {identifier}")
            self.ids.add(identifier)

        if tag == "h1":
            self.h1_count += 1
        if tag == "img" and not all(key in attrs for key in ("alt", "width", "height")):
            self.errors.append("Image is missing alt text or dimensions")
        for key in ("src", "href"):
            if attrs.get(key):
                self.urls.append(attrs[key])
        self.urls.extend(src.strip().split()[0] for src in attrs.get("srcset", "").split(",") if src.strip())
        self.id_refs.extend(attrs.get("aria-labelledby", "").split())


def check_path(raw_url, origin):
    url = urlsplit(raw_url)
    if url.scheme or url.netloc:
        return None
    if not url.path:
        return None
    asset = (origin / url.path).resolve()
    if not asset.is_relative_to(ROOT) or not asset.is_file() or asset.stat().st_size == 0:
        return f"Missing or non-portable resource: {raw_url}"
    return None


def main():
    doc = SiteDocument()
    doc.feed((ROOT / "index.html").read_text(encoding="utf-8"))
    doc.close()
    if doc.h1_count != 1:
        doc.errors.append(f"Expected one h1; found {doc.h1_count}")

    for url in doc.urls:
        if url.startswith("#") and len(url) > 1:
            doc.id_refs.append(url[1:])
        if error := check_path(url, ROOT):
            doc.errors.append(error)

    for referenced_id in doc.id_refs:
        if referenced_id not in doc.ids:
            doc.errors.append(f"Missing target: #{referenced_id}")

    for stylesheet in ROOT.rglob("*.css"):
        for url in re.findall(r"url\(\s*['\"]?([^\s'\")]+)", stylesheet.read_text(encoding="utf-8")):
            if error := check_path(url, stylesheet.parent):
                doc.errors.append(error)

    if doc.errors:
        raise SystemExit("\n".join(doc.errors))
    print(f"Static checks passed: {len(doc.urls)} links/resources; {len(doc.ids)} IDs")


if __name__ == "__main__":
    main()
