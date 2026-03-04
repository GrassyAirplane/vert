# opens vert.nyc, navigates to the snake game, and injects the bot

import time
import sys
from pathlib import Path

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print("need playwright: pip install playwright && playwright install chromium")
    sys.exit(1)

BOT_JS = (Path(__file__).parent / "snake_bot.js").read_text(encoding="utf-8")
URL = "https://vert.nyc"


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False)
        page = browser.new_page(viewport={"width": 1280, "height": 900})

        page.goto(URL, wait_until="networkidle", timeout=30000)
        page.wait_for_timeout(3000)

        page.keyboard.press("c")
        page.wait_for_timeout(2000)

        for _ in range(3):
            page.keyboard.press("p")
            page.wait_for_timeout(500)
        page.wait_for_timeout(1500)

        page.evaluate(BOT_JS)
        print("bot running")

        try:
            while True:
                time.sleep(60)
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
