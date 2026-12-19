// The popup can disappear as soon as the window receives focus. Keep creation
// and de-duplication in the extension worker, and pass only the source tab ID.
const opening = new Map<number, Promise<void>>();

async function show(tabId: number) {
    const source = await browser.tabs.get(tabId);
    const url = browser.runtime.getURL('/subtitles.html') + '?tab=' + tabId;
    const windows = await browser.windows.getAll({ populate: true, windowTypes: ['popup'] });
    const existing = windows.find((w) => w.tabs?.some((t) => t.url === url || t.pendingUrl === url));
    if (existing?.id !== undefined) {
        if (existing.state === 'minimized') await browser.windows.update(existing.id, { state: 'normal' });
        await browser.windows.update(existing.id, { focused: true });
        return;
    }
    await browser.windows.create({
        type: 'popup',
        url,
        focused: true,
        incognito: source.incognito,
        width: 632,
        height: 646,
    });
}

export function openSubtitleWindow(tabId: number, sender: Browser.runtime.MessageSender) {
    if (
        sender.id !== browser.runtime.id ||
        sender.url !== browser.runtime.getURL('/popup-ui.html') ||
        !Number.isSafeInteger(tabId) ||
        tabId <= 0
    )
        throw Error('Open Japanese subtitles from the player tab.');
    if (!opening.has(tabId))
        opening.set(
            tabId,
            show(tabId).finally(() => opening.delete(tabId))
        );
    return opening.get(tabId);
}

// Scope the indicator to the originating tab. Never send subtitle text, URLs
// or file names in progress events. Navigation resets the tab-specific badge.
export async function progressBadge(value: unknown, sender: Browser.runtime.MessageSender) {
    const tabId = sender.tab?.id;
    if (sender.id !== browser.runtime.id || tabId === undefined) return;
    if (value !== undefined && !(typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100))
        return;
    await browser.action.setBadgeText({ tabId, text: value === undefined ? '' : value + '%' });
}
