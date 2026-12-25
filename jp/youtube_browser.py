"""Mine a regular subtitle from the installed sidebar on an isolated watch page."""
import base64
import json
import subprocess
from pathlib import Path

from playwright.sync_api import expect


def youtube_mining(ctx, base, evaluate, service, previews):
    # All requests from this page stay local. Use a real media element, Chrome
    # tab capture and a policy inherited by the about:blank editor on this host.
    folder = Path(__file__).parent
    sample = json.loads((folder / 'fixtures/question.json').read_text())
    scene = base64.b64decode((folder / 'scene.webm.b64').read_bytes())
    sentence = sample['sentence']
    plain = ('1\n00:00:00,000 --> 00:00:00,250\n昨日\n\n'
             '2\n00:00:00,300 --> 00:00:01,700\n' + sentence + '\n\n'
             '3\n00:00:01,750 --> 00:00:02,700\n明日は晴れる。\n')
    ass = ('[Script Info]\nScriptType: v4.00+\n[Events]\n'
           'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n' +
           ''.join('Dialogue: 0,0:00:00.30,0:00:01.70,Default,,0,0,0,,' + text + '\n'
                   for text in ['今日の', 'de hoje,', 'お弁当', 'a marmita']))

    def serve(route):
        if route.request.url.endswith('/scene.webm'):
            req = route.request.headers.get('range', 'bytes=0-')
            start, end = req.removeprefix('bytes=').split('-')
            a, b = int(start or 0), min(int(end or len(scene)-1), len(scene)-1)
            return route.fulfill(status=206, content_type='video/webm', body=scene[a:b+1], headers={
                'Accept-Ranges':'bytes', 'Content-Range':f'bytes {a}-{b}/{len(scene)}'})
        if route.request.resource_type == 'document':
            return route.fulfill(content_type='text/html',
                headers={'Content-Security-Policy':"require-trusted-types-for 'script'"},
                body='<!doctype html><title>ASB local mining test</title><body style="background:#303030"><div id="movie_player"></div></body>')
        route.abort()

    original = service({'op':'prefs'})['prefs']
    service({'op':'save', 'prefs':{**original, 'study':'Japanese', 'definition':'pt-BR', 'mode':'kanji'}})
    page = ctx.new_page()
    page.set_default_timeout(14000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:200]))
    page.on('console', lambda m: print('Watch page:', m.text[:200], flush=True) if m.type == 'error' else None)
    page.route('https://www.youtube.com/**', serve)
    page.goto('https://www.youtube.com/watch?v=ASBfixture0')
    page.bring_to_front()
    # Invoke the installed extension normally before mounting the player.
    # The shortcut grants activeTab for recording without selecting a track.
    assert page.evaluate("document.hasFocus()")
    subprocess.run(['xdotool','key','--clearmodifiers','ctrl+shift+f'], check=True)
    page.wait_for_timeout(450)
    page.evaluate("""() => {
        const v = document.createElement('video');
        v.width=800; v.height=450; v.controls=true; v.loop=true; v.muted=true;
        document.getElementById('movie_player').appendChild(v);
        v.src='/scene.webm';
        return v.play();
    }""")
    player = page.locator('video').first
    zone = page.locator('.asbplayer-drag-zone-initial').first
    expect(zone).to_be_attached()
    page.mouse.click(850, 500)
    player.evaluate('v=>{v.pause();v.muted=false;v.currentTime=0.5}')
    side = ctx.new_page()
    ctx.new_cdp_session(side).send('Emulation.setFocusEmulationEnabled',{'enabled':True})
    side.goto(base+'/sidepanel.html',wait_until='domcontentloaded')
    page.bring_to_front()

    def mine(filename, text, expected):
        # Use the normal file drop handler and the same plus button as the user.
        zone.evaluate("""(node,[name,text])=>{
            const dt = new DataTransfer();
            dt.items.add(new File([text],name,{type:'text/plain'}));
            node.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));
        }""", [filename,text])
        row = side.locator('tr').filter(has=side.locator('.asb-subtitles').filter(has_text=expected)).first
        button = row.locator('button').first
        expect(button).to_be_enabled(timeout=25000)
        print('Mining sidebar file',filename, 'active tab', evaluate(
            "async()=>{const [tab]=await chrome.tabs.query({active:true,currentWindow:true});return tab?.url?.split('?')[0]}", None), flush=True)
        # The sidebar is a foreground-emulated extension document, keep the player tab selected.
        player.evaluate('v=>{v.pause();v.currentTime=0.15}')
        # Keep polling in the driver. wait_for_function retries via a string
        # eval in the page, which this test deliberately disallows.
        expect(player).to_have_js_property('seeking', False)
        button.evaluate('b=>b.click()')
        expect(player).to_have_js_property('paused', False,timeout=8000)
        expect(player).to_have_js_property('paused', True,timeout=10000)
        print('Recording paused at', player.evaluate('v=>v.currentTime'), 'errors', errors, flush=True)
        frame = page.frame_locator('iframe.asbplayer-ui-frame:not(.asbplayer-hide)').last
        expect(frame.get_by_label('Study language')).to_have_value('Japanese',timeout=15000)
        expect(frame.get_by_role('button',name='Edit sentence',exact=True)).to_be_visible()
        expect(frame.locator('div[lang=ja] ruby rt').first).to_be_visible()
        page.wait_for_timeout(1600)
        expect(frame.get_by_label('Focus (optional)',exact=True)).to_be_editable()
        assert player.evaluate('v=>v.paused')
        if previews:
            page.screenshot(path=previews/('mining-'+filename+'.png'))
        print('PASS ordinary',filename,'via sidebar, paused video and stable Japanese editor with furigana.',flush=True)
        return frame

    try:
        frame = mine('plain.srt', plain, 'どうして')
        frame.get_by_role('button',name='Edit sentence',exact=True).click()
        # Confirm that the captured sentence is the raw Japanese source.
        expect(frame.get_by_label('Sentence', exact=True).first).to_have_value(sentence)
        frame.get_by_role('button',name='Done editing',exact=True).click()
        frame.locator('summary').filter(has_text='Review or correct JSON').click()
        frame.get_by_label('Japanese JSON',exact=True).fill(json.dumps(sample,ensure_ascii=False))
        frame.get_by_role('button',name='Apply JSON',exact=True).click()
        card = frame.frame_locator('iframe[title="Japanese card preview"]')
        expect(card.locator('audio[src^="data:audio/"]')).to_have_count(1, timeout=20000)
        expect(card.locator('img[src^="data:image/"]')).to_have_count(1)
        frame.get_by_role('button',name='Show back').click()
        expect(card.locator('.translation').first).to_have_text(sample['translation'])
        print('PASS SRT capture contains audio, screenshot and working card preview.',flush=True)
        frame.get_by_label('Focus (optional)',exact=True).press('Escape')
        expect(page.locator('iframe.asbplayer-ui-frame:not(.asbplayer-hide)')).to_have_count(0)
        frame = mine('aligned.ass', ass, '今日')
        frame.get_by_label('Focus (optional)',exact=True).fill('今日')
        expect(frame.get_by_label('Focus (optional)',exact=True)).to_have_value('今日')
        assert not errors, errors
    except Exception:
        print('Watch page errors',errors,'frames',[(f.title(),f.locator('body').inner_text()[:180])
              for f in page.frames if not f.is_detached()],flush=True)
        raise
    finally:
        side.close()
        page.close()
        service({'op':'save','prefs':original})
