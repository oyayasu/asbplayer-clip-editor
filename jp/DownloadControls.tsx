import React, { useState } from 'react';
import { Box, Button, Checkbox, FormControlLabel, Typography } from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import { Choice } from '@project/common/components/japanese/Controls';
import { han, type Token } from '@project/common/components/japanese/Readings';
import { type DownloadCue, type SessionState } from '@project/common/components/japanese/Structural';
import {
    ass,
    downloadName,
    formats,
    srt,
    timedRows,
    type Format,
} from '@project/common/components/japanese/SubtitleDownloads';

async function offlineReadings(rows: DownloadCue[]) {
    const result = new Map<string, Token[]>();
    const texts = [...new Set(rows.map((c) => c.text).filter((t) => han.test(t)))];
    for (let i = 0; i < texts.length; i += 64) {
        const batch = texts.slice(i, i + 64);
        const reply = await browser.runtime.sendMessage({ action: 'ASB_JAPANESE', op: 'read', texts: batch });
        if (reply?.tokens?.length !== batch.length)
            throw Error('Offline dictionary unavailable. Try ASS without furigana.');
        batch.forEach((t, j) => result.set(t, reply.tokens[j]));
    }
    return result;
}

export function saveFile(name: string, content: string, json = false) {
    const data = new Blob([json ? '' : '\uFEFF', content], {
        type: json ? 'application/json' : 'text/plain;charset=utf-8',
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(data);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

type Props = {
    state: SessionState;
    name: string;
    disabled: boolean;
    snapshot: (japaneseOnly: boolean) => Promise<{ rows: DownloadCue[]; offset: number }>;
};
export default function DownloadControls({ state, name, snapshot, disabled }: Props) {
    const [format, choose] = useState<Format>(() =>
        state.display.layout === 'blocks' ? 'blocks' : state.display.layout === 'line' ? 'dual' : 'ja'
    );
    const [applyOffset, apply] = useState(true);
    const [working, setWorking] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const original = format === 'ja';
    const styled = format === 'blocks' || format === 'ruby';
    const partial = !original && state.count < state.total;

    async function save() {
        if (working) return;
        setWorking(true);
        setError('');
        setNotice('');
        try {
            const data = await snapshot(original);
            if (applyOffset && data.offset !== state.offset)
                throw Error('Timing just changed. Check the offset and try again.');
            const rows = timedRows(data.rows, applyOffset ? data.offset : 0);
            const filename = downloadName(name, format, !original && data.rows.length < state.total);
            let content: string;
            if (format === 'blocks' || format === 'ruby') {
                const letters = document.createElement('canvas').getContext('2d');
                if (!letters) throw Error('Cannot measure text for ASS.');
                letters.font = 'bold 30px Arial, sans-serif';
                const readings = format === 'ruby' ? await offlineReadings(rows) : new Map<string, Token[]>();
                content = ass(
                    rows,
                    readings,
                    (text) => Math.ceil(letters.measureText(text).width * 1.1),
                    format === 'ruby'
                );
            } else content = srt(rows, format);
            saveFile(filename, content);
            const skipped = data.rows.length - rows.length;
            setNotice(
                filename + ' · ' + rows.length + ' cues' + (skipped ? ' · ' + skipped + ' ended before 0:00.' : '')
            );
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setWorking(false);
        }
    }
    return (
        <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 1.75 }}>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
                <Choice
                    label="Download format"
                    value={format}
                    options={formats}
                    disabled={working}
                    onChange={(v) => {
                        choose(v as Format);
                        setError('');
                        setNotice('');
                    }}
                />
                <Button
                    variant="outlined"
                    startIcon={<DownloadIcon />}
                    disabled={disabled || working || (!original && !state.count)}
                    onClick={() => void save()}
                >
                    {working ? 'Preparing…' : 'Download subtitles'}
                </Button>
            </Box>
            {!!state.offset && (
                <FormControlLabel
                    sx={{ ml: -1 }}
                    control={
                        <Checkbox size="small" checked={applyOffset} disabled={working} onChange={(_, v) => apply(v)} />
                    }
                    label={'Apply player offset (' + (state.offset > 0 ? '+' : '') + state.offset / 1000 + ' s)'}
                />
            )}
            {partial && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
                    {state.count
                        ? 'Partial file · Only the ' + state.count + ' translated cues will be included.'
                        : 'Translate or import cues first, or choose Japanese to save the original.'}
                </Typography>
            )}
            {styled && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
                    Requires a player with ASS positioning. For wider support, choose SRT · Two lines.
                </Typography>
            )}
            {error && (
                <Typography role="alert" color="error" variant="body2">
                    {error}
                </Typography>
            )}
            {notice && (
                <Typography role="status" variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                    {notice}
                </Typography>
            )}
        </Box>
    );
}
