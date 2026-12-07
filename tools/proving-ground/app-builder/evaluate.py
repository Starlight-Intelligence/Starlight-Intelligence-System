"""Exercise the Field Notes brief against a served app in an isolated Chromium profile."""
import argparse
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

PROMPT = Path(__file__).with_name("prompt.txt")
ROWS = [line.split(" | ") for line in PROMPT.read_text().splitlines() if " | " in line]
TITLES = [row[0] for row in ROWS]


def check_schedule(page):
    expect(page.get_by_role("heading", name="Field Notes", exact=True)).to_be_visible()
    cards = page.get_by_role("article")
    expect(cards).to_have_count(len(ROWS))
    for card, (title, room, track, start, end) in zip(cards.all(), ROWS):
        expect(card.get_by_role("heading", name=title, exact=True)).to_be_visible()
        for value in (room, track, start, end):
            expect(card).to_contain_text(value)
        expect(card.get_by_role("button", name="Save", exact=True)).to_be_visible()


def titles(page, expected):
    headings = page.get_by_role("article").get_by_role("heading")
    expect(headings).to_have_text(expected)


def check_filters(page):
    track = page.get_by_role("combobox", name="Track", exact=True)
    for option in ("Design", "Sound", "Code"):
        track.select_option(label=option)
        titles(page, [row[0] for row in ROWS if row[2] == option])
    page.get_by_role("textbox", name="Search", exact=True).fill("SMALL")
    titles(page, ["Small Machines"])
    track.select_option(label="Design")
    expect(page.get_by_text("No sessions found", exact=True)).to_be_visible()
    expect(page.get_by_role("article")).to_have_count(0)
    page.get_by_role("button", name="Clear filters", exact=True).click()
    titles(page, TITLES)


def check_saves(page):
    saved = page.get_by_role("checkbox", name="Saved only", exact=True)
    card = page.get_by_role("article").filter(has=page.get_by_role("heading", name=TITLES[0], exact=True))
    card.get_by_role("button", name="Save", exact=True).press("Enter")
    page.reload()
    saved.check()
    titles(page, [TITLES[0]])
    page.get_by_role("textbox", name="Search", exact=True).fill("not in the schedule")
    page.get_by_role("button", name="Clear filters", exact=True).click()
    titles(page, TITLES)
    expect(saved).not_to_be_checked()
    saved.check()
    card.get_by_role("button", name="Remove", exact=True).press("Enter")
    expect(page.get_by_role("article")).to_have_count(0)
    page.reload()
    saved.check()
    expect(page.get_by_role("article")).to_have_count(0)


def check_keyboard(page):
    targets = [
        page.get_by_role("combobox", name="Track", exact=True),
        page.get_by_role("textbox", name="Search", exact=True),
        page.get_by_role("checkbox", name="Saved only", exact=True),
        *page.get_by_role("article").get_by_role("button", name="Save", exact=True).all(),
    ]
    assert len(targets) == 9, "Expected six Save controls and three filters"
    reached = set()
    for _ in range(32):
        page.keyboard.press("Tab")
        for i, locator in enumerate(targets):
            if locator.evaluate("(el) => el === document.activeElement"):
                reached.add(i)
        if len(reached) == len(targets):
            return
    raise AssertionError(f"Keyboard reached {len(reached)} of {len(targets)} controls")


def check_width(page):
    expect(page.get_by_role("heading", name="Field Notes", exact=True)).to_be_visible()
    widths = page.evaluate("() => [document.documentElement.scrollWidth, window.innerWidth]")
    assert widths[0] <= widths[1], f"Document width {widths[0]} exceeds viewport {widths[1]}"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url", help="Serve a reviewed local export or supply a public preview URL")
    parser.add_argument("out", type=Path, help="A new directory for this evaluation")
    parser.add_argument("--chromium", help="Installed Chromium executable; defaults to Playwright Chromium")
    args = parser.parse_args()
    if not args.url.startswith(("https://", "http://")):
        parser.error("Supply an HTTP(S) application URL")
    args.out.mkdir(parents=True, exist_ok=False)
    report = {"version": "1.0.0", "evaluatedAt": datetime.now(timezone.utc).isoformat(),
              "promptSha256": hashlib.sha256(PROMPT.read_bytes()).hexdigest(), "checks": []}
    with sync_playwright() as runner:
        browser = runner.chromium.launch(executable_path=args.chromium)
        report["chromium"] = browser.version
        for width in (360, 1280):
            for check in (check_schedule, check_filters, check_saves, check_keyboard, check_width):
                context = browser.new_context(viewport={"width": width, "height": 900},
                                              reduced_motion="reduce", accept_downloads=False)
                page = context.new_page()
                page.set_default_timeout(5000)
                result = {"check": check.__name__, "width": width}
                try:
                    response = page.goto(args.url, wait_until="domcontentloaded", timeout=20000)
                    assert response and response.ok, "Application failed to load"
                    check(page)
                    result["status"] = "pass"
                except Exception as exc:
                    result.update(status="fail", detail=str(exc)[:1200])
                if check == check_schedule or result["status"] == "fail":
                    name = f"{width}-{check.__name__}.png"
                    try:
                        page.screenshot(path=args.out / name, timeout=5000, full_page=True)
                        result["screenshot"] = name
                    except Exception:
                        result["screenshot"] = None
                report["checks"].append(result)
                context.close()
        browser.close()
    (args.out / "checks.json").write_text(json.dumps(report, indent=2) + "\n")
    passed = sum(result["status"] == "pass" for result in report["checks"])
    print(f"{passed}/{len(report['checks'])} checks passed; evidence in {args.out}")
    return int(passed != len(report["checks"]))


if __name__ == "__main__":
    raise SystemExit(main())
