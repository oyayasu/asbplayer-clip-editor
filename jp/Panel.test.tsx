import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import Panel from './Panel';
import { defaults } from './Readings';
import { prompt } from './Study';
import question from './fixtures/question.json';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

test('manual and relay apply the same whole-sentence data and discard late replies after identity changes', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    const raw = JSON.stringify(question);
    const onFields = jest.fn();
    const service = async () => ({ tokens: [[{ text: question.sentence }]] });
    let finish!: (result: {ok:boolean; response:string}) => void;
    const relay = jest.fn(() => new Promise<{ok:boolean; response:string}>(resolve => { finish = resolve; }));
    const identity = { sentence: question.sentence, focusTerms: [], definitionLanguage: 'pt-BR' as const };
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
        expect(manual.ProductionCue).toBe(question.production.cue);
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

        const reading='どうしてそんな 事[じ]を 聞[き]くの？';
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
