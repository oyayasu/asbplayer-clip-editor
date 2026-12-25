"""Exercise the packaged extension in a disposable Chromium or Firefox profile."""
import json
import os
import subprocess
import time
import sys
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(sys.argv[1]).resolve()
data=json.loads(Path(__file__).with_name('fixtures').joinpath('question.json').read_text())
sentence=data['sentence']
def eventually(read, expected, seconds=10):
    deadline = time.monotonic() + seconds
    while True:
        actual = read()
        if actual == expected:
            return
        if time.monotonic() >= deadline:
            raise AssertionError(f"Expected {expected!r}, last observed {actual!r}")
        time.sleep(.1)


def firefox_options():
    # Playwright does not attach to Gecko's privileged extension document.
    # Marionette controls that tab; Playwright still drives the real content/editor frames.
    from marionette_driver.marionette import Marionette
    module = next((root.parents[2]/'node_modules/.pnpm').glob('web-ext@*/node_modules/web-ext/lib/firefox/remote.js'))
    addon_id = json.loads((root/'manifest.json').read_text())['browser_specific_settings']['gecko']['id']
    script = f"""
        import {{connectWithMaxRetries}} from {json.dumps(module.resolve().as_uri())};
        const client = await connectWithMaxRetries({{port:6139}});
        try {{
            await client.installTemporaryAddon(process.argv[1]);
            const addon = await client.getInstalledAddon(process.argv[2]);
            console.log(addon.manifestURL);
        }} finally {{ client.disconnect(); }}
    """
    lines = subprocess.check_output(['node','--input-type=module','-e',script,str(root),addon_id],text=True).splitlines()
    manifest_url = next(line for line in lines if line.startswith('moz-extension://'))
    driver = Marionette()
    driver.start_session()
    url = manifest_url.rsplit('/',1)[0]+'/options.html'
    driver.navigate(url)
    assert driver.get_url() == url

    def evaluate(expression, arg):
        result = driver.execute_async_script(
            'const done=arguments[1]; Promise.resolve(('+expression+')(arguments[0])).then('
            'value=>done({value}),error=>done({error:String(error)}))',script_args=[arg],sandbox=None)
        if 'error' in result:
            raise AssertionError(result['error'])
        return result.get('value')
    return evaluate


with sync_playwright() as pw, tempfile.TemporaryDirectory() as profile:
    if 'firefox' in root.name:
        ctx=pw.firefox.launch_persistent_context(profile,has_touch=True,headless=True,args=['--marionette','-start-debugger-server','6139'],
            firefox_user_prefs={'devtools.debugger.remote-enabled':True,'devtools.debugger.prompt-connection':False,
            'xpinstall.signatures.required':False})
        evaluate=firefox_options()
    else:
        ctx = pw.chromium.launch_persistent_context(profile,has_touch=True,channel='chromium',executable_path=os.getenv('JP_CHROMIUM_EXECUTABLE'),headless=not bool(os.getenv('JP_HEADFUL')),ignore_default_args=['--disable-extensions'],
            args=['--disable-extensions-except='+str(root),'--load-extension='+str(root)])
        worker=ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
        base=worker.url.rsplit('/',1)[0]
        ext=ctx.new_page()
        ext.goto(base+'/options.html',wait_until='domcontentloaded')
        evaluate=ext.evaluate
    def service(message):
        return evaluate('(m)=>(globalThis.browser??chrome).runtime.sendMessage({...m,action:"ASB_JAPANESE"})', message)
    assert service({'op':'prefs'})['prefs']['study']=='English'
    ctx.set_offline(True)
    tokens=service({'op':'read','texts':['食べる',sentence]})['tokens']
    assert tokens[0]==[{'text':'食べる','reading':'たべる'}]
    assert ''.join(t['text'] for t in tokens[1])==sentence
    ctx.set_offline(False)
    page=ctx.new_page()
    page.on('pageerror',lambda e:print('Frame error:',str(e)[:600],flush=True))
    page.on('console',lambda m:print('Browser:',m.text[:500],flush=True) if m.type in ('error','warning') else None)
    page.route('https://example.org/**',lambda r:r.fulfill(content_type='text/html',body='<html><body>Japanese study fixture</body></html>'))
    page.goto('https://example.org/')
    msg = {'sender':'asbplayer-extension-to-video','message':{'command':'show-anki-ui','subtitleFileName':'sample.srt','word':'','text':sentence,
        'subtitle':{'text':sentence,'start':10,'end':2000,'originalStart':10,'originalEnd':2000,'track':0},'surroundingSubtitles':[]}}
    msg['message']['surroundingSubtitles']=[msg['message']['subtitle'],
        {**msg['message']['subtitle'],'text':'明日は晴れる。','start':2100,'end':2700,'originalStart':2100,'originalEnd':2700}]
    msg['message'].update({
        'image':{'extension':'webm','base64':Path(__file__).with_name('fixture.webm.b64').read_text().strip()},
        'audio':{'extension':'mp3','paddingStart':0,'paddingEnd':0,'start':10,'end':210,
                 'base64':''.join(Path(__file__).with_name('fixture.mp3.b64').read_text().split())}
    })
    def open_editor():
        page.bring_to_front()
        page.wait_for_function('!document.hidden',polling=150,timeout=5000)
        for attempt in range(10):
            evaluate("""async (m)=>{const [t]=await (globalThis.browser??chrome).tabs.query({url:'https://example.org/*'});
                try{await (globalThis.browser??chrome).tabs.sendMessage(t.id,m);}catch{}}""",msg)
            page.wait_for_timeout(700)
            if page.locator('iframe.asbplayer-ui-frame').count(): break
        for attempt in range(40):
            frame=next((f for f in page.frames if f!=page.main_frame and f.get_by_label('Study language').count()),None)
            if frame: break
            page.wait_for_timeout(250)
        if frame is None:
            print([(f.url,f.title(),f.locator('body').inner_text()[:400]) for f in page.frames],flush=True)
            raise AssertionError('Japanese editor did not mount')
        return frame
    frame=open_editor()
    expect(frame.get_by_role('button',name='Video',exact=True)).to_be_disabled()
    study=frame.get_by_label('Study language')
    expect(study).to_be_enabled(timeout=20000)
    study.select_option('Japanese')
    expect(frame.locator('ruby rt').first).to_be_visible(timeout=20000)
    expect(frame.get_by_role('button',name='Copy prompt')).to_be_enabled()
    # A new installation may finish opening its settings after the editor mounts.
    # Interaction with the host editor needs a real foreground rendering frame.
    page.bring_to_front()
    frame.wait_for_function('!document.hidden',polling=150,timeout=5000)
    reference=frame.locator('summary').filter(has_text='Reference subtitles')
    reference.click()
    expect(reference.locator('..').locator('button ruby rt').first).to_be_visible()
    reference.click()
    focus=frame.get_by_label('Focus (optional)',exact=True)
    focus.fill('聞く')
    focus.press('Tab')
    edit_focus=frame.get_by_role('button',name='Edit focus 1')
    expect(edit_focus.locator('ruby rt')).to_have_text('き')
    edit_focus.click()
    frame.get_by_label('Focus (optional)',exact=True).fill('')
    if os.getenv('JP_PREVIEWS'):
        folder=Path(os.environ['JP_PREVIEWS'])
        folder.mkdir(parents=True,exist_ok=True)
        frame.get_by_role('button',name='Edit sentence').scroll_into_view_if_needed()
        page.screenshot(path=folder/'editor-before-ai.png')
    # Real clipboard paths in the packaged Chromium editor, under an explicit permission grant.
    page.bring_to_front()
    ctx.grant_permissions(['clipboard-read','clipboard-write'],origin='https://example.org')
    frame.get_by_role('button',name='Copy prompt').click()
    expect(frame.get_by_text('Prompt copied.',exact=True)).to_be_visible(timeout=5000)
    page.wait_for_function("async()=> (await navigator.clipboard.readText()).includes('Quoted DATA:')")
    if os.getenv('JP_PREVIEWS'):
        page.screenshot(path=folder/'editor-manual.png')
    paste=frame.get_by_role('button',name='Paste JSON',exact=True)
    def clipboard_import(value):
        page.evaluate('s=>navigator.clipboard.writeText(s)',value)
        paste.click()
    clipboard_import('{"schema":"ja-2",')
    expect(frame.get_by_role('alert').filter(has_text='Paste one complete response')).to_be_visible()
    expect(frame.get_by_role('button',name='Export',exact=True)).to_be_disabled()
    broken_spelling={**data,'examples':[{'ja':'高たかいなあ。','reading':'高こう[たか]いなあ。','translation':'Que alto.'}]}
    clipboard_import(json.dumps(broken_spelling,ensure_ascii=False))
    expect(frame.get_by_role('alert').filter(has_text='examples[0].ja')).to_be_visible()
    expect(frame.get_by_role('button',name='Export',exact=True)).to_be_disabled()
    clipboard_import(json.dumps({**data,'production':{}},ensure_ascii=False))
    expect(frame.get_by_role('button',name='Export',exact=True)).to_be_disabled()
    frame.get_by_role('button',name='Import comprehension only').click()
    expect(frame.get_by_label('Include production card')).not_to_be_checked()
    expect(frame.get_by_role('button',name='Export',exact=True)).to_be_enabled()
    raw_response=json.dumps(data,ensure_ascii=False,indent=2).replace(chr(10),chr(92)+chr(10)+'&#x20;')
    clipboard_import(chr(96)*3+'json'+chr(10)+raw_response+chr(10)+chr(96)*3)
    expect(frame.get_by_role('textbox',name='Translation',exact=True)).to_have_value(data['translation'])
    toggle=frame.get_by_label('Include production card')
    expect(toggle).to_be_checked()
    card=frame.frame_locator('iframe[title="Japanese card preview"]')
    expect(card.locator('.translation')).to_have_count(0)
    expect(card.locator('audio[controls]')).to_have_count(1)
    expect(card.locator('.image video')).to_have_count(1)
    frame.get_by_role('button',name='Show back').click()
    expect(card.locator('.chunk')).to_have_count(5)
    for title in ['Aprender a estrutura','Aprofundamento e nuances']:
        panel=card.locator('summary').filter(has_text=title).locator('..')
        assert panel.get_attribute('open') is None
        card.locator('summary').filter(has_text=title).press('Enter')
    card.locator('summary').filter(has_text='Demonstrativos').press('Enter')
    expect(card.get_by_text('あんなこと',exact=True)).to_be_visible()
    frame.wait_for_function("""() => {
        const preview=document.querySelector('iframe[title="Japanese card preview"]');
        const root=preview?.contentDocument?.documentElement;
        return root && root.scrollHeight <= preview.clientHeight + 1;
    }""")
    editor_background=frame.get_by_role('dialog').evaluate('node=>getComputedStyle(node).backgroundColor')
    if editor_background=='rgb(48, 48, 48)':
        expect(card.locator('body')).to_have_css('background-color','rgb(34, 34, 34)')
    if os.getenv('JP_PREVIEWS'):
        card.locator('.translation').evaluate("node=>node.scrollIntoView({block:'start'})")
        page.screenshot(path=folder/'editor-card.png')
    frame.get_by_label('Card preview').select_option('1')
    frame.get_by_role('button',name='Show front').click()
    expect(card.locator('.cue')).to_have_text(data['production']['cue'])
    expect(card.locator('[lang=ja]').filter(has_text=data['production']['answer']['ja'])).to_have_count(0)
    def check_face(name, dark=False):
        doc=frame.locator('iframe[title="Japanese card preview"]').evaluate(
            'frame => "<!doctype html>" + frame.contentDocument.documentElement.outerHTML')
        review=ctx.new_page()
        review.set_viewport_size({'width':320,'height':640})
        review.emulate_media(color_scheme='dark' if dark else 'light')
        review.set_content(doc)
        assert review.evaluate('document.documentElement.scrollWidth <= innerWidth'), name
        if name=='comprehension-front':
            expect(review.locator('ruby rt').first).to_be_hidden()
            review.locator('summary').first.press('Enter')
            expect(review.locator('ruby rt').first).to_be_visible()
            review.locator('summary').first.press('Enter')
        if name=='production-back':
            expect(review.get_by_text(data['production']['answer']['ja'],exact=True).first).to_be_visible()
        if os.getenv('JP_PREVIEWS'):
            folder=Path(os.environ['JP_PREVIEWS'])
            folder.mkdir(parents=True,exist_ok=True)
            review.screenshot(path=folder/(name+'.png'),full_page=True)
        review.close()
        page.bring_to_front()
        page.wait_for_function("!document.hidden",polling=150,timeout=5000)

    expect(card.locator('audio, img, video')).to_have_count(0)
    hint=card.locator('summary').filter(has_text='Pista')
    # Scroll both the dialog and the nested review surface before dispatching a physical tap.
    hint.scroll_into_view_if_needed()
    expect(hint).to_be_in_viewport()
    page.bring_to_front()
    hint.tap()
    expect(card.get_by_text(data['production']['target'],exact=True)).to_be_visible()
    hint.tap()
    expect(card.get_by_text(data['production']['target'],exact=True)).to_be_hidden()
    check_face('production-front')
    frame.get_by_role('button',name='Show back').click()
    expect(card.locator('.register').first).to_be_visible()
    check_face('production-back', dark=True)
    frame.get_by_label('Card preview').select_option('0')
    expect(card.locator('.chunk')).to_have_count(5)
    check_face('comprehension-back', dark=True)
    frame.get_by_role('button',name='Show front').click()
    expect(card.locator('.chunk')).to_have_count(0)
    check_face('comprehension-front')
    if os.getenv('JP_LIVE_ANKI_PROFILE'):
        from live_anki import verify_export
        verify_export(frame,open_editor,msg,data,os.environ['JP_LIVE_ANKI_PROFILE'])
        msg['message']['subtitleFileName']='automatic-capture.srt'
        frame=open_editor()
        frame.get_by_label('Study language').select_option('Japanese')
        frame.locator('summary').filter(has_text='Review or correct JSON').click()
        frame.get_by_label('Japanese JSON',exact=True).fill(json.dumps(data,ensure_ascii=False))
        frame.get_by_role('button',name='Apply JSON',exact=True).click()
        study=frame.get_by_label('Study language')
        toggle=frame.get_by_label('Include production card')
    from next_browser import automatic_flow,scene_flow
    previews=Path(os.environ['JP_PREVIEWS']) if os.getenv('JP_PREVIEWS') else None
    captured=automatic_flow(ctx,page,frame,previews)
    if os.getenv('JP_LIVE_ANKI_PROFILE'):
        from live_anki import verify_aligned
        verify_aligned(frame,captured)
        frame=open_editor()
        raw=frame.get_by_label('Japanese JSON',exact=True)
        if not raw.is_visible():frame.locator('summary').filter(has_text='Review or correct JSON').click()
        raw.fill(json.dumps(data,ensure_ascii=False))
        frame.get_by_role('button',name='Apply JSON',exact=True).click()
        study=frame.get_by_label('Study language')
        toggle=frame.get_by_label('Include production card')
    toggle.uncheck()
    expect(frame.get_by_label('Card preview').locator('option')).to_have_count(1)
    frame.get_by_label('Definition language').select_option('en-US')
    expect(frame.get_by_role('textbox',name='Translation',exact=True)).to_have_value('')
    def persisted():
        prefs=service({'op':'prefs'})['prefs']
        return prefs['study'],prefs.get('definition')
    eventually(persisted, ('Japanese','en-US'))
    study.select_option('English')
    eventually(persisted, ('English','en-US'))
    study.select_option('Japanese')
    expect(frame.get_by_label('Definition language')).to_have_value('en-US')
    eventually(persisted, ('Japanese','en-US'))
    print('PASS installed extension: offline readings, whole sentence, two previews, default production, toggle, identity change.')
    # A synthetic video exercises the real video binding and subtitle overlay.
    from base64 import b64decode
    video_file=Path(profile)/'fixture.webm'
    video_file.write_bytes(b64decode(Path(__file__).with_name('fixture.webm.b64').read_bytes()))
    video_page=ctx.new_page()
    # A flat 200 response can expose a zero-length seekable range in Chromium.
    # Serve the fixture like a seekable video, including single byte-range requests.
    def video_route(route):
        if not route.request.url.endswith('.webm'):
            return route.fulfill(content_type='text/html',
                body='<html><body><video width="640" height="360" autoplay muted playsinline loop src="/fixture.webm"></video></body></html>')
        body = video_file.read_bytes()
        headers = {'Accept-Ranges': 'bytes'}
        requested = route.request.headers.get('range', '')
        if not requested:
            return route.fulfill(body=body, content_type='video/webm', headers=headers)
        start, end = requested.removeprefix('bytes=').split('-')
        first = int(start) if start else max(0, len(body) - int(end))
        last = min(int(end), len(body) - 1) if start and end else len(body) - 1
        if first > last:
            return route.fulfill(status=416, headers={'Content-Range': f'bytes */{len(body)}'})
        headers['Content-Range'] = f'bytes {first}-{last}/{len(body)}'
        return route.fulfill(status=206, body=body[first:last+1], content_type='video/webm', headers=headers)
    video_page.route('https://example.net/**', video_route)
    video_page.goto('https://example.net/')
    prefs=service({'op':'prefs'})['prefs']
    service({'op':'save','prefs':{**prefs,'mode':'full','size':65}})
    subtitle={'text':'食べる','start':0,'end':10000,'originalStart':0,'originalEnd':10000,'track':0}
    def video_command(command):
        return evaluate("""async (message)=>{const [t]=await (globalThis.browser??chrome).tabs.query({url:'https://example.net/*'});
            try{return await (globalThis.browser??chrome).tabs.sendMessage(t.id,{sender:'asbplayer-extension-to-video',src:'https://example.net/fixture.webm',message})}catch{return null}}""",command)
    for attempt in range(30):
        if video_command({'command':'request-subtitles'}) is not None: break
        video_page.wait_for_timeout(250)
    video_command({'command':'subtitles','value':[subtitle],'names':['fixture.srt']})
    expect(video_page.locator('ruby rt').filter(has_text='たべる').first).to_be_visible(timeout=20000)
    assert video_command({'command':'request-subtitles'})['subtitles'][0]['text']=='食べる'
    side=ctx.new_page()
    # The real browser side panel remains visible beside an active video. This
    # harness loads its extension document as a tab, so emulate visibility only
    # for that stand-in. Provider tabs retain their native visibility.
    if root.name=='chrome-mv3':
        side_session=ctx.new_cdp_session(side)
        side_session.send('Emulation.setFocusEmulationEnabled',{'enabled':True})
    side.goto(base+'/sidepanel.html',wait_until='domcontentloaded')
    video_page.bring_to_front()
    row=side.locator('.asb-subtitles ruby rt').filter(has_text='たべる').first
    expect(row).to_be_attached(timeout=30000)
    service({'op':'save','prefs':{**prefs,'mode':'off'}})
    expect(row).to_have_count(0)
    expect(side.locator('.asb-subtitles').filter(has_text='食べる').first).to_be_attached()
    service({'op':'save','prefs':{**prefs,'mode':'full','size':65,'color':'#bb3366'}})
    expect(row).to_have_css('color','rgb(187, 51, 102)')
    side.close()
    print('PASS packaged side panel follows raw subtitle, full-word/off and custom color.',flush=True)
    print('PASS real video playback overlay and unmodified raw cue.')
    from structural_browser import structural_flow
    structural_flow(ctx,base,video_page,video_command,msg,previews)
    if 'firefox' not in root.name or os.getenv('JP_LIVE_STREMIO'):scene_flow(ctx,evaluate,profile,msg)
    if os.getenv('JP_LIVE_ANKI_PROFILE'):scene_flow(ctx,evaluate,profile,msg,english=True)
    if os.getenv('JP_LIVE_STREMIO'):
        for mode in ('direct','deployed'):
            scene_flow(ctx,evaluate,profile,msg,site=mode)
    if os.getenv("JP_HEADFUL") and root.name == "chrome-mv3":
        from youtube_browser import youtube_mining
        youtube_mining(ctx,base,evaluate,service,previews)
    ctx.close()
