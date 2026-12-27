#!/usr/bin/env python3
"""Build sitemap.xml from published historical-event records in Supabase."""
from __future__ import annotations

import json
import os
import re
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from pathlib import Path

SITE_ORIGIN = os.environ.get("SITE_ORIGIN", "https://tarihtebugun.online").rstrip("/")
SUPABASE_URL = os.environ.get("SUPABASE_URL", "https://milxvgtcxyfeowhfhvej.supabase.co").rstrip("/")
PUBLISHABLE_KEY = os.environ.get("SUPABASE_PUBLISHABLE_KEY", "")
INDEXNOW_KEY = os.environ.get("INDEXNOW_KEY", "")
PAYLOAD_PATH = Path(os.environ.get("INDEXNOW_PAYLOAD_PATH", "/tmp/indexnow-payload.json"))
SITEMAP_PATH = Path(os.environ.get("SITEMAP_PATH", "sitemap.xml"))
PAGE_SIZE = 1000
NS = "http://www.sitemaps.org/schemas/sitemap/0.9"
ET.register_namespace("", NS)


def parse_timestamp(value: str | None) -> datetime | None:
    if not value:
        return None
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def existing_date_urls() -> set[str]:
    """Read existing date URLs so removed pages can also be notified to IndexNow."""
    if not SITEMAP_PATH.exists():
        return set()
    try:
        tree = ET.parse(SITEMAP_PATH)
    except ET.ParseError:
        return set()
    prefix = f"{SITE_ORIGIN}/?date="
    result: set[str] = set()
    for node in tree.getroot().findall(f"{{{NS}}}url/{{{NS}}}loc"):
        if node.text and node.text.startswith(prefix):
            result.add(node.text.strip())
    return result


def fetch_published_events() -> list[dict]:
    if not PUBLISHABLE_KEY:
        raise RuntimeError("SUPABASE_PUBLISHABLE_KEY is not configured")

    params = urllib.parse.urlencode({
        "select": "event_date,created_at",
        "is_published": "eq.true",
        "is_suppressed": "eq.false",
        "order": "created_at.asc",
    })
    endpoint = f"{SUPABASE_URL}/rest/v1/historical_events?{params}"
    headers = {
        "apikey": PUBLISHABLE_KEY,
        "Authorization": f"Bearer {PUBLISHABLE_KEY}",
        "Accept": "application/json",
        "Range-Unit": "items",
        "User-Agent": "TarihteBugun-Sitemap/1.0",
    }

    records: list[dict] = []
    offset = 0
    while True:
        page_headers = dict(headers)
        page_headers["Range"] = f"{offset}-{offset + PAGE_SIZE - 1}"
        request = urllib.request.Request(endpoint, headers=page_headers, method="GET")
        with urllib.request.urlopen(request, timeout=45) as response:
            page = json.loads(response.read().decode("utf-8"))
        if not isinstance(page, list):
            raise RuntimeError("Supabase returned an unexpected historical_events response")
        records.extend(page)
        if len(page) < PAGE_SIZE:
            break
        offset += PAGE_SIZE
        if offset > 100000:
            raise RuntimeError("Supabase pagination exceeded the safety limit")
    return records



def refresh_homepage_date(today: date) -> None:
    """Keep the no-JavaScript homepage date labels current for crawlers."""
    path = Path("index.html")
    if not path.exists():
        print("index.html not found; skipped static date labels.", file=sys.stderr)
        return

    months = [
        "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
        "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
    ]
    weekdays = [
        "Pazartesi", "Salı", "Çarşamba", "Perşembe",
        "Cuma", "Cumartesi", "Pazar",
    ]
    long_date = f"{today.day} {months[today.month - 1]} {today.year}"
    short_date = f"{today.day} {months[today.month - 1].upper()}"
    top_date = f"{short_date} {today.year} • {weekdays[today.weekday()].upper()}"

    html = path.read_text(encoding="utf-8")
    replacements = [
        (r'(<span id="today-label">)[^<]*(</span>)', top_date),
        (r'(<span id="date-long">)[^<]*(</span>)', long_date),
        (r'(<span id="edition-date">)[^<]*(</span>)', short_date),
    ]
    for pattern, value in replacements:
        html, count = re.subn(pattern, lambda match: match.group(1) + value + match.group(2), html, count=1)
        if count != 1:
            print(f"Could not refresh one homepage date label: {pattern}", file=sys.stderr)
    path.write_text(html, encoding="utf-8")

def build() -> tuple[int, int]:
    previous_urls = existing_date_urls()
    records = fetch_published_events()

    latest_by_date: dict[str, datetime] = {}
    for record in records:
        event_date = record.get("event_date")
        if not event_date:
            continue
        timestamp = parse_timestamp(record.get("created_at"))
        if timestamp and (event_date not in latest_by_date or timestamp > latest_by_date[event_date]):
            latest_by_date[event_date] = timestamp
        elif event_date not in latest_by_date:
            latest_by_date[event_date] = datetime.fromisoformat(event_date).replace(tzinfo=timezone.utc)

    today = datetime.now(ZoneInfo("Europe/Istanbul")).date()
    today_istanbul = today.isoformat()
    refresh_homepage_date(today)

    urlset = ET.Element(f"{{{NS}}}urlset")
    home_url = SITE_ORIGIN + "/"
    archive_url = SITE_ORIGIN + "/arsiv.html"
    fixed_urls = [home_url, archive_url]

    home_node = ET.SubElement(urlset, f"{{{NS}}}url")
    ET.SubElement(home_node, f"{{{NS}}}loc").text = home_url
    home_lastmod = datetime.combine(
        today, datetime.min.time(), tzinfo=ZoneInfo("Europe/Istanbul")
    ).astimezone(timezone.utc)
    ET.SubElement(home_node, f"{{{NS}}}lastmod").text = home_lastmod.strftime("%Y-%m-%dT%H:%M:%SZ")

    archive_node = ET.SubElement(urlset, f"{{{NS}}}url")
    ET.SubElement(archive_node, f"{{{NS}}}loc").text = archive_url
    if latest_by_date:
        archive_lastmod = max(latest_by_date.values())
        ET.SubElement(archive_node, f"{{{NS}}}lastmod").text = archive_lastmod.strftime("%Y-%m-%dT%H:%M:%SZ")

    current_urls: set[str] = set()
    changed_after = datetime.now(timezone.utc) - timedelta(hours=24)
    changed_urls: set[str] = set()
    changed_urls.add(home_url)  # The homepage's daily edition changes every day.
    for event_date in sorted(latest_by_date, reverse=True):
        # Today's edition is the home page; don't publish a duplicate ?date= URL.
        if event_date == today_istanbul:
            continue
        url = f"{SITE_ORIGIN}/?date={event_date}"
        current_urls.add(url)
        url_node = ET.SubElement(urlset, f"{{{NS}}}url")
        ET.SubElement(url_node, f"{{{NS}}}loc").text = url
        lastmod = latest_by_date[event_date]
        ET.SubElement(url_node, f"{{{NS}}}lastmod").text = lastmod.strftime("%Y-%m-%dT%H:%M:%SZ")
        if lastmod >= changed_after:
            changed_urls.add(url)

    # Notify about URLs that have just appeared or disappeared from the published event set.
    added_or_removed = (current_urls - previous_urls) | (previous_urls - current_urls)
    changed_urls.update(added_or_removed)
    if added_or_removed:
        changed_urls.add(SITE_ORIGIN + "/arsiv.html")
    if changed_urls:
        changed_urls.add(SITE_ORIGIN + "/")

    ET.indent(urlset, space="  ")
    xml_bytes = ET.tostring(urlset, encoding="utf-8", xml_declaration=True)
    SITEMAP_PATH.write_bytes(xml_bytes + b"\n")

    payload = {
        "host": urllib.parse.urlparse(SITE_ORIGIN).netloc,
        "key": INDEXNOW_KEY,
        "keyLocation": f"{SITE_ORIGIN}/{INDEXNOW_KEY}.txt",
        "urlList": sorted(changed_urls),
    }
    PAYLOAD_PATH.parent.mkdir(parents=True, exist_ok=True)
    PAYLOAD_PATH.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")

    output_path = os.environ.get("GITHUB_OUTPUT")
    if output_path:
        with open(output_path, "a", encoding="utf-8") as output:
            output.write(f"indexnow_count={len(changed_urls)}\n")

    print(f"Fetched {len(records)} published events across {len(latest_by_date)} dates.")
    print(f"Wrote {len(fixed_urls) + len(current_urls)} URLs to {SITEMAP_PATH}.")
    print(f"Prepared {len(changed_urls)} changed URLs (including the home page when needed) for IndexNow.")
    return len(current_urls), len(changed_urls)


if __name__ == "__main__":
    try:
        build()
    except Exception as exc:
        print(f"Sitemap refresh failed: {exc}", file=sys.stderr)
        raise
