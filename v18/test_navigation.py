"""Check the published entry point, including the drawing-only fallback."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_viewer(browser, url, mobile):
    width, height = (390, 844) if mobile else (1440, 900)
    context = browser.new_context(viewport={"width": width, "height": height},
                                  is_mobile=mobile, has_touch=mobile)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url + "README.md")
    page.goto(url)
    for mode in ["#guideStages", "#guideWalk"]:
        box = page.locator(mode).bounding_box()
        assert box and box["y"] + box["height"] <= height

    page.locator("#guideSections").click()
    expect(page.locator("#guideAgain" if mobile else "#drawQ")).to_be_focused()
    checks = page.locator('#drawMenu [data-tab="chk"]')
    expect(checks).to_have_count(1)
    expect(checks).to_be_hidden()
    expect(page.locator("#packBtn")).to_be_visible()
    page.locator("#drawQ").fill("Проверки")
    expect(checks).to_be_hidden()
    expect(page.locator("#drawNone")).to_be_visible()
    page.locator("#drawQ").press("Enter")
    expect(page.locator("#sheet")).to_be_hidden()
    page.locator("#drawQ").fill("теплый пол")
    page.locator("#drawQ").press("Enter")
    floor = page.locator("#floorApp")
    expect(floor).to_be_visible()
    floor.get_by_role("button", name="Ведомость", exact=True).click()
    page.go_back()
    expect(floor).to_be_hidden()
    assert page.url == url
    page.go_forward()
    expect(floor).to_be_visible()
    expect(floor.get_by_role("button", name="Ведомость", exact=True)).to_have_attribute("aria-pressed", "true")
    page.reload()
    expect(floor).to_be_visible()
    expect(page.locator("#houseGuide")).to_be_hidden()

    page.locator("#fpBack").click()
    page.wait_for_function("!history.state?.houseSections?.length")
    page.locator("#drawBtn").click()
    page.locator('#drawMenu [data-tab="heat"]').click()
    page.locator('#sheetBody [data-floor]').click()
    expect(floor).to_be_visible()
    page.go_back()
    expect(floor).to_be_hidden()
    expect(page.locator("#sheet")).to_be_visible()
    page.keyboard.press("Escape")
    expect(page.locator("#sheet")).to_be_hidden()
    page.wait_for_function("!history.state?.houseSections?.length")
    page.locator("#estBtn").click()
    page.locator('#esApp [data-plan="sum"]').click()
    expect(page.locator("#plApp")).to_be_visible()
    page.go_back()
    expect(page.locator("#plApp")).to_be_hidden()
    expect(page.locator("#esApp")).to_be_visible()
    page.go_forward()
    expect(page.locator("#plApp")).to_be_visible()
    page.locator("#plBack").click()
    expect(page.locator("#esApp")).to_be_visible()
    page.wait_for_function("history.state?.houseSections?.join() === 'est'")
    page.locator("#esBack").click()
    page.wait_for_function("!history.state?.houseSections?.length")
    page.go_back()
    assert page.url == url + "README.md"

    page.goto(url)
    page.locator("#guideStages").click()
    expect(page.locator("#stPlay")).to_have_attribute("aria-pressed", "true")
    step = page.locator("#pieTxt").inner_text()
    expect(page.locator("#pieTxt")).not_to_have_text(step, timeout=10000)
    page.reload()
    page.locator("#guideWalk").click()
    expect(page.locator("#walkUI")).to_be_visible()
    page.locator("#wkExit").click()
    expect(page.locator("#walkUI")).to_be_hidden()
    assert not errors, errors
    context.close()


def check_fallback(browser, url):
    page = browser.new_page()
    page.goto(url)
    page.locator(".nogl-grid").get_by_text("Тёплый пол", exact=True).click()
    page.go_back()
    expect(page.locator("#floorApp")).to_be_hidden()
    expect(page.locator(".nogl-grid")).to_be_visible()
    page.go_forward()
    expect(page.locator("#floorApp")).to_be_visible()


if __name__ == "__main__":
    repo = Path(__file__).resolve().parents[1]
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(repo))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}/"
        with sync_playwright() as pw:
            browser = pw.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
            for mobile in [True, False]:
                check_viewer(browser, url, mobile)
            browser.close()
            browser = pw.chromium.launch(args=["--disable-webgl"])
            check_fallback(browser, url)
            browser.close()
        server.shutdown()
    print("Navigation OK on phone and desktop layouts, including the WebGL fallback")
