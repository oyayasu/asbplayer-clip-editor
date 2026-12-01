"""Exercise the compiled extension against deterministic Stremio and asbplayer pages.

Usage: python tests/stremio-browser.py chromium|firefox asbplayer
Requires Playwright with the corresponding browser installed, ffmpeg and the built extension.
"""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import json
import os
import socket
import subprocess
import sys
import time
import tempfile
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import expect, sync_playwright

ORIGIN = "https://web.stremio.com"
APP = "https://app.asbplayer.dev"
ROUTE = "#/player/stream/addon/meta/series/show/episode1"
HTML = """<!doctype html><meta charset=utf-8><h1 class="player-title">Fixture</h1>
<video controls autoplay muted loop src="/video.webm"></video><script>
window.server = 'http://127.0.0.1:PORT';
window.rows = ['a','b','bad'].map(id => ({id, lang:'eng',
    origin:id==='bad'?'Unavailable':'OpenSubtitles v3', url:server+'/'+id+'.srt'}));
window.core = {getState:async name => name==='player'
    ? {selected:{subtitlesPath:{id:location.hash.split('/').pop()},stream:{}},subtitles:rows}
    : name==='streaming_server' ? {baseUrl:server,selected:{transportUrl:server}} : {}};
document.addEventListener('asbplayer-synced-data', e => window.latest=e.detail);
</script>"""
SRT = "1\n00:00:01,250 --> 00:00:18,500\n"
VTT = "WEBVTT\n\n00:00:01.250 --> 00:00:18.500\n"


def launch(pw, engine, upstream, tmp):
    profile = str(tmp / "profile")
    output = upstream / "extension/.output"
    if engine == "chromium":
        build = output / "chrome-mv3"
        return pw.chromium.launch_persistent_context(
            profile, channel="chromium", executable_path=os.environ.get("CHROMIUM_BIN"),
            ignore_default_args=["--disable-extensions"],
            args=[f"--disable-extensions-except={build}", f"--load-extension={build}"],
        )
    assert engine == "firefox"
    build = output / "firefox-mv2"
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    context = pw.firefox.launch_persistent_context(
        profile, args=["-start-debugger-server", str(port)],
        firefox_user_prefs={"devtools.debugger.remote-enabled": True, "devtools.debugger.prompt-connection": False},
    )
    remote = (upstream / "extension/node_modules/web-ext/lib/firefox/remote.js").as_uri()
    subprocess.run(["node", "--input-type=module", "-e", f"""
        import {{connectWithMaxRetries}} from {json.dumps(remote)};
        const client = await connectWithMaxRetries({{port:{port}}});
        await client.installTemporaryAddon({json.dumps(str(build))});
        process.exit(0);
    """], check=True)
    return context


def exercise(context, tmp, engine):
    movie = tmp / "video.webm"
    subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", "color=s=640x360:r=2",
                    "-t", "20", "-c:v", "libvpx", "-b:v", "24k", str(movie)], check=True)
    requests = []

    class SubtitleServer(BaseHTTPRequestHandler):
        def do_GET(self):
            url = urlparse(self.path)
            name = urlparse(parse_qs(url.query).get("from", [self.path])[0]).path
            proxy = url.path == "/subtitles.vtt"
            requests.append((name, proxy))
            unavailable = name == "/bad.srt" or (proxy and name == "/rotated.srt")
            self.send_response(500 if unavailable else 200)
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Content-Type", "text/vtt" if proxy else "text/plain")
            self.end_headers()
            self.wfile.write(("Unavailable" if unavailable else (VTT if proxy else SRT) + name + "\n").encode())

        def log_message(self, *args):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), SubtitleServer)
    Thread(target=server.serve_forever, daemon=True).start()
    def serve(route):
        url = urlparse(route.request.url)
        if url.path == "/":
            host = ORIGIN if engine == "chromium" else f"http://127.0.0.1:{server.server_port}"
            return route.fulfill(body=HTML.replace("http://127.0.0.1:PORT", host), content_type="text/html;charset=utf-8")
        if url.path == "/video.webm":
            return route.fulfill(path=movie, content_type="video/webm")
        if engine == "chromium" and url.path.endswith((".srt", ".vtt")):
            # Keep the fixture same-origin; CI has no user-granted local network permission.
            from http.client import HTTPConnection
            conn = HTTPConnection("127.0.0.1", server.server_port)
            try:
                conn.request("GET", url.path + "?" + url.query)
                response = conn.getresponse()
                return route.fulfill(status=response.status, body=response.read(),
                                     content_type=response.getheader("Content-Type"))
            finally:
                conn.close()
        return route.fulfill(status=404, body="")

    context.route(ORIGIN + "/**", serve)
    context.route(APP + "/**", lambda r: r.fulfill(body="<!doctype html><title>Fixture</title>", content_type="text/html"))
    page = context.new_page()
    page.goto(ORIGIN + "/" + ROUTE)
    page.wait_for_function("window.latest?.subtitles?.length === 3")
    app = context.new_page()
    app.goto(APP)
    # Drive the normal app-to-extension bridge and read back the parsed playback timeline.
    app.evaluate("""() => {
        window.addEventListener('message',e=>{if(e.data.message?.command==='tabs')window.videos=e.data.message.tabs});
        const beat=()=>window.postMessage({sender:'asbplayerv2',message:{command:'heartbeat',id:'fixture',receivedTabs:[],videoPlayer:true}});
        beat(); window.beats=setInterval(beat,250);
        window.send=(command,id)=>window.postMessage({sender:'asbplayerv2',tabId:videos[0].id,src:videos[0].src,message:{command,messageId:id}});
        window.timeline=()=>new Promise(resolve=>{
            const id=crypto.randomUUID();
            const onMessage=e=>{if(e.data.sender==='asbplayer-extension-to-player' && e.data.message?.messageId===id){
                window.removeEventListener('message',onMessage);resolve(e.data.message.response.subtitles);
            }};
            window.addEventListener('message',onMessage);send('request-subtitles',id);
        });
    }""")
    app.wait_for_function("window.videos?.[0]?.subscribed")


    def open_picker():
        app.evaluate("send('load-subtitles')")
        dialog = page.frame_locator("iframe.asbplayer-ui-frame:visible").get_by_role("dialog")
        expect(dialog).to_be_visible()
        return dialog

    def choose(dialog, name):
        dialog.get_by_role("combobox").first.click()
        frame = page.frame_locator("iframe.asbplayer-ui-frame:visible")
        frame.get_by_role("option", name=name, exact=True).click()

    def confirm(dialog):
        dialog.get_by_role("button", name="OK", exact=True).last.click()

    def assert_cue(text):
        deadline = time.monotonic() + 10
        while time.monotonic() < deadline:
            cues = app.evaluate("timeline()")
            if cues and cues[0]["text"] == text:
                assert (cues[0]["start"], cues[0]["end"]) == (1250, 18500), cues
                return
            page.wait_for_timeout(100)
        raise AssertionError((text, cues, requests, [f.locator("body").inner_text()[:600] for f in page.frames]))


    dialog = open_picker()
    second = "eng — OpenSubtitles v3 2"
    choose(dialog, second)
    confirm(dialog)
    assert_cue("/b.srt")
    dialog = open_picker()
    field = dialog.get_by_role("combobox").first
    expect(field).to_have_text(second)
    page.evaluate("""() => {rows.reverse(); const b=rows.find(t=>t.id==='b');
        b.origin='Renamed'; b.url=server+'/rotated.srt?signature=new';
        rows.push({id:'late',lang:'eng',origin:'Late addon',url:server+'/late.srt'})}""")
    expect(field).to_have_text("eng — Renamed")
    confirm(dialog)
    assert_cue("/rotated.srt")
    assert requests[-2:] == [("/rotated.srt", True), ("/rotated.srt", False)], requests

    dialog = open_picker()
    choose(dialog, "eng — Unavailable")
    confirm(dialog)
    expect(dialog.get_by_text("HTTP 500", exact=False)).to_have_count(1)
    expect(dialog.get_by_text("HTTP 500", exact=False)).to_contain_text("Subtitle Track 1")
    assert requests[-2:] == [("/bad.srt", True), ("/bad.srt", False)], requests
    assert_cue("/rotated.srt")
    dialog.get_by_role("button").first.click()  # close the picker without confirming
    dialog = open_picker()
    expect(dialog.get_by_role("combobox").first).to_have_text("eng — Renamed")

    dialog.get_by_role("combobox").first.click()
    frame = page.frame_locator("iframe.asbplayer-ui-frame:visible")
    with page.expect_file_chooser() as chooser:
        frame.get_by_role("option", name="Open Files", exact=True).click()
    chooser.value.set_files({"name": "local.srt", "mimeType": "text/plain", "buffer": (SRT+"manual\n").encode()})
    expect(dialog.get_by_role("combobox").first).to_have_text("local.srt")
    page.evaluate("rows[0].origin='Another refresh'")
    page.wait_for_function("latest.subtitles.some(t => t.label.includes('Another refresh'))")
    expect(dialog.get_by_role("combobox").first).to_have_text("local.srt")
    confirm(dialog)
    assert_cue("manual")
    dialog = open_picker()
    expect(dialog.get_by_role("combobox").first).to_have_text("local.srt")
    confirm(dialog)
    expect(dialog).to_be_hidden()
    assert_cue("manual")

    old_ids = page.evaluate("latest.subtitles.map(t=>t.id)")
    page.evaluate("""() => {location.hash=location.hash.replace('episode1','episode2');
        document.querySelector('video').src='/video.webm?episode2';}""")
    page.wait_for_function("latest.stremioRoute.endsWith('episode2') && latest.subtitles?.length")
    assert set(old_ids).isdisjoint(page.evaluate("latest.subtitles.map(t=>t.id)"))
    app.wait_for_function("window.videos?.some(tab => tab.subscribed && tab.src.includes('episode2'))")
    assert app.evaluate("timeline()") == []
    dialog = open_picker()
    expect(dialog.get_by_role("combobox").first).to_have_text("Empty")
    dialog.get_by_role("combobox").first.click()
    expect(frame.get_by_role("option", name="local.srt")).to_have_count(0)
    server.shutdown()
    server.server_close()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as directory, sync_playwright() as playwright:
        tmp = Path(directory)
        context = launch(playwright, sys.argv[1], Path(sys.argv[2]).resolve(), tmp)
        try:
            exercise(context, tmp, sys.argv[1])
            print("PASS: compiled extension picker, retrieval, playback timeline and navigation")
        finally:
            context.close()
