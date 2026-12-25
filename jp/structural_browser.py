"""Installed Chromium scenarios with local subtitle files and a controlled ChatGPT page."""
import json
import subprocess
from pathlib import Path
from playwright.sync_api import expect

def structural_flow(ctx,base,video,command,msg,previews):
    def request(op,**kwargs):
        result=command(dict(command='structural-subtitles',op=op,**kwargs))
        assert result and 'state' in result,result
        return result
    def state():
        return request('state')['state']
    def display(layout,reveal):
        request('display',display=dict(layout=layout,reveal=reveal,key='F8'))
    # Cached elements keep their CSS classes after returning to the offscreen DOM.
    # Assert against the actual video container only.
    def overlay():
        return video.locator('.asbplayer-subtitles-container-bottom > div.asbplayer-subtitles:not([aria-hidden=true]) .asb-structural-pt')
    def open_panel():
        # Only the toolbar host is represented by a page. The control window
        # itself must be created by the installed extension through windows.create.
        launcher=ctx.new_page()
        ctx.new_cdp_session(launcher).send('Emulation.setFocusEmulationEnabled',{'enabled':True})
        launcher.goto(base+'/popup-ui.html')
        video.bring_to_front()
        button=launcher.get_by_role('button',name='Japanese subtitles',exact=False)
        expect(button).to_be_enabled()
        launcher.wait_for_timeout(300)
        with ctx.expect_page(timeout=15000) as opened:
            button.evaluate('b=>{setTimeout(()=>b.click(),0)}')
        popup=opened.value
        popup.wait_for_url(base+'/subtitles.html?tab=*')
        if not launcher.is_closed():launcher.close()
        popup.bring_to_front()
        try:
            expect(popup.get_by_label('Subtitle file',exact=True)).to_be_attached(timeout=10000)
            assert popup.evaluate("async()=> (await chrome.windows.getCurrent()).type")== 'popup'
        except Exception:
            print('Subtitle window:',popup.locator('body').inner_text()[:400],flush=True)
            raise
        return popup

    def download(popup,fmt,filename):
        popup.get_by_label('Download format').select_option(fmt)
        with popup.expect_download(timeout=15000) as event:
            popup.get_by_role('button',name='Download subtitles',exact=True).click()
        item=event.value
        assert item.suggested_filename==filename,item.suggested_filename
        path=Path(item.path())
        content=path.read_text(encoding='utf-8-sig')
        if filename.startswith('order.') and previews:
            for second in (0.4, 1.6):
                subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','color=c=0x343439:s=1280x720:d=2',
                    '-vf',f'ass={path}', '-ss',str(second),'-frames:v','1',str(previews/f'order-ass-{fmt}-{second}.png')],check=True)
        elif fmt=='ruby' and previews:
            subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','color=c=0x343439:s=1280x720:d=1',
                '-vf',f'ass={path}', '-frames:v','1',str(previews/'structural-export.png')],check=True)
        return content

    video.bring_to_front()
    video.locator('video').evaluate('v=>{v.pause();v.width=960;v.height=540;document.body.style.background="#202026"}')
    line='どうしてそんな事を聞くの？'
    blocks=[['どうして','Por que'],['そんな事を','uma coisa dessas'],['聞くの？','perguntar?']]
    srt='1\n00:00:00,000 --> 00:00:15,000\n'+line+'\n'
    popup=open_panel()
    popup.get_by_label('Subtitle file',exact=True).set_input_files({'name':'local.SRT','mimeType':'text/plain','buffer':srt.encode()})
    try:
        expect(popup.get_by_text('local.srt',exact=True)).to_be_visible(timeout=8000)
    except Exception:
        print('Loading status:',popup.locator('body').inner_text()[:500],flush=True)
        raise
    original=state()
    assert original['total']==1 and not original['count'],original
    data=json.loads(request('prompt',hash=original['hash'])['output'].splitlines()[-1])
    assert data['lines']==[[1,line]]
    data['lines']=[dict(id=1,blocks=blocks)]
    request('paste',hash=original['hash'],raw=json.dumps(data,ensure_ascii=False))
    expect(popup.get_by_text('1 / 1 cues saved')).to_be_visible()
    popup.set_viewport_size({'width':612,'height':625})
    if previews: popup.locator('#root').screenshot(path=previews/'structural-popup.png')
    popup.set_viewport_size({'width':375,'height':730})
    assert popup.evaluate('document.documentElement.scrollWidth<=innerWidth')
    if previews:popup.screenshot(path=previews/'structural-narrow.png',full_page=True)
    popup.set_viewport_size({'width':612,'height':625})
    # A second launch from the toolbar extension page focuses the existing window.
    video.bring_to_front()
    launcher=ctx.new_page()
    launcher.goto(base+'/popup-ui.html')
    target=int(popup.url.split('?tab=')[1])
    result=launcher.evaluate("tabId=>chrome.runtime.sendMessage({action:'ASB_JAPANESE',op:'open-subtitles',tabId})",target)
    assert result.get('ok'),result
    assert popup.evaluate('''async()=> (await chrome.windows.getAll({populate:true,windowTypes:['popup']}))
        .filter(w=>w.tabs.some(t=>t.url===location.href||t.pendingUrl===location.href)).length''')==1
    launcher.close()
    popup.bring_to_front()
    request('offset',offset=-1500)
    apply=popup.get_by_role('checkbox',name='Apply player offset',exact=False)
    expect(apply).to_be_checked()
    ja=download(popup,'ja','local.ja.srt')
    assert line in ja and 'Por que' not in ja,ja
    assert '00:00:00,000 --> 00:00:13,500' in ja,ja
    apply.uncheck()
    pt=download(popup,'pt','local.pt-BR.srt')
    assert '00:00:00,000 --> 00:00:15,000' in pt,pt
    request('offset',offset=0)
    expect(apply).to_have_count(0)
    print('PASS reusing the same window, applied negative offset and original timestamps.',flush=True)
    assert line not in pt and 'Por que uma coisa dessas perguntar?' in pt,pt
    dual=download(popup,'dual','local.ja.pt-BR.srt')
    assert line+'\nPor que uma coisa dessas perguntar?' in dual,dual
    paired=download(popup,'blocks','local.blocks.ass')
    assert paired.count('Dialogue: ')==6 and '}そんな事を' in paired,paired
    ruby=download(popup,'ruby','local.blocks.furigana.ass')
    assert '}こと' in ruby and '}き' in ruby and '}uma coisa dessas' in ruby,ruby
    print('PASS detached window, narrow layout and all five real downloads including offline ruby.',flush=True)
    popup.close()
    video.bring_to_front()
    expect(video.locator('.asbplayer-subtitles-container-bottom > div.asbplayer-subtitles ruby rt').first).to_be_visible(timeout=15000)
    expect(overlay()).to_have_count(0)
    video.keyboard.down('F8')
    expect(overlay()).to_have_text([p for _,p in blocks])
    expect(video.locator('.asbplayer-subtitles-container-bottom > div.asbplayer-subtitles .asb-structural-blocks ruby rt').first).to_be_visible()
    if previews: video.screenshot(path=previews/'structural-blocks.png')
    video.keyboard.up('F8')
    expect(overlay()).to_have_count(0)
    display('line','pause')
    expect(overlay()).to_have_text('Por que uma coisa dessas perguntar?')
    if previews: video.screenshot(path=previews/'structural-line.png')
    video.locator('video').evaluate('v=>v.play()')
    expect(overlay()).to_have_count(0)
    video.locator('video').evaluate('v=>v.pause()')
    expect(overlay()).to_have_count(1)
    request('offset',offset=-1500)
    raw=command({'command':'request-subtitles'})['subtitles'][0]
    assert raw['text']==line and raw['start']==-1500 and raw['originalStart']==0,raw
    request('offset',offset=0)
    saved=request('export',hash=original['hash'])['output']
    assert json.loads(saved)['lines']==data['lines']
    ass='[Script Info]\nScriptType: v4.00+\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\nDialogue: 0,0:00:00.00,0:00:20.00,Default,,0,0,0,,'+line+'\n'
    restored=request('load',name='other.ass',text=ass)['state']
    assert restored['hash']==original['hash'] and restored['count']==1,restored
    request('import',hash=original['hash'],raw=saved)
    print('PASS installed popup SRT, ASS restore, JSON, paired ruby, held reveal, pause and offset.',flush=True)

    # Same start, then a staggered overlap after the first cue expires.
    cues = [('雨', 'あめ', 'chuva'), ('雪', 'ゆき', 'neve'), ('山', 'やま', 'montanha')]
    overlapping = ('1\n00:00:00,000 --> 00:00:01,000\n雨\n\n'
                   '2\n00:00:00,000 --> 00:00:02,500\n雪\n\n'
                   '3\n00:00:01,000 --> 00:00:03,500\n山\n')
    episode = request('load', name='order.srt', text=overlapping)['state']['hash']
    prompt = request('prompt', hash=episode)['output']
    assert '無理だろ → “impossível, né?”' in prompt
    assert 'Brazilian Portuguese (PT-BR)' in prompt and 'Leave omissions implicit' in prompt
    payload = json.loads(prompt.splitlines()[-1])
    assert payload['lines'] == [[i, ja] for i, (ja, _, _) in enumerate(cues, 1)]
    payload['lines'] = [dict(id=i, blocks=[[ja, pt]]) for i, (ja, _, pt) in enumerate(cues, 1)]
    request('paste', hash=episode, raw=json.dumps(payload, ensure_ascii=False))
    live = video.locator('.asbplayer-subtitles-container-bottom > div.asbplayer-subtitles:not([aria-hidden=true])')
    for layout in ('blocks', 'line'):
        display(layout, 'always')
        for second, expected in [(0.4, cues[:2]), (1.6, cues[1:])]:
            player = video.locator('video')
            if layout == 'blocks' and second == 1.6:
                # Observe one transition through playback as well as seeking while paused.
                player.evaluate('v => v.play()')
                video.wait_for_function('''t => {
                    const v = document.querySelector('video');
                    if (v.currentTime < t) return false;
                    v.pause();
                    return true;
                }''', arg=second, timeout=10000)
            else:
                player.evaluate('(v,t) => {v.pause(); v.currentTime=t}', second)
                video.wait_for_function("!document.querySelector('video').seeking", timeout=10000)
            clock = player.evaluate('''v => [v.currentTime, v.paused, v.readyState,
                Array.from({length:v.seekable.length},(_,i)=>[v.seekable.start(i),v.seekable.end(i)])]''')
            print('Overlay sample', layout, second, clock, flush=True)
            assert clock[1] and abs(clock[0] - second) < 0.35, clock
            expect(overlay()).to_have_text([pt for _, _, pt in expected], timeout=12000)
            expect(live.locator('ruby rt')).to_have_text([kana for _, kana, _ in expected], timeout=12000)
            positions = overlay().evaluate_all("""els=>els.map(pt=>{
                const ruby=pt.closest('.asbplayer-subtitles').querySelector('ruby');
                const base=document.createRange();
                base.selectNodeContents(ruby.firstChild);
                return [base.toString(), ruby.querySelector('rt').getBoundingClientRect().top,
                        base.getBoundingClientRect().top, pt.getBoundingClientRect().top];
            })""")
            assert [p[0] for p in positions] == [ja for ja, _, _ in expected], positions
            ys = [v for p in positions for v in p[1:]]
            assert all(a < b for a, b in zip(ys, ys[1:])), positions
            if previews: video.screenshot(path=previews/f'order-{layout}-{second}.png')
    popup = open_panel()
    expect(popup.get_by_text('3 / 3 cues saved')).to_be_visible()
    for fmt, suffix in [('blocks', 'blocks.ass'), ('ruby', 'blocks.furigana.ass')]:
        content = download(popup, fmt, 'order.' + suffix)
        events = [l for l in content.splitlines() if l.startswith('Dialogue:')]
        points = {}
        for event in events:
            x, y = event.split(r'\pos(')[1].split(')')[0].split(',')
            assert int(x) == 640, event
            points[event.split('}')[1]] = int(y)
        expected = [word for ja, kana, pt in cues for word in ([kana, ja, pt] if fmt == 'ruby' else [ja, pt])]
        assert len(events) == len(expected) and sorted(points, key=points.get) == expected, points
        assert len(set(points.values())) == len(expected), points
    popup.close()
    video.bring_to_front()
    print('PASS tied and staggered reading order, live blocks and lines, both ASS downloads with paired glosses.', flush=True)

    ai=ctx.new_page()
    ai.route('https://chatgpt.com/**',lambda r:r.fulfill(content_type='text/html',body='<form><textarea name="prompt"></textarea><button type="submit">Send</button></form>'))
    ai.goto('https://chatgpt.com/')
    ai.evaluate("""() => {
        window.batches=[];
        document.querySelector('form').onsubmit=e=>{
            e.preventDefault();
            const input=document.querySelector('textarea'),prompt=input.value;
            const data=JSON.parse(prompt.trim().split(String.fromCharCode(10)).at(-1));
            const receipt=JSON.parse(prompt.split('"_asbReceipt": ')[1].split(' as the LAST')[0]);
            if (!window.batches.length) window.firstPrompt = prompt;
            window.batches.push(data.lines.map(([id])=>id));
            const user=document.createElement('div');user.dataset.messageAuthorRole='user';user.textContent=prompt;document.body.append(user);
            input.value='';
            const reply=document.createElement('div');reply.dataset.messageAuthorRole='assistant';reply.className='markdown';
            const lines=data.lines.map(([id,text])=>({id,blocks:[[text,'Vamos!']]}));
            const pre=document.createElement('pre');pre.textContent=JSON.stringify({...data,lines,_asbReceipt:receipt});
            reply.append(pre);
            if(window.batches.length===1)window.completeFirst=()=>document.body.append(reply);
            else document.body.append(reply);
        };
    }""")
    video.bring_to_front()
    many='\n'.join(f'{i+1}\n00:00:{2*i:02},000 --> 00:00:{2*i+2:02},000\n行こう！\n' for i in range(25))
    current=request('load',name='batch.srt',text=many)['state']
    manual=request('prompt',hash=current['hash'])['output']
    assert current['total']==25,current
    popup=open_panel()
    popup.get_by_role('button',name='Automatic',exact=True).evaluate('b=>b.click()')
    popup.get_by_role('button',name='Translate',exact=True).evaluate('b=>b.click()')
    expect(popup.get_by_role('button',name='Stop',exact=True)).to_be_visible()
    popup.get_by_role('button',name='Pause',exact=True).click()
    expect(popup.get_by_role('button',name='Cancel pause')).to_be_visible()
    ai.wait_for_function('!!window.completeFirst',timeout=10000,polling=100)
    # Switching tabs must leave the independent window attached to the player.
    other=ctx.new_page()
    other.bring_to_front()
    assert not popup.is_closed()
    assert ai.evaluate('window.firstPrompt').endswith(manual)
    ai.evaluate('window.completeFirst()')
    expect(popup.get_by_text('24 / 25 cues saved')).to_be_visible(timeout=25000)
    expect(popup.get_by_role('button',name='Resume',exact=True)).to_be_visible()
    assert popup.evaluate("""async()=>chrome.action.getBadgeText({tabId:Number(new URL(location.href).searchParams.get('tab'))})""")=='96%'
    other.close()
    popup.bring_to_front()
    popup.set_viewport_size({'width':612,'height':660})
    if previews:popup.screenshot(path=previews/'structural-progress.png',full_page=True)
    partial=download(popup,'dual','batch.partial.ja.pt-BR.srt')
    assert partial.count('Vamos!')==24
    popup.get_by_role('button',name='Resume',exact=True).click()
    popup.close()
    video.bring_to_front()
    for _ in range(80):
        if not state()['busy']:break
        video.wait_for_timeout(500)
    final=state()
    assert final['count']==25,final
    assert ai.evaluate('window.batches')==[list(range(1,25)),[25]]
    ai.close()
    print('PASS closed popup, installed background relay, two structural batches.',flush=True)
    request('load',name='renamed.srt',text=srt)
    display('blocks','hold')
    video.wait_for_timeout(1200)
    cue=command({'command':'request-subtitles'})['subtitles'][0]
    command({**msg['message'],'command':'show-anki-ui','subtitle':cue,'surroundingSubtitles':[cue],'text':line,'word':''})
    frame=video.frame_locator('iframe.asbplayer-ui-frame').last
    item=frame.get_by_role('button').filter(has_text='uma coisa dessas')
    expect(item).to_be_visible(timeout=15000)
    item.click()
    expect(frame.get_by_role('button',name='Edit focus 1')).to_be_visible()
    expect(frame.get_by_role('textbox',name='Translation',exact=True)).to_have_value('')
    if previews:video.screenshot(path=previews/'structural-focus.png')
    video.close()
    print('PASS structural focus transfer keeps natural translation separate.',flush=True)

def stremio_subtitles(page,evaluate,source,previews):
    """Exercise the installed binding on Stremio's player before opening its clip editor."""
    evaluate("""async ()=>{const api=globalThis.browser??chrome;
        const prefs=(await api.storage.local.get('japaneseStudy')).japaneseStudy;
        await api.storage.local.set({japaneseStudy:{...prefs,study:'Japanese'}})}""",None)
    def request(op,**kwargs):
        result=evaluate("""async ({src,message})=>{
            const api=globalThis.browser??chrome;
            const [tab]=await api.tabs.query({active:true,url:'https://web.stremio.com/*'});
            if(tab)try{return await api.tabs.sendMessage(tab.id,{sender:'asbplayer-extension-to-video',src,message})}catch{}
            return null;
        }""",{'src':source,'message':dict(command='structural-subtitles',op=op,**kwargs)})
        return result
    for _ in range(35):
        if request('state'):break
        page.wait_for_timeout(200)
    loaded=request('load',name='example.srt',text='1\n00:00:00,000 --> 00:01:00,000\nもう帰ろう。\n')
    assert loaded and loaded.get('state',{}).get('total')==1,loaded
    episode=loaded['state']['hash']
    content=json.dumps({'schema':'asb-blocks-1','episode':episode,'lines':[{'id':1,'blocks':[['もう','Já'],['帰ろう。','vamos voltar.']]}]},ensure_ascii=False)
    saved=request('paste',hash=episode,raw=content)
    assert saved and saved.get('state',{}).get('count')==1,saved
    request('display',display=dict(layout='blocks',reveal='always',key='F8'))
    captions=page.locator('.asbplayer-subtitles-container-bottom > .asbplayer-subtitles:not([aria-hidden=true]) .asb-structural-pt')
    expect(captions).to_have_text(['Já','vamos voltar.'],timeout=12000)
    expect(captions.first).to_be_visible()
    if previews:page.screenshot(path=previews/'structural-stremio.png')
    request('display',display=dict(layout='blocks',reveal='hold',key='F8'))
    expect(captions).to_have_count(0)
    print('PASS deployed Stremio Web with controlled video and a local Japanese SRT, aligned structural overlay.',flush=True)
