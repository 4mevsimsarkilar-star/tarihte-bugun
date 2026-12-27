#!/usr/bin/env python3
"""Submit recently changed Tarihte Bugün URLs to the IndexNow endpoint."""
from __future__ import annotations

import json
import sys
import urllib.error
import urllib.request
from pathlib import Path


def main() -> None:
    payload_path = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/indexnow-payload.json")
    payload = json.loads(payload_path.read_text(encoding="utf-8"))
    urls = payload.get("urlList", [])
    if not urls:
        print("No changed URLs; IndexNow submission skipped.")
        return

    request = urllib.request.Request(
        "https://api.indexnow.org/indexnow",
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={
            "Content-Type": "application/json; charset=utf-8",
            "User-Agent": "TarihteBugun-IndexNow/1.0",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            status = response.status
            body = response.read().decode("utf-8", errors="replace")
        if status in (200, 202):
            print(f"IndexNow accepted {len(urls)} URLs (HTTP {status}).")
        else:
            print(f"IndexNow warning: HTTP {status}: {body}")
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        print(f"IndexNow warning: HTTP {exc.code}: {detail}")
    except Exception as exc:
        print(f"IndexNow warning: {exc}")


if __name__ == "__main__":
    main()
