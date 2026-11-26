#!/usr/bin/env python3
"""Screenshot the panel harness in every state the UI has to survive."""
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
BASE = "http://127.0.0.1:8765/dev/harness.html"
STATES = ["feed", "hover", "context", "channels", "more", "search", "compact", "light", "empty", "loading"]


def main() -> int:
    only = sys.argv[1:] or STATES
    out = ROOT / "shots"
    out.mkdir(exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=2)
        for state in only:
            page.goto(f"{BASE}?view={state}")
            page.wait_for_function(
                "!!(document.querySelector('#bell-host') && document.querySelector('#bell-host')"
                ".shadowRoot && document.querySelector('#bell-host').shadowRoot.querySelector('.panel.is-open'))",
                timeout=15000,
            )
            page.wait_for_timeout(1400)
            if state in ("hover", "context"):
                page.locator("#bell-host .panel .row").first.hover()
                page.wait_for_timeout(250)
                if state == "context":
                    page.locator('#bell-host .panel .thumb-actions button[data-act="menu"]').first.click()
                    page.wait_for_timeout(250)
            page.screenshot(path=str(out / f"{state}-page.png"))
            page.locator("#bell-host .panel").screenshot(path=str(out / f"{state}-panel.png"))
            print(state)
        browser.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
