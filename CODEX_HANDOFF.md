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
Remaining requirements: JSON capture/import and orthography, offline furigana everywhere, prompt, compact editor, clipboard and automatic workflow, compressed video, card refinements, Brave/Anki validation and installation ZIP.
Known failures: installed build rejected Japanese JSON; provenance of its escaping unknown. Authenticated AI and native Android validation outstanding.
Resume from: compression in jp/SceneRecorder.ts, remaining sidebar/focus/fallback coverage, then compiled browser integration and package.
Reuse completed work. Preserve English, Anki notes, settings, scheduling and media. Update this prompt and commit/push at each milestone. Do not publish a release. Communicate in Brazilian Portuguese.
