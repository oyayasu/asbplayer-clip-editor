"""Installed extension scenarios. Provider and Stremio origins serve local fixtures only."""
import base64
import json
import os
import re
import subprocess
import zlib
from urllib.parse import quote
from pathlib import Path
from playwright.sync_api import expect, Error as BrowserError, TimeoutError as BrowserTimeout
from scene_metrics import measure, previous_recorder, speech_correlation

folder=Path(__file__).parent

def automatic_flow(ctx, page, frame, previews):
    sample=json.loads((folder/'fixtures/relief.json').read_text())
    captured=sample['sentence'].replace('で胸','で　胸')
    frame.get_by_role('button',name='Edit sentence',exact=True).click()
    frame.get_by_label('Sentence',exact=True).fill(captured)
    frame.get_by_role('button',name='Done editing',exact=True).click()
    frame.get_by_role('button',name='Automatic',exact=True).click()
    ai=ctx.new_page()
    ai.route('https://chatgpt.com/**',lambda r:r.fulfill(content_type='text/html',body=
        '<form><textarea name="prompt"></textarea><button type="submit">Send</button></form>'))
    ai.goto('https://chatgpt.com/g/g-p-fixture/project')
    ai.evaluate("""() => {window.sent=[];document.querySelector('form').onsubmit=e=>{
        e.preventDefault();
        const input=document.querySelector('textarea,#prompt-textarea');
        const text=input.value??input.innerText;
        window.sent.push(text);
        history.pushState({},'', '/g/g-p-fixture/c/fixture-thread');
        setTimeout(()=>history.replaceState({},'', '/c/fixture-thread'),800);
        window.promptData=JSON.parse(text.split('Quoted DATA: ').pop());
        const reply=document.createElement('div');reply.dataset.messageAuthorRole='assistant';
        const article=document.createElement('article');article.dataset.turn='assistant';
        const reasoning=document.createElement('div');reasoning.className='markdown';reasoning.textContent='Thinking';article.append(reasoning);
        reply.className='markdown';const code=document.createElement('code');
        const pre=document.createElement('pre');const receipt=JSON.parse(text.split('"_asbReceipt": ')[1].split(' as the LAST')[0]);
        if(input.tagName==='TEXTAREA')input.value='';else input.replaceChildren();
        const raw=JSON.stringify({...window.reply,_asbReceipt:receipt});
        code.textContent=raw.slice(0,-1);pre.append(code);reply.append(pre);
        article.append(reply);document.body.append(article);
        setTimeout(()=>{const clone=article.cloneNode(true);clone.querySelector('code').textContent=raw;article.replaceWith(clone);},2800);};}""")
    page.bring_to_front()
    fill=frame.get_by_role('button',name='Fill',exact=True)
    export=frame.get_by_role('button',name='Export',exact=True)
    ai.evaluate('(data)=>window.reply=data',{**sample,'sentence':sample['sentence'].replace('胸ん','胸の')})
    fill.click()
    expect(frame.get_by_role('alert').filter(has_text='sentence differs')).to_be_visible(timeout=35000)
    expect(export).to_be_disabled()
    diagnostics=frame.locator('details').filter(has=frame.get_by_text('Relay diagnostics',exact=True))
    diagnostics.locator('summary').click()
    expect(diagnostics.locator('code')).to_contain_text('validation=study-failed')
    expect(diagnostics.get_by_role('button',name='Copy diagnostics')).to_be_visible()
    assert sample['sentence'] not in diagnostics.locator('code').inner_text()
    if previews: page.screenshot(path=previews/'editor-rejected.png')
    chat_translation='A resposta do projeto chegou.'
    # Retry from a rich composer whose only visible text is an unaccepted suggestion.
    ai.evaluate("""data=>{
        window.reply=data;
        document.querySelector('textarea').outerHTML=
          '<div id="prompt-textarea" class="ProseMirror" contenteditable="true" style="white-space:pre-wrap">'+
          '<p><span contenteditable="false" class="ProseMirror-widget">Suggested question <kbd>Press Tab to accept</kbd></span>'+
          '<br class="ProseMirror-trailingBreak"></p></div>';
    }""",{**sample,'translation':chat_translation})
    assert ai.evaluate("document.hidden && document.querySelector('#prompt-textarea').innerText.includes('Suggested question')")
    fill.click()
    expect(frame.get_by_role('textbox',name='Translation',exact=True)).to_have_value(chat_translation,timeout=35000)
    expect(export).to_be_enabled()
    assert ai.url.endswith('/c/fixture-thread')
    assert ai.evaluate('window.promptData.sentence')==captured
    assert ai.evaluate("""document.hidden && window.sent.length===2 &&
        window.sent[1].startsWith('For this request, append') && !/Suggested question|Press Tab to accept/.test(window.sent[1])""")
    print('PASS hidden ChatGPT retry ignored the suggestion and sent only one study prompt.',flush=True)
    print('PASS background ChatGPT project initialization and canonical redirects through Fill, validation and Export readiness.',flush=True)
    # Two Fills in the same conversation. The first turn is lazy-mounted in a
    # real overflow viewport. The second recycles an earlier assistant element.
    ai.close()
    frame.get_by_label('AI tab').select_option('gemini')
    ai=ctx.new_page()
    ai.route('https://gemini.google.com/**',lambda r:r.fulfill(content_type='text/html',body=
        '<infinite-scroller style="display:block;height:60px;overflow:auto"><div style="height:1000px"></div>'
        '<model-response><message-content>old response</message-content></model-response>'
        '<model-response><message-content>another old response</message-content></model-response></infinite-scroller>'
        '<input-area-v2><rich-textarea><div class="ql-editor" contenteditable="true"></div></rich-textarea>'
        '<button aria-label="Send message">Send</button></input-area-v2>'))
    ai.goto('https://gemini.google.com/app/asb-fixture')
    page.bring_to_front()
    ai.wait_for_function('document.hidden',polling=200,timeout=5000)
    first_translation='Primeiro pedido recebido em segundo plano.'
    ai.evaluate("""({sample,first})=>{
        const scroller=document.querySelector('infinite-scroller'), recycled=scroller.querySelector('model-response');
        window.verify={sends:0,visibleEvents:0,smallest:Infinity,receipts:new Set()};
        const check=()=>{if(!document.hidden)window.verify.visibleEvents++};
        document.addEventListener('visibilitychange',check);
        document.querySelector('button').onclick=()=>{
            check();
            const step=++window.verify.sends, input=document.querySelector('.ql-editor');
            window.promptData=JSON.parse(input.innerText.split('Quoted DATA: ').pop());
            const receipt=JSON.parse(input.innerText.split('"_asbReceipt": ')[1].split(' as the LAST')[0]);
            window.verify.receipts.add(receipt);
            const user=document.createElement('user-query');user.textContent=input.innerText;scroller.append(user);
            input.replaceChildren();
            const turn=step===1?document.createElement('model-response'):recycled;
            turn.innerHTML='<message-content><code-block><pre><code></code></pre></code-block></message-content>';
            const code=turn.querySelector('code');
            code.textContent=JSON.stringify({...sample,translation:'fragmento de teste',_asbReceipt:'old'});
            if(step===1)scroller.addEventListener('scroll',()=>{check();scroller.append(turn);},{once:true});
            else scroller.append(turn);
            // Scale a valid optional explanation to exercise a long code block without changing capture identity.
            const details=sample.details.map(item=>({...item,explanation:Array(36).fill(item.explanation).join(' ')}));
            const raw=JSON.stringify({...sample,details,translation:step===1?first:sample.translation,_asbReceipt:receipt},null,10);
            window.verify.smallest=Math.min(window.verify.smallest,raw.length);
            setTimeout(()=>{check();code.textContent=raw.slice(0,-2);},1500);
            setTimeout(()=>{
                check();code.textContent=raw;
                const done=document.createElement('button');done.setAttribute('aria-label','Copy response');turn.append(done);
            },6500);
        };
    }""",{'sample':sample,'first':first_translation})
    card=frame.frame_locator('iframe[title="Japanese card preview"]')
    for step,translation in enumerate((first_translation,sample['translation']),1):
        fill.click()
        expect(frame.get_by_role('button',name='Generating response…')).to_be_visible(timeout=12000)
        if not diagnostics.evaluate('el=>el.open'):diagnostics.locator('summary').click()
        metrics=diagnostics.locator('code')
        expect(metrics).to_contain_text('visibility=hidden',timeout=12000)
        expect(metrics).to_contain_text('bridge=background-tab')
        expect(diagnostics.get_by_role('button',name='Copy diagnostics')).to_be_visible()
        expect(frame.get_by_role('textbox',name='Translation',exact=True)).to_have_value(translation,timeout=35000)
        expect(metrics).to_contain_text('editor=filled')
        expect(metrics).to_contain_text('receipt=matched')
        expect(metrics).to_contain_text('collection=collected')
        expect(card.locator('.line')).to_have_text(captured)
        expect(export).to_be_enabled()
        evidence=ai.evaluate("""() => ({hidden:document.hidden,visibleEvents:verify.visibleEvents,sends:verify.sends,
            receipts:verify.receipts.size,length:verify.smallest,scrolled:document.querySelector('infinite-scroller').scrollTop>0})""")
        assert evidence['hidden'] and evidence['visibleEvents']==0 and evidence['scrolled'],evidence
        assert evidence['sends']==step and evidence['receipts']==step and evidence['length']>8000,evidence
        assert ai.evaluate('window.promptData.sentence')==captured
        print('PASS installed hidden Gemini Fill',step,'length',evidence['length'],'visible transitions',evidence['visibleEvents'],
            'pending and final diagnostics, Japanese fields, rendered preview, Export enabled.',flush=True)
    if previews:
        frame.get_by_role('textbox',name='Translation',exact=True).evaluate("node=>node.scrollIntoView({block:'center'})")
        page.screenshot(path=previews/'editor-ready.png')
        previous=page.viewport_size
        page.set_viewport_size({'width':375,'height':760})
        expect(export).to_be_visible()
        assert frame.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.screenshot(path=previews/'editor-narrow.png')
        if previous:page.set_viewport_size(previous)
    frame.get_by_role('button',name='Manual',exact=True).click()
    expect(export).to_be_enabled()
    ai.close()
    print('PASS controlled background ChatGPT and Gemini, paused stream, changed Japanese rejected, whitespace aligned, translation, mode switch and export readiness.',flush=True)
    return captured

def scene_flow(ctx,evaluate,profile,message,site="fixture",english=False):
    video=Path(profile)/'stremio-scene.webm'
    video.write_bytes(base64.b64decode((folder/'scene.webm.b64').read_bytes()))
    if site=='fixture':
        # Scaled, moving reference input exercises real downsampling in both installed browsers.
        larger=Path(profile)/'stremio-720p.webm'
        subprocess.run(['ffmpeg','-y','-loglevel','error','-i',str(video),
            '-f','lavfi','-i','flite=text=Please open the window and listen to the sound of the rain.',
            '-map','0:v','-map','1:a','-vf','scale=1080:720,fps=30','-c:v','libvpx','-deadline','realtime',
            '-threads','2','-c:a','libopus','-ar','48000','-shortest',str(larger)],check=True)
        video=larger
    elif site=='deployed':
        # The source is only 3s long. Leave time to inspect subtitles and
        # open the editor before the real player reaches its end screen.
        # Repeat the same bytes without transcoding or changing the test interval.
        longer=Path(profile)/'stremio-repeat.webm'
        subprocess.run(['ffmpeg','-y','-loglevel','error','-stream_loop','9','-i',str(video),
            '-c','copy',str(longer)],check=True)
        video=longer
    page=ctx.new_page()
    url='https://web.stremio.com/'
    content=video.read_bytes()
    def serve(route):
        if not route.request.url.endswith('.webm'):
            route.fulfill(content_type='text/html',body='<!doctype html><video controls width="480" autoplay muted playsinline loop src="/scene.webm"></video>')
            return
        # Chromium issues range requests when seeking. A fake 200 for a Range
        # request can expose a zero-length seekable range despite a playable image.
        req=route.request.headers.get('range','')
        interval=re.fullmatch(r'bytes=(\d+)-(\d*)',req)
        headers={'Accept-Ranges':'bytes','Content-Type':'video/webm'}
        if interval:
            start=int(interval[1]);end=min(int(interval[2]) if interval[2] else len(content)-1,len(content)-1)
            if start>end:
                route.fulfill(status=416,headers={**headers,'Content-Range':f'bytes */{len(content)}'})
                return
            headers['Content-Range']=f'bytes {start}-{end}/{len(content)}'
            route.fulfill(status=206,headers=headers,body=content[start:end+1])
        else:route.fulfill(status=200,headers=headers,body=content)
    source=url+'scene.webm'
    if site=='fixture':
        page.route(url+'**',serve)
        player_url=url+('asb-fixture-english/' if english else '')
    else:
        if site=='direct':
            source='https://media.w3.org/2010/05/sintel/trailer.mp4'
        else:
            # Genuine deployed app, own public-domain test bytes. Only this movie
            # is intercepted; scripts, WASM, HTML and player controls are live.
            page.route(source,serve)
        stream=json.dumps({'url':source},separators=(',',':')).encode()
        player_url=url+'#/player/'+quote(base64.b64encode(zlib.compress(stream)).decode(),safe='')
    page.bring_to_front()
    try:
        response=page.goto(player_url,wait_until='domcontentloaded',timeout=40000)
        page.wait_for_function('document.querySelector("video")?.videoWidth>0',timeout=40000)
    except BrowserError as error:
        if site=='fixture' or not (isinstance(error,BrowserTimeout) or 'net::' in str(error)):raise
        print('UNAVAILABLE deployed Stremio',site,'player startup:',str(error).splitlines()[0],
              'page:',page.locator('body').inner_text(timeout=3000)[:180],flush=True)
        page.close()
        return
    page.locator('video').first.evaluate('(v)=>{v.muted=true;return v.play()}')
    if site=='deployed':
        from structural_browser import stremio_subtitles
        stremio_subtitles(page,evaluate,source,Path(os.environ['JP_PREVIEWS']) if os.getenv('JP_PREVIEWS') else None)
    packet={**message,'src':source,'message':{**message['message'],'subtitleFileName':'scene-'+site+'.srt'}}
    start=900 if site=='deployed' else 500
    end=start+1100
    sub={**packet['message']['subtitle'],'start':start,'end':end,'originalStart':start,'originalEnd':end}
    packet['message'].update(subtitle=sub,surroundingSubtitles=[sub],audio={**packet['message']['audio'],'start':start,'end':end})
    if english:
        line='The plane will take off soon.'
        sub.update(text=line)
        packet['message'].update(text=line,word='take off',subtitleFileName='video-english-test.srt')
    frame=None
    for attempt in range(25):
        if not page.locator('iframe.asbplayer-ui-frame').count():
            evaluate("""async ({packet,url})=>{const api=globalThis.browser??chrome;
                const [t]=await api.tabs.query({url:url.split('#')[0]+'*',active:true});
                if(t)try{await api.tabs.sendMessage(t.id,packet)}catch{}}""",{'packet':packet,'url':player_url})
        page.wait_for_timeout(400)
        frame=next((f for f in page.frames if f!=page.main_frame and f.get_by_label('Study language').count()),None)
        if frame:break
    assert frame,'Stremio fixture editor did not mount'
    frame.get_by_label('Study language').select_option('English' if english else 'Japanese')
    control=frame.get_by_role('button',name='Video',exact=True)
    if site=='direct':
        expect(control).to_be_disabled()
        expect(frame.get_by_text('This stream plays from another origin without recording access in Stremio. Use Image.')).to_be_visible()
        expect(frame.get_by_role('button',name='Image',exact=True)).to_have_attribute('aria-pressed','true')
        page.close()
        print('PASS deployed Stremio: public Sintel direct stream plays, recording restriction explained, Image selected.',flush=True)
        return
    player=page.locator('video').first
    try:
        expect(control).to_be_enabled(timeout=10000)
    except AssertionError:
        print('Scene capability diagnostics',site,frame.get_by_role('alert').all_text_contents(),
              frame.locator('body').inner_text()[:500],
              page.locator('video').evaluate_all('vs=>vs.map(v=>({ended:v.ended,time:v.currentTime,width:v.videoWidth,duration:v.duration,ready:v.readyState}))'),flush=True)
        raise
    if site=='fixture':
        # Freeze a known playback state so cancelling or finishing must restore all of it.
        player.evaluate("async v=>{v.pause();v.playbackRate=1.25;v.muted=false;v.currentTime=.25;"
                        "if(v.seeking)await new Promise(r=>v.addEventListener('seeked',r,{once:true}));}")
        control.click()
        frame.get_by_role('button',name='Cancel capture').click()
        expect(frame.get_by_role('button',name='Image',exact=True)).to_have_attribute('aria-pressed','true')
        page.wait_for_function("(()=>{const v=document.querySelector('video');return v.paused && v.playbackRate===1.25 && Math.abs(v.currentTime-.25)<.05})()")
    control.click()
    recorded=frame.locator('video[controls][src^="data:video/webm"]')
    try:
        expect(recorded.first).to_be_visible(timeout=22000)
    except AssertionError:
        print('Scene capture diagnostics',frame.get_by_role('alert').all_text_contents(),
            frame.get_by_role('status').all_text_contents(),
            page.locator('video').first.evaluate('(v)=>({time:v.currentTime,seekable:Array.from({length:v.seekable.length},(_,i)=>[v.seekable.start(i),v.seekable.end(i)]),paused:v.paused})'),flush=True)
        raise
    captured=Path(profile)/'recorded.webm'
    captured.write_bytes(base64.b64decode(recorded.first.get_attribute('src').split(',',1)[1]))
    stats=measure(captured)
    audio,picture=stats['opus'],stats['vp8']
    assert picture['height']<=360 and 0<picture['fps']<=32,stats
    assert all(.8<s['last']<1.4 for s in (picture,audio)) and abs(picture['last']-audio['last'])<.2,stats
    print('Measured',site,'compressed clip:',json.dumps(stats),flush=True)
    if site=='fixture':
        assert (picture['width'],picture['height'])==(540,360)
        page.wait_for_function("(()=>{const v=document.querySelector('video');return v.paused && v.playbackRate===1.25 && Math.abs(v.currentTime-.25)<.05})()")
        quality=speech_correlation(video,captured,start/1000)
        assert quality>.45,('speech waveform correlation',quality)
        if os.getenv('JP_COMPARE_RECORDER'):
            old_data=player.evaluate('(v)=>{'+previous_recorder()+
                ';return recordScene(v,'+str(start)+','+str(end)+',new AbortController().signal);}')
            old=Path(profile)/'previous.webm'
            old.write_bytes(base64.b64decode(old_data))
            legacy=measure(old)
            assert legacy['vp8']['height']==720
            print('Matched previous recorder:',json.dumps(legacy),'size change %',
                  round(100*(stats['bytes']/legacy['bytes']-1),1),flush=True)
        print('PASS cancellation, playback state restoration, retry and aligned synthesized speech correlation',quality,flush=True)
        if os.getenv('JP_PREVIEWS'):
            destination=Path(os.environ['JP_PREVIEWS'])
            (destination/'measured-speech.webm').write_bytes(captured.read_bytes())
            subprocess.run(['ffmpeg','-y','-v','error','-i',str(video),'-ss',str(start/1000),
                '-t',str((end-start)/1000),'-vn','-c:a','flac',str(destination/'reference-speech.flac')],check=True)
    expected=base64.b64encode(captured.read_bytes()).decode()
    if os.getenv('JP_LIVE_ANKI_PROFILE'):
        from live_anki import verify_scene
        if english:
            frame.get_by_label('Study language').select_option('English')
            frame.get_by_role('button',name='Manual',exact=True).click()
            entry={'term':'take off','meanings':[{'definition':'Sair do solo.','partOfSpeech':'phrasal verb','ipa':'/teɪk ɔf/'}]}
            frame.get_by_label('Paste AI JSON').fill(json.dumps({'version':2,'sentence':line,'entries':[entry]}))
            frame.get_by_role('button',name='Import JSON',exact=True).click()
            verify_scene(frame,expected,False,english=True)
            page.close()
            print('PASS English desktop Video export: integrated audio, one stored file.',flush=True)
            return
        frame.get_by_label('Definition language').select_option('pt-BR')
        data=json.loads((folder/'fixtures/question.json').read_text())
        raw=frame.get_by_label('Japanese JSON',exact=True)
        if not raw.is_visible():frame.locator('summary').filter(has_text='Review or correct JSON').click()
        raw.fill(json.dumps(data,ensure_ascii=False))
        frame.get_by_role('button',name='Apply JSON',exact=True).click()
        preview=frame.frame_locator('iframe[title="Japanese card preview"]')
        expect(preview.locator('video[controls]')).to_have_count(1)
        expect(preview.locator('audio')).to_have_count(0)
        verify_scene(frame,expected,check_playback=site=='fixture')
        page.close()
        print('PASS original scene exported with inline video, integrated audio, one stored file and identical bytes.',flush=True)
        return
    frame.get_by_role('button',name='Image',exact=True).click()
    expect(recorded).to_have_count(0)
    page.close()


def english_automatic(frame, response):
    """Use the installed English editor, public ChatGPT form shape and an optional private draft."""
    page=frame.page
    ai=page.context.new_page()
    ai.route('https://chatgpt.com/**',lambda r:r.fulfill(content_type='text/html',body=
        '<main><ol></ol></main><footer><form><textarea id="mobile-composer-prompt"></textarea>'
        '<button type="button" aria-label="Start dictation"></button></form></footer>'))
    ai.goto('https://chatgpt.com/')
    try:
        ai.evaluate("""data=>{
          const form=document.querySelector('form'),input=form.querySelector('textarea');
          input.value='private fixture draft';window.sends=0;
          input.addEventListener('input',()=>{setTimeout(()=>{
            if(!form.querySelector('[type=submit]')){const b=document.createElement('button');
              b.type='submit';b.setAttribute('aria-label','Send message');form.append(b);}
          },300);});
          form.onsubmit=e=>{e.preventDefault();window.sends++;
            const receipt=JSON.parse(input.value.split('"_asbReceipt": ')[1].split(' as the LAST')[0]);
            input.value='';history.pushState({},'','/uc/example');
            document.querySelector('ol').innerHTML='<li><section aria-label="DIL content"><p></p></section></li>';
            document.querySelector('p').textContent=JSON.stringify({...data,_asbReceipt:receipt});};
        }""",response)
        page.bring_to_front()
        frame.get_by_role('button',name='Automatic',exact=True).click()
        fill=frame.get_by_role('button',name='Fill',exact=True)
        fill.click()
        expect(frame.get_by_text('already contains a draft',exact=False)).to_be_visible(timeout=20000)
        frame.get_by_text('Relay diagnostics',exact=True).click()
        diagnostic=frame.locator('details[open] code').filter(has_text='draft-protected')
        expect(diagnostic).to_be_visible()
        assert 'private fixture draft' not in diagnostic.inner_text() and ai.evaluate('window.sends')==0
        expect(ai.locator('textarea')).to_have_value('private fixture draft')
        ai.evaluate("document.querySelector('textarea').value=''")
        fill.click()
        expect(frame.get_by_text('Definitions filled automatically.',exact=False)).to_be_visible(timeout=25000)
        assert ai.evaluate('window.sends')==1 and page.evaluate('!document.hidden')
        expect(frame.get_by_role('button',name='Export',exact=True)).to_be_enabled()
        print('PASS installed English Fill protected a draft, recovered, submitted once and populated the editor from a background /uc/ reply.',flush=True)
    finally:
        ai.close()

def public_automatic(frame):
    """Opt-in single Fill per deployed provider in a disposable profile with a synthetic English capture."""
    page=frame.page
    frame.get_by_role('button',name='Automatic',exact=True).click()
    for provider,url in [('ChatGPT','https://chatgpt.com/'),('Gemini','https://gemini.google.com/app')]:
        ai=page.context.new_page()
        started=False
        try:
            resp=ai.goto(url,wait_until='domcontentloaded',timeout=20000)
            if resp is None or resp.status>=400:
                print('PUBLIC',provider,'unverified: page unavailable',resp.status if resp else 'no status',flush=True)
                continue
            # Do not sign in, interact with a challenge, enable apps, or accept provider terms.
            editor=ai.locator('textarea:visible,[contenteditable="true"]:visible').first
            try: editor.wait_for(timeout=10000)
            except BrowserTimeout:
                print('PUBLIC',provider,'unverified: no public composer',flush=True)
                continue
            if ai.locator('[aria-modal="true"]:visible,dialog[open]:visible').count():
                print('PUBLIC',provider,'unverified: provider requires an interaction',flush=True)
                continue
            page.bring_to_front()
            ai.wait_for_function('document.hidden',polling=200,timeout=5000)
            ai.evaluate("() => {window.asbProbeVisible=0;document.addEventListener('visibilitychange',()=>{if(!document.hidden)window.asbProbeVisible++})}")
            frame.get_by_role('combobox',name='AI tab').click()
            frame.get_by_role('option',name=provider,exact=True).click()
            fill=frame.get_by_role('button',name='Fill',exact=True)
            fill.click();started=True
            done=frame.get_by_text('Definitions filled automatically.',exact=False)
            failed=frame.get_by_text('Relay diagnostics',exact=True)
            fill.wait_for(state='visible',timeout=75000)
            expect(fill).to_be_enabled(timeout=10000)
            if done.is_visible():
                expect(frame.get_by_role('button',name='Export',exact=True)).to_be_enabled()
                assert page.evaluate('!document.hidden') and ai.evaluate('document.hidden && window.asbProbeVisible===0')
                print('PUBLIC',provider,'PASS background Fill, English validation, field update and Export readiness',flush=True)
            else:
                if not failed.locator('..').evaluate('el=>el.open'):failed.click()
                print('PUBLIC',provider,'unverified:',frame.locator('details[open] code').inner_text(),flush=True)
        except (BrowserError,AssertionError):
            status=frame.locator('details').filter(has=frame.get_by_text('Relay diagnostics',exact=True)).locator('code')
            print('PUBLIC',provider,'unverified: wait did not complete.',
                status.text_content(timeout=1500) if started and provider=='Gemini' and status.count() else '',flush=True)
        finally:
            ai.close()
            if started:
                expect(frame.get_by_role('button',name='Fill',exact=True)).to_be_enabled(timeout=25000)
    frame.get_by_role('combobox',name='AI tab').click()
    frame.get_by_role('option',name='ChatGPT',exact=True).click()
    frame.get_by_role('button',name='Manual',exact=True).click()
