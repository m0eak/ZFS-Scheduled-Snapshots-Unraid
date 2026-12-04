#!/usr/bin/env python3
import os
import json
from playwright.sync_api import sync_playwright

BASE = os.environ.get("ZSS_BASE", "http://127.0.0.1:8765")
# Default output: ../after next to this script (keeps ../before untouched).
SHOTS = os.environ.get("ZSS_SHOTS", os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "after"))
os.makedirs(SHOTS, exist_ok=True)

def main():
    report = {"shots": [], "console_errors": [], "page_errors": [], "http_failures": []}

    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            executable_path=os.environ.get("ZSS_CHROME") or None,
        )
        context = browser.new_context(viewport={"width": 1440, "height": 900}, color_scheme="light")
        page = context.new_page()

        current_label = "init"

        def on_console(msg):
            if msg.type == "error":
                report["console_errors"].append({"page": current_label, "text": msg.text})

        def on_pageerror(err):
            report["page_errors"].append({"page": current_label, "text": str(err)})

        def on_response(resp):
            if resp.status >= 400:
                report["http_failures"].append({"page": current_label, "url": resp.url, "status": resp.status})

        page.on("console", on_console)
        page.on("pageerror", on_pageerror)
        page.on("response", on_response)

        def go(label, path, theme="light", width=1440, height=900, wait_ms=1600):
            nonlocal current_label
            current_label = label
            page.set_viewport_size({"width": width, "height": height})
            page.goto(f"{BASE}{path}", wait_until="networkidle")
            cur_theme = page.evaluate("() => localStorage.getItem('zss_theme')")
            if cur_theme != theme:
                page.evaluate("(t) => localStorage.setItem('zss_theme', t)", theme)
                page.reload(wait_until="networkidle")
            page.wait_for_timeout(wait_ms)

        def snap(filename):
            out = os.path.join(SHOTS, filename)
            page.screenshot(path=out, full_page=True)
            report["shots"].append(out)

        # 1. Light 1440 pages
        go("light-1440-overview", "/web/index.php", theme="light", width=1440, height=900)
        snap("light-1440-overview.png")

        go("light-1440-datasets", "/web/datasets.php", theme="light", width=1440, height=900)
        snap("light-1440-datasets.png")

        current_label = "light-1440-datasets-modal"
        edit_btn = page.locator('button[data-action="edit-dataset"][data-name*="cache/appdata"]').first
        edit_btn.wait_for(state="visible", timeout=5000)
        edit_btn.click()
        page.locator("#edit-modal").wait_for(state="visible", timeout=5000)
        page.wait_for_timeout(400)
        snap("light-1440-datasets-modal.png")

        go("light-1440-snapshots", "/web/snapshots.php?dataset=cache/appdata", theme="light", width=1440, height=900)
        snap("light-1440-snapshots.png")

        current_label = "light-1440-snapshots-hover"
        first_event = page.locator(".zss-event").first
        first_event.wait_for(state="visible", timeout=5000)
        first_event.hover()
        page.wait_for_timeout(350)
        snap("light-1440-snapshots-hover.png")

        go("light-1440-logs", "/web/logs.php", theme="light", width=1440, height=900)
        snap("light-1440-logs.png")

        go("light-1440-settings", "/web/settings.php", theme="light", width=1440, height=900)
        snap("light-1440-settings.png")

        # 2. Dark 1440 pages
        go("dark-1440-overview", "/web/index.php", theme="dark", width=1440, height=900)
        snap("dark-1440-overview.png")

        go("dark-1440-snapshots", "/web/snapshots.php?dataset=cache/appdata", theme="dark", width=1440, height=900)
        snap("dark-1440-snapshots.png")

        # 3. Mobile 390x844 light pages
        go("light-390-overview", "/web/index.php", theme="light", width=390, height=844)
        snap("light-390-overview.png")

        go("light-390-snapshots", "/web/snapshots.php?dataset=cache/appdata", theme="light", width=390, height=844)
        snap("light-390-snapshots.png")

        browser.close()

    print(json.dumps(report, indent=2))

if __name__ == "__main__":
    main()
