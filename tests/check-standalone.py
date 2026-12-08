"""Check or refresh the CSP hashes for scripts embedded in index.html."""

import argparse
import base64
import hashlib
import re
from html.parser import HTMLParser
from pathlib import Path


class EmbeddedScripts(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.scripts = []
        self.in_script = False

    def handle_starttag(self, tag, attrs):
        if tag == "script" and "src" not in dict(attrs):
            self.in_script = True

    def handle_endtag(self, tag):
        if tag == "script":
            self.in_script = False

    def handle_data(self, data):
        if self.in_script:
            digest = hashlib.sha256(data.encode("utf-8")).digest()
            self.scripts.append("'sha256-" + base64.b64encode(digest).decode() + "'")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--update", action="store_true", help="refresh the hashes")
    args = parser.parse_args()

    path = Path(__file__).resolve().parents[1] / "index.html"
    html = path.read_text(encoding="utf-8")
    scripts = EmbeddedScripts()
    scripts.feed(html)
    if not scripts.scripts:
        raise SystemExit("No embedded scripts found in index.html.")
    updated, count = re.subn(
        r"(?<=script-src )'sha256-[A-Za-z0-9+/=]+'(?: 'sha256-[A-Za-z0-9+/=]+')*(?=;)",
        " ".join(scripts.scripts),
        html,
    )
    if count != 1:
        raise SystemExit("Expected one hash-only script-src policy in index.html.")
    if html != updated:
        if not args.update:
            raise SystemExit("Stale script hashes. Run python3 tests/check-standalone.py --update.")
        path.write_text(updated, encoding="utf-8")


if __name__ == "__main__":
    main()
