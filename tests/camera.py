"""Run from the repository root. Optionally supply a Y4M clip of one face."""
import shutil
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

args = ["--use-fake-device-for-media-stream"]
if len(sys.argv) > 1:
    args.append(f"--use-file-for-fake-video-capture={Path(sys.argv[1]).resolve()}")

with ThreadingHTTPServer(("127.0.0.1", 0), SimpleHTTPRequestHandler) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"), args=args)
    page = browser.new_page(permissions=["camera"])
    errors = []
    page.on("pageerror", lambda error: errors.append(error))
    page.goto(f"http://127.0.0.1:{server.server_port}")
    camera = page.locator("#camera")
    count = page.locator("#count")
    expect(count).to_have_text("468 LANDMARKS")
    page.click("#pause")
    page.click("#reset")
    expect(page.locator("#status")).to_have_text("Demo paused")
    page.click("#pause")
    expect(page.locator("#time")).to_have_text("00:00:11")
    camera.click()
    expect(camera).to_have_text("Stop camera", timeout=20000)
    expect(count).to_have_text("478 LANDMARKS" if len(sys.argv) > 1 else "0 LANDMARKS")
    expect(page.locator("article")).to_be_hidden()
    page.evaluate("window.capture = document.querySelector('video').srcObject")
    assert page.evaluate("capture.getAudioTracks().length === 0")
    camera.click()
    assert page.evaluate("capture.getTracks().every(t => t.readyState === 'ended')")
    expect(count).to_have_text("468 LANDMARKS")
    expect(page.locator("article")).to_be_visible()
    page.set_viewport_size({"width":375,"height":800})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.evaluate("""() => { navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException('Blocked', 'NotAllowedError')
    } }""")
    camera.click()
    expect(page.locator("#error")).to_contain_text("permission denied")
    expect(count).to_have_text("468 LANDMARKS")
    assert not errors, errors
    browser.close()
    server.shutdown()
    print("Camera and demo checks passed")
