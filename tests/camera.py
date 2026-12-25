"""Run from the repository root. Optional arguments: face.y4m and a 6-second face video with a 220 Hz tone."""
import csv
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
    def export_rows(source):
        with page.expect_download() as event:
            page.click("#export")
        with event.value.path().open(newline="") as file:
            rows = list(csv.DictReader(file))
        assert rows[-1]["source"] == source
        assert float(rows[-1]["seconds"]) - float(rows[0]["seconds"]) <= 10.001
        return rows

    camera = page.locator("#camera")
    count = page.locator("#count")
    expect(count).to_have_text("468 LANDMARKS")
    for width in (320, 375, 768):
        page.set_viewport_size({"width": width, "height": 800})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        for button in page.locator("button:visible").all():
            assert button.bounding_box()["height"] >= 44
    page.set_viewport_size({"width": 1280, "height": 800})
    expect(page.get_by_role("img", name="Face landmark mesh")).to_be_visible()
    page.locator("#pause").focus()
    page.keyboard.press("Space")
    expect(page.locator("#status")).to_have_text("Demo paused")
    assert len(export_rows("demo")) == 101
    page.click("#reset")
    expect(page.locator("#status")).to_have_text("Demo paused")
    page.click("#pause")
    expect(page.locator("#time")).to_have_text("00:00:11")
    mic = page.locator("#mic")
    page.evaluate("""() => {
        const get = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia = async constraints => {
            if (!constraints.audio) return get(constraints);
            if (constraints.video) throw Error("Unexpected camera request");
            const ctx = window.tone = new AudioContext();
            const osc = ctx.createOscillator();
            osc.frequency.value = 220;
            const out = ctx.createMediaStreamDestination();
            osc.connect(out);
            osc.start();
            return window.sound = out.stream;
        };
    }""")
    mic.click()
    expect(page.locator("#pitch")).to_have_text("220 Hz")
    assert export_rows("microphone")[-1]["brow_pct"] == ""
    assert 0.69 < float(page.inner_text("#level")) < 0.72
    expect(page.locator("#scene")).to_be_hidden()
    camera.click()
    expect(camera).to_have_text("Stop camera", timeout=20000)
    expect(count).to_have_text("478 LANDMARKS" if len(sys.argv) > 1 else "0 LANDMARKS")
    expect(page.locator("article")).to_be_visible()
    page.evaluate("window.capture = document.querySelector('video').srcObject")
    assert export_rows("camera+mic")[-1]["pitch_hz"] == "220"
    assert page.evaluate("capture.getAudioTracks().length === 0")
    expect(page.locator("#pitch")).to_have_text("220 Hz")
    mic.click()
    assert page.evaluate("sound.getTracks()[0].readyState === 'ended'")
    assert page.evaluate("capture.active")
    expect(page.locator("article")).to_be_hidden()
    page.evaluate("tone.close()")
    mic.click()
    expect(page.locator("#pitch")).to_have_text("220 Hz")
    camera.click()
    assert page.evaluate("capture.getTracks().every(t => t.readyState === 'ended')")
    assert page.evaluate("sound.active")
    page.evaluate("window.dispatchEvent(new Event('pagehide'))")
    assert page.evaluate("!sound.active")
    page.evaluate("tone.close()")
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
    mic.click()
    expect(page.locator("#mic-error")).to_contain_text("permission denied")
    page.evaluate("""() => {
        navigator.mediaDevices.getUserMedia = () => new Promise(resolve => {
            window.finish = () => {
                window.late = document.createElement('canvas').captureStream();
                resolve(late);
            };
        });
    }""")
    mic.click()
    page.wait_for_function("!!window.finish")
    mic.click()
    page.evaluate("finish()")
    page.wait_for_function("!late.active")
    expect(page.locator("#audio-panel")).to_be_hidden()
    if len(sys.argv) > 2:
        upload = page.locator("#file")
        upload.set_input_files(sys.argv[2])
        expect(page.locator("#mode")).to_have_text("Local video", timeout=20000)
        expect(count).to_have_text("478 LANDMARKS")
        expect(page.locator("#metrics strong").first).to_have_text("220 Hz")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert export_rows("video")[-1]["pitch_hz"] == "220"
        page.click("#mute")
        expect(page.locator("#mute")).to_have_text("Unmute")
        page.click("#play")
        expect(page.locator("#play")).to_have_text("Play")
        page.locator("#seek").fill("4")
        expect(page.locator("#time")).to_have_text("00:00:04")
        page.click("#play")
        expect(page.locator("#play")).to_have_text("Replay", timeout=10000)
        page.click("#play")
        expect(page.locator("#play")).to_have_text("Pause")
        page.click("#reset")
        expect(count).to_have_text("468 LANDMARKS")
        expect(mic).to_be_enabled()
        upload.set_input_files({"name":"bad.webm","mimeType":"video/webm","buffer":b"invalid"})
        expect(page.locator("#error")).to_contain_text("Cannot play")
        expect(count).to_have_text("468 LANDMARKS")
    page.emulate_media(reduced_motion="reduce")
    page.reload()
    expect(page.locator("#status")).to_have_text("Demo paused")
    assert not errors, errors
    browser.close()
    server.shutdown()
    print("Camera, microphone and demo checks passed")
