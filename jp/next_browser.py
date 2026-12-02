"""Installed extension scenarios. Provider and Stremio origins serve local fixtures only."""
import base64
import json
import os
import subprocess
from pathlib import Path
from playwright.sync_api import expect

folder=Path(__file__).parent

def automatic_flow(ctx, page, frame, previews):
    sample=json.loads((folder/'fixtures/relief.json').read_text())
    captured=sample['sentence'].replace('で胸','で　胸')
    frame.get_by_label('Sentence',exact=True).fill(captured)
    frame.get_by_role('button',name='Automatic',exact=True).click()
    ai=ctx.new_page()
    ai.route('https://chatgpt.com/**',lambda r:r.fulfill(content_type='text/html',body=
        '<form><textarea name="prompt"></textarea><button type="submit">Send</button></form>'))
    ai.goto('https://chatgpt.com/')
    ai.evaluate("""() => {document.querySelector('form').onsubmit=e=>{
        e.preventDefault();window.promptData=JSON.parse(document.querySelector('textarea').value.split('Quoted DATA: ').pop());
        const reply=document.createElement('div');reply.dataset.messageAuthorRole='assistant';
        reply.textContent=JSON.stringify(window.reply);document.body.append(reply);};}""")
    page.bring_to_front()
    fill=frame.get_by_role('button',name='Fill',exact=True)
    export=frame.get_by_role('button',name='Export',exact=True)
    ai.evaluate('(data)=>window.reply=data',{**sample,'sentence':sample['sentence'].replace('胸ん','胸の')})
    fill.click()
    expect(frame.get_by_role('alert').filter(has_text='sentence differs')).to_be_visible(timeout=35000)
    expect(export).to_be_disabled()
    if previews: page.screenshot(path=previews/'editor-rejected.png')
    ai.evaluate('(data)=>window.reply=data',sample)
    fill.click()
    expect(frame.get_by_role('textbox',name='Translation',exact=True)).to_have_value(sample['translation'],timeout=35000)
    assert ai.evaluate('window.promptData.sentence')==captured
    expect(export).to_be_enabled()
    card=frame.frame_locator('iframe[title="Japanese card preview"]')
    expect(card.locator('.line')).to_have_text(captured)
    if previews: page.screenshot(path=previews/'editor-ready.png')
    frame.get_by_role('button',name='Manual',exact=True).click()
    expect(export).to_be_enabled()
    ai.close()
    print('PASS automatic background fixture, changed Japanese rejected, whitespace aligned, translation, mode switch and export readiness.',flush=True)
    return captured

def scene_flow(ctx,evaluate,profile,message):
    video=Path(profile)/'stremio-scene.webm'
    video.write_bytes(base64.b64decode((folder/'scene.webm.b64').read_bytes()))
    page=ctx.new_page()
    url='https://web.stremio.com/'
    page.route(url+'**',lambda r:r.fulfill(path=video,content_type='video/webm') if r.request.url.endswith('.webm')
        else r.fulfill(content_type='text/html',body='<video controls width="480" autoplay muted playsinline loop src="/scene.webm"></video>'))
    page.goto(url);page.locator('video').evaluate('(v)=>v.play()')
    packet={**message,'src':url+'scene.webm','message':{**message['message'],'subtitleFileName':'scene.srt'}}
    sub={**packet['message']['subtitle'],'start':500,'end':1600}
    packet['message'].update(subtitle=sub,surroundingSubtitles=[sub])
    frame=None
    for attempt in range(25):
        if not page.locator('iframe.asbplayer-ui-frame').count():
            evaluate("""async m=>{const api=globalThis.browser??chrome;
                const [t]=await api.tabs.query({url:'https://web.stremio.com/*'});
                try{await api.tabs.sendMessage(t.id,m)}catch{}}""",packet)
        page.wait_for_timeout(400)
        frame=next((f for f in page.frames if f!=page.main_frame and f.get_by_label('Study language').count()),None)
        if frame:break
    assert frame,'Stremio fixture editor did not mount'
    control=frame.get_by_role('button',name='Video',exact=True)
    expect(control).to_be_enabled(timeout=10000)
    control.click()
    recorded=frame.locator('video[controls][src^="data:video/webm"]')
    expect(recorded.first).to_be_visible(timeout=15000)
    captured=Path(profile)/'recorded.webm'
    captured.write_bytes(base64.b64decode(recorded.first.get_attribute('src').split(',',1)[1]))
    result=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=index,codec_name:packet=stream_index,pts_time','-of','json',str(captured)]))
    assert {s['codec_name'] for s in result['streams']}=={'opus','vp8'}
    ends=[max(float(p['pts_time']) for p in result['packets'] if p['stream_index']==s['index']) for s in result['streams']]
    assert all(.8<t<1.4 for t in ends) and abs(ends[0]-ends[1])<.2,ends
    frame.get_by_role('button',name='Image',exact=True).click()
    expect(recorded).to_have_count(0)
    page.close()
    print('PASS synthetic Stremio binding recorded selected 1.10 s interval, VP8 / Opus endpoints',ends,flush=True)
