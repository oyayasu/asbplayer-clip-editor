# ASBPlayer — Japanese Learning, Reliability, Interface and Media Update

Repository: https://github.com/oyayasu/asbplayer-clip-editor

Development branch: `build-automatic`

Communicate with me in Brazilian Portuguese.

## 1. Mission and development scope

Implement all requirements described in this document on top of the existing December 3, 2026 implementation.

This is a continuation of an existing project. Do not restart development or unnecessarily replace working systems.

Read the following existing documents in their entirety:

- AGENTS.md
- JAPANESE_LEARNING_SPEC.md
- JAPANESE_LEARNING_VALIDATION.md
- NEXT_BUILD_SPEC.md

Inspect the current implementation and latest commits.

This prompt supersedes previous specifications wherever an explicit conflict exists.

### Browser support

From now on, development is exclusively focused on Chromium.

- Brave is the primary development and testing target.
- Google Chrome is the secondary target.
- Firefox development is suspended indefinitely.
- Do not implement Firefox-specific changes.
- Do not synchronize changes with the Firefox branch.
- Do not investigate Firefox compatibility.
- Do not execute Firefox tests or workflows.
- Do not generate Firefox installation artifacts.
- Preserve existing Firefox branches and releases.
- Keep shared business logic modular where practical, without spending resources on hypothetical Firefox compatibility.

A Firefox port will be treated as a separate future project.

## 2. CRITICAL — Limited usage allowance and mandatory continuation system

I currently have approximately 50% of my Codex usage allowance remaining.

I want you to accomplish as much of this update as possible without losing work when the usage limit is reached.

Assume that your session may terminate unexpectedly at any moment.

Before beginning implementation:

1. Inspect the repository and establish the current baseline.
2. Create `NEXT_UPDATE_SPEC.md`, containing the complete requirements of this prompt.
3. Create `CODEX_HANDOFF.md`, containing the current implementation state and a standalone continuation prompt.
4. Commit and push these documents to GitHub.
5. Update AGENTS.md to direct future coding agents to these documents.

Do not postpone the handoff until the end of the session.

### Mandatory checkpoints

After every meaningful implementation milestone:

- Commit and push completed work.
- Update CODEX_HANDOFF.md.
- Record exact commit hashes.
- Record completed, partially completed and pending requirements.
- Record modified files and relevant architectural decisions.
- Record actual test commands and results.
- Record known failures, limitations and blockers.
- Record unsuccessful approaches so another agent does not repeat them.
- Update the standalone continuation prompt.
- Provide me with a concise progress report and the updated continuation prompt.

If a reliable remaining-usage indicator is available, reserve approximately 10 percentage points for documentation, committing and handoff preparation.

If usage information is unavailable, use the mandatory checkpoints instead.

Never assume that enough usage remains for a final documentation pass.

When approaching the limit, stop initiating expensive investigations and new implementation phases. Preserve the current state and provide the continuation prompt.

The next Codex session must be able to continue accurately with zero previous conversation context.

If NEXT_UPDATE_SPEC.md and CODEX_HANDOFF.md already exist when this prompt is received, read them, reconcile them with the latest commits and resume unfinished work instead of restarting.

## 3. Implementation priorities

Execute the work in the following order:

1. Fix Japanese JSON import and automatic response capture.
2. Implement universal, reliable offline furigana.
3. Improve the Japanese AI prompt.
4. Simplify and refine the visual interface.
5. Improve the Manual workflow.
6. Improve the Automatic workflow.
7. Compress captured video while prioritizing audio quality.
8. Refine Japanese card presentation.
9. Perform final validation and generate installation artifacts.

Related changes may be implemented together when doing so improves efficiency.

Do not silently omit requirements. Record anything unfinished in the handoff.

## 4. Priority 1 — Japanese JSON import and automatic capture

### Actual user-reported failure

The December 3 build was installed and tested in Brave.

Japanese AI responses are not reliably imported.

- Automatic mode does not reliably capture or import the generated response.
- Manual mode returns `JSON: invalid or incomplete object`.
- Translation remains empty.
- The card preview does not appear.
- Export remains disabled.

Previous controlled-response tests did not establish reliability with actual authenticated ChatGPT or Gemini sessions.

Investigate the actual workflow, especially:

- jp/Study.ts
- jp/Panel.tsx
- jp/Contract.ts
- jp/Readings.ts
- JsonRelayBackground.ts
- json-relay/content.js
- Relevant messaging, extraction and integration code.

### User-provided JSON evidence

The captured subtitle was:

`なんじゃうすさいのお`

Focus terms: empty.

Definition language: pt-BR.

Schema: ja-2.

When the response was subsequently shared in ChatGPT, it contained formatting resembling:

```text
{\
&#x20; "schema": "ja-2",\
&#x20; "sentence": "なんじゃうすさいのお",\
&#x20; "focusTerms": [],\
&#x20; "definitionLanguage": "pt-BR",\
```

It is not established whether this formatting originated in the AI response, clipboard, extension extraction or subsequent chat formatting.

Investigate rather than assuming the cause.

The same response also contained incorrect Japanese reading representations:

```json
{
  "ja": "暑あついなあ。",
  "reading": "暑あつ[あつ]いなあ。"
}
```

```json
{
  "ja": "高たかいなあ。",
  "reading": "高こう[たか]いなあ。"
}
```

Other affected expressions included:

- 難むずかしいなあ。
- 重おもいなあ。
- 重おもっ！
- 黙だまれ！
- 隣となりの部屋へやがうるさい。
- 味あじにうるさい。
- 寒さむいのう。

Correct representations include:

```json
{
  "ja": "暑いなあ。",
  "reading": "暑[あつ]いなあ。"
}
```

```json
{
  "ja": "高いなあ。",
  "reading": "高[たか]いなあ。"
}
```

JSON syntax failure and incorrect Japanese orthography are independent problems. Both must be addressed.

### Required implementation

- Prefer raw code-block content when extracting AI JSON.
- Reliably detect completion of the specific requested AI response.
- Do not capture incomplete streaming responses.
- Do not accidentally capture previous assistant responses.
- Do not require the user to open, scroll or focus the AI tab.
- Preserve request identity and stale-response protection.
- Support ordinary JSON, fenced JSON and safely identifiable external formatting.
- Handle HTML-encoded structural whitespace and Markdown line continuations when safely identifiable.
- Do not indiscriminately remove backslashes or decode legitimate JSON string values.
- Reject truncated, unrelated or ambiguous objects.
- Share the normalization, parsing and validation pipeline between Manual and Automatic.
- Preserve the original captured Japanese sentence and meaningful punctuation.
- Preserve conservative whitespace realignment.
- Preserve ordered focus terms and explanation language.
- Preserve the received response for diagnosis, editing and retry.
- Report specific errors and their locations.
- Automatically populate Translation, Comprehension and optional Production.
- Automatically display card previews after successful import.
- Enable Export when the essential content is valid.
- Offer explicitly confirmed comprehension-only recovery if optional content is invalid.
- Never silently discard essential content or export corrupted Japanese.
- Never fabricate data merely to enable Export.

Create regression fixtures reproducing the observed formatting and malformed Japanese.

Test actual authenticated AI sessions when technically available. If unavailable, document the limitation and distinguish controlled-response tests from live testing.

## 5. Priority 2 — Universal offline furigana

I want furigana throughout the extension, including before sending any prompt to an AI.

Furigana must be a basic independent feature of the Japanese learning experience, not something available only after AI analysis.

Currently, furigana appears in playback subtitles and in a duplicated sentence representation lower in the export editor. The main Sentence field does not display it.

This is insufficient.

### Required coverage

Provide furigana wherever Japanese text is displayed and readings are useful:

- Video subtitle overlays.
- Main Sentence field.
- Focus fields.
- Reference subtitles in the clip-selection panel.
- Sidebar subtitle list.
- Japanese expressions throughout the interface.
- Grammar patterns.
- Usage examples.
- Alternative expressions.
- Japanese text embedded in explanations.
- Comprehension previews.
- Production answers and variants.
- Exported Anki content, respecting existing answer-reveal behavior.

### Shared reading system

Reuse and improve the existing offline analyzer.

Do not create several independent, conflicting furigana implementations.

Requirements:

- Generate readings before AI interaction.
- Prefer contextual analysis over isolated-word analysis.
- Keep original Japanese text and readings separate internally.
- Render proper ruby annotations.
- Never insert reading kana directly into the underlying Japanese text.
- Recalculate readings whenever Japanese text is edited.
- Preserve manual corrections.
- Reuse corrected readings only when lexical and contextual identity is compatible.
- Preserve copying, selection, subtitle timestamps and export identity.
- Handle unknown or ambiguous readings safely.
- Do not fabricate readings.

### Global settings

Apply the existing furigana preferences consistently across the extension:

- Off.
- Kanji only.
- Full word.
- Reading size.
- Reading color.
- Use text color.

### AI-generated readings

Validate supplied readings against their associated Japanese text.

If the Japanese text is correct but its reading is invalid, use the offline analyzer as a safe fallback when possible.

If the Japanese text itself contains duplicated reading kana or incorrect orthography, require safe correction or regeneration.

Do not blindly delete kana to make a response pass validation.

No automatic Japanese analyzer guarantees perfect contextual readings, especially for names, fictional readings, wordplay and unusual pronunciations.

Provide accessible correction mechanisms and document genuine limitations.

## 6. Priority 3 — Improve the Japanese prompt

Preserve the previously approved Japanese learning methodology.

The objective is practical comprehension and transferable language skills, not exhaustive dictionary entries or unnecessarily long grammar explanations.

Maintain:

- Sentence-first analysis.
- Optional focus terms.
- Contextual meaning.
- Meaningful functional chunks.
- Three-layer comprehension.
- Controlled variation of reusable structures.
- Relevant contrasts and nuances.
- Optional production exercises based on new situations.
- Independent explanation-language selection.
- Preservation of regional, theatrical, archaic and character-specific language.
- Distinction between grammatical register and communicative intent.

Improve the output instructions:

- Return exactly one complete, valid JSON object.
- Do not include commentary outside the object.
- Do not include HTML, Markdown formatting or romaji in generated data.
- Every `ja` field must contain natural Japanese orthography without embedded furigana.
- The `reading` field must use the expected Anki-style notation.
- Provide explicit correct and incorrect examples.
- Apply these rules to every Japanese-bearing field.
- Preserve the raw subtitle, even when it appears to contain a transcription error.
- Explain suspected transcription errors separately.
- Qualify uncertain interpretations.
- Avoid redundant instructions and unnecessarily long responses.
- Omit genuinely unnecessary optional content.

Consider relying more heavily on the offline analyzer for ordinary readings, rather than requiring the AI to reproduce readings that the extension can generate reliably.

Preserve the ja-2 contract wherever practical. Document and safely version any necessary incompatible changes.

Do not weaken validation simply to increase the import success rate.

## 7. Priority 4 — Compact visual interface

The installed December 3 interface is visually confusing and differs substantially from the visual reference previously approved.

The approved direction is a compact, dark Material UI interface with soft pink accents, visually consistent with the English editor.

### Visual requirements

- Dark grey surfaces, approximately #303030.
- Darker preview surface, approximately #222222.
- Soft pink accent #F48FB1.
- Readable primary text.
- Light-grey secondary text.
- Compact, consistent controls.
- Moderate spacing.
- Clear visual hierarchy.
- Accessible contrast in light and dark themes.

I prefer the softer pink from the approved reference over the more saturated pink currently visible.

### Problems to correct

- Excessive vertical scrolling.
- Unnecessary nested scrollbars.
- Oversized components.
- Excessive vertical spacing.
- Large clip-selection panel.
- Duplicated Japanese sentence.
- Secondary options competing with primary actions.
- Disproportionately large Fill button.
- Error messages positioned too far from the responsible controls.
- Insufficiently obvious manual JSON import.

### Intended layout

```text
Anki Export                         Settings | Close

Study language: Japanese

Sentence
[Japanese sentence with integrated furigana]
                   Edit sentence | Correct reading

[Compact audio and media controls]
[Expandable clip selection and reference subtitles]

[Image] [Video]
[Media preview when applicable]

[Optional tags and source details]

Focus (optional)                               [+]

[Manual] [Automatic] [Definition language]

[Relevant AI workflow actions]

Translation

Comprehension · Edit

[Include production card]
Production · Edit

[Compact analysis status]

[Card preview selector] [Show front/back]
[Actual card preview]

                                            EXPORT
```

Use this as a functional layout reference, not as fixed coordinates.

### Sentence field

Replace the current duplicated sentence representations with a single editable Sentence component that displays proper furigana inside the field.

The furigana must appear immediately after capture, before AI interaction.

Since ordinary text inputs cannot directly render ruby annotations, implement a reliable annotated display and editing mechanism.

Provide discreet actions for editing the sentence and correcting its reading.

Recalculate furigana after editing.

Do not keep a second redundant sentence representation lower in the editor.

Apply similar behavior to Focus fields where appropriate.

### Clip-selection panel

Preserve all existing timing, playback and subtitle-selection functionality.

Reduce the visual footprint.

Make secondary controls expandable or collapsible where appropriate.

Keep the current selected interval and important playback controls readily accessible.

Avoid unnecessary nested scrollbars.

### General interface

- Reuse existing Material UI components.
- Preserve familiar English-extension interaction patterns.
- Keep Export easily accessible.
- Explain why Export is disabled.
- Preserve visual card editing.
- Place error messages near their relevant actions.
- Preserve keyboard accessibility.
- Support narrow windows.
- Do not achieve compactness through unreadably small text.
- Capture actual screenshots of the compiled interface for comparison with the approved visual reference.

Do not present an independently recreated mockup as evidence that the installed interface matches the design.

## 8. Priority 5 — Simplify Manual mode

I want the Manual mode to be extremely straightforward:

Copy prompt → Generate response → Paste JSON → Export.

The existing Copy prompt button is already simple and practical.

The current `Import or edit Japanese JSON` disclosure has insufficient visual importance and unnecessarily complicated wording.

Replace it with `Paste JSON`.

### Intended appearance

```text
[ MANUAL ] [ AUTOMATIC ] [ Definition language ]

[ COPY PROMPT ]          [ PASTE JSON ]

Translation

Comprehension · Edit

[Include production card]
```

### Required behavior

- Copy prompt and Paste JSON have comparable visual importance.
- Place them side by side when space permits.
- Use the approved soft pink visual style.
- Copy prompt copies the generated prompt.
- Paste JSON attempts to read clipboard text after explicit user interaction.
- Automatically normalize, parse, validate and import the response.
- Do not require a separate Apply JSON action during successful normal operation.
- If clipboard access is unavailable, provide an obvious manual paste field.
- Keep raw JSON editing available for correction and recovery.
- Editing is implicit and secondary; it must not dominate the normal workflow.
- Display actionable errors near Paste JSON.
- Automatically populate translation and card previews after successful import.
- Enable Export when the content is valid.

## 9. Priority 6 — Simplify Automatic mode

Preserve ChatGPT and Gemini selection.

Preserve the independent definition-language selector.

Replace the Manual actions with a compact, visually primary Fill button.

### Intended appearance

```text
[ MANUAL ] [ AUTOMATIC ] [ Definition language ]

[ AI tab: ChatGPT ]                     [ FILL ]

Translation

Comprehension · Edit

[Include production card]
```

### Required behavior

- Clearly distinguish sending, generating, validating, ready and failed states.
- Avoid unnecessary technical status messages.
- Do not require interaction with the AI tab during generation.
- Do not require foreground focus or scrolling.
- Prevent overlapping requests.
- Prevent stale responses from being imported.
- Allow safe retry without losing captured media.
- Preserve valid analysis when switching providers or modes if capture identity remains unchanged.
- Automatically populate translation and card previews.
- Do not require a separate import action.
- Keep raw JSON available as a secondary recovery feature.

Both modes must share the same import and validation pipeline.

## 10. Priority 7 — Compress video while preserving audio quality

The installed extension successfully captured a 2.54-second video from Stremio Web in Brave.

Preserve that working functionality.

The current recorder uses approximately 1,800 kbps video bitrate, without explicit resolution reduction or audio bitrate configuration.

My priority is to minimize storage usage while maintaining excellent original dialogue quality.

I do not mind low-resolution video.

### Initial encoding targets

- Container: WebM.
- Video codec: VP8.
- Maximum picture resolution: 360p.
- Frame rate: 30 FPS when supported.
- Video bitrate: approximately 400 kbps.
- Audio codec: Opus.
- Audio bitrate: approximately 256 kbps.
- Preserve original aspect ratio.
- Do not upscale lower-resolution sources.
- Preserve original audio channel layout and sampling characteristics where supported.

These are initial engineering targets. Measure actual output and adjust only with documented justification.

Prioritize audio quality over picture quality.

### Implementation requirements

- Actually resize the video frames before encoding.
- Do not merely reduce CSS dimensions.
- Reuse the working capture pipeline.
- Keep the original audio track independent of image resizing.
- Avoid unnecessary audio transcoding.
- Preserve the separate audio field for listening and shadowing.
- Avoid competing simultaneous audio playback.
- Preserve synchronization.
- Preserve the selected clip interval.
- Preserve cancellation.
- Restore the previous playback state after recording.
- Display the resulting file size.
- Preserve image-only fallback.
- Preserve existing English and Japanese media workflows.
- Restrict video recording to eligible Stremio Web playback.
- Do not introduce DRM circumvention or protected-content recording workarounds.

### Validation

Measure:

- Actual resolution.
- Actual frame rate.
- Audio and video codecs.
- Bitrates where measurable.
- Duration.
- Audio/video synchronization.
- File size compared with the previous implementation.
- Audio quality and dialogue intelligibility.

Test playback in Anki Desktop.

Test native AnkiDroid where technically available, without allowing unavailable Android resources to block the Chromium implementation.

Do not describe high-bitrate Opus as lossless.

## 11. Priority 8 — Japanese card presentation

Preserve the approved three-layer learning methodology.

### Essential answer — immediately visible

- Original sentence.
- Natural translation.
- Register and communicative intent.
- Concise explanation of when to use the expression.
- Meaningful colored grammatical chunks.
- Essential practical warnings and nuances.

### Learn the structure — collapsed by default

- Reusable pattern.
- Clearly differentiated fixed and replaceable elements.
- Two or three controlled variations when useful.

### Deeper understanding and nuances — collapsed by default

- Relevant contrasts.
- Useful alternative senses.
- Optional internal derivation.
- Additional social and contextual nuances.

Maintain independent disclosure controls and localized headings.

Preserve the existing pink preview styling for:

- Quando usar.
- Aprender a estrutura.
- Aprofundamento e nuances.

These labels should remain pink in the extension interface. Use the equivalent localized labels when English explanations are selected.

Preserve grammatical role colors and accessible contrast.

Maintain optional Production cards and independent deck routing.

Use the same content renderer for card previews and exported content wherever practical.

Do not destructively modify existing Anki templates, notes or scheduling.

## 12. Priority 9 — Validation and installation artifacts

Use targeted tests during development and full relevant regression suites at meaningful integration milestones.

Avoid repeatedly running expensive complete workflows for minor changes.

Final validation must cover:

### JSON and AI

- Japanese Manual import.
- Japanese Automatic capture.
- User-reported malformed JSON.
- Wrapped and fenced JSON.
- Truncated responses.
- Stale responses.
- Incorrect Japanese orthography.
- Incorrect furigana representations.
- Preservation of raw subtitles.
- Successful correction and retry.

### Furigana

- Playback subtitles.
- Sentence field.
- Focus fields.
- Reference subtitles.
- Sidebar subtitles.
- Card previews.
- Examples and production content.
- Global preferences.
- Manual corrections.
- Recalculation after editing.

### Browser and interface

- Installed Brave extension.
- Chromium build.
- Compact layout.
- Functional clipboard workflow.
- Actual compiled-interface screenshots.
- Comparison with the approved visual reference.

### Anki

- Real desktop Anki and AnkiConnect where available.
- English export.
- Japanese export.
- Consecutive English and Japanese exports.
- Existing custom and legacy English configurations.
- Correct Japanese deck routing.
- Optional Production.
- Duplicate prevention.
- Preservation of existing notes.
- Media playback.

### Video

- Stremio capture.
- Actual compressed resolution and frame rate.
- Audio quality.
- Synchronization.
- Cancellation.
- Playback restoration.
- Output size.
- Image fallback.

Use authenticated ChatGPT and Gemini sessions where technically available.

If access is unavailable, document this explicitly. Do not present controlled-response tests as live AI validation.

Do not claim native AnkiDroid validation from browser emulation.

Generate a verified Chromium installation ZIP when ready.

Record:

- Tested commit.
- Installation artifact link.
- Checksum.
- Actual test results.
- Known limitations.
- Actual interface screenshots.

Do not publish or replace a GitHub Release without my explicit authorization.

## 13. Preservation requirements

Do not:

- Reimplement the extension from scratch unnecessarily.
- Break the English learning methodology.
- Remove existing user settings.
- Remove custom Anki field mappings.
- Delete existing notes.
- Reset Anki scheduling.
- Create duplicate notes on retry.
- Remove working capture functionality.
- Silently discard invalid essential analysis.
- Weaken validation merely to make responses pass.
- Substitute fake data to enable Export.
- Modify or test the Firefox version.
- Claim that unexecuted tests passed.
- Publish a release.

## 14. Usage efficiency

Reuse the existing architecture, fixtures and test infrastructure.

Investigate narrowly around relevant files before expanding the search.

Prefer coherent incremental changes.

Do not spend the available usage allowance repeatedly rediscovering information already documented.

Avoid unnecessarily expensive full builds.

Do not devote resources to Firefox compatibility.

If blocked by unavailable credentials, unavailable browser access or missing platform resources, record the precise limitation and proceed with independent work.

Do not repeatedly attempt unavailable operations.

Do not confuse extensive documentation with implementation progress. Keep documentation sufficiently detailed for continuation, but concise enough to be useful.

## 15. Mandatory standalone continuation prompt

Maintain an updated continuation prompt at the end of CODEX_HANDOFF.md.

It must follow this structure:

```text
Continue the ASBPlayer extension update.

Repository:
https://github.com/oyayasu/asbplayer-clip-editor

Branch:
build-automatic

Read AGENTS.md, NEXT_UPDATE_SPEC.md and CODEX_HANDOFF.md
in their entirety.

Development scope:
Chromium exclusively. Brave is the primary target.
Firefox development is suspended.

Baseline commits:
[actual commit references]

Latest working commits:
[actual commit references]

Completed requirements:
[precise implementation state]

Validated behavior:
[actual test evidence]

Remaining requirements:
[ordered unfinished tasks]

Known failures and blockers:
[precise details]

Resume from:
[exact next task, relevant files and recommended commands]

Reuse completed work. Do not restart implementation or
repeat completed investigations unnecessarily.

Preserve English functionality, existing Anki data,
settings, scheduling and media.

Continue maintaining the permanent documentation.
Commit and push after meaningful milestones.
Provide an updated continuation prompt.

Do not publish a release.

Communicate in Brazilian Portuguese.
```

Replace all placeholders with actual implementation information.

Provide the updated continuation prompt to me after every meaningful milestone and before concluding the session.

If the usage allowance expires unexpectedly, the latest committed CODEX_HANDOFF.md must contain enough information for another Codex session to resume independently.

## 16. Begin implementation

Begin immediately.

First establish the persistent specification and handoff documents, then investigate and fix the Japanese JSON reliability problem.

Proceed through the remaining priorities incrementally.

Do not stop after merely documenting or proposing changes. Implement, test, commit and push actual improvements within the available usage allowance.