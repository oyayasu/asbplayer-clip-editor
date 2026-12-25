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

async function waitUntil(check: () => Promise<boolean>) {
    for (let i = 0; i < 100; i++) {
        if (await check()) return;
        await new Promise((r) => setTimeout(r, 2));
    }
    throw Error('Session did not reach the requested state.');
}
function delayOne() {
    let finish!: () => void;
    sendMessage.mockImplementationOnce(
        ({ requestId, prompt }: any) =>
            new Promise((resolve) => {
                const data = JSON.parse(prompt.split('\n').at(-1));
                finish = () =>
                    resolve({
                        ok: true,
                        response: JSON.stringify({
                            ...data,
                            lines: data.lines.map(([id, text]: [number, string]) => ({
                                id,
                                blocks: [[text, 'pronto']],
                            })),
                            _asbReceipt: requestId,
                        }),
                    });
            })
    );
    return () => finish();
}
it('pauses after saving the in-flight reply, permits a partial snapshot and resumes only missing cues', async () => {
    const release = delayOne();
    const n = sendMessage.mock.calls.length;
    session.load(Array.from({ length: 25 }, (_, i) => cue('今' + i, i)));
    const { hash } = await state();
    await expect(session.download(hash!, 0, false)).rejects.toThrow(/translated/);
    expect(await session.download(hash!, 0, true)).toHaveLength(25);
    await run('generate', { provider: 'chatgpt' });
    await run('pause');
    expect((await state()).queue).toMatchObject({ phase: 'pausing', batch: 1, batches: 2 });
    release();
    await waitUntil(async () => (await state()).queue?.phase === 'paused');
    const paused = await state();
    expect(paused.count).toBe(24);
    const snapshot = await session.download(hash!, 0, false);
    expect(snapshot).toHaveLength(24);
    expect(snapshot[23]).toMatchObject({ text: '今23', start: 23000, end: 24000, blocks: [['今23', 'pronto']] });
    expect(JSON.parse((await run('export'))!).lines).toHaveLength(24);
    expect((await state()).queue?.elapsedMs).toEqual(paused.queue?.elapsedMs);
    expect(sendMessage.mock.calls.length).toBe(n + 1);
    await run('resume');
    await waitUntil(async () => !(await state()).busy);
    expect(sendMessage.mock.calls.length).toBe(n + 2);
    expect((await state()).queue).toMatchObject({ phase: 'ended', batch: 2, batches: 2 });
    expect(await session.download(hash!, 0, false)).toHaveLength(25);
    await expect(session.download('stale', 0, false)).rejects.toThrow(/changed/);
    await expect(session.download(hash!, 1, false)).rejects.toThrow(/changed/);
});
it('stop releases a paused queue without sending any new requests', async () => {
    const release = delayOne();
    const n = sendMessage.mock.calls.length;
    session.load(Array.from({ length: 28 }, (_, i) => cue('明日' + i, i)));
    await run('generate', { provider: 'chatgpt' });
    await run('pause');
    release();
    await waitUntil(async () => (await state()).queue?.phase === 'paused');
    await run('stop');
    await run('resume');
    expect(await state()).toMatchObject({ count: 24, busy: false });
    expect(sendMessage.mock.calls.length).toBe(n + 1);
});
it('failed count and manual retry reflect only unresolved IDs', async () => {
    const fail = async ({ requestId, prompt }: any) => {
        const data = JSON.parse(prompt.split('\n').at(-1));
        return {
            ok: true,
            response: JSON.stringify({
                ...data,
                lines: data.lines.map(([id, text]: [number, string]) => ({
                    id,
                    blocks: [[id === 1 ? '誤' : text, 'sim']],
                })),
                _asbReceipt: requestId,
            }),
        };
    };
    sendMessage.mockImplementationOnce(fail).mockImplementationOnce(fail);
    session.load([cue('歌'), cue('歌詞', 1)]);
    await run('generate', { provider: 'gemini' });
    await waitUntil(async () => !(await state()).busy);
    expect(await state()).toMatchObject({ count: 1, failed: 1, busy: false });
    await run('generate', { provider: 'gemini' });
    await waitUntil(async () => !(await state()).busy);
    expect(await state()).toMatchObject({ count: 2, failed: 0, busy: false });
    expect(JSON.parse(sendMessage.mock.calls.at(-1)![0].prompt.split('\n').at(-1)).lines).toEqual([[1, '歌']]);
});

it('keeps old glosses and sends identical Manual and Automatic instructions only for missing cues', async () => {
    const cues = [cue('無理だろ'), cue('まだ決まってない。', 1)];
    session.load(cues);
    const { hash } = await state();
    const saved = [['無理だろ', 'sem chance, né?']];
    const n = sendMessage.mock.calls.length;
    await set({ ['asb-blocks-1:pt-BR:' + hash + ':1']: saved });
    session.load(cues);
    expect((await state()).count).toBe(1);
    const prompt = (await run('prompt'))!;
    expect(prompt).toContain('impossível, né?');
    expect(JSON.parse(prompt.split('\n').at(-1)!).lines).toEqual([[2, cues[1].text]]);
    expect(sendMessage.mock.calls.length).toBe(n);
    await run('generate', { provider: 'chatgpt' });
    await waitUntil(async () => !(await state()).busy);
    expect(sendMessage.mock.calls[n][0].prompt).toBe(prompt);
    session.load(cues);
    expect((await state()).count).toBe(2);
    expect((await session.download(hash!, 0, false))[0].blocks).toEqual(saved);
    expect(sendMessage.mock.calls.length).toBe(n + 1);
});

it('applies a one-cue correction locally without touching other saved cues or asking the AI again', async () => {
    const cues = [cue('朝'), cue('無理だろ｡\n', 1), cue('夜', 2)];
    session.load(cues);
    const { hash } = await state();
    const n = sendMessage.mock.calls.length;
    const archive = (lines: unknown[]) => JSON.stringify({schema:'asb-blocks-1',episode:hash,lines});
    const original = [
        { id: 1, blocks: [['朝', 'manhã']] },
        { id: 2, blocks: [['無理だろ｡\n', 'sem chance, né?']] },
        { id: 3, blocks: [['夜', 'noite']] },
    ];
    await run('import', { raw: archive(original) });
    const fix = { id: 2, blocks: [['無理', 'impossível,'], ['だろ｡\n', 'né?']] };
    await expect(run('import', { raw: archive([{ ...fix, id: 1 }]) })).rejects.toThrow(/Cue 1/);
    await run('import', { raw: archive([fix]) });
    session.load(cues);
    expect((await state()).count).toBe(3);
    expect(JSON.parse((await run('export'))!).lines).toEqual([original[0], fix, original[2]]);
    expect(sendMessage.mock.calls.length).toBe(n);
});
