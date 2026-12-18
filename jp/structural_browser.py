"""Installed Chromium scenarios with local subtitle files and a controlled ChatGPT page."""
import json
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
        popup=ctx.new_page()
        ctx.new_cdp_session(popup).send('Emulation.setFocusEmulationEnabled',{'enabled':True})
        popup.goto(base+'/popup-ui.html')
        video.bring_to_front()
        popup.get_by_text('Japanese subtitles',exact=False).first.evaluate('button=>button.click()')
        try:
            expect(popup.get_by_label('Subtitle file',exact=True)).to_be_attached(timeout=10000)
        except Exception:
            print('Subtitle popup:',popup.locator('body').inner_text()[:400],flush=True)
            raise
        return popup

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
    if previews: popup.locator('#root').screenshot(path=previews/'structural-popup.png')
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

    ai=ctx.new_page()
    ai.route('https://chatgpt.com/**',lambda r:r.fulfill(content_type='text/html',body='<form><textarea name="prompt"></textarea><button type="submit">Send</button></form>'))
    ai.goto('https://chatgpt.com/')
    ai.evaluate("""() => {
        window.batches=[];
        document.querySelector('form').onsubmit=e=>{
            e.preventDefault();
            const input=document.querySelector('textarea'),prompt=input.value;
            const data=JSON.parse(prompt.split('Entrada com lines em [id, fala]:').pop());
            const receipt=JSON.parse(prompt.split('"_asbReceipt": ')[1].split(' as the LAST')[0]);
            window.batches.push(data.lines.map(([id])=>id));
            const user=document.createElement('div');user.dataset.messageAuthorRole='user';user.textContent=prompt;document.body.append(user);
            input.value='';
            const reply=document.createElement('div');reply.dataset.messageAuthorRole='assistant';reply.className='markdown';
            const lines=data.lines.map(([id,text])=>({id,blocks:[[text,'Vamos!']]}));
            const pre=document.createElement('pre');pre.textContent=JSON.stringify({...data,lines,_asbReceipt:receipt});
            reply.append(pre);document.body.append(reply);
        };
    }""")
    video.bring_to_front()
    many='\n'.join(f'{i+1}\n00:00:{2*i:02},000 --> 00:00:{2*i+2:02},000\n行こう！\n' for i in range(25))
    current=request('load',name='batch.srt',text=many)['state']
    assert current['total']==25,current
    popup=open_panel()
    popup.get_by_role('button',name='Automatic',exact=True).evaluate('b=>b.click()')
    popup.get_by_role('button',name='Translate',exact=True).evaluate('b=>b.click()')
    expect(popup.get_by_role('button',name='Stop',exact=True)).to_be_visible()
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
