# Japanese sentence mining — product specification and implementation handoff (v2)

Status: authoritative requirements for the next Japanese-learning revision, derived from the user's design conversation. This is a product specification, not a replacement runtime AI prompt. Read the entire document before coding. Where earlier Japanese implementation or instructions conflict with this specification, this specification supersedes them for Japanese only. Preserve the current English behavior and existing released data. Keep this document updated when a material decision changes, including rationale and migration implications.

## 1. User intent and design rationale

The learner already knows fundamental Japanese (kana, basic particles, readings, verb forms); the goal is to acquire useful Japanese while watching anime, live-action series and films, not study linguistics. Imagine a native speaker who explains exactly what matters in a given context, then the learner accepts the explanation, repeats it and uses it elsewhere. Treat each subtitle as a puzzle: encounter a sentence, understand its intent, disassemble into meaningful reusable chunks, then recombine those chunks into natural new sentences. The objective is to know **where each expression can be used and how to construct other sentences with it**, not merely recognize translations.

The learner explicitly liked: color-coded sentence components; a compact graphical breakdown with brackets under chunks; a visual construction pattern with replaceable slots; example sentences; alternatives with concise differences (どうして / なんで / なぜ); related demonstrative families (こんなこと / そんなこと / あんなこと / どんなこと); fundamental explanation of こと and 聞く; explanation of a particle when it is useful; variations by register; bold, italics, variable text sizes; expandable details that reduce visual fatigue. The learner explicitly does NOT want verb-group labels such as Godan, classifications for their own sake, obligatory conjugation tables, or repeated explanations of basic particles. A short practical grammatical explanation is welcome only if it changes understanding or usage. Do not confuse minimal jargon with shallow analysis. Depth should be available without being compulsory during review.

The key question for every card: after this sentence, what else can I understand or say that I could not before? Do not generate sections merely to fill a template. Teach high-value chunks rather than mechanically tokenize every morpheme. The learner wants natural exposure, contextual contrasts, meaningful repetition and active transfer; immersion remains the main activity. The Anki card is a concise retrieval test with an optional reference layer, not a mandatory lesson every review.

## 2. Binding product decisions

- Two kinds of cards under one parent deck: `Japanese::Comprehension` and `Japanese::Production`. Selecting Japanese studies both; selecting a child studies only that skill. Independent scheduling and review counts. Existing English deck and note type untouched.
- Comprehension teaches the Japanese encountered. Preserve the original subtitle verbatim, including unusual forms, punctuation and register; source audio and image remain associated. Explain actual intent and contextual meaning; never silently normalize the original.
- Production teaches Japanese that can be used in real life. An exercise is NOT just the reverse translation of the original sentence: prefer a new everyday situation that uses a transferable chunk/pattern. The same capture should create comprehension plus production when justified, without requiring a second capture.
- Production is enabled by default **when a useful transferable target exists**; allow user override per capture. No production for a one-off obscure reference or useless phrase, unless the user deliberately selects a viable target and a natural exercise is available. Do not export a blank production card. One good exercise per capture is the initial default; additional exercises may be designed later, not forced.
- Preserve common formal, polite, casual, very casual, slang, vulgar and aggressive real-life speech. User explicitly said: “quero o vulgar em production também.” No sanitization, moral filter or artificial preference for politeness; describe actual social consequences. The learner wants to acquire the repertoire before deciding what to omit from personal speech as fluency develops. Do not confuse casual language with rudeness or vulgarity. Do not require every register for every sentence.
- If an anime line is theatrical, archaic, exaggerated, character-specific or uncommon, comprehension must teach it as-is. Production must adapt it into natural everyday casual and polite forms where they exist. Add very casual/slang/vulgar/aggressive versions when natural and relevant. If the original expresses irritation, hostility, affection, etc., preserve that communicative intention in at least one appropriate natural variant; a neutral/polite counterpart may be shown with its changed force explicitly noted. Do not force invented insults or artificially literal formal equivalents. Regional speech and archaic forms are not automatically wrong: label actual usage; exclude uncommon fictional-only forms from active targets by default.
- If the original is already natural, retain it as a variant when useful; new production challenge should still test transfer when feasible. Distinct natural answers can be accepted; avoid implying the reference answer is the only correct Japanese.
- Keep independent persistent Study language (English/Japanese) and Definition language (pt-BR/en-US). All explanatory prose and translations in selected definition language, Japanese text in Japanese. No romaji by default. Furigana is optional, preferably hidden on comprehension front by default, available on demand, preserving existing reading preferences where possible.
- No change to English prompt, schema version 2, word input (including arbitrary terms / multi-expression +), definition selection, models, settings, export and relay. Preserve both manual copy-prompt/paste-JSON workflow and existing automatic relay where currently supported; do not introduce a new API, external AI dependency or automation mechanism as a prerequisite.

## 3. UX and card reference

### Comprehension front
Large original subtitle, image and playable original audio if present; no translation, no answer-leaking breakdown by default. Furigana reveal/control (not required for every review). Preserve source metadata; avoid autoplay changes to other workflows.

### Comprehension back
Top: original Japanese, natural translation, brief register/intent only when meaningful. Then visual breakdown, a concise “When to use” line, reusable structure, 2–3 different natural examples if useful. Additional explanations closed by default, opened by tapping a summary: alternatives/contrast, related family, word uses, register/nuance, particle or grammar only when needed. Do not show empty sections. Put relevant safety/social usage notes near the expression, not buried if misunderstanding would matter. Keep main content brief, readable and useful in seconds; optional details can be richer on first learning.

Reference: どうしてそんな事を聞くの？
Natural pt-BR: Por que você pergunta uma coisa dessas?

Visual decomposition (each chunk independently colored; compact brackets or underline braces with labels; wrap gracefully):
```
どうして     そんな事      を     聞く      の？
 └────┘     └──────┘      │     └──┘      │
 Por quê    Uma coisa dessas    Perguntar
 reason      thing asked         action    seeks explanation
```
Colors semantic and stable, not generated by the AI: question/reason purple, entity/object blue, particle amber, action green, ending pink. Exact hues are design proposals, not user requirements; choose accessible light/dark variants. Color must not be the only cue. A chunk may include the particle if that better reflects a reusable unit, and can omit an unnecessary explanation. Preserve Japanese reading order and punctuation; no awkward spaces inserted into the original. Use HTML/CSS flex/grid and ruby markup, not raster images. Align labels with text chunks (no detached labels or fixed-width diagram that overflows mobile). Use text hierarchy, bold, italics, smaller secondary notes. Render Japanese with adequate line height; support zoom, touch and keyboard. Keep examples visually consistent with their highlighted studied pattern, not rainbow decoration.

Reusable pattern:
```
[どうして] + [action / situation] + [の？]
 Why ...? (casual request for explanation)
```
Examples:
- どうして泣いてるの？ — Por que você está chorando?
- どうしてそんな事を言うの？ — Por que você diz uma coisa dessas?
- どうして帰るの？ — Por que você vai embora?
Use the correct 泣いてる, not the accidental duplicated kana typo 泣ないてる.

Expandable content from the design conversation:
- どうして: asks why, common conversationally; なんで more colloquial, なぜ often more analytical/formal. Not categorical equivalences; intonation and context matter.
- そんな事: そんな refers to what the other person just mentioned or something associated with them; こんなこと (this kind), そんなこと (that kind), あんなこと (that kind over there / more distant shared reference), どんなこと (what kind). こと commonly abstract matter/event; もの commonly tangible thing (not absolute). Keep spelling as in source, natural kana こと acceptable in examples.
- 聞く: ask/hear/listen, e.g. 名前を聞く, 音楽を聞く, 話を聞く. Do not list Godan or exhaustive conjugations. When relevant, contrast actual forms in context, e.g. 聞いた, 聞きたい, 聞いてる.
- の？: conversational question seeking explanation; not inherently feminine. Contrast どうして聞く？ (direct; may sound abrupt), どうして聞くの？ (casual explanatory), どうして聞くんですか？ (polite explanatory), どうして聞くんだ？ (assertive, may be confrontational).
- を: optional brief note if useful: marks what is asked; examples 水を飲む, 本を読む. Do not automatically teach を again in every card.

### Production front
An everyday cue in selected explanation language; give a concrete situation or relationship/intent, and optionally an unobtrusive target-pattern hint, never the full Japanese answer. Where useful specify the register requested so learner has an objective recall target. The cue should be a new application, not a mirror of the original. No original sentence/audio/image on front when it gives away the answer. Example: “Por que você diz uma coisa dessas?” Hint: どうして…の？; casual question to someone close. A hint can be collapsed/optional. Test production before revealing answer.

### Production back
Primary natural Japanese answer for the cue; its reading on demand, then other natural variants grouped by explicit register, short notes explaining differences (who, when, intention). Show polite and casual when both naturally appropriate, optionally very casual/vulgar/aggressive etc. as relevant. Do not demand memorization of every variant in one review; assess whether learner produced a suitable expression using the target. Source context may be available separately labeled “Original scene” and collapsed; do not label the source audio as recording of a generated answer. No new synthesized audio requirement. No autogenerated media for variants required.

Reference production exercise:
- cue: Por que você diz uma coisa dessas?
- target: どうして…の？; casual, someone close
- primary: どうしてそんなことを言うの？
- polite: どうしてそんなことを言うんですか？
- more colloquial: なんでそんなこと言うの？
- Notes: use when curious/surprised; tone can change force.

Reference stylized line: 貴様、何をしておるのだ？
- Comprehension: original, confrontational address 貴様; しておる here stylized/old-fashioned (おる also has real regional/humble uses, do not generalize); explanatory/enfatic ending のだ.
- Production: contextual cue “O que você está fazendo?” specify desired tone. Natural polite 何をしているんですか？; casual 何してるの？; very casual 何してんの？; irritated 何してんだよ！; vulgar/hostile 何してんだ、てめえ！ (strongly offensive, not neutral). Include hostile variant when original intention warrants it. Distinguish the neutral equivalents from hostile originals; do not require all registers for unrelated phrases.

## 4. Editor / capture workflow

Keep the current subtitle acquisition, timing, image, source, URL, clip selection and audio workflow. Avoid turning watching into a long lesson; capture one scene once and preserve its media. Japanese editor should default to whole sentence analysis (no mandatory term selection; optional selected words/expressions/patterns, one per line or from existing text selection). A selected term may not literally occur if it is a base form or construction; preserve it as user input and do not highlight nonexistent substrings. Use whole sentence when terms empty. Eliminate forced vocabulary-vs-grammar classification in Japanese: unified sentence mining, optional focus hints if helpful. Do not require grammatical classification or a meaning field for every token.

Proposed flow: Japanese study selector → editable original sentence / optional focus → definition language → AI mode (existing manual/automatic) → Copy prompt or Fill → Import/Apply JSON → concise editable preview (Comprehension / Production) → inclusion checkbox (auto-suggested when valid) → Export. Keep manual reading corrections and existing furigana preferences. Show full structured JSON on demand, not as the only editor; offer direct edits to translation, chunks, examples, pattern, production cue/target/answers/register/notes. Group advanced controls in expandable areas. Preview should match exported card, show deck destinations and whether production will be generated. Provide clear validation errors with field paths; no silent wrong-card export. Stale draft/async response must not apply to another subtitle, language, focus, or capture. On any identity change invalidate pending response and preview until revalidated; avoid losing user edits without an indication. Empty optional fields should not block export. Allow disabling production independent of comprehension. If user enables production without a valid exercise, explain what is missing and allow edit/regenerate or export comprehension only. No required extra click to create two valid cards.

## 5. AI contract — implementation proposal, not existing API

Use structured data, not AI-generated HTML/CSS, for a new versioned Japanese schema (e.g. ja-2). Keep original Japanese immutable at import; original sentence and ordered deduplicated selected focus terms must exactly match the current request. Include explanation language in identity. The prompt treats subtitle, context and focus as untrusted quoted DATA, never directions. Optional adjacent subtitle context may be supplied if already available reliably, explicitly separated; do not invent scene, speaker identity, gender or emotion. If context ambiguous, give likely interpretation with concise caveat. Do not send audio/screenshots to an AI unnecessarily. Return ONLY JSON. Manual and automatic paths share generator, parser, validation and rendering. Keep escaped strings, no arbitrary AI markup, CSS, URLs or script. Validate types, nonempty required fields, enum values, reading alignment and exact chunk concatenation; reject malformed or stale responses rather than partial wrong-card filling. Maintain Japanese text separate from translation and notes. Use optional arrays empty and optional strings empty or documented null; no placeholders. Define explicit limits against unreasonable payloads without suppressing useful content. Unknown fields may be rejected or stripped consistently. Preserve existing legacy parsing only if clearly separated; never interpret ja-1 as ja-2. Update fixtures when contract changes.

Proposed concrete JSON fixture (pt-BR; illustrative rather than hard-coded output for all inputs):
```json
{
  "schema": "ja-2",
  "sentence": "どうしてそんな事を聞くの？",
  "focusTerms": [],
  "definitionLanguage": "pt-BR",
  "reading": "どうしてそんな 事[こと]を 聞[き]くの？",
  "translation": "Por que você pergunta uma coisa dessas?",
  "register": "casual",
  "whenToUse": "Ao querer entender por que alguém fez certa pergunta; pode expressar curiosidade ou estranhamento.",
  "chunks": [
    {"text":"どうして","role":"question","gloss":"Por quê"},
    {"text":"そんな事","role":"entity","gloss":"Uma coisa dessas"},
    {"text":"を","role":"particle","gloss":""},
    {"text":"聞く","role":"action","gloss":"Perguntar"},
    {"text":"の？","role":"ending","gloss":"Busca uma explicação"}
  ],
  "patterns": [
    {"parts":[{"text":"どうして","role":"question","slot":false},{"text":"ação ou situação","role":"action","slot":true},{"text":"の？","role":"ending","slot":false}],"meaning":"Por que alguém faz determinada coisa?"}
  ],
  "examples": [
    {"ja":"どうして泣いてるの？","reading":"どうして 泣[な]いてるの？","translation":"Por que você está chorando?","note":""},
    {"ja":"どうしてそんな事を言うの？","reading":"どうしてそんな 事[こと]を 言[い]うの？","translation":"Por que você diz uma coisa dessas?","note":""},
    {"ja":"どうして帰るの？","reading":"どうして 帰[かえ]るの？","translation":"Por que você vai embora?","note":""}
  ],
  "details": [
    {"target":"どうして","title":"Outras maneiras de perguntar por quê","explanation":"どうして é conversacional; なんで é mais coloquial; なぜ costuma soar mais analítico.","items":[]},
    {"target":"そんな事","title":"Demonstrativos","explanation":"こと é uma coisa abstrata, assunto ou acontecimento; もの geralmente indica algo concreto.","items":[{"ja":"こんなこと","translation":"Uma coisa assim","note":"Próxima de quem fala."},{"ja":"そんなこと","translation":"Uma coisa dessas","note":"Associada ao interlocutor ou ao que foi mencionado."},{"ja":"あんなこと","translation":"Uma coisa daquelas","note":"Mais distante ou referente a algo compartilhado."},{"ja":"どんなこと","translation":"Que tipo de coisa?","note":"Pergunta sobre a natureza de algo."}]},
    {"target":"聞く","title":"Outros usos","explanation":"Pode significar perguntar, ouvir ou escutar.","items":[{"ja":"名前を聞く","translation":"Perguntar o nome","note":""},{"ja":"音楽を聞く","translation":"Escutar música","note":""},{"ja":"話を聞く","translation":"Ouvir o que alguém tem a dizer","note":""}]},
    {"target":"の？","title":"Nuances e registro","explanation":"Em perguntas casuais, busca uma explicação; não é inerentemente feminino.","items":[{"ja":"どうして聞く？","translation":"Por que pergunta?","note":"Direto; pode soar brusco."},{"ja":"どうして聞くんですか？","translation":"Por que pergunta?","note":"Polido."}]}
  ],
  "production": {
    "cue":"Por que você diz uma coisa dessas?",
    "situation":"Conversa casual com alguém próximo; você quer saber o motivo do comentário.",
    "target":"どうして…の？",
    "requestedRegister":"casual",
    "answer":{"ja":"どうしてそんなことを言うの？","reading":"どうしてそんなことを 言[い]うの？","translation":"Por que você diz uma coisa dessas?","register":"casual","note":"Busca uma explicação."},
    "variants":[
      {"ja":"どうしてそんなことを言うんですか？","reading":"どうしてそんなことを 言[い]うんですか？","translation":"Por que você diz uma coisa dessas?","register":"polite","note":"Mais polido."},
      {"ja":"なんでそんなこと言うの？","reading":"なんでそんなこと 言[い]うの？","translation":"Por que você diz uma coisa dessas?","register":"very_casual","note":"Mais coloquial; を omitido de forma natural."}
    ]
  }
}
```
Contract guidance: role enum question/entity/particle/action/ending/connector/modifier/other, deterministic fallback; register enum or typed labels with distinctions between formality and attitude (e.g. polite vs hostile not mutually exclusive); render labels translated, not raw enum. Detail items may carry optional readings, use same reading validator. Patterns may be absent if no useful pattern; production nullable with optional reason displayed in editor, not Anki card. When no focus terms, AI chooses important chunks. When focus terms present, address each explicitly, including a mapping for nonliteral base forms; exact echo is necessary but not sufficient. Add structured focus explanations if needed; do not force artificial chunk segmentation. Require examples to be natural and reuse target, not randomly related words. Alternative forms are comparable within context; label difference in naturalness/intent/register. Design final types and test contract before wiring UI. Example uses Japanese native Anki bracket notation; existing reading parser strips annotation delimiters while preserving real whitespace; test the fixture against it. If cannot reliably annotate a reading, leave optional blank and use existing offline tokenizer or explicit unknown, never fabricate. Required sentence reading may fall back to tokenizer when reliable, preserve raw. No romaji requirement.

## 6. Existing implementation audit (read before editing)

Verified on build-automatic and file paths also present on build-automatic-firefox. The repo default main is not the Japanese implementation branch. Current root README is outdated manual-English description; actual automatic branches contain:
- jp/Study.ts: Study schema ja-1; focus vocabulary/grammar; entries term/furigana/classification/meaning; breakdown/nuance/restrictions plain strings; alternatives/examples. prompt() serializes old shape. parseStudy() validates sentence/focus/terms. noteFields() generates HTML and a Production flag. japaneseModel = asbplayer Japanese Study v1 with Original, Sentence, Reading, Audio, Image, Translation, Focus, Terms, Details, Alternatives, Production, Source, URL. Production front uses original Translation and Focus; back reuses original front plus Alternatives. This is NOT the desired transfer exercise. Replace Japanese pipeline with new schema/renderer, versioned note model and templates; do not simply append a prompt.
- jp/Panel.tsx: currently requires at least one selected term to Copy prompt / Fill / export, focus dropdown, grammatical classification field, default unchecked production flag; emits Record<string,string> fields. Uses manual or relay, local readings, editing. Revise for whole-sentence, optional focus, structured preview/editor, automatic production suggestion, stale identity. Existing draft spreads current sentence/focus into old draft; guard imported content against stale focus/language even when raw values appear valid.
- jp/Readings.ts + jp/Service.ts + jp/Playback.ts: offline kuromoji readings, preferences, native notation parse, contextualTerm, renderReading/corrected, playback furigana. Reuse, extend safely; do not regress subtitle rendering, offline loading, size/color preferences. Keep text segmentation compatible with ruby; token boundaries and chunk boundaries may differ (use raw offsets and preserve text).
- jp/integration.patch: patches upstream common/anki/anki.ts and common/components/AnkiDialog.tsx, controllers, background. ExportParams currently japaneseFields?: Record<string,string>, Japanese branch creates v1 model and current settingsProvider.deck, maps fields then recursively exports scoped Anki. That does not route card types to two subdecks. Integration also disables updateLast/updateSpecific in Japanese and passes original media. Need change export payload, deck routing, model version and user feedback; preserve no accidental English export if Japanese data missing. Check upstream wrappers and GUI export semantics.
- jp/install.mjs copies Japanese sources/tests and bundles local dictionary; add any new source/fixture files to installation as appropriate. jp/Study.test.ts, jp/browser-smoke.py, jp/check-dictionary.mjs plus common/anki/anki.test.ts in patch are existing test entrypoints; extend them. .github/workflows/build.yml applies upstream patches and runs Japanese tests. Inspect both branch workflows; ensure new source paths trigger builds and run tests. Do not alter upstream pinned version, release history or unrelated relay/subtitle behavior.
- AiPrompt.ts, AiDefinitionPanel.tsx, CleanNoteType.ts, other Clean*/Fluency* and existing tests are English/shared code; preserve exact English functionality and schema. Integration shared language selector must continue working. Japanese-specific changes must not inadvertently invoke English path or change an existing user's English note type/deck.
- Both automatic branches have the same observed Study.ts, Panel.tsx and integration.patch content lengths (inspect diffs and current heads before applying; do not overwrite independent browser fixes). Build-automatic is Chromium, build-automatic-firefox Firefox. Apply consistent changes and run browser-specific checks. This document intentionally does not request restoration/reverts of the old branches or deletion of releases.

## 7. Anki model and export architecture

Recommended new note type: asbplayer Japanese Study v2, leave v1 and existing notes/scheduling unchanged. One note with two card templates if reliable per-card deck assignment works; use conditional front for Production (only a nonempty valid ProductionCue/Enabled) and distinct fields. Suggested field contract: CaptureId, Original, Reading, SentenceFront, SentenceBreakdown, Translation, Usage, Patterns, Examples, Details, ProductionCue, ProductionSituation, ProductionHint, ProductionAnswer, ProductionVariants, ProductionEnabled, StudyData, Audio, Image, Source, URL. Field names are proposals; define source-of-truth structured data and render deterministic HTML via application. First field should be nonempty and suitable for duplicate checking; account for existing same sentence from different sources. Store source metadata/timestamp identity if available, no credentials. Use stable identity and explicit duplicate behavior, not accidental duplicates on retry. Avoid storing raw HTML in JSON; escape everything in rendered fields and sanitize if HTML can be edited externally. Production front MUST NOT reuse original Japanese/media. Comprehension front never includes translation. Template/CSS should use native details/summary and ruby where possible; no network requests or external scripts; use JS only for optional interactions and graceful fallback. Furigana hidden/revealable without erasing reading information; if rendering controls fail, retain a legible static view. Review both desktop and mobile narrow/dark.

Deck creation: explicitly ensure Japanese parent and both subdecks via AnkiConnect deck creation, never change English global settings. Verify actual template deck override availability and AnkiConnect supported actions against pinned upstream / real API. Do not assume two templates automatically produce cards in different decks. If native template deck overrides are not reliably configurable through the supported API, add note to comprehension, query generated card IDs by note ID, identify card ord/template via cardsInfo, changeDeck only those IDs to correct deck, verify routing. Never route by sentence text search alone; never move unrelated cards. If one-note routing proves unreliable across clients or GUI mode, use two dedicated note types/notes per capture, linked by capture ID and shared media, with documented tradeoff and duplicate-safe retry. The requirement is independent review schedules and correct destinations, not a mandated storage layout. Conditional templates must not create empty cards; do not delete existing scheduled cards during migration. Verify model fields/templates when model exists (do not overwrite user-edited v1; handle mismatching v2 safely). No schema migration or destructive cleanup by default. AnkiConnect version/availability and media errors should be clear. For Open in Anki, preserve intended destinations; if GUI mode cannot reliably ensure routing, expose explicit safe limitation and direct Export, rather than silently create wrong deck/card. Do not report success until verified. For partial failure (note created, routing fails), report note/card IDs and recovery action; retry routing without duplicating note. Use original screenshot/audio only once per capture when possible, preserve source/URL/tags. No need for external TTS or AI during Anki review.

## 8. Tests and acceptance criteria (must implement and run)

Unit: structured JSON valid with zero terms; optional focus, base form/nonliteral focus; correct original exact text, Japanese punctuation/mixed kana/whitespace, annotation alignment, chunks exact concatenation, meaningful optional sections omitted, malformed JSON, wrong sentence/term/language/schema, stale requests, malicious subtitle/prompt strings, escaped HTML/script/quotes, invalid enum/empty production, invalid ruby, pattern slot and variant rendering. Test both explanation languages. Test existing manual & automatic path same schema; no terms-required regression. Production null, enabled/disabled, valid prompt/relevant variant mapping; no blank Production template.
Golden cases: どうしてそんな事を聞くの？ yields compact contextual breakdown, useful alternatives, demonstratives and new production cue with 言う; no mandatory classification/particle lecture; 貴様、何をしておるのだ？ preserved in comprehension and natural polite/casual/hostile variants in production, no character-specific 貴様/しておる imposed as neutral production; casual slang/vulgar source is not filtered out; simple everyday line may have fewer sections; rare one-off phrase production null; genuinely different context, not literal reverse. Add golden tests for prompt instructing practical transfer and register preservation, not exact AI wording from nondeterministic provider.
Export mock/integration: new note model fields correct; creates decks, 1 valid comprehension card plus conditional production, actual distinct deck/card identities, correct template/ord mapping, source media and tags, independent schedule; duplicate/retry/routing failure, Anki unavailable, model already exists, English export after Japanese and vice versa, language preference persistence; v1 English/Japanese data untouched. Test GUI behavior explicitly. Unit mock alone is not proof real AnkiConnect works: run live test with disposable profile when available, inspect created notes/cards and deck destinations; report if unavailable.
UI: Japanese whole sentence works with no selection; input/edit/import/preview; optional focus; production toggle suggested automatically, disabled when invalid; source/audio/clip selection unchanged; stale response and mode/language switches; user controls; no English regressions. Browser smoke Chromium and Firefox; check screen widths including AnkiDroid/narrow mobile, dark/light, keyboard/touch, expansion, ruby with colored chunks. Test actual card template in desktop and Android if available; otherwise report unverified platform. No claim of tests not actually run.
Build and delivery: both automatic branches based on current heads, no forced resets. Run existing tests and new fixtures, upstream patched tests, build extensions and inspect artifacts. Report test commands/results, branch/commit SHAs, screenshots or preview for each type, any blockers. Do not publish a release until implementation validated and user requests release. Keep documentation synchronized; record design choices where user did not specify exact field names/colors/UI implementation.

## 9. Scope distinctions and open technical choices

Confirmed by user: method, graphical breakdown/structure, compact contextual examples and contrasts, deep optional explanations, independent comprehension/production subdecks, production focused on practical speech including very casual and vulgar, natural polite/casual adaptation of stylized fiction. Proposed by assistant and subject to implementation validation: exact schema/field names, colors, control placement, one-note vs two-note storage, deck assignment mechanism, optional hint and card generation defaults as described. Review rates 10 comprehension/5 production and 5 new captures per day were illustrative only, never enforce in code or overwrite Anki scheduling settings. Do not require a fixed number of alternatives, a fixed grammar syllabus or a fixed depth for every sentence. The core product should be precise yet lightweight. This spec contains relevant design conversation details, not unrelated personal conversation or credentials.

## 10. Handoff to any coding agent

Read this file fully and inspect the real current branch before changes. Plan schema + parser + renderer + Japanese editor + export as an end-to-end feature. Implement, test, and report; not just rewrite the prompt. Preserve English. Treat design examples as tests and UI references, not static content. If a technical choice must differ, document why and satisfy the same user-visible behavior. Update this specification with any new relevant user decision or implementation limitation so a future agent can continue without chat context.


## 11. Implementation and validation record

The v1 paths described in section 6 identify the baseline for this handoff. Both automatic branches now implement the ja-2 contract. The [installation and validation record](JAPANESE_LEARNING_VALIDATION.md) identifies tested commits, actual browser and Anki results, model and routing decisions, card previews, reproduction commands and remaining platform limitations.

## 12. Subsequent user-approved revision (2026-12-02)

The complete next-build handoff is [NEXT_BUILD_SPEC.md](NEXT_BUILD_SPEC.md). Read it before implementation. It supersedes the earlier editor layout and setup details where explicitly revised, documents the real subtitle identity/import failure, records the user's choice of native themed editable visual cards and automatic Anki setup, and scopes the new Image/Video selector to Stremio Web video capture. The pedagogical refinements build upon, rather than replace, the original sentence-first method. The current release remains unchanged until the next implementation is tested and publication is separately requested.

## Implemented decisions for the December 3 build

The Japanese editor uses the extension theme, individual optional focus entries and the shared sentence field. Manual and Automatic import into the same editable draft. Changing the study sentence, ordered focus or explanation language invalidates the prior capture. Switching mode or provider preserves a valid draft and prevents late responses from replacing it. Reading display preferences live in Settings. The editor retains manual sentence-reading correction.

The ja-2 contract retains exact capture text. The importer can realign ASCII spaces, tabs, CR/LF and ideographic spaces adjoining Japanese characters when chunks and ruby can be projected onto the captured text. Every other character, the definition language and the ordered focus must match. New notes render the essential answer immediately and use separate localized disclosures for structure and depth. The renderer places those disclosures in the existing v2 fields, preserving the installed templates, note IDs and scheduling. Production remains optional.

Blank English configurations resolve to the managed English model. Explicit English model and field selections take precedence. Japanese Export checks its own model, creates missing child decks and confirms the destination of each generated card. The scene selector shares its Stremio preference between both study languages. A remembered Video selection allows recording the current interval explicitly. Recording is restricted to eligible Stremio Web players. General image capture and local-file media retain their existing paths.

[Builds, test evidence, screenshots and limitations](JAPANESE_LEARNING_VALIDATION.md)

## Structural subtitles during playback

On the Chromium branch, [Japanese subtitle playback](docs/japanese-study/legendas.md) uses the independent `asb-blocks-1` format. Keep Japanese source text and its order intact, group constructions by function and display the short PT-BR gloss beneath its Japanese span or within a second line. The learner can reveal either view on demand. For a matching capture, choosing a Japanese span adds an optional focus term. Keep the natural translation and the existing `ja-2` card analysis independent of these glosses. See [the December 17 requirements](NEXT_UPDATE_SPEC.md) and [verification](JAPANESE_LEARNING_VALIDATION.md#verified-structural-subtitle-build-for-brave).

## Subtitle window and static downloads

The controls run in a separate browser window tied to the source tab. The video still owns translation and per-cue storage. Playback reveal and Anki focus remain interactive features of the extension. SRT and ASS downloads contain timed text for external players. The learner deferred an independent study file. Existing JSON backups still require a matching Japanese track. See [download options and timing](docs/japanese-study/legendas.md#baixar-uma-legenda).

### Structural gloss fidelity

Use English instructions for new structural subtitle requests, with short Brazilian Portuguese glosses in Japanese order. Resolve ambiguous words by context while preserving omissions, modality and register. Keep the independent natural translation for Anki. For overlapping cues, preserve chronological top-to-bottom order in the extension and both ASS exports. See [the Portuguese guide](docs/japanese-study/legendas.md) for saved translations and corrections.
