# Japanese learning build validation

## Post-submit ChatGPT routes

Tested commit `26a1b92f279b335956944965b446c9e873d8ca8d`, [run 324](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/47209939370). [Chromium installation ZIP](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/47209939370/artifacts/15776839703), 26,378,079 bytes, SHA-256 `50f74cc643c72a03cd9302e7123a6c6849f0d58537974564983a15f21aca9b56`. Downloaded archive verified against the Actions digest. All 274 entries passed CRC, the packaged relay matched the Git source byte for byte, and the extracted package passed `python jp/check-package.py` (55 manifest references, HTML scripts, 12 dictionaries).

| Check | Observed result |
| --- | --- |
| Before the fix | Project landing to its new thread raised the user's exact pathname error. A new thread could also briefly expose a completed historical reply. A separate delayed-response regression caught a detached composer being mistaken for an unsent prompt. |
| Injected script and bridge | 19 relay tests passed. Cases include new and project threads, slug and trailing-slash normalization, multiple redirects, hydration with stale messages, missing user markup with a valid receipt, correlation without a response receipt, wrong receipts, a later user turn and unrelated navigation between polls. |
| Installed headful Chromium and Brave 1.100.59 | The controlled ChatGPT tab used pushState and replaceState while the editor stayed in front. An incorrect sentence was rejected. A valid retry filled Translation and enabled Export. Controlled Gemini, preview, Manual clipboard import, offline readings and original capture identity also passed. |
| Desktop Anki | AnkiConnect readback and Qt playback passed. Japanese and English scene Video each stored a single file with integrated audio. The existing Image/audio and duplicate-safe retry assertions passed. |
| Limits | No authenticated ChatGPT or Gemini profile was exercised. The user's exact route sequence remains unconfirmed. The separate public cross-origin Stremio direct-player probe reported “Video is not supported” before capture. Fixture and deployed same-origin video checks passed. |

Local checks used `node --experimental-strip-types tests/check-json-relay.mts ../stage` and the patched common command `./node_modules/.bin/jest --runInBand --silent components/japanese/Relay.test.ts components/japanese/Study.test.ts components/japanese/Panel.test.tsx anki/anki.test.ts settings/settings-provider.test.ts`. All 131 passed locally and in CI. The extension passed TypeScript, WXT and the package checker. Local headless Brave failed at its process-singleton socket before extension startup. The workflow ran the installed checks headfully in both browsers.

## Chromium update validation

The verified package is from [`1c878c0`](https://github.com/oyayasu/asbplayer-clip-editor/commit/1c878c0452abeec1783d2b14eb16ec5133d81824), [GitHub Actions run 317](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/47160019654). [Run 316](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/47158437888) also passed on the preceding `0bb7d69` candidate.

- [Chromium MV3 installation ZIP](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/47160019654/artifacts/15753906129). SHA-256 `e4b713045957b4daf391ec9bb2d032166a176b7c2a078f185e61f8218e6e850c`. The downloaded ZIP passed CRC and the extracted tree passed `jp/check-package.py`. Extract the ZIP and use **Load unpacked** in Developer mode on `brave://extensions` or `chrome://extensions`. For an existing unpacked installation, keep its directory and reload from that directory to preserve the extension identity.
- [Compiled interface captures and audio samples](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/47160019654/artifacts/15753821208). See `brave-previews/editor-before-ai.png`, `editor-manual.png`, `editor-ready.png`, `editor-narrow.png` and `editor-card.png`. These show the installed extension, including the sentence's pre-AI ruby, pink actions, a 375 px editor with visible Export, and the expanded dark card sharing the dialog's scrollbar. The ZIP passed SHA-256 and CRC. GitHub Actions retains both downloads for 14 days.

| Area | Result |
| --- | --- |
| Build | 111/111 tests across Study, Panel, Anki and settings. TypeScript, WXT, 55 manifest resource references, HTML script paths and 12 offline dictionary files passed. Existing English manual JSON, relay and Anki bridge checks passed. |
| Installed Chromium and Brave | Real clipboard Copy/Paste, truncated and malformed Japanese rejection, confirmed comprehension-only recovery, decorated JSON, controlled background ChatGPT/Gemini with a paused turn, stale capture rejection, language persistence and offline sentence, focus, reference, sidebar, overlay and card readings. The card and narrow editor checks verified a fitted preview and wrapping translation. |
| Desktop Anki | Disposable Anki 26.09.4 with AnkiConnect exported Japanese → English → Japanese. Readback confirmed decks, independent review schedules, duplicate-safe retry, optional Production, original ideographic whitespace and exact media bytes. The Qt reviewer played VP8 and decoded the audio. The settings suite verified custom and both legacy English mappings. |
| Stremio Web | The deployed app played and exported an eligible controlled same-origin clip with inline video and separate audio. The public cross-origin Sintel trailer played and the extension selected Image with a visible explanation. The fixture passed cancellation, retry and playback restoration in both browsers. |

The matched Brave comparison used a 1.10 s selection from synthesized speech and a moving picture.

| Recorder | Size | Picture | Audio |
| --- | ---: | --- | --- |
| Previous | 261,895 bytes | VP8, 1080×720, 30.1 fps, 1,627.8 kb/s | Opus, mono, 48 kHz, 127.2 kb/s |
| Current | 96,401 bytes | VP8, 540×360, 28.5 fps, 397.3 kb/s | Opus, mono, 48 kHz, 254.3 kb/s |

The matched clip was 63.2% smaller. The first picture packet was at 27 ms. The last picture/audio timestamps were 1.186/1.087 s, and aligned waveform correlation rounded to 1.000. Both downloaded audio samples decoded fully using FFmpeg. The deployed app's 96×64 test clip kept its source resolution. The controlled material establishes only the recorded fixture behavior. Subjective intelligibility of real dialogue, authenticated ChatGPT and Gemini, arbitrary Stremio add-ons and native AnkiDroid remain unverified.

## Download and install the December 3 development build

| Browser | Tested commit | Installation ZIP | SHA-256 |
| --- | --- | --- | --- |
| Brave and Chromium | [bb78115](https://github.com/oyayasu/asbplayer-clip-editor/commit/bb781150fd0c008358b77607b7bad2c78b066d9b) | [Download](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/47022675606/artifacts/15678858772) | `e37453725524c0c607524799131e5ec7bf7fb8255158e86ae1786cee91919646` |
| Firefox | [d08d55a](https://github.com/oyayasu/asbplayer-clip-editor/commit/d08d55a633d01164a211a11102804add9beff209) | [Download](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/47022681865/artifacts/15678848508) | `1b19f62660dbd5d783de062b6b507a2910c8a3bf486bbc6719e72a3c91ebb6a8` |

For Brave, extract the ZIP, open `brave://extensions`, enable Developer mode and choose **Load unpacked**. Select the folder containing `manifest.json`. To update an existing unpacked installation while keeping its identity, keep its existing directory and use **Reload** after replacing its files. Firefox users can temporarily load the extracted manifest through `about:debugging#/runtime/this-firefox`. These are unsigned development packages. GitHub Actions keeps the ZIPs for 14 days. Both packages passed digest and ZIP integrity checks.

The final packages include the later preview styling update. It highlights usage and the expandable teaching headings in pink in the extension. The desktop Anki note templates keep their existing styling. Both browser pipelines ran again on these commits. The separate deployed-site and English desktop checks below used the immediately preceding build, which differs only in preview CSS.

## Import and export

A synthetic reproduction used `話しただけで　胸んモヤモヤが消えたぜ` with an ideographic space. The previous parser rejected the response as soon as the space was omitted. The original user's JSON was unavailable, so its exact difference is unknown.

With the new build, replacing 胸ん with 胸の produces an error identifying the field and offset. The response stays available for correction. Retrying with the original characters and an omitted space fills Translation, opens the card preview and enables Export. The note read back from desktop Anki contained the captured full-width space. Changing the AI mode preserved the valid analysis. Unit tests also covered tabs, multiple spaces, line breaks, reading alignment, punctuation and stale focus.

## Workflow evidence

| Check | Observed result |
| --- | --- |
| Both build pipelines | 104 Jest tests passed per browser across study, React editor, Anki and settings. The existing overlay, dictionary, English JSON and relay checks, TypeScript compilation and packaging passed. [Chromium and Brave run](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/47022675606) · [Firefox run](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/47022681865) |
| Installed editors | Chromium, Brave and Firefox exercised Manual import, automatic Fill using a controlled background provider tab, rejection and retry, preview, localized disclosures and the production toggle. The offline dictionary and video subtitle overlay also ran with the packaged extension. |
| Actual desktop Anki | Brave and Firefox exported through AnkiConnect into disposable Anki 26.09.4 profiles. Readback verified translation, media bytes, and individual card IDs in Japanese::Comprehension and Japanese::Production. Retrying kept the same IDs. Reviewing one card left the other card's review count unchanged. Omitting production created a single card. |
| English | A fresh Firefox profile imported an English JSON v2 entry for “take off” with a Portuguese definition and IPA. Export created an actual note in the managed English model and English - Real Audio deck. Settings tests also exercised custom mappings and both legacy English models. |
| Stremio Web | The installed Firefox build opened the deployed Stremio Web application. Only the media URL for the same-origin test movie was fulfilled locally. For a 1.10-second selection the recorder produced VP8 and Opus with last packet timestamps of 1.128 and 1.159 seconds. Anki returned the exact recorded bytes, inline controls and a separate audio field. The production front hid the scene. Brave independently exercised the same recording and export on a fixture player, with last packet timestamps of 1.088 and 1.160 seconds. |
| Real remote stream | On the deployed Stremio player, the public Sintel trailer played from another origin without recording permission. Firefox originally raised a MediaRecorder SecurityError. The finished build explained the restriction, disabled Video and selected Image. A separate Firefox recorder check cancelled mid-clip, restored the prior playback state, rejected an out-of-range interval and successfully recorded the next request. |

The new Japanese samples cover the colloquial relief sentence and 勝手に決めないでよ。. The latter uses the intact request 決めないで, varies the action in its examples, and asks the learner to handle an unseen situation about sharing personal information. The regression fixtures exercise the resulting content and renderer. Live authenticated ChatGPT and Gemini generation, subjective teaching quality across arbitrary subtitles, physical AnkiDroid playback and arbitrary Stremio add-ons remain unverified. A protected, cross-origin or unsupported player can still offer Image only. Video capture currently requires a seekable video with accessible audio, a selection of up to two minutes, and an encoded file of at most 24 MiB. Limits produce an error instead of truncating the selection.

[Comprehension before](docs/japanese-study/comprehension-before.png) · [Comprehension after](docs/japanese-study/comprehension-after.png) · [Rejected response](docs/japanese-study/editor-rejected.png) · [Successful retry](docs/japanese-study/editor-ready.png)

## Repeating the checks

The linked workflows install the pinned upstream, apply the overlay, compile each extension and run the packaged browser checks. The Brave job starts a disposable desktop Anki profile. Set `JP_LIVE_ANKI_PROFILE` only to the exact name of a new, empty test profile. Set `JP_PREVIEWS` to a directory to save the card faces and editor states. Optionally set `JP_LIVE_STREMIO=1` to exercise the deployed site with the public trailer and controlled same-origin clip. This check requires network access and a browser that trusts the test environment's HTTPS certificates.

## Earlier Japanese Learning v2 build

The Chromium/Brave and Firefox packages below were built from the two automatic branches against upstream asbplayer `2ccb722a88776958788b6b049a9e90bc675c0504`. The archives include all 12 offline Japanese dictionary files. GitHub Actions retains these downloads for 14 days.

| Browser | Tested implementation | Installation archive | Card previews |
| --- | --- | --- | --- |
| Chromium and Brave, Manifest V3 | [d39ff6b](https://github.com/oyayasu/asbplayer-clip-editor/commit/d39ff6bd471719253b8d0645a1a5c2924c246584) | [Download ZIP](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/46812597306/artifacts/15570893943) | [Comprehension and production, front and back](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/46812597306/artifacts/15571863851) |
| Firefox, Manifest V2 | [392dbfc](https://github.com/oyayasu/asbplayer-clip-editor/commit/392dbfc2700e361c9ac0259ee714f8d1acfe6b42) | [Download ZIP](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/46812851652/artifacts/15571488460) | [Comprehension and production, front and back](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/46812851652/artifacts/15572097445) |

Both downloaded ZIPs passed CRC checks. Their root manifests reference packaged options pages, background and content scripts. Both archives contain the dictionary data and license files.

| Installation ZIP | SHA-256 |
| --- | --- |
| Chromium / Brave | `a4f1eda0b3a1a7021357e0e2cad2a540ab3ae5e7235c7867f08ba56bfdae73b6` |
| Firefox | `6ef0531af98e6163c207a70fb3d3e2a865fdc1e9d7c1bc57a46e7203309f22eb` |

Extract the ZIP. In Chromium or Brave, open the extensions page, enable **Developer mode**, choose **Load unpacked**, and select the directory containing `manifest.json`. In Firefox, open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and select that manifest. Firefox removes temporary installations on restart. These are unsigned development packages.

## Capture and review

Select **Japanese** as the study language and choose Portuguese or US English for explanations. Leave focus empty for a whole subtitle, or enter expressions on separate lines. Use **Copy prompt** and **Apply JSON**, or **Fill** with the existing tab relay. Edit the analysis and inspect both sides of each card before exporting. An exercise suggested by a valid response is selected automatically. Uncheck **Include production card** for comprehension alone.

Use **Export** with desktop Anki and AnkiConnect running. A single `asbplayer Japanese Study v2` note holds the scene media and structured study data. The exporter places comprehension and optional production in their respective Japanese subdecks, checks the returned card IDs and template ordinals, and rereads the deck assignments. It reuses the capture ID on retry. An existing capture with different study data requires an explicit edit in Anki. The exporter surfaces incompatible models before adding a note. Japanese GUI-add and update-last/update-specific are unavailable because those operations cannot guarantee these destinations or preserve an unrelated scheduled note.

The preview uses the exported templates, localized role/register labels and the selected clip. Source media appears on the comprehension front and in the collapsed original scene on the production back. For file-backed captures, **Load selected scene media in preview** lets the learner decide when to encode the clip. The source URL drops credentials, fragments and query parameters, with an exception for the public video ID on YouTube watch URLs. Richer AI output and untrusted subtitle strings remain data. The renderer escapes text and assigns markup and colors locally.

## Acceptance results · December 2, 2026

| Area | Verification |
| --- | --- |
| Builds and existing behavior | Both branch workflows ran the original editor, dictionary, English manual-JSON and relay integration checks, the offline dictionary check, TypeScript compilation and their browser-specific production build. The patched upstream Study, Panel and Anki suites passed all 85 tests on each branch. |
| Japanese contract and learning content | Fixtures cover the original どうして question with a new 言う exercise, stylized 貴様 with everyday and hostile variants, nonliteral focus, a rare title without production, and an everyday vulgar target. Checks cover both explanation languages, exact identity and chunk order, optional sections, escaped HTML, invalid readings/enums, slots and answer leakage. |
| Editor and stale replies | Tests import a whole sentence with zero selected terms, compare manual and automatic output from the same response, delay a relay reply across a focus change, check editable fields against the preview and toggle production. Browser checks read the saved definition and study language through the extension service and switch study modes again. |
| Installed browsers | Chromium, Brave 1.100.59 and Firefox opened the packaged options page and capture editor. The smoke exercised the offline dictionary, editable import, original media, hidden answers, keyboard and touch disclosures, light and dark cards at 320 CSS pixels, and playback ruby over a synthetic video while preserving the raw subtitle. |
| Real desktop Anki | An installed Firefox extension exported into an empty disposable Anki 26.09.4 profile using AnkiConnect API v6. Reviewing comprehension incremented only its review count. Retrying preserved both card IDs. A second capture with production deselected created one comprehension card. Retrieved media matched the selected encoded audio and original video bytes. Both fronts and answers were also checked in the desktop Qt reviewer. |
| Failure handling and compatibility | Mock integration covers Anki unavailable, incompatible v2 model, GUI mode, interrupted routing, duplicate-safe recovery, media/tags and English exports before and after Japanese. The implementation does not migrate v1 notes or change global deck scheduling. |

The original Chromium failure read extension storage before the asynchronous preference write completed. Saves are now ordered and the smoke waits for the persisted values. On Firefox, the add-on installed successfully, but Playwright timed out tracking its privileged options document. The Firefox smoke now discovers the installed manifest URL and uses Marionette for that tab. Playwright continues to operate the editor and video page. A further touch test showed Chromium delivering the gesture to the iframe element while the hint remained closed. The preview now shares the editor origin and keeps its scriptless sandbox, with a content policy allowing inline styles and local data media. The installed Chromium and Brave tests tap the actual hint to open and close it. The export audit also found that the installed extension's AnkiConnect bridge blocked `modelTemplates` and `changeDeck`. The bridge now permits model inspection and a single-card move to either Japanese child deck.

## Reproduction and scope

The complete build and packaging commands are in the [Chromium/Brave workflow](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/46812597306) and [Firefox workflow](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/46812851652). After applying the branch patches and installing dependencies, run the following in the patched upstream checkout.

```sh
(cd common && pnpm test --runInBand components/japanese/Study.test.ts components/japanese/Panel.test.tsx anki/anki.test.ts)
pnpm --filter @project/extension run compile
pnpm --filter @project/extension run build         # Chromium / Brave branch
pnpm --filter @project/extension run build:firefox # Firefox branch
```

From the overlay repository on Linux, run `JP_HEADFUL=1 xvfb-run -a python jp/browser-smoke.py asbplayer/extension/.output/chrome-mv3`. Set `JP_CHROMIUM_EXECUTABLE` to the Brave binary to exercise the same package there. For Firefox, run `python jp/browser-smoke.py asbplayer/extension/.output/firefox-mv2`. Use the Python dependencies and browser versions from the corresponding workflow. Set `JP_PREVIEWS` to a directory to save the four card faces. To repeat the live export test, open a new, empty disposable desktop Anki profile with AnkiConnect on port 8765 and set `JP_LIVE_ANKI_PROFILE` to its exact name. The test writes two notes and reviews one card. It checks the active profile and emptiness before exporting.

Native AnkiDroid review and physical Android touch were not tested. The mobile checks use browser touch emulation. The automatic relay tests used fixture responses. Live ChatGPT and Gemini sessions and the pedagogical quality of their generated answers were not evaluated.

## December 4 — Gemini and Japanese normalization

The user's installed d1b1428 ChatGPT test had one conversation warning followed by repeated successful authenticated Brave operation. Gemini request 550f9470 was delivered after foreground interaction and Japanese validation then failed. The timing snapshot cannot establish which background operation waited. A separate deployed signed-out Gemini request produced a synthetic JSON code block in message-content inside a model-response in an infinite-scroller. The response Copy control was in message-actions, distinct from Copy code. This observation did not use the installed extension.

The baseline rejected the exact layout chunk with `chunks[1].text: expected text (required)`. The new fixture combines the reported fragments with synthetic teaching content. Isolated Jest/jsdom Study and Relay suites passed 46/46, including hidden-scroller hydration and protected streaming, minified import, full-width and edge layout, slot strictness, card faces, seven whole-word ruby repairs and unknown-word omission. Contextual kuromoji 0.1.2 tokenization returned the expected word and reading for every reported compound. An installed build and user acceptance are tracked in the latest handoff.

A second direct test sent the revised Japanese prompt, the salmon subtitle, empty focus and a synthetic final receipt to the deployed signed-out Gemini page. Gemini produced 3,680 characters of single-line JSON, four meaningful chunks, two patterns, three examples and an unseen Production cue about choosing a horror film. Both its sentence and first chunk contained ASCII space (U+0020). The response passed the actual importStudy and noteFields implementations with the original U+3000 restored. This verifies one live generation and import, separately from browser-extension transport. The full historical-failure fixture also passed importStudy and both card faces using the actual kuromoji 0.1.2 dictionary for all seven compound readings.

**Verified installer.** [Run 331](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/47387340460) succeeded on fb870b4632de6dffe2ce93245928489afe886e16. [Chromium/Brave installation ZIP](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/47387340460/artifacts/15870230514), 26,389,862 bytes. SHA-256 `8e65b2a6c33c0c82f31823969019d417e6702b614e6502d8764919f560d4a7a1`. Independently downloaded the artifact, matched the digest, checked CRC on all 274 entries, compared the packaged relay to source, and ran jp/check-package.py on the unpacked extension (55 manifest references, HTML script paths, 12 offline dictionaries).

| Check | Result |
| --- | --- |
| Existing overlay checks, five Jest suites, TypeScript and WXT | Passed, 147/147 tests including the new Japanese Manual/Automatic editor parity and card generation. |
| Installed Chrome for Testing 145 and Brave 1.100.59 | Controlled Gemini turn withheld until its hidden conversation viewport moved. The editor stayed in front through Fill, translation, preview and Export readiness; the test checked native document.hidden before sending and after collection. Controlled ChatGPT project redirects and receipt correlation passed in both browsers. The archived screenshots and samples are in [the companion artifact](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/47387340460/artifacts/15869985711). |
| Disposable desktop Anki and media | English and Japanese exports, separate schedules, duplicate-safe retry, actual full-width subtitle readback, separate Image/Video behavior and integrated audio playback passed. |
| Deployed provider checks | The installed Brave public probes timed out for both providers at navigation or editor wait. The separate direct Gemini test above verified a real generated answer and import. Authenticated end-to-end Brave operation on this ZIP remains unverified. |

Runs 327/328 timed out on the new hidden Gemini scenario. Run 329 proved the test driver kept document.hidden false before Fill. Run 330 passed the native-hidden Chromium check after opting out of Playwright 1.58's global focus override; the regular tab standing in for a visible side panel then failed its assertion. Run 331 emulated visibility only for that sidebar stand-in. The provider assertions and timeouts were retained.

## Structural subtitles — first integration

Base 4e3d6089c05c9a828c8be36860fbafa12c1a3217. In patched common, Jest --runInBand --silent with components/japanese/{Structural,Relay,Study,Panel}, anki/anki and settings/settings-provider passed 161/161. Added episode, bounded batch, stale reply, selective retry, JSON backup, exact source, escaping, ruby and reveal tests. Extension tsc --noEmit, WXT build and jp/check-package.py passed on the initial implementation. The local Brave binary verified against the workflow's checksum but the browser failed before startup with process_singleton_posix socket EPERM. Installed tests use the workflow.

[Run 50214998857](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/50214998857) passed all 161 common tests, compilation, previous Chromium editor and relay cases, local SRT and first F8 reveal. The release assertion counted cached DOM too. Check the visible container separately. Locally the reader and security suites passed 170/170, the upstream subtitle controller passed 17/17 with the WXT alias and browser storage stub, and the isolated structural session suite passed 2/2. It generates 350 synthetic cues in 15 fake relay requests, restores retimed data, and rejects late results and concurrent requests.

[Run 50215492078](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/50215492078) passed 161 common and two extension tests, tsc, WXT and packaging. The existing Chromium Show back click timed out waiting for a stable rendering frame after closing a separate review page. The harness now explicitly focuses the editor after closing each review page, retaining the visibility checks. The structural overlay assertions were not reached in this run.

## Verified structural subtitle build for Brave

[Run 50215966747](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/50215966747) passed on `2b4d79db83f964db7f100d4955bdb287a5ce531d` with upstream `2ccb722a88776958788b6b049a9e90bc675c0504`. [Installation ZIP](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/50215966747/artifacts/17191870060) · [Browser screenshots](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/50215966747/artifacts/17189764881) · [Guia em português](docs/japanese-study/legendas.md). Workflow artifacts have 14-day retention. No GitHub release was published.

| Check | Observed result |
| --- | --- |
| Build | All sequential patch, English, dictionary and relay checks passed. The six common suites passed 161/161. The extension passed 2/2, including 350 synthetic cues in 15 requests, invalidation of a late reply, and protection against a concurrent job. TypeScript and WXT succeeded. |
| Chrome for Testing 145 and Brave 1.100.59 | The installed popup loaded a local SRT. A manual batch submitted through the video binding displayed aligned blocks with offline ruby while F8 was down. Releasing F8 hid the Portuguese in the active overlay. Pause showed the single PT-BR line and playback hid it. A −1.5 s adjustment preserved the original cue. An exported JSON imported successfully. The same text in a renamed, retimed ASS recovered the saved translation. |
| Automated translation | Both browsers sent 25 cues to a controlled ChatGPT page in batches of 24 and 1, with the popup closed after starting. The existing editor tests passed project redirects and two consecutive native hidden Gemini fills per browser with controlled replies. No authenticated ChatGPT or Gemini episode was tested. |
| Stremio Web | Brave loaded the deployed player with controlled video, imported a local Japanese SRT, rendered the two translated blocks and hid them on switching to held reveal. A separate public cross-origin stream verified the recording restriction and Image fallback. Personal streams and direct access to files imported only into the site's own player remain unverified. |
| Editor and Anki | Clicking そんな事を populated focus while Translation stayed empty. The existing desktop tests on a disposable Anki profile verified Japanese and English notes, schedules, retry identity, scene playback with embedded audio and the independent image path. |
| Final download | 26,429,565 bytes. SHA-256 `7db3ca4c40c83c83298dec65f7e160e24693631a8a5c9396e4fddaeef6c6b612`. All 274 entries passed CRC. Checked archive paths, root manifest, relay source equality and compiled feature strings. The unpacked package passed 55 manifest resource checks, HTML script checks and all 12 dictionary checks. Reviewed the Brave popup, blocks, lines, focus and Stremio screenshots. |

Reproduce using the ordered patch and dependency steps in [.github/workflows/build.yml](.github/workflows/build.yml). From the patched upstream root, run the following commands.

```sh
(cd common && pnpm test --runInBand components/japanese/Structural.test.ts components/japanese/Relay.test.ts components/japanese/Study.test.ts components/japanese/Panel.test.tsx anki/anki.test.ts settings/settings-provider.test.ts)
(cd extension && pnpm test --runInBand --runTestsByPath src/services/japanese/StructuralSession.test.ts)
pnpm --filter @project/extension run compile
pnpm --filter @project/extension run build
cd ..
python jp/check-package.py asbplayer/extension/.output/chrome-mv3
JP_HEADFUL=1 JP_PREVIEWS=card-previews xvfb-run -a python jp/browser-smoke.py asbplayer/extension/.output/chrome-mv3
```

Use the workflow's pinned Playwright focus adjustment, Brave executable, Stremio settings and disposable profile for full integration coverage. The separate six-line demonstration passed the local SRT reader and JSON import check. Neither a structural match nor the automated tests verify translation quality, subtle particle meaning or name readings. The real account's Gemini background behavior remains an open acceptance item.

## December 19 — Window and downloads

The user confirmed the original v1.3.0 flow works and the job survived closing the popup. On the new working tree, the common command in the previous section passed 167/167 and the extension session suite passed 5/5. Added real batch sizing, pause after a reply, resume, stop, failed-ID recovery, stale track and partial snapshots, SRT variants, offset clipping, file names, ASS escaping, ruby placement, long gloss wrapping and simultaneous cues. Extension tsc, WXT and jp/check-package.py passed. The sequential installer tests require a checkout named asbplayer. A fresh checkout in the workflow layout passed all steps, dictionary checks and a source comparison to the tested tree.

A local harness used the exporter with the bundled kuromoji dictionary and seven synthetic cues. FFprobe read all three SRTs and both ASS variants. FFmpeg/libass rendered seven frames for visual review. The local headless Brave process again failed on a process-singleton socket before startup. Installed interaction evidence will come from the headful workflow.

[Run 50489769872](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/50489769872) on `76ddc396527b8b7ba1808ba28d45e7b47abe98b9` passed all 172 Jest tests, build and package checks, the Chromium and Brave independent windows, 375 px layout, five downloads, libass rendering, switching tabs, pausing at 24/25, the 96% source-tab badge, partial download and resuming with the window closed. Desktop Anki, English and Japanese fixture captures, the public cross-origin fallback and the deployed Stremio subtitle overlay passed. The final deployed scene probe failed when Video remained disabled after the subtitle test. No diagnostic recorded the player state then. The controlled source lasts 3.008 s, so the next probe repeats the same source without transcoding to allow time for the prior subtitle interaction. The original interval and assertions stay unchanged. Extra tests cover window reuse and applying or excluding a negative offset.

### Verified subtitle window and download package

[Run 50490326875](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/50490326875) passed at `c0613bc4a66b34c8413ceaec914b8bde3dd6a48b` with **172/172** Jest tests (167 common and 5 session), the sequential customization and dictionary checks, TypeScript, WXT, package validation and both installed browser suites. Runtime changes are in `76ddc396527b8b7ba1808ba28d45e7b47abe98b9`. The second commit changed tests and documentation only. On the deployed Stremio Web app the controlled longer scene passed both the subtitle overlay and the original video capture with integrated audio. This result does not establish the cause of the earlier disabled button. The direct cross-origin trailer correctly explained the Image fallback. English and Japanese exports passed with a disposable desktop Anki profile, including Qt playback.

Chrome for Testing 145 and Brave 1.100.59 each opened the separate controls, reused the same window, switched tabs, downloaded all five formats, read the adjusted and original timestamps and checked progress. The first reply was held until Pause was requested, then 24/25 saved cues, the 96% badge and a partial download were checked before resuming. Closing the controls allowed the second batch to finish with no duplicate prompt. The [preview archive](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/50490326875/artifacts/17310777334) includes `brave-previews/structural-progress.png`, `structural-popup.png`, `structural-narrow.png`, `structural-stremio.png` and `structural-export.png`. Visual review confirmed usable controls at 375 px and the three aligned Japanese and Portuguese pairs with pink furigana in the libass frame.

A separate local check cycled five representative lines through 900 cues with a 190 ms delay. All three SRTs preserved the expected language lines, order and cue count. All 1,800 ASS block pairs had matching text, time intervals and horizontal centers. Playback style and font substitution depend on the receiving player. The tests used controlled chat responses. No signed-in ChatGPT or Gemini session, personal stream or personal Anki collection was used.

The [unpacked Chromium extension ZIP](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/50490326875/artifacts/17310777331) is delivered unchanged as `ASBPlayer-Janela-e-Legendas-Brave.zip` (26,473,385 bytes, 303 entries). The GitHub artifacts have 14-day retention. SHA-256 `cf28c9bd0edb18a2859c9ebca5f050493758aa540d94802a6ee142a5efe9e866` matches the workflow digest. ZIP integrity, root manifest, subtitle entry point, 55 resource references, 12 dictionary files, unchanged permissions and exact relay bytes were verified after download. See the [Portuguese guide](docs/japanese-study/legendas.md). No release was published.

### December 19 — v1.3.0 in-place update

[Publication run 50494020549](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/50494020549) checked artifact 17310777331, uploaded asset 906131602 and compared the downloaded bytes with the original artifact. The GitHub integration received HTTP 403 on the tag update before the asset rename. The existing tag and auto-generated source archives remain at 2b4d79db83f964db7f100d4955bdb287a5ce531d. The replacement uses the verified upload, keeps the public installer URL and supplies the [exact build source](https://github.com/oyayasu/asbplayer-clip-editor/archive/c0613bc4a66b34c8413ceaec914b8bde3dd6a48b.zip) explicitly.

[Publication run 50494116485](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/50494116485) passed. The job downloaded the uploaded ZIP, compared its bytes with the successful build and verified the final asset before removing the previous installer. An independent check of the latest release API confirmed the original [v1.3.0 page](https://github.com/oyayasu/asbplayer-clip-editor/releases/tag/automatic-v1.3.0) (ID 488174192), unchanged [installer URL](https://github.com/oyayasu/asbplayer-clip-editor/releases/download/automatic-v1.3.0/ASBPlayer-Japones-em-Blocos-Brave.zip) and the exact updated notes. Asset 906131602 contains 26,473,385 bytes with SHA-256 `cf28c9bd0edb18a2859c9ebca5f050493758aa540d94802a6ee142a5efe9e866`. The only other asset is the unchanged sample archive 901981763. The previous installer is absent.

## December 19 — Reading order reproduction

Reproduced the reported order using two consecutive cues with a shared synthetic time interval and the prior ASS exporter. The earlier Japanese row used Y=619 and the later Y=508 on a 720p canvas with readings enabled. FFmpeg/libass rendered the second above the first. An existing test asserted this reversed relationship. The original video and exact timings are unnecessary to reproduce this exporter defect. This diagnosis does not imply that all players stack unpositioned SRT cues the same way.

### December 19 — Structural candidate

Against 023cdd1bcda4e3dae64ba63734ea8967dbd11454 the local FFmpeg/libass frame showed 雪 above 雨. With the new jp/SubtitleDownloads.ts the rendered frame reads 雨 then 雪, each between its reading and PT-BR gloss. Compared all three SRT variants byte for byte on the same four-cue fixture with a negative offset. They matched. A temporary Node 24 harness importing the TypeScript modules exercised 900 staggered cues per ASS format. Start and end coverage, contiguous segments, pair order and top-to-bottom chronology passed. The shared prompt example passed both parse paths, a stale receipt failed and a saved cue stayed out of the next batch. Python compilation and git diff --check passed. Installed and full suite checks are pending.

[Run 50504382338](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/50504382338) on eb6f37522666d0b49a1869f674e087b3527b4310 passed 171 common and 6 session tests, TypeScript, WXT and package checks. Installed Chromium showed the correct first pair but still displayed chuva/neve after an attempted seek to 1.6 s, instead of neve/montanha. The test did not record currentTime. The mock video always answered 200, even on a byte-range request. The follow-up serves ranges, records actual seekable bounds and paused time, and exercises both playback and paused seeking. No extension code changed. Six local fixture response cases, python -m py_compile jp/browser-smoke.py jp/structural_browser.py and git diff --check passed.

### Verified structural fidelity and reading order

[Run 50504833834](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/50504833834) passed at `597e519f80b1277e0e2a31ec9bcb20b4fb8c9a13`. The extension changes are in `eb6f37522666d0b49a1869f674e087b3527b4310`. The follow-up changed only tests and documentation. The workflow ran the sequential overlay checks and the common and session commands listed above. All 171 common and 6 session tests passed, along with TypeScript, WXT and package verification.

| Check | Observed result |
| --- | --- |
| Installed Chromium and Brave | The seekable interval was 0–4 s. Both layouts showed 雨/chuva above 雪/neve at 0.4 s. They showed 雪/neve above 山/montanha at 1.6 s, after playback in blocks and paused seeks in lines. Both browsers checked the actual positions of readings, Japanese and glosses. The first failed run did not measure the clock, so its cause remains unconfirmed. |
| Downloads | Both installed browsers downloaded all five formats. Each ASS variant had the expected text, order and horizontal centers. Reviewed the eight Brave order images in [the preview archive](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/50504833834/artifacts/17316955581), including both libass frames per format. SRT placement depends on the receiving player. |
| Translation | The first automatic prompt matched the manual prompt after the relay receipt prefix. The session tests restored a prior key, skipped the saved cue and retained its wording after generation. Ten locally prepared examples also passed both parse paths, the line renderer, dual SRT and ASS. These checks establish transport and display only. Neither authenticated accounts nor the quality of new provider answers were tested. |
| Regression | Held reveal, pause, offsets, partial export, window reuse, controlled background ChatGPT and two hidden Gemini requests, focus without filling natural Translation, deployed Stremio Web with controlled video and disposable Anki Desktop passed. English and Japanese exports retained independent reviews, duplicate protection and media playback. No personal collection or stream was used. |

[Chromium installation ZIP](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/50504833834/artifacts/17316787117), 26,474,864 bytes. SHA-256 `dfe1b2ba7cb45df5d7e3fc65087d52229e3a7325773f5525b5a474eade786164`. Downloaded both archives and matched their Actions digests and CRCs. The installer's 303 entries passed path checks. Verified the new prompt in content-scripts/video.js and compared permissions, version, dictionaries and relay against the previous installer. The extracted tree passed python jp/check-package.py with 55 manifest resource references, HTML scripts and 12 dictionaries. Artifacts have 14-day retention. The [guide](docs/japanese-study/legendas.md) explains how to update and re-export. The release is unchanged.

### English structural instructions and saved gloss corrections

Integrated on top of the verified 4f8a64f6b777d79a3a8c69c78efb6621266d22a0 tree, retaining the existing reading order tests. Local checks passed 173 common and 7 session tests. New checks cover literal contrasts and untrusted cue text, out-of-order responses, centisecond ties, negative time clipping and restoring a one-cue JSON correction without changing adjacent glosses or sending any provider request. The provider fixture reads the JSON payload independently of the instruction language.

### Verified English structural prompt for Brave

[Build 51836201308](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/51836201308) at `43b485ae2e77db330883bc32a534c2c7ef00600f` passed 173 common and 7 session tests, TypeScript, WXT and the installed Chromium and Brave suites. The reading order fix from the previous checkpoint remains in the build. The controlled relay test compared the first automatic prompt after its receipt with the manual one. The fixture now reads the payload on the last line independently of the instruction language. The saved-gloss test applied a partial backup, rejected an incorrect cue and recovered the untouched neighboring lines from storage. Actual authenticated responses, linguistic consistency, latency and token costs have not been measured.

A local Node check ran 900 synthetic cues through each ASS exporter with offsets of −1500, 0 and +1270 ms. For all six runs, active IDs matched the expected order at each of 1,618 distinct time boundaries. No cues collided, vanished early or survived their end times. FFmpeg/libass confirmed the first cue above the second on a two-cue example with and without furigana. Separate parser checks accepted a one-cue correction for a matching episode and rejected mismatched text and episode IDs.

[Chromium ZIP](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/51836201308/artifacts/17868555997) — `ASBPlayer-Legendas-Literais-Brave.zip`, 26,474,286 bytes, SHA-256 `95147620665c8b467a061f63a18eb0e178a88dbba64849f27748e757dfbde5a3`. Verified the hosted digest, archive integrity, prompt strings, manifest, resource references, reader dictionaries, relay and unchanged permissions. [Preview archive](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/51836201308/artifacts/17867987331). The GitHub workflow retains both artifacts for 14 days. See [Portuguese instructions](docs/japanese-study/legendas.md) for local installation, partial JSON updates and re-export. No release or tag changes.

### December 25 — Verified v1.3.0 literal subtitle installer

[Publication run 51837291619](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/51837291619) downloaded and compared the uploaded installer byte for byte with artifact 17868555997 from build 51836201308 before switching the public filename. The latest release API confirmed the existing [v1.3.0 page](https://github.com/oyayasu/asbplayer-clip-editor/releases/tag/automatic-v1.3.0) and [installer URL](https://github.com/oyayasu/asbplayer-clip-editor/releases/download/automatic-v1.3.0/ASBPlayer-Japones-em-Blocos-Brave.zip). Asset 942392470 is 26,474,286 bytes with SHA-256 `95147620665c8b467a061f63a18eb0e178a88dbba64849f27748e757dfbde5a3`. The unchanged example archive 901981763 is the only other attachment. The original tag remains at 2b4d79db83f964db7f100d4955bdb287a5ce531d. The release notes link directly to the [matching installer source](https://github.com/oyayasu/asbplayer-clip-editor/archive/43b485ae2e77db330883bc32a534c2c7ef00600f.zip).

### December 25 — Japanese editor on restricted pages

A local React regression test made direct innerHTML assignments throw a TrustedHTML error. The previous Japanese editor failed during mount with ordinary Japanese text. The live sentence, contextual focus, reference subtitles and editable Japanese fields now use React text and ruby nodes. The preview uses a revocable local document URL inside the existing script-disabled sandbox. Anki still receives the original escaped HTML. The same test passed after the change, including literal angle brackets, kana, size and color. Local results include 174 common tests, 7 session tests, TypeScript, build and the MV3 resource check. The installed watch-page scenario is pending. The local execution environment disallows Brave's process socket, so installed tests use the project's disposable CI profiles.

A second local comparison used the real SRT and ASS readers, extracted card text and both versions of the panel. Under restricted HTML assignment, the previous component cleared the editor with both files. The new one kept both editable. Run 51839734116 passed the existing Chromium scenarios and loaded plain.srt in the new one. The page policy then caught a string evaluation in the driver's polling code before the sidebar click. Use driver-side media property assertions with the policy unchanged.

### Verified sidebar capture and Japanese editor

[Run 51840181918](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/51840181918) passed for `87c6c57bb6f6cc29818eb79502703476fc83dd5d`. It included 174 common tests, 7 session tests, the TypeScript and package checks, previous subtitle and English scenarios, and disposable desktop Anki integration.

- Chromium and Brave opened the installed sidebar against an intercepted YouTube watch URL. The page used local video and enforced Trusted Types. The harness dropped an ordinary three-cue Japanese SRT onto the video. Clicking the sidebar plus started playback and tab recording. The video paused, the Japanese editor stayed open with furigana and the sentence was editable. The captured text matched the second cue. After applying the fixture JSON the preview contained the captured audio and image and showed the translation on the back.
- Escape closed the dialog. On the same page the second recording used a manually loaded ASS with four simultaneous Japanese and Portuguese events. The editor reopened and accepted a focus term. The [screenshots](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/51840181918/artifacts/17870100898) confirm both states. Imported bilingual ASS still contributes all overlapping text to Sentence.
- This verifies the controlled reproduction. The user's live player and profile remain untested. Chromium ran without AnkiConnect and Brave with a disposable Anki instance. A Brave unload policy warning did not interrupt either capture.
- A separate local run passed 109 upstream playback, subtitle controller and recording tests. The test setup supplied storage event listeners missing from the original mock. No production behavior was stubbed in the installed capture scenarios.
- [Installer artifact 17869033693](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/51840181918/artifacts/17869033693) is 26,475,534 bytes with SHA-256 `099aeba2d4b9b9474e26464d0c2c1fca61dcfabe8a48f2f26eb27522cdcf1759`. Verified CRC, all 303 entries, root manifest, offline dictionary, prompt, relay and preview sandbox. The manifest matches the current release byte for byte. The card editor bundle matches the local build. No release or tag change.

### December 25 — Approval of the editor repair

Filipe confirmed the editor now opens. The approved local ZIP matches the digest of artifact 17869033693 in successful run 51840181918. A local rehearsal checked the installer replacement, targeting release 488174192 and old asset 942392470. The ASS layout changes are excluded.

### December 25 — Unaccepted ChatGPT suggestions

At 6a2f3833a0f38a9af196f827ef0515ca300d2b48 the isolated relay suite passed 32/32. Three new suggestion-only cases failed before the fix. In a separate local Chromium 158 test with prosemirror-view 1.45.0, an empty document with a Decoration.widget at position 1 reproduced the reported draft warning before any submission.

After the change, node --check json-relay/content.js, python -m py_compile jp/next_browser.py and git diff --check passed. The isolated jp/Relay.test.ts suite (TypeScript transpile, Jest 29.7 with jsdom, --runInBand) passed 44/44. This includes mixed drafts, accepted and literal text, a mention, a draft restored on focus, a different provider and four hint variants. The local ProseMirror test sent two consecutive multiline requests exactly once each, with no suggested text in either editor document, then preserved an ordinary draft identical to the suggested question.

The signed-out ChatGPT page exposed a native textarea with no suggestion. The user's authenticated markup and end-to-end session remain unverified. No prompts were sent to a live service in these checks.

### Verified ChatGPT Fill installer

[Run 51847159341](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/51847159341) passed on `37d3c82fcdc2e03c73ab0f5677dba8587994960a`. The standard workflow passed 186 common and 7 session tests, TypeScript, WXT, installed Chromium and Brave, and disposable desktop Anki. Both browsers retried a rejected answer with the ChatGPT fixture hidden and an inline ProseMirror suggestion visible in the empty field. The retry sent a single request free of the suggestion and shortcut, populated Translation and enabled Export. ChatGPT and Gemini responses were controlled.

[Installer 17872717739](https://github.com/oyayasu/asbplayer-clip-editor/actions/runs/51847159341/artifacts/17872717739) has 26,475,913 bytes and SHA-256 `b175640cfa1717b839591f6a72bcf5d864a13049dbf82cf8d4a52a2fcfbe0bd1`. Checked the downloaded digest, paths, CRC, exact relay bytes and jp/check-package.py (55 references, HTML scripts, 12 dictionaries). Of the 303 entries, only json-relay/content.js differs from installer 17869033693. The packaged script also passed the local ProseMirror checks for two sends and preserved drafts after Tab acceptance, focus restoration and an edit during the pre-send wait. No release or tag change. Authenticated Brave acceptance remains open.
