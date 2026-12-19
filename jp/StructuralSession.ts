import {
    alignedBlocks,
    archive,
    batchPrompt,
    cacheKey,
    defaultDisplay,
    displaySettings,
    episodeIdentity,
    hasJapanese,
    nextBatch,
    parseBatch,
    pendingBatchCount,
    type QueueStats,
    type DownloadCue,
    revealed,
    translateEpisode,
    type Blocks,
    type Cue,
    type Display,
    type Episode,
    type Line,
    type Provider,
    type SessionState,
} from '@project/common/components/japanese/Structural';
import { v4 as uuid } from 'uuid';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const settingsKey = 'asbStructuralDisplay';
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

// Owned by a video binding, not the short-lived popup. Closing the popup does
// not interrupt a run. Navigating or replacing the track invalidates all jobs.
export class StructuralSession {
    private active = false;
    private source: Cue[] = [];
    private episode?: Episode;
    private track?: number;
    private ids = new Map<number, number>();
    private done = new Map<number, Blocks>();
    private loading?: Promise<void>;
    private version = 0;
    private job?: symbol;
    private failed = new Set<number>();
    private queue?: QueueStats;
    private startMs = 0;
    private initialCount = 0;
    private wake?: () => void;
    private provider?: Provider;
    private held = false;
    private status = '';
    private error = '';
    private saving = false;
    display: Display = defaultDisplay;

    constructor(
        private video: () => HTMLMediaElement,
        private japanese: () => boolean,
        private repaint: (clear?: boolean) => void,
        private badge?: (percent?: number) => void
    ) {}
    bind() {
        this.active = true;
        window.addEventListener('keydown', this.down, true);
        window.addEventListener('keyup', this.up, true);
        window.addEventListener('blur', this.release);
        document.addEventListener('visibilitychange', this.release);
        browser.storage.onChanged.addListener(this.changed);
        void browser.storage.local
            .get(settingsKey)
            .then((result) => {
                if (this.active) this.setDisplay(result[settingsKey] as Display);
            })
            .catch(() => {});
    }
    unbind() {
        this.active = false;
        this.load([]);
        window.removeEventListener('keydown', this.down, true);
        window.removeEventListener('keyup', this.up, true);
        window.removeEventListener('blur', this.release);
        document.removeEventListener('visibilitychange', this.release);
        browser.storage.onChanged.removeListener(this.changed);
    }
    private changed = (changes: Record<string, any>, area: string) => {
        if (area !== 'local') return;
        if (changes[settingsKey]) this.setDisplay(changes[settingsKey].newValue);
        if (changes.japaneseStudy) {
            if (changes.japaneseStudy.newValue?.study !== 'Japanese') {
                this.stop();
                this.release();
            }
            if (this.done.size) this.repaint();
        }
    };
    private setDisplay(value?: Display) {
        this.display = displaySettings(value);
        this.held = false;
        if (this.done.size) this.repaint();
    }
    private down = (e: KeyboardEvent) => {
        if (
            !e.isTrusted ||
            e.code !== this.display.key ||
            e.altKey ||
            e.ctrlKey ||
            e.metaKey ||
            e.shiftKey ||
            e.isComposing ||
            !this.japanese() ||
            !this.done.size ||
            this.display.layout === 'off' ||
            !['hold', 'both'].includes(this.display.reveal) ||
            document.hidden
        )
            return;
        const target = e.composedPath()[0];
        if (
            target instanceof HTMLElement &&
            (target.isContentEditable || target.closest('input,textarea,select,[role=textbox]'))
        )
            return;
        if (!this.held && !e.repeat) {
            this.held = true;
            this.repaint();
        }
    };
    private up = (e: KeyboardEvent) => {
        if (e.code === this.display.key) this.release();
    };
    private release = () => {
        if (this.held) {
            this.held = false;
            this.repaint();
        }
    };
    pauseChanged() {
        if (this.done.size && ['pause', 'both'].includes(this.display.reveal)) this.repaint();
    }
    visible(cue: Cue) {
        if (!this.done.size || !this.japanese() || !revealed(this.display, this.held, this.video().paused)) return;
        const id = this.ids.get(cue.index);
        if (id && this.episode?.cues[id - 1].text === cue.text) return this.done.get(id);
    }
    capture(text: string, track: number, start: number, end: number) {
        const cues = this.episode?.cues;
        if (!cues || this.track !== track || !this.japanese()) return;
        const i = cues.findIndex((c) => c.originalStart === start && c.originalEnd === end && c.text === text);
        return this.done.get(i + 1);
    }
    load(cues: readonly Cue[], track?: number) {
        this.stop();
        this.queue = undefined;
        this.failed.clear();
        this.provider = undefined;
        this.held = false;
        this.saving = false;
        this.source = cues
            .filter((c) => c.text.trim())
            .map(({ text, track, index, originalStart, originalEnd }) => ({
                text,
                track,
                index,
                originalStart,
                originalEnd,
            }));
        this.track = track ?? this.source.find((c) => hasJapanese(c.text))?.track;
        this.episode = undefined;
        this.ids.clear();
        this.done = new Map();
        this.error = '';
        this.status = '';
        const version = ++this.version;
        if (this.track === undefined) {
            this.loading = undefined;
            return;
        }
        const selected = this.source.filter((c) => c.track === this.track);
        this.loading = this.restore(selected, version).catch((e) => {
            if (version === this.version) this.error = message(e);
        });
    }
    private async restore(cues: Cue[], version: number) {
        if (!cues.length || !cues.some((c) => hasJapanese(c.text))) throw Error('Select a Japanese subtitle track.');
        if (!crypto.subtle) throw Error('Japanese translation requires a secure player (HTTPS or localhost).');
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(episodeIdentity(cues)));
        const hash = Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('');
        if (version !== this.version) return;
        const keys = cues.map((_, i) => cacheKey(hash, i + 1));
        const data = await browser.storage.local.get(keys);
        if (version !== this.version) return;
        this.episode = { hash, cues };
        cues.forEach((cue, i) => {
            this.ids.set(cue.index, i + 1);
            const blocks = data[keys[i]];
            if (blocks)
                try {
                    this.done.set(i + 1, alignedBlocks(blocks, cue.text));
                } catch {
                    /* Ignore damaged rows. */
                }
        });
        if (this.done.size) this.repaint(true);
    }
    private async save(episode: Episode, lines: Line[]) {
        const rows = Object.fromEntries(lines.map(({ id, blocks }) => [cacheKey(episode.hash, id), blocks]));
        await browser.storage.local.set(rows);
        if (this.episode !== episode) return;
        for (const line of lines) {
            this.done.set(line.id, line.blocks);
            this.failed.delete(line.id);
        }
        if (this.job) this.showProgress();
        this.repaint(true);
    }
    private showProgress() {
        if (this.episode) this.badge?.(Math.floor((100 * this.done.size) / this.episode.cues.length));
    }
    private stats(): QueueStats | undefined {
        const q = this.queue;
        if (!q) return;
        const elapsedMs =
            q.elapsedMs + (q.phase === 'running' || q.phase === 'pausing' ? Math.max(0, Date.now() - this.startMs) : 0);
        const saved = this.done.size - this.initialCount;
        const left = (this.episode?.cues.length ?? 0) - this.done.size - this.failed.size;
        return {
            ...q,
            elapsedMs,
            remainingMs:
                q.phase === 'running' && saved > 0 && left > 0 ? Math.round((elapsedMs * left) / saved) : undefined,
        };
    }
    private endQueue() {
        this.job = undefined;
        if (this.queue) {
            this.queue.elapsedMs = this.stats()!.elapsedMs;
            this.queue.phase = 'ended';
        }
        this.wake?.();
        this.wake = undefined;
        this.badge?.();
    }
    private stop() {
        if (this.job) {
            const paused = this.queue?.phase === 'paused';
            this.endQueue();
            this.status = paused
                ? 'Stopped. Saved cues are safe.'
                : 'Stopped. A submitted message can still finish in the AI tab.';
        }
    }
    private async generate(episode: Episode, provider: Provider) {
        const job = (this.job = Symbol());
        this.provider = provider;
        this.startMs = Date.now();
        this.initialCount = this.done.size;
        this.failed.clear();
        const q: QueueStats = { batch: 0, batches: 0, phase: 'running', elapsedMs: 0 };
        this.queue = q;
        const current = () => this.active && this.job === job && this.episode === episode;
        try {
            q.batches = pendingBatchCount(episode, this.done);
            this.showProgress();
            await translateEpisode(
                episode,
                this.done,
                current,
                async (ids, retry) => {
                    if (!current()) throw Error('Stopped.');
                    // A pause drains the outstanding reply. No new prompt (even a
                    // retry) leaves this binding until the user resumes.
                    if (q.phase === 'pausing') {
                        q.elapsedMs = this.stats()!.elapsedMs;
                        q.phase = 'paused';
                        this.status = 'Paused. Saved cues are safe.';
                        await new Promise<void>((resolve) => {
                            this.wake = resolve;
                        });
                        if (!current()) throw Error('Stopped.');
                    }
                    if (!retry) q.batch++;
                    const requestId = uuid();
                    const label = (retry ? 'Retrying ' : 'Translating ') + ids.length + ' cues from #' + ids[0];
                    this.status = label + '…';
                    const ticket = await browser.runtime.sendMessage({
                        action: 'ASB_JSON_RELAY_RUN',
                        provider,
                        requestId,
                        prompt: batchPrompt(episode, ids),
                    });
                    let result = ticket;
                    const until = Date.now() + 780000;
                    let interruptions = 0;
                    while (current() && result?.pending && Date.now() < until) {
                        await wait(1000);
                        if (!current()) throw Error('Stopped.');
                        try {
                            const state = await browser.runtime.sendMessage({
                                action: 'ASB_RELAY_RESULT',
                                provider,
                                tabId: ticket.tabId,
                                requestId,
                            });
                            if (!state || state.interrupted) throw Error();
                            result = state;
                            interruptions = 0;
                            if (current())
                                this.status = label + (state.tabState === 'frozen' ? ' · AI tab frozen' : '…');
                        } catch {
                            if (++interruptions >= 4)
                                throw Error('Lost contact with the AI tab. Check it before resuming.');
                        }
                    }
                    if (!current()) throw Error('Stopped.');
                    if (!result?.ok || result.pending || typeof result.response !== 'string')
                        throw Error(result?.error || 'No complete reply. Check the AI tab before resuming.');
                    return { raw: result.response, receipt: requestId };
                },
                (lines) => this.save(episode, lines),
                (ids) => {
                    if (current()) for (const id of ids) this.failed.add(id);
                }
            );
            if (current()) this.status = 'Translation complete.';
        } catch (e) {
            if (current()) {
                this.error = message(e);
                this.status = '';
            }
        } finally {
            if (current()) this.endQueue();
        }
    }
    // A read-only snapshot of the selected track. Source timing stays intact
    // until the user chooses whether to apply the player offset in the file.
    async download(hash: string, track: number, japaneseOnly: boolean): Promise<DownloadCue[]> {
        await this.loading;
        const episode = this.episode;
        if (!this.active || !episode || episode.hash !== hash || this.track !== track || !this.japanese())
            throw Error('Subtitle track changed. Refresh and try again.');
        const rows: DownloadCue[] = [];
        episode.cues.forEach(({ originalStart: start, originalEnd: end, text }, i) => {
            const blocks = japaneseOnly ? undefined : this.done.get(i + 1);
            if (japaneseOnly || blocks) rows.push({ start, end, text, blocks });
        });
        if (!rows.length) throw Error('No translated cues yet.');
        return rows;
    }
    async action(op: string, data: any) {
        await this.loading;
        if (!this.active) throw Error('Video changed. Reopen the popup.');
        if (op === 'display') {
            const display = displaySettings(data.display);
            await browser.storage.local.set({ [settingsKey]: display });
            this.setDisplay(display);
            return;
        }
        const episode = this.episode;
        if (data.hash !== episode?.hash) throw Error('Subtitle track changed. Refresh and try again.');
        if (op === 'stop') {
            this.stop();
            return;
        }
        if (op === 'pause' || op === 'resume') {
            const q = this.queue;
            if (!this.job || !q) return;
            if (op === 'pause' && q.phase === 'running') q.phase = 'pausing';
            if (op === 'resume') {
                if (q.phase === 'paused') this.startMs = Date.now();
                q.phase = 'running';
                this.wake?.();
                this.wake = undefined;
            }
            return;
        }
        if (op === 'export' && episode) return archive(episode, this.done);
        if (this.job || this.saving) throw Error('Stop the current translation first.');
        if (op === 'track') {
            this.load(this.source, data.track);
            this.repaint(true);
            await this.loading;
            return;
        }
        if (!episode) throw Error(this.error || 'Load a Japanese subtitle file first.');
        if (op === 'prompt') return batchPrompt(episode, nextBatch(episode, this.done));
        if (!this.japanese()) throw Error('Select Japanese as the study language first.');
        this.error = '';
        this.status = '';
        if (op === 'generate') {
            if (!['chatgpt', 'gemini'].includes(data.provider)) throw Error('Unknown provider.');
            void this.generate(episode, data.provider);
        } else if (op === 'import' || op === 'paste') {
            this.queue = undefined;
            this.saving = true;
            try {
                const ids = op === 'paste' ? nextBatch(episode, this.done) : undefined;
                const { accepted, errors } = parseBatch(data.raw, episode, ids);
                if (!accepted.length) throw Error(errors[0]);
                await this.save(episode, accepted);
                if (this.episode === episode) {
                    this.status = accepted.length + ' cues saved.';
                    this.error = errors[0] || '';
                }
            } finally {
                if (this.episode === episode) this.saving = false;
            }
        }
    }
    async state(names: string[], offset: number, visible: boolean): Promise<SessionState> {
        await this.loading;
        const tracks = Array.from(new Set(this.source.map((c) => c.track)));
        return {
            hash: this.episode?.hash,
            track: this.track,
            tracks: tracks.map((t) => [t, names[t] || 'Track ' + (t + 1)]),
            total: this.episode?.cues.length || 0,
            count: this.done.size,
            offset,
            visible,
            busy: !!this.job,
            queue: this.stats(),
            failed: this.failed.size,
            provider: this.provider,
            display: this.display,
            japanese: this.japanese(),
            status: this.status,
            error: this.error,
        };
    }
}
