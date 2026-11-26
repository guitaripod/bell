#!/usr/bin/env python3
"""Drive the panel through its interactions and fail on any console error."""
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8765/dev/harness.html"
ROOT = Path(__file__).resolve().parent

failures = []


def check(condition, message):
    print(("ok   " if condition else "FAIL ") + message)
    if not condition:
        failures.append(message)


def main() -> int:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on(
            "console",
            lambda message: errors.append(message.text) if message.type == "error" else None,
        )

        def open_panel():
            page.goto(f"{BASE}?view=feed")
            page.wait_for_function(
                "!!(document.querySelector('#bell-host') && document.querySelector('#bell-host')"
                ".shadowRoot && document.querySelector('#bell-host').shadowRoot.querySelector('.panel.is-open'))"
            )
            page.wait_for_timeout(600)

        open_panel()
        rows = page.locator("#bell-host .panel .row")
        check(rows.count() == 81, f"renders every upload ({rows.count()})")
        check(page.locator("#bell-host .panel .row.is-unread").count() == 3, "three unread rows")
        check(page.locator("#bell-host .panel .new-pill").inner_text().strip() == "3 new", "pill counts unread")
        check("81" in page.locator("#bell-host .panel .chip.is-on").inner_text(), "chips count the feed")

        rows.first.click()
        page.wait_for_timeout(200)
        log = page.evaluate("window.__bellLog")
        check(any(entry[0] == "open" for entry in log), "row click opens the item")
        check(page.locator("#bell-host .panel .row.is-unread").count() == 2, "opened row is marked read")
        check("read" in [entry[0] for entry in log], "read state is persisted")

        page.locator('#bell-host .panel [data-act="mark-all"]').click()
        page.wait_for_timeout(200)
        check(page.locator("#bell-host .panel .row.is-unread").count() == 0, "mark all clears unread")
        check(page.locator('#bell-host .panel [data-act="mark-all"]').is_hidden(), "mark all hides when nothing is unread")

        open_panel()
        page.locator('#bell-host .panel [data-act="channels"]').click()
        page.wait_for_selector("#bell-host .panel .channels-pop .pop-row")
        channels_before = page.locator("#bell-host .panel .row").count()
        page.locator("#bell-host .panel .channels-pop .pop-row").first.click()
        page.wait_for_timeout(300)
        channels_after = page.locator("#bell-host .panel .row").count()
        check(channels_after < channels_before, "muting a channel removes its rows")
        check(any(entry[0] == "mute" for entry in page.evaluate("window.__bellLog")), "mute is persisted")
        page.locator("#bell-host .panel .channels-pop .pop-filter input").fill("linus")
        visible_channels = page.locator("#bell-host .panel .channels-pop .pop-row:visible").count()
        check(visible_channels == 1, f"channel search filters ({visible_channels})")
        page.keyboard.press("Escape")

        open_panel()
        page.locator('#bell-host .panel [data-act="search"]').click()
        page.locator("#bell-host .panel .search-row input").fill("veritasium")
        page.wait_for_timeout(300)
        search_rows = page.locator("#bell-host .panel .row").count()
        names = page.locator("#bell-host .panel .row .channel-name").all_inner_texts()
        check(0 < search_rows < 20 and all(name == "Veritasium" for name in names), f"search filters by channel ({search_rows})")
        page.keyboard.press("Escape")
        page.wait_for_timeout(200)
        check(page.locator("#bell-host .panel .search-row").is_hidden(), "escape closes search")

        page.locator("#bell-host .panel .row").first.click()
        page.keyboard.press("j")
        page.keyboard.press("j")
        selected = page.locator("#bell-host .panel .row.is-selected").count()
        check(selected == 1, "keyboard moves the selection")
        page.keyboard.press("m")
        page.wait_for_timeout(150)
        check(any(entry[0] == "read" for entry in page.evaluate("window.__bellLog")), "m marks the selection read")

        page.locator('#bell-host .panel [data-act="more"]').click()
        page.locator('#bell-host .panel .more-pop [data-key="compact"]').click()
        page.wait_for_timeout(200)
        check("compact" in page.locator("#bell-host .panel").get_attribute("class"), "compact toggle applies")

        page.keyboard.press("Escape")
        page.keyboard.press("Escape")
        page.wait_for_timeout(200)
        check(page.locator("#bell-host .panel.is-open").count() == 0, "escape closes the panel")

        check(not errors, f"no console errors ({errors[:2]})")
        browser.close()

    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
