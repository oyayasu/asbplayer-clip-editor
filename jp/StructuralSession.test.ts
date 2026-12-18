import { StructuralSession } from './StructuralSession';
import { webcrypto } from 'node:crypto';
import { TextEncoder } from 'node:util';
Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
Object.assign(globalThis, { TextEncoder });
const map: any = {};
const get = async (keys: any) => Object.fromEntries([keys].flat().map((k) => [k, map[k]]));
const set = async (data: any) => {
    Object.assign(map, data);
};
const video = document.createElement('video');
const cue = (text: string, index = 0) => ({
    index,
    text,
    track: 0,
    originalStart: index * 1000,
    originalEnd: (index + 1) * 1000,
});
const state = () => session.state([], 0, true);
const run = async (op: string, data = {}) => session.action(op, { hash: (await state()).hash, ...data });
const sendMessage = jest.fn(async ({ requestId, prompt }: any) => {
    const value = JSON.parse(prompt.split('\n').at(-1));
    return {
        ok: true,
        response: JSON.stringify({
            ...value,
            lines: value.lines.map(([id, text]: any[]) => ({ id, blocks: [[text, 'sim']] })),
            _asbReceipt: requestId,
        }),
    };
});
const session = new StructuralSession(
    () => video,
    () => true,
    () => {}
);
beforeEach(() => {
    Object.assign(globalThis, {
        browser: {
            runtime: { sendMessage },
            storage: { local: { get, set }, onChanged: { addListener() {}, removeListener() {} } },
        },
    });
    session.bind();
});
afterEach(() => session.unbind());
it('persists each batch, reloads and binds focus to exact raw source only', async () => {
    const cues = Array.from({ length: 350 }, (_, i) => cue('はい' + i, i));
    session.load(cues);
    expect((await state()).total).toBe(350);
    await run('generate', { provider: 'gemini' });
    for (let i = 0; i < 100 && (await state()).busy; i++) await new Promise((r) => setTimeout(r, 1));
    expect((await state()).count).toBe(350);
    expect(sendMessage).toHaveBeenCalledTimes(15);
    expect(session.capture('はい1', 0, 1000, 2000)).toEqual([['はい1', 'sim']]);
    expect(session.capture('はい1', 0, 0, 1000)).toBeUndefined();
    session.load(cues.map((c) => ({ ...c, originalStart: c.originalStart + 100 })));
    expect((await state()).count).toBe(350);
    expect(session.capture('はい1', 0, 1000, 2000)).toBeUndefined();
    await run('display', { display: { layout: 'line', reveal: 'always' } });
    expect(session.visible(cues[1])).toEqual([['はい1', 'sim']]);
    await run('display', { display: { layout: 'off', reveal: 'always' } });
    expect(session.visible(cues[1])).toBeUndefined();
});
it('rejects results and further dispatch after an episode change', async () => {
    let finish!: () => void;
    const n = sendMessage.mock.calls.length;
    sendMessage.mockImplementationOnce(
        ({ requestId, prompt }: any) =>
            new Promise((resolve) => {
                const data = JSON.parse(prompt.split('\n').at(-1));
                finish = () =>
                    resolve({
                        ok: true,
                        response: JSON.stringify({
                            ...data,
                            lines: [{ id: 1, blocks: [['次', 'próximo']] }],
                            _asbReceipt: requestId,
                        }),
                    });
            })
    );
    session.load([cue('次')]);
    const prior = await state();
    await run('generate', { provider: 'chatgpt' });
    expect((await state()).busy).toBe(true);
    await expect(run('generate', { provider: 'chatgpt' })).rejects.toThrow(/Stop/);
    session.load([cue('朝')]);
    finish();
    await expect(session.action('generate', { hash: prior.hash })).rejects.toThrow(/track changed/);
    expect((await state()).count).toBe(0);
    expect(sendMessage.mock.calls.length).toBe(n + 1);
    session.load([cue('次')]);
    expect((await state()).count).toBe(0);
});
