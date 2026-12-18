import {
    alignedBlocks,
    archive,
    batchPrompt,
    defaultDisplay,
    displaySettings,
    episodeIdentity,
    nextBatch,
    parseBatch,
    revealed,
    schema,
    structuralHtml,
    translateEpisode,
    type Blocks,
    type Episode,
    type Line,
} from './Structural';
import { defaults } from './Readings';

const fixture = (n = 2): Episode => ({
    hash: 'fixture',
    cues: Array.from({ length: n }, (_, index) => ({
        text: index ? '行こう。' : 'あら　シャケ？',
        track: 0,
        index,
        originalStart: index * 100,
        originalEnd: index * 100 + 100,
    })),
});
const episode = fixture();
const example = (id: number): Line => ({
    id,
    blocks:
        id === 1
            ? [
                  ['あら', 'Ué,'],
                  ['シャケ？', 'salmão?'],
              ]
            : [['行こう。', 'Vamos.']],
});
const reply = (ids: number[], receipt = 'ok') =>
    JSON.stringify({ schema, episode: episode.hash, lines: ids.map(example), _asbReceipt: receipt });

test('identical subtitle text survives retiming; ordered and duplicate cues keep their own identities', () => {
    expect(episodeIdentity(episode.cues)).toEqual(
        episodeIdentity(episode.cues.map((c) => ({ ...c, originalStart: 999 })))
    );
    expect(episodeIdentity(episode.cues)).not.toEqual(episodeIdentity([...episode.cues].reverse()));
    expect(nextBatch(fixture(4), new Map([[3, example(3).blocks]]))).toEqual([1, 2, 4]);
});
test('manual and automatic import reconstruct exact layout with no change to punctuation', () => {
    const manual = parseBatch('```json\n' + reply([1, 2]) + '\n```', episode, [1, 2]);
    expect(manual).toEqual(parseBatch(reply([1, 2]), episode, [1, 2], 'ok'));
    expect(manual.accepted[0].blocks[0][0]).toBe('あら　');
    expect(parseBatch(reply([1, 2]).replace('シャケ？', 'シャケ?'), episode, [1, 2]).accepted).toEqual([example(2)]);
});
test('archive round trip validates against the current episode and accepts partial progress', () => {
    const saved = archive(episode, new Map([[2, example(2).blocks]]));
    expect(parseBatch(saved, episode).accepted).toEqual([example(2)]);
    expect(() => parseBatch(saved.replace('行こう', '行く'), episode)).toThrow(/Cue 2/);
    expect(() => parseBatch(saved, { ...episode, hash: 'other' })).toThrow(/Different/);
});
test('unknown, duplicate, truncated and stale lines never reach storage', () => {
    for (const data of [
        reply([3]),
        reply([1, 1]),
        reply([1]).slice(0, -2),
        reply([1], 'wrong'),
        reply([1]) + reply([2]),
    ])
        expect(() => parseBatch(data, episode, [1, 2], 'ok')).toThrow();
    expect(() => parseBatch(reply([2]), episode, [1])).toThrow();
    expect(() => alignedBlocks([['行こう。', ' ']], '行こう。')).toThrow();
    expect(() => alignedBlocks([['行こう。', 'Vamos', 'extra']], '行こう。')).toThrow();
});
test('structural request quotes only the current cues and binds the response to episode and ids', () => {
    const prompt = batchPrompt(episode, [2]);
    expect(JSON.parse(prompt.split('\n').pop()!)).toEqual({ schema, episode: episode.hash, lines: [[2, '行こう。']] });
    expect(prompt).toContain('ordem japonesa');
    expect(prompt).not.toContain('シャケ');
    expect(nextBatch(fixture(56), new Map())).toHaveLength(24);
    const long = fixture(4);
    long.cues[0].text = '文'.repeat(1800);
    expect(nextBatch(long, new Map())).toEqual([1]);
});
test('partial reply retries only invalid and missing cues and advances sequentially', async () => {
    const data = fixture(26);
    const saved = new Map<number, Blocks>();
    const batches: number[][] = [];
    await translateEpisode(
        data,
        saved,
        () => true,
        async (ids, retry) => {
            batches.push(ids);
            const raw = ids.length === 24 ? reply(ids.slice(1)).replace('行こう', '明日') : reply(ids);
            expect(retry).toBe(batches.length === 2);
            return { raw, receipt: 'ok' };
        },
        async (lines) => {
            for (const l of lines) saved.set(l.id, l.blocks);
        }
    );
    expect(batches.map((b) => b.length)).toEqual([24, 2, 2]);
    expect(batches.slice(1)).toEqual([
        [1, 2],
        [25, 26],
    ]);
    expect(saved.size).toBe(26);
});
test('one retry limit, safe resume, stop and changed session', async () => {
    const saved = new Map<number, Blocks>();
    const apply = async (lines: Line[]) => {
        for (const l of lines) saved.set(l.id, l.blocks);
    };
    const ask = jest.fn(async (ids: number[]) => ({ raw: reply(ids).replace('シャケ', 'サケ'), receipt: 'ok' }));
    await expect(translateEpisode(episode, saved, () => true, ask, apply)).rejects.toThrow(/1 unresolved/);
    expect(ask).toHaveBeenCalledTimes(2);
    expect(nextBatch(episode, saved)).toEqual([1]);
    let active = true;
    await translateEpisode(
        episode,
        saved,
        () => active,
        async () => {
            active = false;
            return { raw: reply([1]), receipt: 'ok' };
        },
        apply
    );
    expect(nextBatch(episode, saved)).toEqual([1]);
});
test('never repeat an uncertain send', async () => {
    const ask = jest.fn(async () => {
        throw Error('interrupted');
    });
    await expect(
        translateEpisode(
            episode,
            new Map(),
            () => true,
            ask,
            async () => {}
        )
    ).rejects.toThrow('interrupted');
    expect(ask).toHaveBeenCalledTimes(1);
});
test.each(['line', 'blocks'] as const)('layout %s supports independent reveal choices', (layout) => {
    const settings = { ...defaultDisplay, layout };
    expect(revealed(settings, false, true)).toBe(false);
    expect(revealed(settings, true, false)).toBe(true);
    expect(revealed({ ...settings, reveal: 'always' }, false, false)).toBe(true);
    expect(revealed({ ...settings, reveal: 'pause' }, true, false)).toBe(false);
    expect(revealed({ ...settings, reveal: 'both' }, false, true)).toBe(true);
    expect(revealed({ ...settings, layout: 'off' }, true, true)).toBe(false);
    expect(displaySettings({ key: 'Enter' }).key).toBe('F8');
});
test('aligned glosses stay with their source, preserve contextual ruby and escape untrusted input', () => {
    const blocks: Blocks = [
        ['何を', 'O que'],
        ['聞く？', '<img src=x>'],
    ];
    const tokens = [{ text: '何', reading: 'なに' }, { text: 'を' }, { text: '聞く', reading: 'きく' }, { text: '？' }];
    const div = document.createElement('div');
    div.innerHTML = structuralHtml(blocks, tokens, defaults, 'blocks');
    expect(div.querySelectorAll('rt')).toHaveLength(2);
    expect(div.querySelectorAll('rt')[1].textContent).toBe('き');
    expect(div.querySelectorAll('[lang=pt-BR]')).toHaveLength(2);
    expect(div.querySelector('img')).toBeNull();
    div.innerHTML = structuralHtml(blocks, tokens, { ...defaults, mode: 'off' }, 'line');
    expect(div.querySelector('rt')).toBeNull();
    expect(div.querySelector('[lang=pt-BR]')?.textContent).toBe('O que <img src=x>');
});
