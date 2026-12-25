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

# ASBPlayer — Final Reliability and Media Separation Update

Repository: https://github.com/oyayasu/asbplayer-clip-editor

Branch: `build-automatic`

Communicate with me in Brazilian Portuguese.

## 1. Current project state

I have personally tested the latest Chromium extension and approved its current interface and general functionality.

The latest verified installation build was produced from commit:

`1c878c0452abeec1783d2b14eb16ec5133d81824`

GitHub Actions run:

https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/47160019654

The previous implementation passed 111 automated tests, TypeScript compilation, Chromium packaging, installed Brave tests and desktop Anki integration.

Read the following documents in their entirety:

- AGENTS.md
- NEXT_UPDATE_SPEC.md
- CODEX_HANDOFF.md
- JAPANESE_LEARNING_VALIDATION.md

Inspect the latest commits before beginning.

This is a targeted final update, not another general redesign.

Preserve the current approved interface, Japanese learning methodology, offline furigana, English functionality, video compression, Anki integration and existing configurations.

There are only two new user-requested changes.

## 2. CRITICAL PRIORITY — Fix automatic AI response capture

### Actual user-reported failure

I tested the installed extension in my real Brave environment.

The Automatic workflow successfully sends the prompt to the AI website, but the extension does not capture the generated response.

This is the most important remaining problem.

The previous controlled-response tests passed, but they did not reproduce the failure occurring with the actual AI website.

Do not treat those existing tests as proof that the real-world problem has been resolved.

### Investigation scope

Investigate the complete response pipeline after the prompt is successfully sent, especially:

- json-relay/content.js
- JsonRelayBackground.ts
- apply_json_relay_patch.mjs
- jp/Panel.tsx
- jp/Response.ts
- jp/Study.ts
- Relevant runtime messaging and background communication.

The prompt submission mechanism currently works. Preserve it unless a demonstrated dependency requires a targeted change.

Investigate potential failure points including:

- Current provider DOM structure.
- Assistant-message selectors.
- New conversation turn identification.
- Reused or remounted DOM elements.
- Multiple response containers within one assistant turn.
- Streaming response detection.
- Response completion detection.
- Copy-button availability.
- Raw code-block extraction.
- Plain-text JSON extraction.
- Background-tab timer throttling.
- Page visibility and focus dependencies.
- MutationObserver behavior.
- Extension service-worker lifecycle.
- Runtime messaging failures.
- Response timeouts.
- JSON validation and delivery to the export editor.

Do not assume which of these is responsible without evidence.

### Known implementation details

The current collector relies on identifying a fresh assistant turn, tracking response text, observing generation state or a completion action, and waiting for content stability.

It also uses a three-minute response detection deadline.

Investigate whether a valid response can remain undetected because:

- The provider uses an unexpected assistant-message container.
- The same logical response is represented by multiple DOM elements.
- The stop-generation control is missed.
- The completion button is unavailable or has changed.
- The response is rendered differently from the controlled fixture.
- Background execution causes the collector to miss relevant transitions.

### Required behavior

The complete Automatic workflow must be:

1. The user presses Fill.
2. The extension sends the correct prompt.
3. The AI generates its response.
4. The extension identifies the corresponding assistant response.
5. The extension detects completion.
6. The extension extracts the complete JSON.
7. The extension validates the JSON.
8. The extension automatically populates the relevant fields.
9. The card preview appears.
10. Export becomes available when the data is valid.

The user must not need to:

- Open the AI tab.
- Bring the AI tab to the foreground.
- Scroll the conversation.
- Click the generated response.
- Click the provider's Copy button.
- Manually transfer JSON during a successful Automatic workflow.

Preserve ChatGPT and Gemini support.

### Robustness requirements

- Prefer reliable, provider-specific response detection with safe fallbacks.
- Identify logical assistant turns rather than treating duplicate nested DOM elements as independent responses.
- Observe relevant DOM mutations where appropriate.
- Handle provider rerendering and delayed controls.
- Extract raw code-block content whenever appropriate.
- Support plain-text JSON responses.
- Preserve the exact response content.
- Never silently import a previous or unrelated response.
- Never import incomplete streaming JSON.
- Preserve stale-request protection.
- Preserve the capture identity, focus terms and definition language.
- Use the existing shared Manual/Automatic validation pipeline.
- Allow safe retry without losing captured media or valid analysis.
- Handle long generation times without unnecessarily rejecting an otherwise healthy request.
- Do not weaken JSON or Japanese orthography validation.
- Preserve the working Manual workflow.

Do not use the presence of a closing JSON brace alone as proof that generation has finished.

### Diagnostics

If automatic capture fails, the extension should distinguish between:

- Prompt sent successfully.
- Assistant response not detected.
- Response detected but generation completion not confirmed.
- Response extracted but JSON parsing failed.
- JSON parsed but validation failed.
- Response delivery or runtime messaging failed.

Provide useful, concise diagnostic information without cluttering the approved interface.

Make detailed diagnostics accessible when needed, rather than adding permanent visual noise.

Do not log private conversation content unnecessarily.

### Validation

Add realistic regression scenarios covering:

- Current provider markup variations.
- Delayed completion controls.
- Missing completion controls.
- Repeated DOM remounting.
- Nested or duplicated message containers.
- Background-tab execution.
- Long responses.
- Fenced and plain JSON.
- Truncated responses.
- Previously completed responses.
- Runtime messaging interruptions.
- Correct delivery to the Anki export editor.

Test actual authenticated ChatGPT and Gemini sessions if access is available.

If authenticated access is unavailable, clearly document that limitation and prepare diagnostic evidence that I can collect from my own Brave installation.

Do not claim that the real-world issue is conclusively fixed solely because simulated provider tests pass.

This priority takes precedence over every other task in this update.

## 3. Secondary priority — Make Image and Video mutually exclusive card media modes

### User-requested behavior

Currently, cards exported using Video mode contain both:

- A video with its own audio track.
- A separate audio file.

This is redundant.

I want Video mode to replace the separate audio, not supplement it.

The separate audio file should be present only when using Image mode.

### Required media behavior

| Capture mode | Picture | Separate audio |
|---|---|---|
| Image | Static image | Yes |
| Video | Video with integrated original audio | No |

Apply this rule consistently to English and Japanese captures.

### Existing architecture

The current implementation already supports storing the captured video through the existing image/media field.

Relevant implementation files include:

- jp/Scene.tsx
- jp/SceneRecorder.ts
- jp/Panel.tsx
- jp/Cards.ts
- jp/Export.ts
- jp/next.patch
- jp/integration.patch
- jp/chromium.patch
- The patched upstream AnkiDialog and Anki export implementation.

Inspect the actual implementation before deciding where to apply the fix.

Prefer reusing the existing Anki field structure:

Image mode:

- Audio: separate audio file.
- Image: static image.

Video mode:

- Audio: empty.
- Image: video containing its own audio track.

Avoid introducing new fields or note types unless demonstrated technical constraints make them necessary.

### Export requirements

When a valid Video capture is selected:

- Export the video containing its original integrated audio.
- Do not encode or attach a redundant standalone audio file.
- Do not include a separate audio playback control.
- Do not create unnecessary duplicate media files in Anki.
- Preserve the existing video compression configuration and audio quality.
- Preserve the existing inline video controls.

Do not identify the new Video mode merely by checking whether a media filename ends in `.webm`. Existing upstream media fragments may use the same extension while representing different capture behavior.

Use the actual selected capture mode and valid scene-media identity.

### Preview requirements

The card preview must accurately represent the media that will be exported.

In Image mode:

- Display the static image.
- Display the separate audio playback control.

In Video mode:

- Display the video player.
- Do not display a separate audio playback control.

Apply the same behavior wherever original scene media is displayed, including:

- Japanese Comprehension cards.
- Japanese Production cards' expandable original-scene section.
- English cards and previews.
- Relevant front and back card faces.

Preserve the existing answer-reveal behavior. Do not expose original scene media on a production front where it was intentionally hidden.

### Mode switching and fallback

When switching from Video to Image:

- Restore the static image.
- Restore the separate audio.

When switching from Image to Video:

- Remove the separate audio from the final export and card preview.
- Use the successfully recorded video as the scene media.

If video recording fails, is cancelled or is unavailable:

- Preserve the existing Image fallback.
- Preserve the separate audio in Image mode.
- Do not export a card without playable scene audio merely because Video mode was previously selected.

Do not remove the internal original audio state if it is still required for playback, clip selection or fallback.

Suppress redundant audio at the appropriate media-selection, preview and export boundaries.

### Compatibility and preservation

- Preserve all existing Anki cards.
- Preserve their scheduling.
- Do not delete existing audio files from the Anki media collection.
- Do not perform destructive model or template migrations.
- Preserve custom English field mappings.
- Preserve duplicate-safe export behavior.
- Preserve audio-only or legacy capture paths unrelated to this new Video mode.
- Preserve the existing video restrictions to eligible Stremio Web playback.
- Preserve existing 360p, approximately 30 FPS video compression and high-quality Opus audio.
- Do not redesign the approved interface.

If a custom English model cannot support the requested video behavior without modification, report the exact limitation and avoid silently changing the user's model.

### Validation

Test actual exported notes and their media, not only the visible preview.

Verify:

- Image capture contains a static image and standalone audio.
- Video capture contains a video with a working audio track.
- Video capture has no redundant standalone audio attachment.
- Preview matches exported content.
- Japanese Comprehension and Production behave correctly.
- English capture behaves correctly.
- Switching between Image and Video works.
- Failed or cancelled video capture restores Image and audio.
- Existing notes remain unchanged.
- Retries remain duplicate-safe.
- The final video plays correctly in desktop Anki.

## 4. Preserve the approved implementation

Do not use this update as an opportunity to introduce unrelated improvements.

Preserve:

- Current compact interface.
- Current soft pink visual styling.
- Sentence and Focus furigana.
- Universal offline reading functionality.
- Manual Copy prompt and Paste JSON workflow.
- Japanese learning methodology.
- Three-layer comprehension cards.
- Optional Production cards.
- Independent explanation-language selection.
- Existing Anki models and deck routing.
- Current video compression.
- English functionality.
- Existing user preferences and configurations.

Development remains exclusively Chromium.

Brave is the primary target. Chrome is secondary.

Do not modify, synchronize, test or build Firefox.

## 5. Usage efficiency and continuation

My Codex usage allowance is limited.

Reuse all completed work and previous investigations.

Do not repeat the entire previous development process.

Before implementation, record these two new requirements in the permanent specification and handoff documentation.

After every meaningful milestone:

- Commit and push changes.
- Update CODEX_HANDOFF.md.
- Record completed and pending tasks.
- Record exact commit hashes.
- Record actual test results.
- Record known blockers.
- Update the standalone continuation prompt.

If the remaining usage allowance is visible, reserve enough for committing and handoff preparation.

Do not postpone documentation until the session is about to expire.

If the session is interrupted, another Codex must be able to continue using the repository documents without receiving this entire prompt again.

## 6. Final acceptance and delivery

Use targeted regression tests during development.

After completing both changes:

- Run the relevant existing regression suites.
- Validate the installed Chromium extension.
- Validate the installed Brave extension.
- Validate actual desktop Anki integration.
- Verify both capture modes and exported media.
- Verify that the Automatic workflow works without foreground interaction.
- Generate a verified Chromium installation ZIP.
- Record its commit, checksum and download link.
- Update JAPANESE_LEARNING_VALIDATION.md.
- Update NEXT_UPDATE_SPEC.md.
- Update CODEX_HANDOFF.md.

Clearly distinguish verified behavior from behavior that still requires my personal testing.

Provide me with concise instructions for validating Automatic mode in my actual Brave environment.

Do not publish or replace a GitHub Release without explicit authorization.

## 7. Begin immediately

First investigate and fix the automatic response capture failure.

Only after making meaningful progress on this critical issue, implement the mutually exclusive Image and Video export behavior.

Avoid unrelated refactoring, interface redesign or feature additions.

The objective is to deliver a stable final Chromium version of the extension.
### Follow-up from installed Brave

After a successful send, the relay reported “Conversation changed after submission.”
Keep the submitted request across ChatGPT new-chat and project initialization and canonical redirects within the same document. After a path change, require the submitted user turn or its exact response receipt before accepting an assistant reply. Stop on unrelated conversation navigation. Record route shapes and a short request identifier only. Exercise the real content script and the installed Chromium editor with post-submit route changes.

## Automatic mode acceptance in the installed Brave extension

The user's next installed test failed before submission with “Send button not found in the selected AI tab.” Automatic is the sole development priority on build-automatic. The implementation may be repaired, simplified or replaced. Preserve the approved editor, Manual workflow, media, Anki models and validation.

One Fill must choose an eligible provider tab, preserve unrelated drafts, insert and verify the prompt, submit once and collect the corresponding completed reply in the background. Cover delayed controls, replacement editors, normal, existing and project chats, long generation, consecutive requests, English and Japanese. Preserve the shared import pipeline and Export readiness.

Provide optional copyable diagnostics in the editor for submission, correlation, collection, validation and messaging failures. Include only a short request identifier, provider, structural signals and outcomes. Exclude user content, DOM dumps, URLs and account data. If an authenticated test cannot be performed, deliver a checked Chromium ZIP for a real Brave acceptance test and document the evidence boundary. No Firefox changes or release.

## Gemini background collection and ja-2 normalization (December 4)

The user's authenticated Brave tests at d1b1428 found one initial ChatGPT route warning followed by consistent success. Preserve that implementation. Gemini delivered request 550f9470 only after the user opened and scrolled its tab. Its post-interaction diagnostic showed streaming observed, matched receipt, turn action, delivered, editor study-failed. This does not identify the cause of the background delay. Investigate hidden-tab timing, lazy/virtualized content, visibility and completion without activating the provider. Keep request ownership and streaming guards.

Before strict validation, merge only layout-only chunks with no linguistic data into adjacent text, restore the capture's exact layout, and supply localized visible labels for explicitly replaceable empty pattern parts. Keep empty fixed parts, missing lexical content, altered punctuation and meaningful information loss invalid. Reproduce あら　シャケ嫌いだったっけ？, pt-BR, empty focus. Protect readings against trailing-kanji attachment in 明日, 名前, 会議, 木曜日, 火曜日, 英語 and 授業. Prefer verified contextual offline readings, omit uncertainty or request correction, and preserve natural Japanese and explicit corrections. Use concise valid prompt examples, optional conventional readings and a new-situation Production cue that hides its answer. Preserve the three teaching layers.

Validate single-line JSON, Manual/Automatic parity, card output, Gemini in the background and ChatGPT regression coverage. Separate installed controlled results, deployed site observations and the user's final authenticated acceptance. Commit milestones and verify the Chromium ZIP with commit, checksum, link and limitations. Preserve English, media, models, scheduling and settings. Chromium only. Magnet capture and Releases are outside this update.

Delivery evidence: production changes through c228ba3; installed Chromium/Brave verification and installer from fb870b4632de6dffe2ce93245928489afe886e16, [run 331](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/47387340460). Native hidden Gemini fixture, real Gemini single-line generation/import, seven dictionary-backed ruby corrections, applicable invalid cases, card output, ChatGPT regression checks and Anki desktop readback are recorded in [the December 4 validation](JAPANESE_LEARNING_VALIDATION.md#december-4--gemini-and-japanese-normalization). End-to-end authenticated Gemini background acceptance remains with the user's Brave profile.

## Installed Brave acceptance — Gemini collection only

The user validated fb870b4632de6dffe2ce93245928489afe886e16. ChatGPT Automatic, Gemini submission, both Japanese import and normalization, furigana, populated fields, card previews and export readiness work. The remaining reproducible problem is that collecting a completed Gemini reply requires opening and scrolling its tab. Run 331's controlled success did not establish the cause in the authenticated profile.

Limit changes to Gemini collection and the necessary editor/bridge diagnostics. One Fill must complete with the editor in front. Keep receipt, streaming, navigation and duplicate-submission protections. Use repeated long Japanese analyses in an existing conversation with native background visibility. Attempt deployed Gemini. When evidence cannot establish an authenticated fix, deliver a verified diagnostic build. The editor must expose copyable pending and final observations so a user can compare before and after foreground interaction. Record only structural state, lengths, timing, visibility, viewport, receipt presence and communication status. Do not record content, credentials or URLs. Chromium only. No release or magnet capture.

### Reading Gemini collection diagnostics

In the editor choose Automatic, Gemini and Fill. Open **Relay diagnostics** while the editor stays in front. **Copy diagnostics** takes a snapshot of that request. The same disclosure keeps the terminal status until the next Fill. When reproducing a stall, take one copy before touching Gemini. For comparison only, open the provider, scroll once, return to the editor and copy again without issuing another Fill.

| Fields | How to read them |
| --- | --- |
| `bridge`, `editorSampleAgeMs` | The last editor-to-background status and, while waiting, the age of the sample at the editor. A frozen tab and an unanswered status have distinct values. |
| `submittedMs`, `ack`, `user` | Time since dispatch, confirmation signal and whether the submitted user turn is mounted. |
| `turns`, `eligible`, `chars`, `codeGap`, `receipt` | Recognized assistant blocks, candidates examined after ordering/identity checks, extracted character count, a virtualized code gap and receipt state. Counts describe the mounted DOM at that sample. |
| `stop`, `turnDone`, `completion`, `collection` | Current generation control, candidate completion control, evidence used and the collector's current step. The editor reports its own validation outcome. |
| `mutationAgeMs`, `historyMutationAgeMs` | Milliseconds since the collector observed a relevant document or message-history mutation. |
| `visibility`, `focus`, `viewport`, `top`, `height`, `contentHeight` | Document state and dimensions of the measured scroll container. `scrollAttempts`, `scrollMoves` and `scrollEvents` distinguish requested offsets, observed offset changes and notifications. |
| `beforeVisible` | When available, the last content-side hidden sample before the first return to a visible document. Compare it with the final sample for the same short request ID. |

Snapshots contain structural measurements only. They stay in the editor unless explicitly copied. A missing mounted turn alone cannot establish whether the provider finished generating it.

## December 17 — Japanese structural subtitles on Chromium

Support Japanese SRT/ASS imports on the video tab (especially Stremio Web) without requiring Stremio to expose its imported track. Reuse asbplayer's timing, offset, offline readings, capture and the installed relay. Show the original with a secondary PT-BR structural line, or pair each Japanese block with its gloss. On-demand reveal must combine with either layout, by holding a key and optionally on pause. Preserve original Japanese order and punctuation. Keep natural card translation separate. Offer click-to-focus in the Japanese editor for a matching captured cue.

Manual and explicit Automatic (ChatGPT/Gemini) should share validation, bounded sequential batches, progress, selective retry, local resume/cache by content across renames and streams, and JSON import/export. Never send media, paths or account details. No automatic transmission on file load. Reject mismatched episodes, stale replies and unsafe data. Keep English, existing notes, settings, media modes, and other browser branches intact. Deliver an unpacked Chromium ZIP without publishing a release.

### Delivery and implementation choices

The [verified Chromium build](JAPANESE_LEARNING_VALIDATION.md#verified-structural-subtitle-build-for-brave) implements this scope on `2b4d79db83f964db7f100d4955bdb287a5ce531d`. The default combines **Aligned blocks** with **Hold key** on F8. A separate reveal control allows pause, key or pause, and always-visible translation. The extension can load a local UTF-8 SRT, ASS or VTT directly. The file selected in the popup takes precedence over late site discovery. The selected track's ordered text identifies saved cues independently of its timestamps, video URL and filename.

The video binding owns each translation job. Closing the popup leaves it running. Processing starts with an explicit action, uses up to 24 cues per request, and saves valid results as they arrive. Manual and automatic input share the alignment checks. Read the [Portuguese instructions](docs/japanese-study/legendas.md) for import, backup, resume and Anki capture. The installed tests used controlled AI responses. Confirmation with authenticated provider tabs, particularly background Gemini, remains open.

## December 19 — Subtitle downloads and a separate window

The user confirmed the published v1.3.0 workflow works. They want to keep the generation panel open while switching tabs and download the generated subtitles in ordinary player formats. Use a movable, resizable window associated with the originating video tab. Keep generation and saved progress independent of the window. Reuse a window already open for the same tab, offer visible progress and safe queue controls, and handle a lost video. Preserve the existing grey and pink controls and language choices.

Offer Japanese, structural PT-BR and bilingual two-line SRT plus positioned bilingual ASS blocks with optional offline furigana. Preserve active timing, label partial output, keep translation local during export and make player limitations clear. The user declined the independent study file. Keep the existing JSON backup contract unchanged. No release, Firefox changes or unrelated work.

### Implementation choices

Commit `76ddc396527b8b7ba1808ba28d45e7b47abe98b9` opens or focuses the window from **Japanese subtitles**. Its address contains only the source tab ID as a parameter. In case of a blocked window the embedded view remains available. The icon on the video tab shows the running percentage. Pause accepts the current answer before waiting. Stop abandons pending work, keeping saved translations. Batch totals reflect both cue and text limits. Remaining time is an estimate based on saved cues in this run.

Each static export uses a snapshot of the current track and the applied offset by default. The user may opt out of the offset. The Japanese SRT uses all source cues. Files with Portuguese contain only validated translations and use a partial marker when incomplete. ASS positioning requires player support and font availability. Ruby export uses contextual offline readings. No new permissions, study format, AI prompt or note model.

The [installed Brave and Chromium checks](JAPANESE_LEARNING_VALIDATION.md#verified-subtitle-window-and-download-package) passed on `c0613bc4a66b34c8413ceaec914b8bde3dd6a48b`. See the [Portuguese guide](docs/japanese-study/legendas.md) for updating an unpacked installation, using existing translations and choosing the download format.

### December 19 — Approved release replacement

Filipe subsequently requested replacing the latest GitHub release with the delivered window and download ZIP. This approval covers an in-place update of automatic-v1.3.0 only. Preserve the existing release address, installer download URL, example archive, and prior releases. Publish the exact tested artifact from run 50490326875, align the source archives with that build and update the Portuguese release notes. No new version or runtime change.

## December 19 — Fidelity and reading order

Filipe wants a close, audible correspondence between the Japanese and the Brazilian Portuguese gloss. Limit context to selecting a supported sense. Preserve grammar, Japanese order and omissions. Avoid inserting a subject, motive or outcome inferred from a scene. The example 無理だろ maps to “impossível, né?” even when a fluent interpretation would mention someone's chances. Use the same instructions and JP/PT-BR contrasts for Manual and Automatic. Keep the structural schema, response correlation, original text and natural Anki translation separate. Avoid silently dropping existing translations or automatically resending a saved episode.

Read earlier cues above later cues while they overlap. For tied times preserve the existing cue order. Maintain the association of each JP span, gloss and reading. Check the live overlay and both positioned ASS outputs with coincident and staggered cues. Preserve the current SRT outputs, timing controls and reveal behavior. Limit work to the Chromium build and provide a tested ZIP. No release update requested.

### Implementation of fidelity and reading order

The shared structural prompt now uses contrasts such as 無理だろ and 無理かも. Only future requests use it. Keep the same asb-blocks-1 keys, saved wording, receipt and episode checks. The placed ASS files allocate rows downwards in stable start order and anchor each overlap group at the bottom. In a long chain, occupied rows can move together at a new cue boundary to reclaim expired rows. SRT timing, player reveal and ja-2 are unchanged.

### English instructions for the structural prompt

Keep the verified display order and use shared English instructions with Japanese and PT-BR examples. PT-BR remains the only target language. Distinguish a supported contextual sense (無理しないで) from an inferred outcome (無理だろ). The language choice alone does not establish higher translation quality or shorter generation time. Existing JSON backups can update one cue without resending a saved episode.

### December 25 — Approved v1.3.0 installer update

The user requested an in-place update of the latest release to the tested literal subtitle build from run 51836201308. Retain the installer URL, the example archive, and the original tag. Put the matching source and test links in the release notes. Scope is limited to the public Chromium installer and documentation.

### December 25 — YouTube mining after recording

Filipe reports a paused player with a Japanese editor that flashes and disappears after sidebar capture. He reproduced it with ordinary subtitles and requested a plain SRT test. Check the normal local subtitle import and sidebar plus button, recording, editor persistence, editable Japanese, preview and reopening with simultaneous ASS events. Keep the host's content security policy, the existing audio and screenshot flow, and saved settings intact. This is a Chromium repair. No new release request.

### December 25 — Release order and exported ASS

Filipe confirmed the Anki editor repair worked. First replace only the current installer on the existing automatic-v1.3.0 release with the ZIP from 87c6c57bb6f6cc29818eb79502703476fc83dd5d. Preserve the tag, example and download URL. Separately, make reloaded aligned subtitle downloads match the live JSON layout, with horizontal block pairs wrapping across rows in reading order. Provide that build for Filipe to test. Wait for his test feedback before another in-place replacement.

### December 25 — ChatGPT composer suggestions

Automatic → ChatGPT → Fill should work with an unaccepted inline suggestion in an empty composer. Keep accepted suggestions, typed text and mixed drafts protected. Do not press Tab, send the hint, change provider settings or relax the one-send and response ownership checks. This repair is independent of the ASS layout task.
