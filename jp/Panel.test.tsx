import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import Panel from './Panel';
import { defaults } from './Readings';
import { prompt } from './Study';
import question from './fixtures/question.json';
import salmon from './fixtures/gemini-salmon.json';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom does not provide browser blob URLs.
beforeAll(() => {
    URL.createObjectURL = jest.fn(() => 'blob:http://localhost/preview');
    URL.revokeObjectURL = jest.fn();
});

test.each([
    [question,'どうしてそんな 事[じ]を 聞[き]くの？'],
    [salmon,'あら　シャケ 嫌[きら]いだったっけ？']
] as const)('manual and relay apply the same whole-sentence data and discard late replies after identity changes (case %#)', async (sample,reading) => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    const raw = JSON.stringify(sample);
    const onFields = jest.fn();
    const service = async ({texts=[]}:{texts?:string[]}) => ({tokens:texts.map(text=>[{text}])});
    let finish!: (result: {ok:boolean; response:string}) => void;
    const relay = jest.fn(() => new Promise<{ok:boolean; response:string}>(resolve => { finish = resolve; }));
    const identity = { sentence: sample.sentence, focusTerms: [], definitionLanguage: 'pt-BR' as const };
    const button = (name: string) => Array.from(host.querySelectorAll('button')).find(b => b.textContent === name)!;
    const field = (name:string) => {
        const label = Array.from(host.querySelectorAll('label')).find(label => label.textContent === name)!;
        return label.control as HTMLTextAreaElement;
    };
    const type = async (name:string, value:string) => {
        const control=field(name);
        await act(async () => {
            Object.getOwnPropertyDescriptor(control instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value')!.set!.call(control,value);
            control.dispatchEvent(new Event('input',{bubbles:true}));
        });
    };
    const last = () => onFields.mock.calls.at(-1)?.[0];
    try {
        await act(async () => root.render(<Panel {...identity} sentenceHost={host} initialTerm="" prefs={defaults}
            save={jest.fn()} service={service} relay={relay} onFields={onFields}/>));
        Object.defineProperty(navigator,'clipboard',{configurable:true,value:{readText:async()=>raw}});
        await act(async () => button('Paste JSON').click());
        const manual=last();
        expect(manual.ProductionCue).toBe(sample.production.cue);
        Object.defineProperty(navigator,'clipboard',{configurable:true,value:{readText:async()=>{throw Error('Permission denied');}}});
        await act(async()=>button('Paste JSON').click());
        const fallback=field('Japanese JSON');
        expect(document.activeElement).toBe(fallback);
        const paste=new Event('paste',{bubbles:true,cancelable:true});
        Object.defineProperty(paste,'clipboardData',{value:{getData:()=>raw}});
        await act(async()=>{fallback.dispatchEvent(paste);});
        expect(last()).toEqual(manual);
        await act(async () => button('Automatic').click());
        expect(last()).toEqual(manual);
        await act(async () => button('Fill').click());
        expect(relay).toHaveBeenCalledWith({provider:'chatgpt',prompt:prompt(identity),requestId:expect.any(String)});
        await act(async () => finish({ok:true,response:raw}));
        expect(last()).toEqual(manual);

        await type('Sentence furigana',reading);
        expect(last().Reading).toBe(reading);
        await act(async()=>button('Fill').click());
        await act(async()=>finish({ok:true,response:raw}));
        expect(last().Reading).toBe(reading);

        await act(async () => button('Fill').click());
        await type('Focus (optional)','聞く');
        await act(async () => finish({ok:true,response:raw}));
        expect(last()).toBeNull();
        expect(host.querySelector('iframe')).toBeNull();
        expect(button('Fill').disabled).toBe(false);
    } finally {
        act(() => root.unmount());
        host.remove();
        localStorage.clear();
    }
});

test('export waits for offline readings of newly imported card text',async()=>{
    const host=document.createElement('div');
    document.body.appendChild(host);
    const root=createRoot(host), onFields=jest.fn();
    let finish: (()=>void)|undefined;
    const service=async({texts}:{texts:string[]})=>{
        if(texts.includes(question.examples[0].ja)){
            await new Promise<void>(resolve=>{finish=resolve;});
        }
        return {tokens:texts.map(text=>[{text}])};
    };
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{readText:async()=>JSON.stringify(question)}});
    try {
        await act(async()=>root.render(<Panel sentence={question.sentence} initialTerm="" prefs={defaults}
            save={jest.fn()} service={service} onFields={onFields}/>));
        const paste=Array.from(host.querySelectorAll('button')).find(button=>button.textContent==='Paste JSON')!;
        await act(async()=>paste.click());
        expect(finish).toBeDefined();
        expect(onFields.mock.calls.at(-1)?.[0]).toBeNull();
        await act(async()=>finish!());
        expect(onFields.mock.calls.at(-1)?.[0].ProductionCue).toBe(question.production.cue);
    } finally {
        act(()=>root.unmount());
        host.remove();
    }
});

test('the failure disclosure copies the diagnostic, excluding the error message and study content',async()=>{
    const host=document.createElement('div');document.body.append(host);
    const root=createRoot(host),writeText=jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText}});
    const relay=async()=>({ok:false,error:'Could not send. Private example here.',diagnostics:'provider=chatgpt stage=submission control=disabled'});
    const button=(name:string)=>Array.from(host.querySelectorAll('button')).find(b=>b.textContent===name)!;
    try{
        await act(async()=>root.render(<Panel sentence={question.sentence} initialTerm="" prefs={defaults}
            save={jest.fn()} service={async()=>({tokens:[[{text:question.sentence}]]})} relay={relay} onFields={jest.fn()}/>));
        await act(async()=>button('Automatic').click());await act(async()=>button('Fill').click());
        const details=Array.from(host.querySelectorAll('details')).find(d=>d.querySelector('summary')?.textContent==='Relay diagnostics')!;
        expect(details.open).toBe(false);
        await act(async()=>details.querySelector('summary')!.click());
        await act(async()=>button('Copy diagnostics').click());
        expect(writeText).toHaveBeenCalledWith('provider=chatgpt stage=submission control=disabled editor=relay-failed');
        expect(host.textContent).toContain('Copied.');
    }finally{act(()=>root.unmount());host.remove();}
});

test('Gemini diagnostics can be copied during Fill and after Japanese fields are populated in the same editor',async()=>{
    const host=document.createElement('div');document.body.append(host);
    const root=createRoot(host),onFields=jest.fn(),writeText=jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText}});
    localStorage.setItem('asb-json-relay-provider','gemini');
    localStorage.setItem('asb-json-relay-mode','automatic');
    let report!:(line:string)=>void,finish!:(r:{ok:boolean;response:string;diagnostics:string})=>void;
    const relay=jest.fn((_input:unknown,onProgress?:(line:string)=>void)=>{report=onProgress!;return new Promise<{ok:boolean;response:string;diagnostics:string}>(resolve=>{finish=resolve;});});
    const button=(name:string)=>Array.from(host.querySelectorAll('button')).find(b=>b.textContent===name)!;
    const service=async({texts=[]}:{texts?:string[]})=>({tokens:texts.map(text=>[{text}])});
    try{
        await act(async()=>root.render(<Panel sentence={question.sentence} initialTerm="" prefs={defaults}
            save={jest.fn()} service={service} relay={relay} onFields={onFields}/>));
        await act(async()=>button('Fill').click());
        await act(async()=>report('provider=gemini collection=awaiting-turn visibility=hidden'));
        const details=Array.from(host.querySelectorAll('details')).find(d=>d.querySelector('summary')?.textContent==='Relay diagnostics')!;
        act(()=>details.querySelector('summary')!.click());
        await act(async()=>button('Copy diagnostics').click());
        expect(writeText.mock.calls[0][0]).toMatch(/collection=awaiting-turn visibility=hidden editorSampleAgeMs=\d+/);
        await act(async()=>finish({ok:true,response:JSON.stringify(question),diagnostics:'provider=gemini receipt=matched'}));
        expect(onFields.mock.calls.at(-1)?.[0].ProductionCue).toBe(question.production.cue);
        await act(async()=>button('Copy diagnostics').click());
        expect(writeText.mock.calls.at(-1)![0]).toBe('provider=gemini receipt=matched editor=filled');
    }finally{act(()=>root.unmount());host.remove();localStorage.clear();}
});

test('a Japanese sentence stays editable with raw HTML sinks blocked in the video frame', async () => {
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    const sentence = '食べる <i> & 3';
    const service = async ({texts = []}: {texts?: string[]}) => ({
        tokens: texts.map(text => text === sentence ? [{text:'食べる',reading:'たべる'}, {text:' <i> & 3'}] : [{text}]),
    });
    const sink = jest.spyOn(Element.prototype, 'innerHTML', 'set').mockImplementation(() => {
        throw new TypeError('This document requires TrustedHTML assignment.');
    });
    try {
        await act(async () => root.render(<Panel sentence={sentence} sentenceHost={host} initialTerm="食べる"
            prefs={{...defaults, study:'Japanese', color:'#bb3366',size:65}} save={jest.fn()} service={service} onFields={jest.fn()}/>));
        const text = host.querySelector('[lang="ja"] ruby')!;
        expect(text.firstChild!.textContent).toBe('食');
        const reading = text.querySelector('rt')!;
        expect(reading.textContent).toBe('た');
        expect(reading.style.fontSize).toBe('65%');
        expect(reading.style.color).toBe('rgb(187, 51, 102)');
        expect(host.textContent).toContain('べる <i> & 3');
        expect(host.querySelector('i')).toBeNull();
        expect(host.querySelector('[aria-label="Edit focus 1"] rt')?.textContent).toBe('た');
        expect(sink).not.toHaveBeenCalled();
    } finally {
        sink.mockRestore();
        act(() => root.unmount());
        host.remove();
    }
});
