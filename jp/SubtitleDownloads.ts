import { readingSlices, type DownloadCue } from './Structural';
import { han, kanjiParts, type Token } from './Readings';

export const formats = [
    ['dual', 'SRT · Two lines'],
    ['pt', 'SRT · Portuguese'],
    ['ja', 'SRT · Japanese'],
    ['blocks', 'ASS · Aligned blocks'],
    ['ruby', 'ASS · Aligned blocks + furigana'],
] as const;
export type Format = (typeof formats)[number][0];
const suffix: Record<Format, string> = {
    dual: 'ja.pt-BR.srt',
    pt: 'pt-BR.srt',
    ja: 'ja.srt',
    blocks: 'blocks.ass',
    ruby: 'blocks.furigana.ass',
};

export function downloadName(name: string, format: Format, partial: boolean) {
    const leaf = name
        .split(/[\\/]/)
        .pop()!
        .replace(/\.(ass|vtt|srt)$/i, '')
        .replace(/[<>:"|?*\x00-\x1f\u202a-\u202e\u2066-\u2069]/g, '_')
        .trim()
        .replace(/^[. ]+|[. ]+$/g, '');
    const safe = Array.from(leaf || 'Japanese')
        .slice(0, 55)
        .join('');
    return (
        (/^(?:CON|PRN|AUX|NUL|COM\d|LPT\d)(?:\.|$)/i.test(safe) ? '_' : '') +
        safe +
        (partial ? '.partial.' : '.') +
        suffix[format]
    );
}

// A file has one line per language in dual mode. Input must never become a
// timing line, an override tag or an extra Dialogue event.
const plain = (s: string) => s.replace(/[\x00-\x1f\u0085\u2028\u2029]+/g, ' ').trim();
const safe = (s: string) =>
    s
        .replaceAll('{', '｛')
        .replaceAll('}', '｝')
        .replaceAll('\\', '＼')
        .replace(/<(?=[!/?a-z])/gi, '＜')
        .replaceAll('-->', '—›');
const pad = (n: number, size = 2) => String(n).padStart(size, '0');

function clock(ticks: number, ass: boolean) {
    const rate = ass ? 100 : 1000,
        seconds = Math.floor(ticks / rate);
    return (
        pad(Math.floor(seconds / 3600), ass ? 1 : 2) +
        ':' +
        pad(Math.floor(seconds / 60) % 60) +
        ':' +
        pad(seconds % 60) +
        (ass ? '.' : ',') +
        pad(ticks % rate, ass ? 2 : 3)
    );
}

export function timedRows(rows: DownloadCue[], offset: number) {
    if (!Number.isSafeInteger(offset)) throw Error('Invalid subtitle offset.');
    const result: DownloadCue[] = [];
    for (const row of rows) {
        const start = Math.max(0, Math.round(row.start + offset));
        const end = Math.round(row.end + offset);
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || row.end <= row.start)
            throw Error('Invalid subtitle timing.');
        if (end > 0) result.push({ ...row, start, end: Math.max(start + 1, end) });
    }
    if (!result.length) throw Error('No visible cues. Check the offset or export with original timing.');
    return result.sort((a, b) => a.start - b.start);
}

export function srt(rows: DownloadCue[], format: 'ja' | 'pt' | 'dual') {
    return rows
        .map(({ text, blocks, start, end }, i) => {
            const lines: string[] = [];
            if (format === 'ja') {
                lines.push(
                    ...text
                        .split(/\r\n?|\n/)
                        .map((s) => s.trimEnd())
                        .filter((s) => s.trim())
                );
            } else {
                if (!blocks?.length) throw Error('Missing translation.');
                if (format === 'dual') lines.push(plain(text));
                lines.push(blocks.map(([, pt]) => plain(pt)).join(' '));
            }
            return (
                [String(i + 1), clock(start, false) + ' --> ' + clock(end, false), ...lines.map(safe)].join('\r\n') +
                '\r\n\r\n'
            );
        })
        .join('');
}

const assHeader = [
    '[Script Info]',
    'Title: Japanese and Portuguese',
    'ScriptType: v4.00+',
    'PlayResX: 1280',
    'PlayResY: 720',
    'WrapStyle: 2',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    ...[
        'Japanese,Noto Sans CJK JP,52,&H00FFFFFF',
        'Portuguese,Arial,30,&H00F3F0EF',
        'Reading,Noto Sans CJK JP,26,&H00B49AFF',
    ].map((s) => 'Style: ' + s + ',&H000000FF,&H00151012,&H90000000,-1,0,0,0,100,100,0,0,1,2,1,5,0,0,0,1'),
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
];

// Units on a 1280x720 script canvas. Use the same centre for the two
// languages, and reserve a wider cell whenever ruby or a gloss needs it.
const maxWidth = 1160,
    gap = 29;
const jpWidth = (s: string) =>
    Array.from(s).reduce(
        (sum, c) => sum + (/[\p{Mark}\u200d]/u.test(c) ? 0 : /[ -~\uff61-\uff9f]/u.test(c) ? 23 : 39),
        0
    );
type Span = { text: string; reading?: string; width: number };
type Cell = { runs: Span[]; pt: string; width: number; shrink: number };
type Row = { cells: Cell[]; width: number };
type Measure = (text: string) => number;
function layout(cue: DownloadCue, tokens: Token[], measure: Measure) {
    const blocks = cue.blocks;
    if (!blocks?.length) throw Error('Missing translation.');
    const slices = readingSlices(blocks, tokens);
    const rows: Row[] = [];
    blocks.forEach(([, gloss], i) => {
        const runs: Span[] = [];
        for (const part of slices[i].flatMap(kanjiParts)) {
            const text = plain(part.text);
            if (!text) continue;
            const reading = part.reading && han.test(text) ? plain(part.reading) : undefined;
            const width = Math.max(jpWidth(text), reading ? jpWidth(reading) * 0.5 : 0);
            const prev = runs.at(-1);
            if (prev && !reading && !prev.reading) {
                prev.text += text;
                prev.width += width;
            } else runs.push({ text, reading, width });
        }
        const pt = plain(gloss);
        const raw = Math.max(
            runs.reduce((w, r) => w + r.width, 0),
            measure(pt),
            1
        );
        const width = Math.min(maxWidth, raw);
        let row = rows.at(-1);
        if (!row || row.width + gap + width > maxWidth) {
            row = { width: 0, cells: [] };
            rows.push(row);
        }
        row.width += width + (row.cells.length ? gap : 0);
        row.cells.push({ runs, pt, width, shrink: width / raw });
    });
    return rows;
}

type Band = { rows: Row[]; start: number; end: number; firstRow: number };
export function ass(rows: DownloadCue[], readings: Map<string, Token[]>, measure: Measure, withRuby: boolean) {
    const events: string[] = [];
    const pitch = withRuby ? 111 : 91;
    const safeHeight = 630;
    const after = (b: Band) => b.firstRow + b.rows.length;
    let active: Band[] = [],
        group: Band[] = [];
    function flush(until = Infinity) {
        if (!group.length) return;
        // Count rows from the top in reading order, then anchor the whole
        // group at the bottom so that existing cues stay still on overlap.
        const height = group.reduce((n, b) => (b.start < until ? Math.max(n, after(b)) : n), 1);
        const scale = Math.min(1, safeHeight / (pitch * height));
        for (const band of group) {
            if (band.start >= until) continue;
            const times = clock(band.start, true) + ',' + clock(Math.min(band.end, until), true);
            function emit(style: string, text: string, x: number, y: number, ratio: number) {
                const size = Math.round(ratio * scale * 1000) / 10;
                const tags =
                    '\\an5\\pos(' +
                    Math.round(640 + (x - 640) * scale) +
                    ',' +
                    Math.round(674 - y * scale) +
                    ')\\fscx' +
                    size +
                    '\\fscy' +
                    size;
                events.push('Dialogue: 0,' + times + ',' + style + ',,0,0,0,,{' + tags + '}' + safe(text));
            }
            band.rows.forEach(({ cells, width }, index) => {
                const y = (height - 1 - band.firstRow - index) * pitch;
                let left = 640 - width / 2;
                for (const cell of cells) {
                    const x = left + cell.width / 2;
                    const ratio = cell.shrink;
                    const total = cell.runs.reduce((n, r) => n + r.width, 0) * ratio;
                    let cursor = x - total / 2;
                    for (const run of cell.runs) {
                        const at = cursor + (run.width * ratio) / 2;
                        emit('Japanese', run.text, at, y + 55, ratio);
                        if (withRuby && run.reading) emit('Reading', run.reading, at, y + 89, ratio);
                        cursor += run.width * ratio;
                    }
                    emit('Portuguese', cell.pt, x, y + 16, ratio);
                    left += cell.width + gap;
                }
            });
        }
        group = [];
    }
    // Stable sort before rounding to ASS centiseconds. Never mutate the snapshot.
    for (const cue of [...rows].sort((a, b) => a.start - b.start)) {
        const start = Math.round(cue.start / 10),
            end = Math.max(start + 1, Math.round(cue.end / 10));
        const lines = layout(cue, withRuby ? (readings.get(cue.text) ?? []) : [], measure);
        active = active.filter((b) => b.end > start);
        if (!active.length) flush();
        let firstRow = active.length ? after(active[active.length - 1]) : 0;
        // A chain of staggered overlaps can otherwise shrink indefinitely.
        // Reclaim expired rows only when needed, at an exact event boundary.
        if (
            (firstRow + lines.length) * pitch > safeHeight &&
            active.reduce((n, b) => n + b.rows.length, 0) < firstRow
        ) {
            flush(start);
            firstRow = 0;
            active = active.map((b) => {
                const next = { ...b, start, firstRow };
                firstRow += b.rows.length;
                return next;
            });
            group = [...active];
        }
        const band = { rows: lines, start, end, firstRow };
        group.push(band);
        active.push(band);
    }
    flush();
    return [...assHeader, ...events, ''].join('\r\n');
}
