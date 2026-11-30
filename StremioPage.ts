import type { VideoDataSubtitleTrack } from '@project/common';

export default defineUnlistedScript(() => {
    const http = (value: unknown): value is string => typeof value === 'string' && /^https?:\/\//i.test(value);
    // A playlist or a buffered HLS chunk is never a complete subtitle file.
    const fileUrl = (value: unknown): value is string =>
        http(value) && URL.canParse(value) && !/\/hlsv2\/|\/subtitle\d+\/segment\d+\.|\.m3u8(?:[?#]|$)/i.test(value);
    const extension = (url: string) => new URL(url).pathname.match(/\.(vtt|ass|ssa|srt)\/?$/i)?.[1].toLowerCase() || 'srt';
    const getState = (model: string) => (window as any).core?.getState?.(model);
    const proxySource = (url: URL) =>
        /^\/subtitles\.(vtt|srt)$/i.test(url.pathname) ? url.searchParams.get('from') : null;
    let route = '';
    let videoId = '';
    let episode = '';
    let generation = 0;
    let polling = false;
    let authoritative = false;
    let lastSent = '';
    let timedOut = false;
    let emptyTimer: ReturnType<typeof setTimeout>;
    let server = '';
    const tracks = new Map<string, VideoDataSubtitleTrack>();
    const bySource = new Map<string, string>();
    const byProviderId = new Map<string, string>();
    const labels = new Map<string, { base: string; label: string }>();
    const ambiguousIds = new Set<string>();
    const observed = new Map<string, string>();

    function publish(force = false, loading = false) {
        const detail = {
            basename: document.querySelector('[class*="player-title"]')?.textContent?.trim() || document.title,
            subtitles: loading ? undefined : Array.from(tracks.values()),
            error: '',
            stremioRoute: route,
        };
        const signature = JSON.stringify(detail);
        if (force || signature !== lastSent) {
            lastSent = signature;
            document.dispatchEvent(new CustomEvent('asbplayer-synced-data', { detail }));
        }
    }

    // Keep URL-only observations and later worker metadata on the same picker ID.
    // Provider IDs are episode-scoped. If an addon reuses an ID within its list,
    // only a matching source URL can disambiguate those variants.
    function ingest(list: any[], namespace: string, replace: boolean, provider = '') {

        if (replace) tracks.clear();
        const sources = new Map<string, Set<string>>();
        const rows = list.flatMap(sub => {
            if (!fileUrl(sub?.url)) return [];
            const source = proxySource(new URL(sub.url)) || sub.url;
            if (!fileUrl(source)) return [];
            const key = sub.id == null ? '' : JSON.stringify([namespace, sub.id]);
            if (key) {
                if (!sources.has(key)) sources.set(key, new Set());
                sources.get(key)!.add(source);
            }
            return [{ sub, key, source }];
        });
        for (const { sub, key, source } of rows) {
            if (key && sources.get(key)!.size > 1) ambiguousIds.add(key);
            const unique = key && !ambiguousIds.has(key);
            const id = bySource.get(source) || (unique && byProviderId.get(key)) ||
                'stremio-id:' + JSON.stringify([episode, unique ? key : source]);
            bySource.set(source, id);
            if (unique) byProviderId.set(key, id);
            const old = namespace === 'observed' ? tracks.get(id) : undefined;
            const language = old?.language || String(sub.lang || sub.lang_code || new URL(source).searchParams.get('lang_code') || '').toLowerCase();
            const origin = sub.origin || provider || sub.title || '';
            const base = (old && labels.get(id)?.base) || [language || 'Subtitle', origin].filter(Boolean).join(' — ');
            let label = labels.get(id)?.label;
            if (!label || labels.get(id)?.base !== base) {
                label = base;
                const used = new Set([...labels.values()].map(t => t.label));
                for (let i = 2; used.has(label); i++) label = base + ' ' + i;
                labels.set(id, { base, label });
            }
            // An external track's converted and original representations may have different formats.
            const proxy = observed.get(source) || (sub.url !== source ? sub.url : undefined);
            const url = proxy || (server && !/\.(ass|ssa)(?:[?#]|$)/i.test(source)
                ? new URL('/subtitles.vtt?' + new URLSearchParams({ from: source }), server).href : source);
            tracks.set(id, { id, label, language, url, extension: extension(url),
                ...(url !== source && { stremioOriginalUrl: source, stremioOriginalExtension: extension(source) }),
            });
        }

    }

    async function refresh() {
        if (polling || !videoId) return;
        const token = generation;
        polling = true;
        try {
            const [state, service] = await Promise.all([getState('player'), Promise.resolve(getState('streaming_server')).catch(() => null)]);
            if (token !== generation || location.hash !== route) return;
            const current = state?.selected?.subtitlesPath?.id ?? state?.selected?.streamRequest?.path?.id;
            if (current !== videoId || !Array.isArray(state.subtitles)) return;
            server = service?.baseUrl && http(service?.selected?.transportUrl) ? service.selected.transportUrl : '';
            const rows = [...(state.selected.stream?.subtitles || []), ...state.subtitles];
            if (!rows.some(sub => fileUrl(sub?.url))) return;
            authoritative = true;
            ingest(rows, 'player', true);
            publish();
        } catch {
            // Older clients may not expose the worker. Manifest discovery remains available.
        } finally {
            if (token === generation) polling = false;
        }
    }

    async function discover(token: number, type: string, addonUrl: string) {
        await refresh();
        if (token !== generation || authoritative || !videoId) return;
        const id = videoId;
        const ctx = await Promise.resolve(getState('ctx')).catch(() => null);
        if (token !== generation || authoritative) return;
        const addons = new Map<string, string>();
        for (const addon of ctx?.profile?.addons || []) {
            if (addon.manifest?.resources?.some((r: any) => r === 'subtitles' || r?.name === 'subtitles')) {
                addons.set(addon.transportUrl, addon.manifest.name || '');
            }
        }
        if (!addons.has(addonUrl)) addons.set(addonUrl, '');
        await Promise.all([...addons].map(async ([url, name]) => {
            if (!http(url) || !url.endsWith('/manifest.json')) return;
            try {
                const base = url.slice(0, -'/manifest.json'.length);
                const res = await fetch(base + '/subtitles/' + encodeURIComponent(type) + '/' + encodeURIComponent(id) + '.json',
                    { signal: AbortSignal.timeout(8000) });
                if (!res.ok) return;
                const data = await res.json();
                if (token === generation && location.hash === route && !authoritative && Array.isArray(data.subtitles)) {
                    ingest(data.subtitles, base, false, name);
                }
            } catch { /* unavailable addon */ }
        }));
        if (token === generation && tracks.size && !authoritative) publish();
    }

    function navigate() {
        if (location.hash === route) return;
        route = location.hash;
        generation++;
        clearTimeout(emptyTimer);
        tracks.clear();
        bySource.clear();
        byProviderId.clear();
        observed.clear();
        server = '';
        ambiguousIds.clear();
        labels.clear();
        timedOut = false;
        polling = authoritative = false;
        const parts = route.split('/').slice(2).map(part => {
            try { return decodeURIComponent(part); } catch { return part; }
        });
        videoId = route.startsWith('#/player/') ? parts[5] || '' : '';
        episode = videoId ? JSON.stringify([parts[3], videoId]) : route;
        publish(true, true);
        if (route.startsWith('#/player/')) {
            void discover(generation, parts[3], parts[1]);
            emptyTimer = setTimeout(() => { timedOut = true; if (!tracks.size) publish(true); }, 10000);
        }
    }

    function record(input: string, token: number) {
        if (generation !== token || location.hash !== route || !route.startsWith('#/player/')) return;
        if (!URL.canParse(input, location.href)) return;
        const url = new URL(input, location.href);
        const source = proxySource(url);
        if (!fileUrl(url.href) || (source ? !fileUrl(source) : !/^subs\d+\.strem\.io$/i.test(url.hostname) || !/\/file\/\d+/.test(url.pathname))) return;
        if (source) observed.set(source, url.href);
        if (authoritative) {
            if (source && bySource.has(source)) void refresh();
        } else {
            ingest([{ url: url.href }], 'observed', false);
            publish();
        }
    }

    const original = window.fetch;
    window.fetch = async (...args) => {
        const token = generation;
        const result = await original.apply(window, args);
        if (result.ok) record(args[0] instanceof Request ? args[0].url : String(args[0]), token);
        return result;
    };
    const open = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method: string, url: string | URL, ...rest: any[]) {
        const token = generation;
        // @ts-expect-error forwarding XMLHttpRequest.open overloads
        open.call(this, method, url, ...rest);
        const done = () => {
            if (this.status >= 200 && this.status < 300) record(String(url), token);
        };
        this.addEventListener('loadend', done, { once: true });
    };
    window.addEventListener('hashchange', navigate);
    navigate();
    setInterval(() => { navigate(); void refresh(); }, 2000);
    document.addEventListener('asbplayer-get-synced-data', () => {
        navigate();
        publish(true, !tracks.size && !authoritative && !timedOut);
        void refresh();
    });
});
