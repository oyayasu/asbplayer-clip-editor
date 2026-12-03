# Chromium update handoff
The complete approved input is in NEXT_UPDATE_SPEC.md. The December 3 artifact and prior validation are in JAPANESE_LEARNING_VALIDATION.md. Work only on build-automatic. Previous cross-browser reports describe history.

## Standalone continuation prompt
Continue the ASBPlayer extension update.
Repository: https://github.com/oyayasu/asbplayer-clip-editor
Branch: build-automatic
Read AGENTS.md, NEXT_UPDATE_SPEC.md and CODEX_HANDOFF.md in their entirety.
Development scope: Chromium exclusively. Brave primary, Chrome secondary. Firefox suspended.
Baseline commits: bb781150fd0c008358b77607b7bad2c78b066d9b (previous tested build), 54e48a7e23fd8d13f37681b8b829ddb0f4337568 (baseline documentation).
Latest working commits: same baseline. Current stage establishes the specification and resumable checkpoint.
Completed requirements: baseline inspected, original requirements saved, instructions updated.
Validated behavior: prior build results only. No new runtime tests at this checkpoint.
Remaining requirements: JSON capture/import and orthography, offline furigana everywhere, prompt, compact editor, clipboard and automatic workflow, compressed video, card refinements, Brave/Anki validation and installation ZIP.
Known failures: installed build rejected Japanese JSON; provenance of its escaping unknown. Authenticated AI and native Android validation outstanding.
Resume from: jp/Study.ts parseStudy, jp/Panel.tsx apply and json-relay/content.js. Test the supplied structural whitespace evidence with existing ja-2 fixtures before broad UI changes.
Reuse completed work. Preserve English, Anki notes, settings, scheduling and media. Update this prompt and commit/push at each milestone. Do not publish a release. Communicate in Brazilian Portuguese.
