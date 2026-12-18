import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Button, LinearProgress, Paper, Stack, TextField, Typography } from '@mui/material';
import { Choice } from '@project/common/components/japanese/Controls';
import { preferences, type Preferences } from '@project/common/components/japanese/Readings';
import {
    keys,
    keyLabel,
    MAX_FILE,
    type Display,
    type SessionState,
    type Provider,
} from '@project/common/components/japanese/Structural';
import { uiTabRegistry } from '@/ui/hooks/use-media-id';

const formats = '.srt,.ass,.vtt';
const caption = { fontSize: 13, color: 'text.secondary', lineHeight: 1.4 };
const row = { display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' } as const;

function download(raw: string, name: string) {
    const a = document.createElement('a');
    const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
    a.download = name.replace(/\.[^.]*$/, '') + '.pt-BR.blocks.json';
    a.href = url;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export default function StructuralPopup({ tabId, onClose }: { tabId?: number; onClose: () => void }) {
    const [videos, setVideos] = useState<string[]>([]);
    const [src, select] = useState<string>();
    const [state, setState] = useState<SessionState>();
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [input, setInput] = useState('');
    const [paste, setPaste] = useState(false);
    const [prompt, setPrompt] = useState('');
    const [working, setWorking] = useState(false);
    const [auto, setAuto] = useState(() => localStorage.getItem('asb-blocks-mode') === 'auto');
    const [provider, setProvider] = useState<Provider>(() =>
        localStorage.getItem('asb-blocks-ai') === 'gemini' ? 'gemini' : 'chatgpt'
    );
    const sequence = useRef(0);
    const pending = useRef(false);
    const [attempt, refresh] = useState(0);
    const [drag, setDrag] = useState(false);
    const [seconds, setSeconds] = useState('');
    const [checking, setChecking] = useState(true);

    useEffect(() => {
        let live = true;
        setChecking(true);
        select(undefined);
        setState(undefined);
        setVideos([]);
        setError('');
        if (tabId === undefined) return;
        void uiTabRegistry
            .activeVideoElements()
            .then((all) => {
                if (!live) return;
                const candidates = all
                    .filter((v) => v.id === tabId)
                    .sort((a, b) => Number(b.loadedSubtitles) - Number(a.loadedSubtitles));
                const sources = Array.from(new Set(candidates.map((c) => c.src)));
                setVideos(sources);
                select(sources[0]);
                setChecking(false);
            })
            .catch((e) => {
                if (live) {
                    setChecking(false);
                    setError(String(e));
                }
            });
        return () => {
            live = false;
        };
    }, [tabId, attempt]);

    const send = useCallback(
        async (op: string, data: Record<string, unknown> = {}) => {
            if (tabId === undefined || src === undefined) throw Error('Open the extension on a playing video.');
            const seq = ++sequence.current;
            const result = await browser.tabs.sendMessage(tabId, {
                sender: 'asbplayer-extension-to-video',
                src,
                message: { command: 'structural-subtitles', op, ...data },
            });
            if (seq !== sequence.current) return;
            if (!result?.state) throw Error(result?.error || 'Video unavailable. Reload the video tab and try again.');
            const next = result.state as SessionState;
            setState(next);
            return result.output as string | undefined;
        },
        [src, tabId]
    );

    useEffect(() => {
        if (src === undefined) return;
        let live = true;
        const read = () =>
            void send('state').catch((e) => {
                if (live) setError(e.message);
            });
        read();
        const timer = setInterval(() => {
            if (!pending.current) read();
        }, 1250);
        return () => {
            live = false;
            clearInterval(timer);
            ++sequence.current;
        };
    }, [send, src]);
    useEffect(() => {
        setSeconds(String((state?.offset ?? 0) / 1000));
    }, [state?.offset]);
    useEffect(() => {
        setInput('');
        setPrompt('');
        setPaste(false);
        setNotice('');
    }, [state?.hash, src]);
    const run = async (task: () => Promise<void>) => {
        if (pending.current) return;
        pending.current = true;
        setWorking(true);
        setError('');
        setNotice('');
        try {
            await task();
        } catch (e) {
            setError((e as Error).message);
        } finally {
            pending.current = false;
            setWorking(false);
        }
    };
    const action = (op: string, data: Record<string, unknown> = {}) =>
        void run(async () => {
            await send(op, { hash: state?.hash, ...data });
        });
    const change = (settings: Partial<Display>) => action('display', { display: { ...state?.display, ...settings } });
    const activate = () =>
        void run(async () => {
            const data = await browser.storage.local.get('japaneseStudy');
            await browser.storage.local.set({
                japaneseStudy: preferences({ ...(data.japaneseStudy as Preferences), study: 'Japanese' }),
            });
            await send('state');
        });
    const file = (f?: File) => {
        if (!f || state?.busy) return;
        void run(async () => {
            if (f.size > MAX_FILE) throw Error('File exceeds 8 MiB.');
            const text = await f.text();
            if (/\.json$/i.test(f.name)) await send('import', { hash: state?.hash, raw: text });
            else await send('load', { name: f.name, text });
        });
    };
    const copy = () =>
        void run(async () => {
            const raw = await send('prompt', { hash: state?.hash });
            if (!raw) return;
            try {
                await navigator.clipboard.writeText(raw);
                setPrompt('');
                setNotice('Prompt copied. Paste the reply here.');
            } catch {
                setPrompt(raw);
                setNotice('Copy the prompt below.');
            }
        });
    const apply = async (raw: string) => {
        setInput(raw);
        setPaste(true);
        await send('paste', { hash: state?.hash, raw });
        setInput('');
        setPrompt('');
        setPaste(false);
    };
    const pasteReply = () =>
        void run(async () => {
            let text = '';
            try {
                text = await navigator.clipboard.readText();
            } catch {
                /* Offer a regular paste field. */
            }
            if (text.trim().startsWith('{') || text.includes('```')) await apply(text);
            else {
                setPaste(true);
                setNotice('Paste one complete reply below.');
            }
        });
    const ready = !!state?.total;
    const locked = working || !!state?.busy;
    const name = state?.tracks.find(([n]) => n === state.track)?.[1] || 'Japanese';
    const display = state?.display;
    const done = !!state && state.count === state.total;
    const automatic = auto || state?.busy;
    return (
        <Paper
            sx={(theme) => ({
                p: 2,
                maxHeight: 590,
                overflowY: 'auto',
                '--accent': theme.palette.mode === 'dark' ? '#f48fb1' : '#992053',
                '& .MuiButton-root': { textTransform: 'none', fontSize: 14 },
                '& .MuiButton-outlinedPrimary:not(:disabled),& .MuiButton-textPrimary:not(:disabled)': {
                    color: 'var(--accent)',
                },
                '& .MuiButton-containedPrimary:not(:disabled)': {
                    bgcolor: 'var(--accent)',
                    color: theme.palette.mode === 'dark' ? '#222' : 'white',
                },
            })}
        >
            <Stack spacing={1.4}>
                <Box sx={row}>
                    <Typography variant="h6" sx={{ flex: 1 }}>
                        Japanese subtitles
                    </Typography>
                    <Button size="small" onClick={() => refresh((x) => x + 1)}>
                        Refresh
                    </Button>
                    <Button size="small" onClick={onClose}>
                        Back to settings
                    </Button>
                </Box>
                {videos.length > 1 && (
                    <Choice
                        label="Video"
                        value={src ?? ''}
                        options={videos.map((s, i) => [s, 'Player ' + (i + 1)])}
                        onChange={(s) => {
                            setState(undefined);
                            select(s);
                            setError('');
                        }}
                    />
                )}
                {!state && (
                    <Typography sx={caption}>
                        {checking || src !== undefined
                            ? 'Connecting to the player…'
                            : 'Start playback, then refresh. Use Stremio Web in this browser tab.'}
                    </Typography>
                )}
                {state && (
                    <>
                        <Box
                            onDragOver={(e) => {
                                e.preventDefault();
                                setDrag(true);
                            }}
                            onDragLeave={() => setDrag(false)}
                            onDrop={(e) => {
                                e.preventDefault();
                                setDrag(false);
                                file(e.dataTransfer.files[0]);
                            }}
                            sx={{
                                ...row,
                                border: '1px dashed',
                                borderColor: drag ? 'var(--accent)' : 'divider',
                                borderRadius: 1,
                                p: 1.25,
                            }}
                        >
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Typography noWrap title={name} sx={{ fontSize: 15, fontWeight: 500 }}>
                                    {ready ? name : 'Drop a Japanese subtitle here'}
                                </Typography>
                                <Typography sx={caption}>
                                    SRT, ASS or VTT · Disable duplicate subtitles in Stremio.
                                </Typography>
                            </Box>
                            <Button component="label" disabled={locked} variant="outlined" size="small">
                                Load subtitles
                                <input
                                    hidden
                                    aria-label="Subtitle file"
                                    type="file"
                                    accept={formats}
                                    onChange={(e) => {
                                        file(e.target.files?.[0]);
                                        e.target.value = '';
                                    }}
                                />
                            </Button>
                        </Box>
                        {state.tracks.length > 1 && (
                            <Choice
                                label="Japanese track"
                                disabled={locked}
                                value={String(state.track)}
                                options={state.tracks.map(([n, title]) => [String(n), title])}
                                onChange={(s) => action('track', { track: Number(s) })}
                            />
                        )}
                        {!state.japanese && (
                            <Button variant="contained" onClick={activate}>
                                Switch study language to Japanese
                            </Button>
                        )}
                        {!state.visible && (
                            <Button variant="outlined" onClick={() => action('show')}>
                                Show player subtitles
                            </Button>
                        )}
                        {state.japanese && display && (
                            <>
                                <Box sx={{ ...row, pt: 0.65 }}>
                                    <Choice
                                        label="Layout"
                                        value={display.layout}
                                        options={[
                                            ['blocks', 'Aligned blocks'],
                                            ['line', 'Two lines'],
                                            ['off', 'Japanese only'],
                                        ]}
                                        onChange={(v) => change({ layout: v as Display['layout'] })}
                                    />
                                    {display.layout !== 'off' && (
                                        <Choice
                                            label="Portuguese"
                                            value={display.reveal}
                                            options={[
                                                ['always', 'Always'],
                                                ['hold', 'Hold key'],
                                                ['pause', 'When paused'],
                                                ['both', 'Hold or pause'],
                                            ]}
                                            onChange={(v) => change({ reveal: v as Display['reveal'] })}
                                        />
                                    )}
                                    {display.layout !== 'off' && ['hold', 'both'].includes(display.reveal) && (
                                        <Choice
                                            label="Hold to reveal"
                                            value={display.key}
                                            options={keys.map((k) => [k, keyLabel(k)])}
                                            onChange={(key) => change({ key })}
                                        />
                                    )}
                                </Box>
                                {ready && (
                                    <>
                                        <Box sx={row}>
                                            <TextField
                                                label="Offset (seconds)"
                                                size="small"
                                                type="number"
                                                value={seconds}
                                                sx={{ width: 155 }}
                                                slotProps={{ htmlInput: { step: 0.1 } }}
                                                onChange={(e) => setSeconds(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter' && seconds)
                                                        action('offset', {
                                                            offset: Math.round(Number(seconds) * 1000),
                                                        });
                                                }}
                                            />
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                disabled={!seconds}
                                                onClick={() =>
                                                    action('offset', { offset: Math.round(Number(seconds) * 1000) })
                                                }
                                            >
                                                Apply
                                            </Button>
                                            <Typography sx={caption}>Positive delays both languages.</Typography>
                                        </Box>
                                        <Box>
                                            <Box sx={{ ...row, justifyContent: 'space-between', mb: 0.75 }}>
                                                <Typography variant="body2" sx={{ fontWeight: 500 }}>
                                                    Structural translation · PT-BR
                                                </Typography>
                                                <Typography sx={caption}>
                                                    {state.count} / {state.total} cues saved
                                                </Typography>
                                            </Box>
                                            <LinearProgress
                                                variant="determinate"
                                                value={(100 * state.count) / state.total}
                                                sx={{
                                                    height: 5,
                                                    borderRadius: 3,
                                                    '& .MuiLinearProgress-bar': { bgcolor: 'var(--accent)' },
                                                }}
                                            />
                                        </Box>
                                        {!done && (
                                            <Box sx={row}>
                                                {['Manual', 'Automatic'].map((label, i) => (
                                                    <Button
                                                        key={label}
                                                        size="small"
                                                        disabled={locked}
                                                        variant={!!automatic === !!i ? 'contained' : 'outlined'}
                                                        aria-pressed={!!automatic === !!i}
                                                        onClick={() => {
                                                            setAuto(!!i);
                                                            localStorage.setItem(
                                                                'asb-blocks-mode',
                                                                i ? 'auto' : 'manual'
                                                            );
                                                            setNotice('');
                                                            setError('');
                                                        }}
                                                    >
                                                        {label}
                                                    </Button>
                                                ))}
                                                <Box sx={{ flex: 1 }} />
                                                {automatic ? (
                                                    <>
                                                        <Choice
                                                            label="AI tab"
                                                            disabled={locked}
                                                            value={state.busy ? state.provider! : provider}
                                                            options={[
                                                                ['chatgpt', 'ChatGPT'],
                                                                ['gemini', 'Gemini'],
                                                            ]}
                                                            onChange={(v) => {
                                                                setProvider(v as Provider);
                                                                localStorage.setItem('asb-blocks-ai', v);
                                                            }}
                                                        />
                                                        {state.busy ? (
                                                            <Button variant="outlined" onClick={() => action('stop')}>
                                                                Stop
                                                            </Button>
                                                        ) : (
                                                            <Button
                                                                variant="contained"
                                                                disabled={working}
                                                                onClick={() => action('generate', { provider })}
                                                            >
                                                                {state.count ? 'Resume' : 'Translate'}
                                                            </Button>
                                                        )}
                                                    </>
                                                ) : (
                                                    <>
                                                        <Button
                                                            size="small"
                                                            disabled={locked}
                                                            variant="outlined"
                                                            onClick={copy}
                                                        >
                                                            Copy prompt
                                                        </Button>
                                                        <Button
                                                            size="small"
                                                            disabled={locked}
                                                            variant="outlined"
                                                            onClick={pasteReply}
                                                        >
                                                            Paste JSON
                                                        </Button>
                                                    </>
                                                )}
                                            </Box>
                                        )}
                                        {!done && (
                                            <Typography sx={caption}>
                                                {automatic
                                                    ? 'Sends untranslated cues in batches of up to 24. Keep the video and one chat tab open. You can close this popup.'
                                                    : 'One batch at a time. Copy the prompt, generate the reply and paste it here.'}
                                            </Typography>
                                        )}
                                        {!automatic && prompt && (
                                            <TextField
                                                label="Prompt"
                                                multiline
                                                maxRows={3}
                                                value={prompt}
                                                onFocus={(e) => e.target.select()}
                                            />
                                        )}
                                        {!automatic && paste && (
                                            <>
                                                <TextField
                                                    label="Batch JSON"
                                                    autoFocus
                                                    multiline
                                                    minRows={2}
                                                    maxRows={4}
                                                    value={input}
                                                    onChange={(e) => setInput(e.target.value)}
                                                    onPaste={(event) => {
                                                        if (input.trim()) return;
                                                        const text = event.clipboardData.getData('text/plain');
                                                        if (!text.trim()) return;
                                                        event.preventDefault();
                                                        void run(() => apply(text));
                                                    }}
                                                />
                                                <Button
                                                    variant="outlined"
                                                    disabled={!input.trim() || working}
                                                    onClick={() => void run(() => apply(input))}
                                                >
                                                    Apply batch
                                                </Button>
                                            </>
                                        )}
                                    </>
                                )}
                            </>
                        )}
                        {(notice || state.status) && (
                            <Typography role="status" sx={caption}>
                                {notice || state.status}
                            </Typography>
                        )}
                    </>
                )}
                {(error || state?.error) && (
                    <Typography role="alert" color="error" sx={{ fontSize: 14, overflowWrap: 'anywhere' }}>
                        {error || state?.error}
                    </Typography>
                )}
                {ready && state?.japanese && (
                    <Box sx={row}>
                        <Button size="small" component="label" disabled={locked}>
                            Import JSON
                            <input
                                hidden
                                type="file"
                                aria-label="Translation file"
                                accept=".json"
                                onChange={(e) => {
                                    file(e.target.files?.[0]);
                                    e.target.value = '';
                                }}
                            />
                        </Button>
                        <Button
                            size="small"
                            disabled={!state.count || working}
                            onClick={() =>
                                void run(async () => {
                                    const raw = await send('export', { hash: state.hash });
                                    if (raw) download(raw, name);
                                })
                            }
                        >
                            Export JSON
                        </Button>
                        <Typography sx={caption}>Saved locally by subtitle content.</Typography>
                    </Box>
                )}
            </Stack>
        </Paper>
    );
}
