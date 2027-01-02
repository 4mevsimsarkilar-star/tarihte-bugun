#!/usr/bin/env python3
"""Pre-deploy checks for the public Tarihte Bugün site."""
from __future__ import annotations

import html
import os
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[2]
errors: list[str] = []
warnings: list[str] = []

class SiteParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.ids: list[str] = []
        self.local_refs: list[tuple[str, str, int]] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        element_id = values.get("id")
        if element_id:
            self.ids.append(element_id)
        for attr in ("src", "href"):
            value = values.get(attr)
            if not value:
                continue
            raw = html.unescape(value.strip())
            if not raw or raw.startswith(("#", "data:", "javascript:", "mailto:", "tel:")):
                continue
            parsed = urlsplit(raw)
            if parsed.scheme or parsed.netloc:
                continue
            path = unquote(parsed.path).lstrip("/")
            if path:
                self.local_refs.append((path, tag, self.getpos()[0]))

def read_text(path: str) -> str:
    file_path = ROOT / path
    if not file_path.is_file():
        errors.append(f"Required file missing: {path}")
        return ""
    return file_path.read_text(encoding="utf-8")

index = read_text("index.html")
script = read_text("script.js")
styles = read_text("styles.css")

parser = SiteParser()
parser.feed(index)

seen: set[str] = set()
duplicates: set[str] = set()
for value in parser.ids:
    if value in seen:
        duplicates.add(value)
    seen.add(value)
if duplicates:
    errors.append("Duplicate HTML ids: " + ", ".join(sorted(duplicates)))

for path, tag, line in parser.local_refs:
    target = ROOT / path
    if not target.is_file():
        errors.append(f"Missing local {tag} reference at index.html:{line}: {path}")

if "period-archive" in seen or "period-archive-section" in index:
    errors.append("Standalone historical archive box must stay removed")

for marker, label, source in (
    ('from("period_history_events")', "period history database query", script),
    ('from("period_press_items")', "historical newspaper database query", script),
    ("const periodArchiveNews=", "historical records mapped into news cards", script),
    ("events.push(...periodArchiveNews,...periodPressNews)", "historical events and newspaper pages merged into live news feeds", script),
    ("period_press_record", "historical newspaper cards in the live feed", script),
    ("ev.period_archive_record", "historical archive badge in existing news card", script),
    ('className="news-viewport"', "existing live news feed renderer", script),
):
    if marker not in source:
        errors.append("Missing " + label)

if ".period-archive-section" in styles:
    errors.append("Standalone period archive CSS rules should be removed")

# Parse every first-party JavaScript file before allowing a deployment.
js_files = sorted(ROOT.glob("*.js"))
if not js_files:
    errors.append("No JavaScript files found")
for file_path in js_files:
    result = subprocess.run(
        ["node", "--check", "--input-type=module"],
        input=file_path.read_text(encoding="utf-8"),
        text=True,
        capture_output=True,
        cwd=ROOT,
    )
    if result.returncode:
        detail = (result.stderr or result.stdout).strip().splitlines()
        errors.append(f"JavaScript syntax error in {file_path.name}: " + (detail[0] if detail else "unknown error"))

if errors:
    print("PRE-DEPLOY CHECK FAILED")
    for item in errors:
        print(" - " + item)
    sys.exit(1)

print("PRE-DEPLOY CHECK PASSED")
print(f" - {len(parser.ids)} HTML ids checked; no duplicates")
print(f" - {len(parser.local_refs)} local asset/link references checked")
print(f" - {len(js_files)} JavaScript files passed syntax checks")
print(" - historical events and newspaper scans merge into live news feeds; no standalone archive box")
