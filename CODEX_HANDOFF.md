# Chromium update handoff
The complete approved input is in NEXT_UPDATE_SPEC.md. The December 3 artifact and prior validation are in JAPANESE_LEARNING_VALIDATION.md. Work only on build-automatic. Previous cross-browser reports describe history.

## Standalone continuation prompt
Continue the ASBPlayer extension update.
Repository: https://github.com/oyayasu/asbplayer-clip-editor
Branch: build-automatic
Read AGENTS.md, NEXT_UPDATE_SPEC.md and CODEX_HANDOFF.md in their entirety.
Development scope: Chromium exclusively. Brave primary, Chrome secondary. Firefox suspended.
Baseline commits: bb781150fd0c008358b77607b7bad2c78b066d9b (previous tested build), 54e48a7e23fd8d13f37681b8b829ddb0f4337568 (baseline documentation).
Latest working commits: 1541541eeebfddaf47fa46dd9cca87428b634184 (parser and spelling review); 14b9fefbbf5613152dd7c06da7231b11205ff56c4 (specification). This checkpoint adds clipboard, scoped collector, offline fields and compact clip controls.
Completed requirements: baseline inspected, spec saved. jp/Response.ts strips wrapper whitespace only outside strings; jp/Study.ts and Panel.tsx share it including explicit production omission, with spelling review for reported generated forms. jp/install.mjs copies the reader. Japanese prompt distinguishes raw orthography and notation.
Validated behavior: patched common: ./node_modules/.bin/jest --runInBand components/japanese/Study.test.ts components/japanese/Panel.test.tsx passed 9/9, including new copied response and bad spelling cases.
Changes: scoped turn controls / raw code extraction in json-relay/content.js, clipboard and fallback in jp/Panel.tsx, local contextual readings in jp/Offline.tsx and Cards.ts; jp/chromium.patch places corrected ruby at the primary sentence field. ClipSelectionPanel.tsx collapses secondary controls in Japanese. Updated browser fixtures and clipboard integration test.
Current validation: four patched common Jest suites (Study, Panel, anki, settings-provider) passed 105/105. Extension tsc --noEmit passed before compact clip disclosure.
Latest previous working commit: 616efc79cc1f86a43b18a26beb98a67ee88e2ed4. Current milestone adds jp/SceneRecorder.ts canvas downsampling to 360p, max 30fps with native source audio, 400k VP8/256k Opus and cancellation cleanup. jp/Scene.tsx displays measured KiB. jp/next_browser.py generates a 720p Stremio fixture and checks encoded size and dimensions. Sidebar plain rows and compact reference selection reuse the offline service; upstream custom rich content keeps precedence. Japanese focus fields have an annotated view; malformed reading-only fields can use verified dictionary tokens without changing their original text. Confirmed copied spelling errors still require correction.
Validation: four common suites passed 106/106, including targeted offline fallback, malformed Japanese, clipboard import and stale responses. Typecheck and WXT Chromium bundle succeeded before final reading fallback. Local /usr/bin/chromium wrapper has no binary. Use official Chromium and Brave CI for installation and Anki checks. No live account or Android results.
Remaining requirements: finish final integrated browser run, capture final ZIP/hash/screenshots, measure actual compressed output and document observed limitations. Validate real provider sessions, user add-on, listening quality and native AnkiDroid when these resources become available.
Known failures: installed build rejected Japanese JSON; provenance of its escaping unknown. Authenticated AI and native Android validation outstanding.
Resume from: the Chromium Actions run on this code commit. Inspect installed Brave smoke and AnkiConnect evidence, resolve any reproducible failures, and record artifact digest/screenshots.
Reuse completed work. Preserve English, Anki notes, settings, scheduling and media. Update this prompt and commit/push at each milestone. Do not publish a release. Communicate in Brazilian Portuguese.
