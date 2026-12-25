#!/usr/bin/env python3
"""Check that every internal href/src in the HTML pages points to a file that exists in the repository."""
import os
import re
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[1]
SKIP = ("http://", "https://", "mailto:", "#", "data:")


def main():
    pages = sorted(ROOT.glob("*.html"))
    assert pages, "no HTML pages found"
    missing = []
    count = 0
    for page in pages:
        text = page.read_text(encoding="utf-8")
        for target in re.findall(r'(?:href|src|data-file)="([^"]+)"', text):
            if target.startswith(SKIP):
                continue
            path = unquote(target.split("#", 1)[0].split("?", 1)[0])
            if path.endswith("feed.xml"):  # built by CI before deployment
                continue
            if not path:
                continue
            if path.startswith("./"):
                path = path[2:]
            path = path.lstrip("/")
            if not path:
                continue
            count += 1
            resolved = ROOT / path
            if not resolved.exists():
                missing.append(f"{page.name}: {target}")
    scripts = list((ROOT / "assets").glob("*.js"))
    for script in scripts:
        for target in re.findall(r"fetch\(['\"]\.?/?([^'\"]+)['\"]", script.read_text(encoding="utf-8")):
            count += 1
            if not (ROOT / target).exists() and not target.endswith("feed.xml"):
                missing.append(f"{script.name}: fetch {target}")
    if missing:
        raise SystemExit("Missing internal targets:\n" + "\n".join(missing))
    print(f"Internal links OK: {count} references across {len(pages)} pages and {len(scripts)} scripts")


if __name__ == "__main__":
    main()
