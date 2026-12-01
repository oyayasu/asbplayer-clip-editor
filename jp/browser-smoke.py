"""Run against a compiled unpacked Chromium extension with Playwright Chromium."""
import json
import sys
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(sys.argv[1]).resolve()
sentence = '昨日、映画を見ました。'
with sync_playwright() as pw, tempfile.TemporaryDirectory() as profile:
    ctx = pw.chromium.launch_persistent_context(profile, channel='chromium', headless=True,
        ignore_default_args=['--disable-extensions'],
        args=['--disable-extensions-except='+str(root), '--load-extension='+str(root)])
    worker = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    ext = ctx.new_page()
    ext.goto(worker.url.rsplit('/',1)[0]+'/popup-ui.html')
    def service(message):
        return ext.evaluate('(m)=>chrome.runtime.sendMessage({...m,action:"ASB_JAPANESE"})', message)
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
    msg = {'sender':'asbplayer-extension-to-video','message':{'command':'show-anki-ui','subtitleFileName':'sample.srt','word':'映画','text':sentence,
        'subtitle':{'text':sentence,'start':10,'end':2000,'originalStart':10,'originalEnd':2000,'track':0},'surroundingSubtitles':[]}}
    msg['message']['surroundingSubtitles']=[msg['message']['subtitle']]
    for attempt in range(10):
        worker.evaluate("""async (m)=>{const [t]=await chrome.tabs.query({url:'https://example.org/*'});
            try{await chrome.tabs.sendMessage(t.id,m);}catch{}}""",msg)
        page.wait_for_timeout(700)
        if page.locator('iframe.asbplayer-ui-frame').count(): break
    for attempt in range(40):
        frame=next((f for f in page.frames if f!=page.main_frame and f.get_by_label('Study language').count()),None)
        if frame: break
        page.wait_for_timeout(250)
    if frame is None:
        print([(f.url,f.title(),f.locator('body').inner_text()[:400]) for f in page.frames],flush=True)
        raise AssertionError('Japanese editor did not mount')
    study=frame.get_by_label('Study language')
    expect(study).to_be_enabled(timeout=20000)
    study.select_option('Japanese')
    expect(frame.locator('ruby rt').filter(has_text='えいが').first).to_be_visible(timeout=20000)
    frame.get_by_label('Definition language').select_option('en-US')
    frame.get_by_label('Study focus').select_option('grammar')
    data={'schema':'ja-1','focus':'grammar','sentence':sentence,'furigana':'昨日[きのう]、 映画[えいが]を 見[み]ました。','translation':'Yesterday I watched a movie.',
          'entries':[{'term':'映画','meaning':'movie','classification':'noun','furigana':'映画[えいが]'}],
          'examples':[],'alternatives':[],'nuance':'Polite.','breakdown':'','restrictions':''}
    frame.get_by_label('Japanese JSON',exact=True).fill(json.dumps(data,ensure_ascii=False))
    frame.get_by_role('button',name='Apply JSON').click()
    expect(frame.get_by_label('Natural translation')).to_have_value(data['translation'])
    expect(frame.get_by_label('Contextual meaning')).to_have_value('movie')
    frame.locator('select').filter(has=frame.locator('option[value="off"]')).select_option('off')
    expect(frame.locator('ruby')).to_have_count(0)
    assert service({'op':'prefs'})['prefs']['definition']=='en-US'
    print('PASS installed Chromium extension: offline dictionary, Anki iframe, ruby, preferences, Japanese JSON import.')

    # A synthetic video exercises the real video binding and subtitle overlay.
    import subprocess
    video_file=Path(profile)/'fixture.webm'
    subprocess.run(['ffmpeg','-loglevel','error','-f','lavfi','-i','color=black:s=640x360:r=4',
        '-t','4','-c:v','libvpx','-an',str(video_file)],check=True)
    video_page=ctx.new_page()
    video_page.route('https://example.net/**',lambda r:r.fulfill(path=video_file,content_type='video/webm')
        if r.request.url.endswith('.webm') else r.fulfill(content_type='text/html',
        body='<html><body><video width="640" height="360" autoplay muted playsinline loop src="/fixture.webm"></video></body></html>'))
    video_page.goto('https://example.net/')
    prefs=service({'op':'prefs'})['prefs']
    service({'op':'save','prefs':{**prefs,'mode':'full','size':65}})
    subtitle={'text':'食べる','start':0,'end':10000,'originalStart':0,'originalEnd':10000,'track':0}
    def video_command(command):
        return worker.evaluate("""async (message)=>{const [t]=await chrome.tabs.query({url:'https://example.net/*'});
            try{return await chrome.tabs.sendMessage(t.id,{sender:'asbplayer-extension-to-video',src:'https://example.net/fixture.webm',message})}catch{return null}}""",command)
    for attempt in range(30):
        if video_command({'command':'request-subtitles'}) is not None: break
        video_page.wait_for_timeout(250)
    video_command({'command':'subtitles','value':[subtitle],'names':['fixture.srt']})
    expect(video_page.locator('ruby rt').filter(has_text='たべる').first).to_be_visible(timeout=20000)
    assert video_command({'command':'request-subtitles'})['subtitles'][0]['text']=='食べる'
    print('PASS real video playback overlay and unmodified raw cue.')
    ctx.close()
