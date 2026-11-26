#!/usr/bin/env python3
"""Load the real extension in Chromium and exercise the data path end to end."""
import json
import sys
import tempfile
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def main() -> int:
    failures = []

    def check(condition, message):
        print(("ok   " if condition else "FAIL ") + message)
        if not condition:
            failures.append(message)

    with sync_playwright() as playwright:
        profile = tempfile.mkdtemp(prefix="bell-profile-")
        context = playwright.chromium.launch_persistent_context(
            profile,
            channel="chromium",
            headless=True,
            viewport={"width": 1440, "height": 900},
            args=[
                f"--disable-extensions-except={ROOT}",
                f"--load-extension={ROOT}",
                "--disable-blink-features=AutomationControlled",
            ],
        )
        context.add_cookies(
            [
                {"name": "SOCS", "value": "CAI", "domain": ".youtube.com", "path": "/"},
                {"name": "CONSENT", "value": "YES+", "domain": ".youtube.com", "path": "/"},
            ]
        )
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))

        page.goto("https://www.youtube.com/watch?v=dQw4w9WgXcQ", wait_until="domcontentloaded", timeout=60000)
        page.wait_for_timeout(4000)

        check(page.evaluate("!!document.querySelector('#bell-host')"), "content script mounts the host")
        signed_in = page.locator("ytd-notification-topbar-button-renderer").count() > 0
        print("       signed in:", signed_in)

        if signed_in:
            page.locator("ytd-notification-topbar-button-renderer").first.click(force=True)
        else:
            page.keyboard.press("Alt+Shift+N")
        page.wait_for_timeout(800)
        opened = page.evaluate(
            "!!(document.querySelector('#bell-host') && document.querySelector('#bell-host')"
            ".shadowRoot.querySelector('.panel.is-open'))"
        )
        check(opened, "clicking the bell opens our panel")
        first_run = page.evaluate(
            "(() => { const root = document.querySelector('#bell-host').shadowRoot;"
            " return root.querySelector('.skeleton') ? 'loading' : (root.querySelector('.empty')?.innerText || 'nothing'); })()"
        )
        check(first_run in ("loading", "nothing") or "subscriptions" in first_run.lower(), f"first-run state: {first_run[:40]}")
        page.keyboard.press("Escape")

        workers = context.service_workers
        check(bool(workers), "service worker registered")
        if workers:
            worker = workers[0]
            seed = worker.evaluate(
                """async () => {
                    await chrome.storage.local.set({
                      "bell:channels": {
                        "UCXuqSBlHAE6Xw-yeJA0Tunw": { id: "UCXuqSBlHAE6Xw-yeJA0Tunw", title: "Linus Tech Tips" },
                        "UCeeFfhMcJa1kjtfZAGskOCA": { id: "UCeeFfhMcJa1kjtfZAGskOCA", title: "TechLinked" }
                      },
                      "bell:meta": { seeded: true, lastSubsSync: Date.now() }
                    });
                    return (await chrome.storage.local.get(null))["bell:channels"];
                }"""
            )
            check(len(seed) == 2, "channels seeded into storage")
            result = worker.evaluate("async () => await refreshUploads({ force: true, limit: 2 })")
            print("       refresh:", json.dumps(result))
            stored = worker.evaluate(
                """async () => {
                    const data = await chrome.storage.local.get(null);
                    return {
                      items: Object.keys(data["bell:items"] || {}).length,
                      badge: await chrome.action.getBadgeText({}),
                      sample: Object.values(data["bell:items"] || {})[0] || null
                    };
                }"""
            )
            check(stored["items"] > 10, f"RSS sync stores uploads ({stored['items']})")
            page.wait_for_timeout(1500)
            live_rows = page.evaluate(
                "document.querySelector('#bell-host').shadowRoot.querySelectorAll('.row').length"
            )
            check(live_rows > 10, f"storage change refreshes an open panel ({live_rows})")
            check(bool(stored["sample"] and stored["sample"].get("title")), "stored item has a title")
            print("       sample:", json.dumps(stored["sample"], ensure_ascii=False)[:160])

            page.reload(wait_until="domcontentloaded")
            page.wait_for_timeout(3000)
            page.keyboard.press("Alt+Shift+N")
            page.wait_for_timeout(1200)
            rows = page.evaluate(
                "document.querySelector('#bell-host').shadowRoot.querySelectorAll('.row').length"
            )
            check(rows > 10, f"panel renders synced uploads ({rows})")
            if signed_in:
                badge_text = page.evaluate("document.querySelector('#bell-count')?.textContent || ''")
                check(badge_text.isdigit() and int(badge_text) > 0, f"bell badge shows unread ({badge_text})")

        if workers:
            page.keyboard.press("Escape")
            page.wait_for_timeout(300)
            worker.evaluate("async () => await toggleOnActiveTab()")
            page.wait_for_timeout(800)
            action_open = page.evaluate(
                "!!document.querySelector('#bell-host').shadowRoot.querySelector('.panel.is-open')"
            )
            check(action_open, "toolbar action opens the panel on the active tab")

        check(not errors, f"no page errors ({errors[:2]})")
        context.close()

    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
