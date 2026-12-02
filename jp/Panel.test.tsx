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
            Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value')!.set!.call(control,value);
            control.dispatchEvent(new Event('input',{bubbles:true}));
        });
    };
    const last = () => onFields.mock.calls.at(-1)?.[0];
    try {
        await act(async () => root.render(<Panel {...identity} initialTerm="" prefs={defaults}
            save={jest.fn()} service={service} relay={relay} onFields={onFields}/>));
        await type('Japanese JSON', raw);
        await act(async () => button('Apply JSON').click());
        const manual=last();
        expect(manual.ProductionCue).toBe(question.production.cue);
        const mode=Array.from(host.querySelectorAll('select')).find(select=>select.value==='manual')!;
        await act(async () => { mode.value='automatic';mode.dispatchEvent(new Event('change',{bubbles:true})); });
        expect(last()).toBeNull();
        await act(async () => button('Fill').click());
        expect(relay).toHaveBeenCalledWith({provider:'chatgpt',prompt:prompt(identity)});
        await act(async () => finish({ok:true,response:raw}));
        expect(last()).toEqual(manual);

        await act(async () => button('Fill').click());
        await type('Optional focus (one per line)','聞く');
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
