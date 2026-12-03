import {readFileSync} from 'fs';
import {resolve} from 'path';

const source=readFileSync(resolve(__dirname,'../../../extension/public/json-relay/content.js'),'utf8');
function provider(){
    let receive!:Function;
    const runtime={onMessage:{addListener:(listener:Function)=>{receive=listener;}},sendMessage:async()=>({})};
    new Function('chrome','location','globalThis',source)({runtime},{hostname:'chatgpt.com',pathname:'/c/test'},{});
    return (action:string,requestId:string,prompt='test prompt')=>{
        let answer:any;
        receive({namespace:'asb-json-relay',action,requestId,prompt},{},(value:any)=>{answer=value;});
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
