import {readFileSync} from 'fs';
import {resolve} from 'path';

const source=readFileSync(resolve(__dirname,'../../../extension/public/json-relay/content.js'),'utf8');
function provider(location={hostname:'chatgpt.com',pathname:'/c/test'}, globals={}){
    let receive!:Function;
    const runtime={onMessage:{addListener:(listener:Function)=>{receive=listener;}},sendMessage:async()=>({})};
    new Function('chrome','location','globalThis',source)({runtime},location,globals);
    return (action:string,requestId:string,prompt='test prompt',includeDiagnostics=false)=>{
        let answer:any;
        receive({namespace:'asb-json-relay',action,requestId,prompt,includeDiagnostics},{},(value:any)=>{answer=value;});
        return answer;
    };
}
beforeEach(()=>{jest.useFakeTimers();document.body.innerHTML='<form><textarea name="prompt"></textarea><button type="submit">Send</button></form>';});
afterEach(()=>{jest.clearAllTimers();jest.useRealTimers();document.body.replaceChildren();});
test('hidden-tab style remount, nested response blocks, no completion controls and replay of a lost acknowledgement',async()=>{
    const run=provider(), id='test-unique-receipt';
    const initial=document.createElement('article');
    initial.dataset.turn='assistant';initial.innerHTML='<div class="markdown">old response</div>';
    document.body.prepend(initial);
    let sends=0;
    const complete=JSON.stringify({translation:'行'.repeat(4800),_asbReceipt:id});
    document.querySelector('form')!.onsubmit=e=>{
        e.preventDefault();sends++;
        initial.outerHTML=initial.outerHTML;
        const turn=document.createElement('article');turn.dataset.turn='assistant';
        turn.innerHTML='<div data-message-author-role="assistant"><div class="markdown">Reasoning</div><div class="markdown"><pre><code></code></pre></div></div>';
        turn.querySelector('code')!.textContent=complete.slice(0,-1);
        document.body.append(turn);
        setTimeout(()=>{const copy=turn.cloneNode(true) as HTMLElement;copy.querySelector('code')!.textContent=complete;copy.append(copy.querySelector('pre')!.parentElement!.cloneNode(true));turn.replaceWith(copy);},6500);
    };
    expect(run('RUN',id).pending).toBe(true);
    await jest.advanceTimersByTimeAsync(5000);
    expect(run('RUN',id).pending).toBe(true);
    expect(run('STATUS','unrelated').ok).toBe(false);
    await jest.advanceTimersByTimeAsync(7000);
    expect(run('STATUS',id)).toEqual({ok:true,response:complete});
    expect(sends).toBe(1);
});
test('valid partial JSON stays pending until this turn finishes; old controls do not count',async()=>{
    const run=provider(),id='late-actions';
    const old=document.createElement('article');old.dataset.turn='assistant';
    old.innerHTML='<div class="markdown">old</div><button data-testid="copy-turn-action-button"></button>';
    document.body.append(old);
    document.querySelector('form')!.onsubmit=e=>{
        e.preventDefault();const turn=document.createElement('section');turn.dataset.turn='assistant';
        turn.innerHTML='<div class="markdown">{"translation":"partial"}</div>';document.body.append(turn);
        setTimeout(()=>{turn.innerHTML='<div class="markdown">{"translation":"final"}</div><button data-testid="copy-turn-action-button"></button>';},8000);
    };
    run('RUN',id);await jest.advanceTimersByTimeAsync(6500);expect(run('STATUS',id).pending).toBe(true);
    await jest.advanceTimersByTimeAsync(6000);expect(run('STATUS',id).response).toBe('{"translation":"final"}');
});

test('a long generation can be retrieved after the previous three-minute deadline',async()=>{
    const run=provider(),id='long-generation';
    document.querySelector('form')!.onsubmit=e=>{
        e.preventDefault();
        const turn=document.createElement('article');turn.dataset.turn='assistant';
        turn.dataset.isStreaming='true';turn.textContent='{"partial":';document.body.append(turn);
        setTimeout(()=>{turn.textContent='{"final":true}';turn.dataset.isStreaming='false';},190_000);
    };
    run('RUN',id);
    await jest.advanceTimersByTimeAsync(182_000);
    expect(run('STATUS',id).pending).toBe(true);
    await jest.advanceTimersByTimeAsync(12_000);
    expect(run('STATUS',id).response).toBe('{"final":true}');
});

test('lost start acknowledgement and a restarted background worker recover the same page result',async()=>{
    const {transpile,ModuleKind}=require('typescript');
    const background=readFileSync(resolve(__dirname,'../../../extension/src/services/json-relay-background.ts'),'utf8');
    const script=transpile(background,{module:ModuleKind.CommonJS});
    const tab={id:19,url:'https://chatgpt.com/c/test'};
    const sendMessage=jest.fn(async(_tab:number,message:{action:string})=>{
        if(message.action==='RUN')throw Error('channel disconnected after click');
        return {ok:true,response:'original result'};
    });
    function worker(){
        let listener!:Function;
        const api={runtime:{onMessage:{addListener:(fn:Function)=>{listener=fn;}}},
            tabs:{query:async()=>[tab],get:async()=>tab,sendMessage},scripting:{executeScript:async()=>{}}};
        const exported:any={};
        new Function('browser','exports',script)(api,exported);
        exported.initJsonRelay();
        return (message:object)=>new Promise<any>(resolve=>listener(message,{},resolve));
    }
    const ticket=await worker()({action:'ASB_JSON_RELAY_RUN',provider:'chatgpt',prompt:'test',requestId:'request-123'});
    expect(ticket.response).toBe('original result');
    expect((await worker()({action:'ASB_RELAY_RESULT',provider:'chatgpt',tabId:19,requestId:'request-123'})).response).toBe('original result');
    expect(sendMessage.mock.calls.map(([,m])=>m.action)).toEqual(['RUN','STATUS','STATUS']);
});

test('unrecognized assistant markup can deliver only a complete object carrying this exact request receipt',async()=>{
    const run=provider(),id='markup-changed';
    document.querySelector('form')!.onsubmit=e=>{
        e.preventDefault();const main=document.createElement('main');
        main.innerHTML='<pre>{"prior":true,"_asbReceipt":"old"}</pre><section class="new-ui"><pre></pre></section>';
        main.querySelector('section pre')!.textContent=JSON.stringify({current:true,_asbReceipt:id});
        document.body.append(main);
    };
    run('RUN',id);await jest.advanceTimersByTimeAsync(5000);
    expect(JSON.parse(run('STATUS',id).response)).toEqual({current:true,_asbReceipt:id});
});

function routeFixture(pathname:string, onSubmit:()=>void){
    const location={hostname:'chatgpt.com',pathname};
    const relay=provider(location);
    const id='3fe67e1c-test-request';
    document.querySelector('form')!.onsubmit=e=>{
        e.preventDefault();
        document.querySelector('textarea')!.value='';
        onSubmit();
    };
    return {location,id,start:()=>relay('RUN',id),status:()=>relay('STATUS',id)};
}

function appendTurn(role:'assistant'|'user', text:string){
    const turn=document.createElement('article');
    turn.dataset.turn=role;
    turn.dataset.messageStatus='complete';
    turn.textContent=text;
    document.body.append(turn);
    return turn;
}

test.each([
    ['/', '/c/new-chat', '/c/new-chat/'],
    ['/g/g-p-private-title/project','/g/g-p-private-title/c/new-chat','/c/new-chat'],
    ['/g/g-p-private-title/project','/','/g/g-p-private-title/c/new-chat'],
    ['/c/new-chat','/g/g-p-private-title/c/new-chat','/c/new-chat/'],
    ['/g/g-p-0123456789abcdef0123456789abcdef-private-title/project',
        '/g/g-p-0123456789abcdef0123456789abcdef/c/new-chat','/c/new-chat/'],
])('keeps the submitted request across %s → %s → %s',async(start,intermediate,end)=>{
    const fixture=routeFixture(start,()=>{
        fixture.location.pathname=intermediate;
        // History hydrates before the request appears in the new thread.
        appendTurn('user','historical question');
        appendTurn('assistant','{"old":true}');
        setTimeout(()=>{
            fixture.location.pathname=end;
            appendTurn('assistant',JSON.stringify({current:true,_asbReceipt:fixture.id}));
        },4200);
    });
    const log=jest.spyOn(console,'info').mockImplementation(()=>{});
    try {
        fixture.start();
        await jest.advanceTimersByTimeAsync(4200);
        expect(fixture.status()).toEqual({ok:true,pending:true});
        await jest.advanceTimersByTimeAsync(6000);
        expect(JSON.parse(fixture.status().response)).toEqual({current:true,_asbReceipt:fixture.id});
        const diagnostics=JSON.stringify(log.mock.calls);
        expect(diagnostics).toContain('route');
        for(const privateValue of ['private-title','new-chat','"old"',fixture.id])expect(diagnostics).not.toContain(privateValue);
    } finally {log.mockRestore();}
});

test('a remounted request user turn identifies the following completed answer without a receipt',async()=>{
    const fixture=routeFixture('/g/g-p-fixture/project',()=>{
        fixture.location.pathname='/g/g-p-fixture/c/new';
        appendTurn('assistant','{"stale":true}');
        setTimeout(()=>{
            appendTurn('user','submitted prompt '+fixture.id);
            appendTurn('assistant','{"mine":true}');
        },3500);
    });
    fixture.start();
    await jest.advanceTimersByTimeAsync(3400);
    expect(fixture.status()).toEqual({ok:true,pending:true});
    await jest.advanceTimersByTimeAsync(6500);
    expect(fixture.status().response).toBe('{"mine":true}');
});

test.each([
    ['/c/original','/c/unrelated'],
    ['/g/g-p-project/c/original','/g/g-p-project/c/unrelated'],
    ['/g/g-p-project/project','/g/g-p-unrelated/c/new'],
    ['/c/original','/settings'],
])('rejects unrelated navigation from %s to %s even with the submitted turn still mounted',async(from,to)=>{
    const fixture=routeFixture(from,()=>{
        appendTurn('user','submitted '+fixture.id);
        appendTurn('assistant',JSON.stringify({_asbReceipt:fixture.id}));
        setTimeout(()=>{fixture.location.pathname=to;},500);
    });
    fixture.start();
    await jest.advanceTimersByTimeAsync(6000);
    expect(fixture.status()).toMatchObject({ok:false,error:expect.stringContaining('Conversation changed after submission')});
});

test('a landing page binds the first thread ID and rejects a redirect to a second even before a reply',async()=>{
    const fixture=routeFixture('/',()=>{
        fixture.location.pathname='/c/first';
        setTimeout(()=>{fixture.location.pathname='/c/other';appendTurn('assistant','{"other":true}');},1600);
    });
    fixture.start();await jest.advanceTimersByTimeAsync(6000);
    expect(fixture.status()).toMatchObject({ok:false,error:expect.stringContaining('Conversation changed after submission')});
});

test('the navigation event sees a different conversation even when both redirects occur between polls',async()=>{
    const location={hostname:'chatgpt.com',pathname:'/c/original'};
    const navigation=new EventTarget();
    const run=provider(location,{navigation}),id='rapid-redirect';
    document.querySelector('form')!.onsubmit=e=>{
        e.preventDefault();
        for(const path of ['/c/different','/c/original']){
            location.pathname=path;
            navigation.dispatchEvent(new Event('currententrychange'));
        }
        appendTurn('assistant',JSON.stringify({_asbReceipt:id}));
    };
    run('RUN',id);await jest.advanceTimersByTimeAsync(5000);
    expect(run('STATUS',id)).toMatchObject({ok:false,error:expect.stringContaining('Conversation changed after submission')});
});

test('route hydration skips a mismatched receipt and stops on a subsequent user turn',async()=>{
    const fixture=routeFixture('/',()=>{
        fixture.location.pathname='/c/new';
        appendTurn('user','submitted '+fixture.id);
        appendTurn('assistant',JSON.stringify({reference:fixture.id,_asbReceipt:'previous-request'}));
        setTimeout(()=>{
            appendTurn('user','another request');
            appendTurn('assistant',JSON.stringify({_asbReceipt:fixture.id}));
        },4000);
    });
    fixture.start();await jest.advanceTimersByTimeAsync(4200);
    expect(fixture.status()).toEqual({ok:true,pending:true});
    await jest.advanceTimersByTimeAsync(2500);
    expect(fixture.status()).toMatchObject({ok:false,error:expect.stringContaining('Another user turn')});
});

test('project initialization can replace the composer long before a background reply is mounted',async()=>{
    const location={hostname:'chatgpt.com',pathname:'/g/g-p-project/project'};
    const run=provider(location), id='slow-project';
    document.querySelector('form')!.onsubmit=e=>{
        e.preventDefault();
        location.pathname='/g/g-p-project/c/new';
        // The detached textarea still has the submitted text, the live composer is empty.
        document.querySelector('form')!.innerHTML='<textarea name="prompt"></textarea>';
        setTimeout(()=>appendTurn('assistant',JSON.stringify({_asbReceipt:id})),24_000);
    };
    run('RUN',id);await jest.advanceTimersByTimeAsync(20_000);
    expect(run('STATUS',id)).toEqual({ok:true,pending:true});
    await jest.advanceTimersByTimeAsync(8000);
    expect(run('STATUS',id).response).toBe(JSON.stringify({_asbReceipt:id}));
});

test('a private draft is preserved; a later explicit Fill can send from a cleared composer',async()=>{
    const run=provider(),input=document.querySelector('textarea')!;
    input.value='private unfinished sentence';
    let clicks=0;
    document.querySelector('form')!.onsubmit=e=>{e.preventDefault();clicks++;input.value='';appendTurn('assistant','{"_asbReceipt":"second-request"}');};
    run('RUN','first-request');await jest.advanceTimersByTimeAsync(5000);
    expect(input.value).toBe('private unfinished sentence');expect(clicks).toBe(0);
    expect(run('STATUS','first-request').error).toMatch(/draft/i);
    input.value='';run('RUN','second-request');await jest.advanceTimersByTimeAsync(5000);
    expect(run('STATUS','second-request').response).toContain('second-request');expect(clicks).toBe(1);
});

function chatEditor(html:string){
    const input=document.createElement('div');
    input.id='prompt-textarea';
    input.className='ProseMirror';
    input.setAttribute('contenteditable','true');
    input.innerHTML='<p>'+html+'<br class="ProseMirror-trailingBreak"></p>';
    document.querySelector('textarea')!.replaceWith(input);
    return input;
}
const suggestion='<span class="ProseMirror-widget" contenteditable="false">Suggested question<kbd>Press Tab to accept</kbd></span>';

test.each([
    suggestion,
    '<span aria-hidden="true" contenteditable="false">Outra pergunta</span>',
    '<span contenteditable="false">Suggested question <kbd>Tab</kbd></span>',
    '<span contenteditable="false" data-ghost-text>次の質問</span>',
])('ChatGPT Fill sends only the prompt when the editor contains a decoration %s',async hint=>{
    const input=chatEditor(hint),run=provider(),id='suggestion-only';
    const sent:string[]=[];
    document.querySelector('form')!.onsubmit=e=>{
        e.preventDefault();
        sent.push(input.textContent!);
        appendTurn('assistant',JSON.stringify({_asbReceipt:id}));
    };
    // jsdom has no editing transaction. The installed browser test uses the real one.
    const original=Object.getOwnPropertyDescriptor(document,'execCommand');
    Object.defineProperty(document,'execCommand',{configurable:true,value:(_name:string,_ui:boolean,text:string)=>{
        input.textContent=text;
        return true;
    }});
    try{
        run('RUN',id,'First line\nSecond line');
        await jest.advanceTimersByTimeAsync(5000);
        const result=run('STATUS',id,'',true);
        expect(result.response).toBe(JSON.stringify({_asbReceipt:id}));
        expect(sent).toEqual(['For this request, append "_asbReceipt": "suggestion-only" as the LAST top-level property in your completed JSON object.\nFirst line\nSecond line']);
        expect(result.diagnostics).not.toContain('Suggested question');
    }finally{
        if(original)Object.defineProperty(document,'execCommand',original);
        else Reflect.deleteProperty(document,'execCommand');
    }
});

test.each([
    'Suggested question',
    'Press Tab to accept',
    '<span>私</span>'+suggestion,
    suggestion+'<strong>draft</strong>',
    '<span contenteditable="false">@someone</span>',
    '<span class="ProseMirror-widget"><span contenteditable="true">draft</span></span>',
])('preserves accepted suggestions, literal text, mixed drafts and mentions: %s',async html=>{
    const input=chatEditor(html),before=input.innerHTML,run=provider();
    const send=jest.fn((e:Event)=>e.preventDefault());
    document.querySelector('form')!.addEventListener('submit',send);
    run('RUN','real-draft');
    await jest.advanceTimersByTimeAsync(5000);
    expect(run('STATUS','real-draft').error).toMatch(/draft/i);
    expect(input.innerHTML).toBe(before);
    expect(send).not.toHaveBeenCalled();
});

test('a draft restored on focus is protected before the first edit',async()=>{
    const input=chatEditor(suggestion),run=provider();
    input.tabIndex=0;
    input.onfocus=()=>{input.textContent='restored draft';};
    const send=jest.fn((e:Event)=>e.preventDefault());
    document.querySelector('form')!.addEventListener('submit',send);
    run('RUN','focus-race');
    await jest.advanceTimersByTimeAsync(5000);
    expect(run('STATUS','focus-race').error).toMatch(/changed on focus/i);
    expect(input.textContent).toBe('restored draft');
    expect(send).not.toHaveBeenCalled();
});

test('a ChatGPT hint marker never authorizes edits to a Gemini composer',async()=>{
    const input=chatEditor(suggestion),before=input.innerHTML;
    input.className='ql-editor';
    const run=provider({hostname:'gemini.google.com',pathname:'/app/test'});
    run('RUN','other-provider');
    await jest.advanceTimersByTimeAsync(5000);
    expect(run('STATUS','other-provider').error).toMatch(/draft/i);
    expect(input.innerHTML).toBe(before);
});

test('rebinds a composer replaced after insertion; ignores send controls from a different form',async()=>{
    document.body.innerHTML='<form id="decoy"><button aria-label="Send">Send</button></form><form id="chat"><textarea id="mobile-composer-prompt"></textarea><button type="button" aria-label="Start dictation"></button></form>';
    const run=provider(),id='replacement';
    let wrong=0,sends=0;document.querySelector<HTMLFormElement>('#decoy')!.onsubmit=e=>{e.preventDefault();wrong++;};
    const chat=document.querySelector<HTMLFormElement>('#chat')!;
    chat.querySelector('textarea')!.oninput=()=>setTimeout(()=>{
        chat.innerHTML='<textarea id="mobile-composer-prompt"></textarea><button type="submit" disabled aria-label="送信"></button>';
        setTimeout(()=>{chat.querySelector('button')!.disabled=false;},800);
    },100);
    chat.onsubmit=e=>{e.preventDefault();sends++;expect(chat.querySelector('textarea')!.value).toContain(id);appendTurn('assistant',JSON.stringify({_asbReceipt:id}));};
    run('RUN',id);await jest.advanceTimersByTimeAsync(9000);
    expect(wrong).toBe(0);expect(sends).toBe(1);expect(run('STATUS',id).response).toContain(id);
});

test('an Enter-only provider composer submits once and the public /uc/ reply can be collected as plain JSON',async()=>{
    document.body.innerHTML='<footer><div data-composer-root><textarea id="mobile-composer-prompt"></textarea><button type="button" aria-label="Start dictation"></button></div></footer><main><ol></ol></main>';
    const location={hostname:'chatgpt.com',pathname:'/'},run=provider(location),id='guest-receipt';
    const input=document.querySelector('textarea')!;let sends=0;
    input.onkeydown=e=>{if(e.key!=='Enter')return;e.preventDefault();sends++;
        input.value='';location.pathname='/uc/guest-thread';
        document.querySelector('ol')!.innerHTML='<li><section aria-label="DIL content"><p></p></section><button aria-label="Copy response"></button></li>';
        document.querySelector('p')!.textContent=JSON.stringify({ok:true,_asbReceipt:id});};
    run('RUN',id);await jest.advanceTimersByTimeAsync(14000);
    expect(sends).toBe(1);expect(JSON.parse(run('STATUS',id).response)).toEqual({ok:true,_asbReceipt:id});
});

test('a replacement containing a user draft wins the race and no action is dispatched',async()=>{
    const run=provider(),form=document.querySelector('form')!;
    let sends=0;form.onsubmit=e=>{e.preventDefault();sends++;};
    form.querySelector('textarea')!.oninput=()=>{form.innerHTML='<textarea name="prompt">my new draft</textarea><button type="submit"></button>';};
    run('RUN','new-draft');await jest.advanceTimersByTimeAsync(4000);
    expect(sends).toBe(0);expect(form.querySelector('textarea')!.value).toBe('my new draft');
    expect(run('STATUS','new-draft').error).toMatch(/draft/i);
});

test('an unacknowledged click is never followed by Enter or a second click',async()=>{
    const run=provider(),form=document.querySelector('form')!;
    let clicks=0,keys=0;form.onsubmit=e=>{e.preventDefault();clicks++;};form.onkeydown=()=>{keys++;};
    run('RUN','no-ack');await jest.advanceTimersByTimeAsync(26_000);
    expect(run('STATUS','no-ack').error).toMatch(/not confirmed/i);
    expect(clicks).toBe(1);expect(keys).toBe(0);
});

test('a disabled send or missing composer preserves privacy, never presses Enter and releases the request',async()=>{
    const location={hostname:'chatgpt.com',pathname:'/g/g-p-private-project/c/secret-thread'};
    const run=provider(location),input=document.querySelector('textarea')!;
    const button=document.querySelector('button')!;button.disabled=true;
    let keys=0;input.onkeydown=()=>{keys++;};
    run('RUN','08c2cf11-full-secret-request','private study sentence');
    await jest.advanceTimersByTimeAsync(13_000);
    const first=run('STATUS','08c2cf11-full-secret-request','',true);
    expect(first.error).toMatch(/disabled/i);
    expect(first.diagnostics).toMatch(/control=disabled/);
    expect(first.diagnostics).toContain('method=none');
    for(const secret of ['secret-thread','private-project','private study sentence','full-secret-request','https:'])expect(first.diagnostics).not.toContain(secret);
    expect(keys).toBe(0);expect(input.value).toBe('');
    document.body.innerHTML='<form><textarea placeholder="Search archive"></textarea><button type="submit">Search</button></form>';
    run('RUN','lookup-test');await jest.advanceTimersByTimeAsync(13_000);
    expect(run('STATUS','lookup-test').error).toMatch(/no editable/i);
    expect(document.querySelector('textarea')!.value).toBe('');
});

test('two consecutive requests correlate the right answer and discard an old receipt quoted alongside this request ID',async()=>{
    const run=provider(),form=document.querySelector('form')!,input=document.querySelector('textarea')!;
    let submissions=0;
    form.onsubmit=e=>{
        e.preventDefault();submissions++;
        const id=JSON.parse(input.value.split('"_asbReceipt": ')[1].split(' as the LAST')[0]);input.value='';
        appendTurn('assistant',JSON.stringify({mentioned:id,_asbReceipt:'someone-else'}));
        setTimeout(()=>appendTurn('assistant','Here is the result.\n'+JSON.stringify({sequence:submissions,_asbReceipt:id})),800);
    };
    for(const [index,id] of ['one-receipt','two-receipt'].entries()){
        run('RUN',id);await jest.advanceTimersByTimeAsync(5000);
        const result=run('STATUS',id,'',true);
        expect(result.response).toContain('"sequence":'+(index+1));
        expect(result.diagnostics).toContain('ack=reply-receipt');
        expect(result.diagnostics).toContain('extraction=delivered');
    }
    expect(submissions).toBe(2);
});

test('tab discovery ignores settings and discarded tabs, probes eligible conversations and only dispatches to the ready tab',async()=>{
    const {transpile,ModuleKind}=require('typescript');
    const script=transpile(readFileSync(resolve(__dirname,'../../../extension/src/services/json-relay-background.ts'),'utf8'),{module:ModuleKind.CommonJS});
    const tabs=[
        {id:1,url:'https://chatgpt.com/settings',lastAccessed:40},
        {id:2,url:'https://chatgpt.com/c/sleeping',lastAccessed:50,discarded:true},
        {id:3,url:'https://chatgpt.com/',lastAccessed:20},
        {id:4,url:'https://chatgpt.com/g/g-p-test/c/ready',lastAccessed:10},
    ];
    let listener!:Function;
    const send=jest.fn(async(id:number,m:{action:string})=>m.action==='PING'?{ok:true,provider:'chatgpt',composer:id===4}:{ok:true,pending:true});
    const api={runtime:{onMessage:{addListener:(fn:Function)=>listener=fn}},tabs:{query:async()=>tabs,sendMessage:send},scripting:{executeScript:async()=>{}}};
    const exported:any={};new Function('browser','exports',script)(api,exported);exported.initJsonRelay();
    const reply:any=await new Promise(resolve=>listener({action:'ASB_JSON_RELAY_RUN',provider:'chatgpt',prompt:'hello',requestId:'tab-choice'},{},resolve));
    expect(reply.tabId).toBe(4);
    expect(send.mock.calls.map(([id,m])=>[id,m.action])).toEqual([[3,'PING'],[4,'PING'],[4,'RUN']]);
});

test('provider send buttons linked by form attribute and a late composer work without touching another form',async()=>{
    document.body.innerHTML='<form role="search"><textarea placeholder="Search"></textarea><button>Search</button></form>';
    const run=provider(),id='late-form';let sends=0;
    run('RUN',id);
    setTimeout(()=>{
        document.body.insertAdjacentHTML('beforeend','<form id="chat"><textarea name="prompt"></textarea></form><button aria-label="Enviar mensagem" type="submit" form="chat"></button>');
        document.querySelector<HTMLFormElement>('#chat')!.onsubmit=e=>{e.preventDefault();sends++;appendTurn('assistant',JSON.stringify({_asbReceipt:id}));};
    },1000);
    await jest.advanceTimersByTimeAsync(6000);
    expect(sends).toBe(1);expect(run('STATUS',id).response).toContain(id);
    expect(document.querySelector('textarea')!.value).toBe('');
});

test('the active Portuguese Gemini stop control prevents importing even a complete receipt while the answer streams',async()=>{
    document.body.innerHTML='<input-area-v2><textarea></textarea><button aria-label="Enviar mensagem"></button></input-area-v2>';
    const run=provider({hostname:'gemini.google.com',pathname:'/app/test'}),id='live-gemini';
    const control=document.querySelector('button')!;
    control.onclick=()=>{
        document.querySelector('textarea')!.value='';
        control.setAttribute('aria-label','Parar resposta');
        const turn=document.createElement('model-response');
        turn.innerHTML='<message-content><code-block><pre><code></code></pre></code-block></message-content>';
        const code=turn.querySelector('code')!;
        code.textContent=JSON.stringify({version:1,_asbReceipt:id});document.body.append(turn);
        setTimeout(()=>{
            code.textContent=JSON.stringify({version:2,_asbReceipt:id});
            control.setAttribute('aria-label','Enviar mensagem');
            turn.insertAdjacentHTML('beforeend','<button aria-label="Copiar"></button>');
        },9000);
    };
    run('RUN',id);await jest.advanceTimersByTimeAsync(6500);
    expect(run('STATUS',id).pending).toBe(true);
    await jest.advanceTimersByTimeAsync(8000);
    expect(JSON.parse(run('STATUS',id).response).version).toBe(2);
});

test('Gemini hydrates the submitted turn in a hidden infinite scroller and ignores an incomplete visible code window',async()=>{
    const id='lazy-gemini', complete=JSON.stringify({translation:'terminou',_asbReceipt:id});
    document.body.innerHTML='<infinite-scroller></infinite-scroller><input-area-v2><textarea></textarea><button aria-label="Enviar mensagem"></button></input-area-v2>';
    const history=document.querySelector('infinite-scroller')!;
    let offset=0;
    Object.defineProperties(history,{
        clientHeight:{value:100},scrollHeight:{value:900},
        scrollTop:{get:()=>offset,set:(y:number)=>{offset=y;}}
    });
    history.addEventListener('scroll',()=>{
        if(!offset || history.querySelector('model-response'))return;
        history.insertAdjacentHTML('beforeend','<model-response><message-content><code-block><pre>{"partial":true}</pre><pre hidden></pre></code-block></message-content><message-actions><copy-button><button aria-label="Copy"></button></copy-button></message-actions></model-response>');
        history.querySelector('[hidden]')!.textContent=complete;
    });
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    try{
        document.querySelector('button')!.onclick=()=>{
            history.innerHTML='<user-query></user-query>';
            history.firstElementChild!.textContent=document.querySelector('textarea')!.value;
            document.querySelector('textarea')!.value='';
        };
        const run=provider({hostname:'gemini.google.com',pathname:'/app/test'});
        run('RUN',id);
        await jest.advanceTimersByTimeAsync(7000);
        expect(run('STATUS',id).response).toBe(complete);
        expect(offset).toBeGreaterThan(0);
    }finally{Reflect.deleteProperty(document,'hidden');}
});

test('Gemini can recycle an earlier assistant element for the submitted turn without a foreground remount',async()=>{
    const id='gemini-recycle-private-id',run=provider({hostname:'gemini.google.com',pathname:'/app/private-conversation'});
    document.body.innerHTML='<infinite-scroller><model-response><message-content>first</message-content></model-response><model-response><message-content>second</message-content></model-response></infinite-scroller><input-area-v2><textarea></textarea><button aria-label="Enviar mensagem"></button></input-area-v2>';
    const history=document.querySelector('infinite-scroller')!;
    const recycled=history.firstElementChild!;
    const complete=JSON.stringify({ja:'明日は晴れる。'.repeat(900),_asbReceipt:id});
    document.querySelector('button')!.onclick=()=>{
        const input=document.querySelector('textarea')!;
        const user=document.createElement('user-query');user.textContent=input.value;input.value='';history.append(user,recycled);
        recycled.innerHTML='<message-content><code-block><pre></pre></code-block></message-content>';
        const code=recycled.querySelector('pre')!;
        code.textContent=JSON.stringify({mentioned:id,_asbReceipt:'old'});
        setTimeout(()=>{code.textContent=complete.slice(0,-2);},2000);
        setTimeout(()=>{code.textContent=complete;},6000);
    };
    run('RUN',id,'Private vocabulary and sentence');await jest.advanceTimersByTimeAsync(5500);
    const pending=run('STATUS',id,'',true);
    expect(pending.pending).toBe(true);
    for(const field of ['submittedMs=', 'turns=2', 'user=matched','chars=', 'mutationAgeMs=', 'historyMutationAgeMs=',
        'visibility=', 'focus=', 'viewport=', 'scrollAttempts=', 'scrollMoves=', 'collection='])expect(pending.diagnostics).toContain(field);
    for(const secret of [id,'private-conversation','Private vocabulary','明日は晴れる','"ja"'])expect(pending.diagnostics).not.toContain(secret);
    await jest.advanceTimersByTimeAsync(6000);
    const finished=run('STATUS',id,'',true);
    expect(finished.response).toBe(complete);
    expect(finished.diagnostics).toContain('receipt=matched');
    expect(finished.diagnostics).toContain('collection=collected');
    await jest.advanceTimersByTimeAsync(5000);
    expect(run('STATUS',id,'',true).diagnostics).toBe(finished.diagnostics);
});

test('Gemini status distinguishes a frozen tab, delivery after thaw and a discarded document without sending another prompt',async()=>{
    const {transpile,ModuleKind}=require('typescript');
    const script=transpile(readFileSync(resolve(__dirname,'../../../extension/src/services/json-relay-background.ts'),'utf8'),{module:ModuleKind.CommonJS});
    const tab={id:12,url:'https://gemini.google.com/app/test',active:false,frozen:true,discarded:false};
    let listener!:Function;
    const sendMessage=jest.fn(async()=>({ok:true,response:'received',diagnostics:'stage=collected'}));
    const api={runtime:{onMessage:{addListener:(fn:Function)=>listener=fn}},tabs:{get:async()=>tab,sendMessage}};
    const exported:any={};new Function('browser','exports',script)(api,exported);exported.initJsonRelay();
    const read=()=>new Promise(resolve=>listener({action:'ASB_RELAY_RESULT',provider:'gemini',tabId:tab.id,requestId:'test-id'},{},resolve));
    expect(await read()).toEqual({ok:true,pending:true,tabState:'frozen'});
    expect(sendMessage).not.toHaveBeenCalled();
    tab.frozen=false;
    expect(await read()).toMatchObject({response:'received',tabState:'background-tab'});
    tab.discarded=true;
    expect(await read()).toMatchObject({ok:false,tabState:'discarded'});
    expect(sendMessage).toHaveBeenCalledTimes(1);
    expect(sendMessage).toHaveBeenCalledWith(tab.id,expect.objectContaining({action:'STATUS',requestId:'test-id'}));
});
