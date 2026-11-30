#!/usr/bin/env node
// Apply after apply_manual_ai_patch.mjs. No changes to the original Anki form.
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(process.argv[2]||'asbplayer');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const write=(p,s)=>fs.writeFileSync(path.join(root,p),s);
const replace=(s,a,b,label)=>{if(!s.includes(a))throw Error('JSON relay patch: '+label+' anchor not found');return s.replace(a,b);};
fs.mkdirSync(path.join(root,'extension/public/json-relay'),{recursive:true});
fs.copyFileSync('json-relay/content.js',path.join(root,'extension/public/json-relay/content.js'));
fs.copyFileSync('JsonRelayBackground.ts',path.join(root,'extension/src/services/json-relay-background.ts'));

{
 const f='common/anki/anki.ts';
 let s=read(f);
 s=replace(s,
   "import sanitize from 'sanitize-filename';",
   "import sanitize from 'sanitize-filename';\nimport { cleanModelName, cleanNoteType } from '@project/common/components/CleanNoteType';",
   'Anki custom model import');
 s=replace(s,
   "        const fields: { [key: string]: string } = {};",
   [
     "        // Self-heal this custom build: users should not need to install the note model manually.",
     "        if (this.settingsProvider.noteType === cleanModelName) {",
     "            const models = await this.modelNames(ankiConnectUrl);",
     "            if (!models.includes(cleanModelName)) {",
     "                await this.createModel(cleanNoteType, ankiConnectUrl);",
     "            }",
     "            if (this.settingsProvider.deck) {",
     "                const decks = await this.deckNames(ankiConnectUrl);",
     "                if (!decks.includes(this.settingsProvider.deck)) {",
     "                    await this.createDeck(this.settingsProvider.deck, ankiConnectUrl);",
     "                }",
     "            }",
     "        }",
     "",
     "        const fields: { [key: string]: string } = {};",
   ].join('\n'),
   'ensure custom Anki model before export');
 write(f,s);
}

{
 const f='common/components/AnkiDialog.tsx';
 let s=read(f);
 const sentenceBlock=[
 "                                    {!model.custom && model.key === 'sentence' && model.field.display && (",
 "                                        <SentenceField",
 "                                            text={text}",
 "                                            label={t('ankiDialog.sentence')}",
 "                                            width={width}",
 "                                            onChangeText={handleSentenceTextChange}",
 "                                            selectedSubtitles={selectedSubtitles}",
 "                                        />",
 "                                    )}",
 ].join('\n');
 const sentenceWithMeta=[
 "                                    {!model.custom && model.key === 'sentence' && model.field.display && (",
 "                                        settings.noteType === cleanModelName ? (",
 "                                            <SentenceField",
 "                                                text={text}",
 "                                                label={t('ankiDialog.sentence')}",
 "                                                width={width}",
 "                                                onChangeText={handleSentenceTextChange}",
 "                                                selectedSubtitles={selectedSubtitles}",
 "                                            />",
 "                                        ) : (",
 "                                            <div style={{minWidth:0}}>",
 "                                                <SentenceField",
 "                                                    text={text}",
 "                                                    label={t('ankiDialog.sentence')}",
 "                                                    width={width}",
 "                                                    onChangeText={handleSentenceTextChange}",
 "                                                    selectedSubtitles={selectedSubtitles}",
 "                                                />",
 "                                                <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',columnGap:12}}>",
 "                                                    <TextField",
 "                                                        variant=\"filled\" color=\"primary\" fullWidth",
 "                                                        label=\"Part of speech\"",
 "                                                        value={customFieldValues.PartOfSpeech || ''}",
 "                                                        onChange={(event)=>setCustomFieldValues(current=>({...current,PartOfSpeech:event.target.value}))}",
 "                                                    />",
 "                                                    <TextField",
 "                                                        variant=\"filled\" color=\"primary\" fullWidth",
 "                                                        label=\"IPA\"",
 "                                                        value={customFieldValues.IPA || ''}",
 "                                                        onChange={(event)=>setCustomFieldValues(current=>({...current,IPA:event.target.value}))}",
 "                                                    />",
 "                                                </div>",
 "                                            </div>",
 "                                        )",
 "                                    )}",
 ].join('\n');
 s=replace(s,sentenceBlock,sentenceWithMeta,'place part of speech and IPA under Sentence');
 s=replace(s,
   "model.custom && model.field.display && !(settings.noteType === cleanModelName && cleanCustomNames.includes(model.key)) && !(settings.noteType === fluencyNoteTypeName",
   "model.custom && model.field.display && !(['PartOfSpeech','IPA'].includes(model.key)) && !(settings.noteType === cleanModelName && cleanCustomNames.includes(model.key)) && !(settings.noteType === fluencyNoteTypeName",
   'avoid duplicate POS/IPA custom fields');
 write(f,s);
}

{
 const f='common/components/AnkiDialog.tsx';
 let s=read(f);
 s=replace(s,'    inTutorial?: boolean;\n}','    inTutorial?: boolean;\n    jsonRelayRequest?: (input: { provider: string; prompt: string }) => Promise<{ ok: boolean; response?: string; error?: string }>;\n}','Anki dialog relay prop');
 s=replace(s,'    inTutorial,\n}: AnkiDialogProps) => {','    inTutorial,\n    jsonRelayRequest,\n}: AnkiDialogProps) => {','Anki dialog relay destructuring');
 s=replace(s,'                    <AiDefinitionPanel\n                        sentence={text}','                    <AiDefinitionPanel\n                        sentence={text}\n                        request={jsonRelayRequest}','pass relay request to panel');
 write(f,s);
}
{
 const f='extension/src/ui/components/AnkiUi.tsx';
 let s=read(f);
 const anchor="    const showAnkiDialogQuickSelectFtue = !isMobile && ftueHasSeenAnkiDialogQuickSelect === false;";
 const callback=[
 "    const jsonRelayRequest = useCallback(",
 "        async ({ provider, prompt }: { provider: string; prompt: string }) => {",
 "            return bridge.sendMessageFromServerAndExpectResponse(",
 "                { command: 'json-relay', messageId: uuidv4(), provider, prompt } as any,",
 "                190_000",
 "            );",
 "        },",
 "        [bridge]",
 "    );",
 "",
 anchor
 ].join('\n');
 s=replace(s,anchor,callback,'Anki UI relay callback');
 s=replace(s,'                        mp3Encoder={mp3Encoder}\n','                        mp3Encoder={mp3Encoder}\n                        jsonRelayRequest={jsonRelayRequest}\n','pass relay callback to dialog');
 write(f,s);
}
for (const f of ['extension/src/controllers/anki-ui-controller.ts','extension/src/controllers/tab-anki-ui-controller.ts']) {
 let s=read(f);
 const relayCase=[
 "                        case 'json-relay': {",
 "                            const relayMessage = message as any;",
 "                            const relayResult = await browser.runtime.sendMessage({",
 "                                action: 'ASB_JSON_RELAY_RUN',",
 "                                provider: relayMessage.provider,",
 "                                prompt: relayMessage.prompt,",
 "                            });",
 "                            client.sendMessage({ ...relayResult, messageId: relayMessage.messageId });",
 "                            return;",
 "                        }",
 "                        case 'openSettings': {",
 ].join('\n');
 s=replace(s,"                        case 'openSettings': {",relayCase,'controller relay forwarding: '+f);
 write(f,s);
}

{
 const f='extension/src/entrypoints/background.ts';
 let s=read(f);
 s="import { initJsonRelay } from '@/services/json-relay-background';\n"+s;
 s=s.replace("import { enqueueUpdateAlert } from '@/services/update-alert';\n",'');
 const updateBlock=[
 "    const updateListener = async (details: Browser.runtime.InstalledDetails) => {",
 "        if (details.reason !== browser.runtime.OnInstalledReason.UPDATE) {",
 "            return;",
 "        }",
 "",
 "        void enqueueUpdateAlert();",
 "    };",
 "",
 ].join('\n');
 s=s.replace(updateBlock,'');
 s=s.replace("    browser.runtime.onInstalled.addListener((details) => void updateListener(details));\n",'');
 s=replace(s,'export default defineBackground(() => {','export default defineBackground(() => {\n    initJsonRelay();','background initialization');
 write(f,s);
}
{
 const f='extension/wxt.config.ts';
 let s=read(f);
 s=replace(s,
   "permissions = [...permissions, 'tabCapture', 'activeTab', 'contextMenus', 'sidePanel', 'offscreen'];",
   "permissions = [...permissions, 'tabCapture', 'activeTab', 'contextMenus', 'sidePanel', 'offscreen', 'scripting'];",
   'Chromium scripting permission');
 s=replace(s,
   "id: project.extension.firefox.id,",
   "id: 'build-automatic-firefox@local',",
   'custom Firefox extension id');
 s=replace(s,"        return {\n            ...manifest,\n            permissions,","        return {\n            ...manifest,\n            host_permissions: Array.from(new Set([...(manifest.host_permissions || []), 'https://chatgpt.com/*', 'https://chat.openai.com/*', 'https://gemini.google.com/*'])),\n            permissions,",'host permissions');
 write(f,s);
}

{
 // install paused-overlay subtitle timing shortcut
 const f='common/components/SubtitleOffsetInput.tsx';
 let s=read(f);
 s=replace(s,
   'return formatAsSigned(offsetSeconds, 2);',
   [
     "const absoluteMs = Math.abs(Math.round(v));",
     "    const decimals = absoluteMs % 100 === 0 ? 1 : absoluteMs % 10 === 0 ? 2 : 3;",
     "    return formatAsSigned(offsetSeconds, decimals);",
   ].join('\n'),
   'compact subtitle offset display with millisecond precision');
 s=replace(s,
   'const stringToValue = (s: string) => Number(s) * 1000;',
   'const stringToValue = (s: string) => Math.round(Number(s) * 1000);',
   'preserve millisecond precision when typing subtitle offset');
 s=replace(s,"const placeholder = '±' + Number(0).toFixed(2);","const placeholder = '±' + Number(0).toFixed(1);",'compact subtitle offset placeholder');
 write(f,s);
}
{
 const f='common/components/ScrollableNumberControls.tsx';
 let s=read(f);
 s=replace(s,"import { useCallback, useRef, useState } from 'react';","import { useCallback, useEffect, useRef, useState } from 'react';",'scrollable controls effect import');
 s=replace(s,'    initialControlType?: ControlType;\n    onScrollTo: (controlType: ControlType) => void;','    initialControlType?: ControlType;\n    selectedControlType?: ControlType;\n    onScrollTo: (controlType: ControlType) => void;','scrollable selected control prop');
 s=replace(s,'    initialControlType,\n    onScrollTo,','    initialControlType,\n    selectedControlType,\n    onScrollTo,','scrollable selected control destructuring');
 const effectAnchor='    const handleDivRef = useCallback(';
 const effect=[
 "    useEffect(() => {",
 "        if (initialScroll !== InitialScrollState.ended || selectedControlType === undefined) {",
 "            return;",
 "        }",
 "        const div = containerRef.current;",
 "        if (!div) {",
 "            return;",
 "        }",
 "        const targetTop = containerHeight * selectedControlType;",
 "        if (Math.abs(div.scrollTop - targetTop) > 1) {",
 "            div.scrollTo({ top: targetTop, behavior: 'smooth' });",
 "        }",
 "        if (controlTypeRef.current !== selectedControlType) {",
 "            controlTypeRef.current = selectedControlType;",
 "            setControlType(selectedControlType);",
 "        }",
 "    }, [initialScroll, selectedControlType]);",
 "",
 effectAnchor
 ].join('\n');
 s=replace(s,effectAnchor,effect,'scrollable external control selection');
 write(f,s);
}
{
 const f='common/components/MobileVideoOverlay.tsx';
 let s=read(f);
 s=replace(s,"import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord';","import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord';\nimport ScheduleIcon from '@mui/icons-material/Schedule';",'subtitle timing icon import');
 s=replace(s,'    const [numberControlType, setNumberControlType] = useState<ControlType>(ControlType.timeDisplay);','    const [numberControlType, setNumberControlType] = useState<ControlType>(initialControlType ?? ControlType.timeDisplay);','initialize number control from requested type');
 const handlerAnchor='    const handleOffsetToPrevious = useCallback(() => {';
 const handler=[
 "    const handleSubtitleTiming = useCallback(() => {",
 "        setNumberControlType(ControlType.subtitleOffset);",
 "        onScrollToControlType(ControlType.subtitleOffset);",
 "        window.setTimeout(() => {",
 "            const input = offsetInputRef.current;",
 "            if (input) {",
 "                input.focus();",
 "                input.setSelectionRange(0, input.value.length);",
 "            }",
 "        }, 250);",
 "    }, [onScrollToControlType]);",
 "",
 handlerAnchor
 ].join('\n');
 s=replace(s,handlerAnchor,handler,'subtitle timing shortcut handler');
 // Stremio-style subtitle timing arrows: 100 ms click/hold steps; typed values retain 1 ms precision.
 const patchHandler=(source,fnName,replacement)=>{
   const start=source.indexOf('    const '+fnName+' = useCallback');
   if(start<0)throw Error('JSON relay patch: '+fnName+' handler not found');
   const end=source.indexOf('\n    const ',start+8);
   const stop=end<0?source.length:end;
   const block=source.slice(start,stop);
   const next=replacement(block);
   if(next===block)throw Error('JSON relay patch: '+fnName+' handler did not change');
   return source.slice(0,start)+next+source.slice(stop);
 };
 s=patchHandler(s,'handleLeftNumberControl',block=>block.replace('handleOffsetToPrevious();','handleDecrementOffset();'));
 s=patchHandler(s,'handleRightNumberControl',block=>block.replace('handleOffsetToNext();','handleIncrementOffset();'));
 s=patchHandler(s,'handleHoldLeftNumberControl',block=>block.replace('handleIncrementOffset();','handleDecrementOffset();'));
 s=patchHandler(s,'handleHoldRightNumberControl',block=>block.replace('handleDecrementOffset();','handleIncrementOffset();'));
 s=replace(s,"leftNumberControlTitle: t('action.increaseOffsetButton'),","leftNumberControlTitle: t('action.decreaseOffsetButton'),",'left subtitle timing tooltip');
 s=replace(s,"rightNumberControlTitle: t('action.decreaseOffsetButton'),","rightNumberControlTitle: t('action.increaseOffsetButton'),",'right subtitle timing tooltip');
 s=replace(s,'rightNumberControlDisabled = model.nextSubtitleTimestamp === undefined || model.recording;','rightNumberControlDisabled = model.recording;','right subtitle timing arrow availability');
 s=replace(s,'leftNumberControlDisabled = model.previousSubtitleTimestamp === undefined || model.recording;','leftNumberControlDisabled = model.recording;','left subtitle timing arrow availability');

 const buttonAnchor='                {!model.recording && (';
 const button=[
 "                {!model.emptySubtitleTrack && (",
 "                    <Grid item>",
 "                        <Tooltip {...defaultTooltipProps} title={t('controls.subtitleOffset')}>",
 "                            <span>",
 "                                <IconButton disabled={model.recording} onClick={handleSubtitleTiming}>",
 "                                    <ScheduleIcon",
 "                                        className={model.recording ? classes.inactiveButton : classes.button}",
 "                                    />",
 "                                </IconButton>",
 "                            </span>",
 "                        </Tooltip>",
 "                    </Grid>",
 "                )}",
 buttonAnchor
 ].join('\n');
 s=replace(s,buttonAnchor,button,'subtitle timing shortcut button');
 s=replace(s,'                                    initialControlType={initialControlType}\n                                    onScrollTo={handleScrollToControlType}','                                    initialControlType={initialControlType}\n                                    selectedControlType={numberControlType}\n                                    onScrollTo={handleScrollToControlType}','wire selected subtitle timing control');
 write(f,s);
}


{
 // widen paused overlay for subtitle timing controls so the right arrow is not clipped.
 const f='extension/src/controllers/mobile-video-overlay-controller.ts';
 let s=read(f);
 s=replace(s,'const width = Math.min(window.innerWidth, 410);','const width = Math.min(window.innerWidth, 460);','widen paused overlay for subtitle timing controls');
 write(f,s);
}


{
 // Stremio exact subtitle track preference: distinguish eng / eng 2 / eng 3 instead of remembering only "eng".
 const f='extension/src/controllers/video-data-sync-controller.ts';
 let s=read(f);

 const oldMatch=[
 "    private _matchLastSyncedWithAvailableTracks() {",
 "        const subtitleTrackChoices = this._syncedData?.subtitles ?? [];",
 "        const tracks = {",
 "            autoSelectedTracks: [this._emptySubtitle, this._emptySubtitle, this._emptySubtitle],",
 "            completeMatch: false,",
 "        };",
 "",
 "        const emptyChoice = this.lastLanguagesSynced.some((lang) => lang !== '-') === undefined;",
 "",
 "        if (!subtitleTrackChoices.length && emptyChoice) {",
 "            tracks.completeMatch = true;",
 "        } else {",
 "            let matches: number = 0;",
 "            for (let i = 0; i < this.lastLanguagesSynced.length; i++) {",
 "                const language = this.lastLanguagesSynced[i];",
 "                for (let j = 0; j < subtitleTrackChoices.length; j++) {",
 "                    if (language === '-') {",
 "                        matches++;",
 "                        break;",
 "                    } else if (language === subtitleTrackChoices[j].language) {",
 "                        tracks.autoSelectedTracks[i] = subtitleTrackChoices[j];",
 "                        matches++;",
 "                        break;",
 "                    }",
 "                }",
 "            }",
 "            if (matches === this.lastLanguagesSynced.length) {",
 "                tracks.completeMatch = true;",
 "            }",
 "        }",
 "",
 "        return tracks;",
 "    }",
 ].join('\n');

 const newMatch=[
 "    private _matchLastSyncedWithAvailableTracks() {",
 "        const subtitleTrackChoices = this._syncedData?.subtitles ?? [];",
 "        const tracks = {",
 "            autoSelectedTracks: [this._emptySubtitle, this._emptySubtitle, this._emptySubtitle],",
 "            completeMatch: false,",
 "        };",
 "",
 "        const emptyChoice = this.lastLanguagesSynced.some((lang) => lang !== '-') === undefined;",
 "        const isStremio = this._domain === 'web.stremio.com';",
 "",
 "        if (!subtitleTrackChoices.length && emptyChoice) {",
 "            tracks.completeMatch = true;",
 "        } else {",
 "            let matches: number = 0;",
 "            for (let i = 0; i < this.lastLanguagesSynced.length; i++) {",
 "                const remembered = this.lastLanguagesSynced[i];",
 "                if (remembered === '-') {",
 "                    matches++;",
 "                    continue;",
 "                }",
 "",
 "                if (isStremio && remembered.startsWith('stremio-track:')) {",
 "                    const parts = remembered.slice('stremio-track:'.length).split(':');",
 "                    if (parts.length >= 2) {",
 "                        const language = decodeURIComponent(parts.shift() ?? '');",
 "                        const label = decodeURIComponent(parts.join(':'));",
 "                        const exact = subtitleTrackChoices.find(",
 "                            (track) => (track.language ?? '') === language && track.label === label",
 "                        );",
 "                        if (exact) {",
 "                            tracks.autoSelectedTracks[i] = exact;",
 "                            matches++;",
 "                        }",
 "                    }",
 "                    continue;",
 "                }",
 "",
 "                const languageMatches = subtitleTrackChoices.filter((track) => track.language === remembered);",
 "                if (languageMatches.length === 1 || (!isStremio && languageMatches.length > 0)) {",
 "                    tracks.autoSelectedTracks[i] = languageMatches[0];",
 "                    matches++;",
 "                }",
 "                // On Stremio, multiple tracks can share the same language.",
 "                // A legacy language-only preference must not silently force the first one.",
 "            }",
 "            if (matches === this.lastLanguagesSynced.length) {",
 "                tracks.completeMatch = true;",
 "            }",
 "        }",
 "",
 "        return tracks;",
 "    }",
 ].join('\n');

 s=replace(s,oldMatch,newMatch,'Stremio exact track matching');

 const oldRemember=[
 "                        if (confirmMessage.shouldRememberTrackChoices) {",
 "                            this.lastLanguagesSynced = confirmMessage.data",
 "                                .map((track) => track.language)",
 "                                .filter((language) => language !== undefined);",
 "                            await this._context.settings",
 ].join('\n');

 const newRemember=[
 "                        if (confirmMessage.shouldRememberTrackChoices) {",
 "                            const isStremio = this._domain === 'web.stremio.com';",
 "                            this.lastLanguagesSynced = confirmMessage.data",
 "                                .map((track) =>",
 "                                    isStremio && track.id !== '-'",
 "                                        ? `stremio-track:${encodeURIComponent(track.language ?? '')}:${encodeURIComponent(track.label)}`",
 "                                        : track.language",
 "                                )",
 "                                .filter((value): value is string => value !== undefined);",
 "                            await this._context.settings",
 ].join('\n');

 s=replace(s,oldRemember,newRemember,'Stremio remember exact subtitle track');
 write(f,s);
}

console.log('PASS: ASB JSON relay integrated into background, public assets and Chromium manifest.');

{
 // Use the actual Stremio player model and preserve working subtitle URLs.
 fs.copyFileSync('StremioPage.ts',path.join(root,'extension/src/entrypoints/stremio-page.ts'));
 const f='extension/src/controllers/video-data-sync-controller.ts';
 let s=read(f);
 s=replace(s,"    private async _subtitlesForUrl(","    private async _fetchStremioSubtitle(url: string): Promise<Response> {\n        for (let attempt = 0; ; attempt++) {\n            try {\n                const response = await fetch(url, { cache: 'no-store' });\n                if (![408, 429, 500, 502, 503, 504].includes(response.status) || attempt >= 2) return response;\n                await response.body?.cancel().catch(() => undefined);\n            } catch (error) {\n                if (attempt >= 2) throw error;\n            }\n            await new Promise(resolve => setTimeout(resolve, 500 * 2 ** attempt));\n        }\n    }\n\n    private async _subtitlesForUrl(",'Stremio subtitle reliability 1');
 s=replace(s,"            const response = await fetch(url)\n","            const response = await (this._domain === 'web.stremio.com' && sourceKind === 'remote' ? this._fetchStremioSubtitle(url) : fetch(url))\n",'Stremio subtitle reliability 2');
 s=replace(s,"                    await this._reportError(error.message);\n                    return undefined;\n                })","                    if (this._domain === 'web.stremio.com' && sourceKind === 'remote') throw error;\n                    await this._reportError(error.message);\n                    return undefined;\n                })",'Stremio subtitle reliability 3');
 s=replace(s,"                throw new Error(`Subtitle Retrieval failed with Status ${response.status}/${response.statusText}...`);","                throw new Error(this._domain === 'web.stremio.com'\n                    ? `Could not download subtitle \"${name}\" (HTTP ${response.status}). Try again or select another subtitle variant in Stremio.`\n                    : `Subtitle Retrieval failed with Status ${response.status}/${response.statusText}...`);",'Stremio subtitle reliability 4');
 s=replace(s,"        if (!arrayEquals(previousSubtitleIds, subtitleIds)) {","        if (data.subtitles === undefined) return true;\n        const stremioChanged = this._domain === 'web.stremio.com' && JSON.stringify(previousData.subtitles) !== JSON.stringify(data.subtitles);\n        if (stremioChanged || !arrayEquals(previousSubtitleIds, subtitleIds)) {",'Stremio subtitle reliability 5');
 s=replace(s,"        const previousData = this._syncedData;\n        this._syncedData = data;","        const previousData = this._syncedData;\n        if (this._domain === 'web.stremio.com' && this.pickerVisible && previousData?.subtitles && data.subtitles) {\n            this._syncedData = data;\n            if (JSON.stringify(previousData.subtitles) !== JSON.stringify(data.subtitles)) {\n                this._frame.clientIfLoaded?.updateState({ subtitles: data.subtitles, suggestedName: data.basename, isLoading: false, error: data.error ?? '' });\n            }\n            return;\n        }\n        this._syncedData = data;",'Stremio subtitle reliability 6');
 write(f,s);
}
