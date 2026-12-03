# Repository agent instructions

## Japanese learning feature

For any work on Japanese study, sentence mining, Japanese AI prompts/JSON, editor/capture, furigana cards, or Japanese Anki export, read **[JAPANESE_LEARNING_SPEC.md](JAPANESE_LEARNING_SPEC.md)** in full before planning or editing. It is the authoritative user-approved design handoff, with concrete examples, implementation audit, proposed data contract, card UX, compatibility constraints and acceptance tests. Do not reduce the feature to a prompt rewrite. Implement end-to-end and preserve English behavior.

The active browser builds live on `build-automatic` (Chromium) and `build-automatic-firefox` (Firefox); inspect current heads and preserve independent fixes. The default main branch is not the Japanese feature baseline. Do not reset branches or publish releases as part of this work unless explicitly requested. Do not overwrite existing note types or cards. Document technical decisions, test results and unresolved limitations; update the specification when requirements change. Keep relevant documentation synchronized across the two browser branches and main.

## Current next-build requirements

Read **[NEXT_BUILD_SPEC.md](NEXT_BUILD_SPEC.md)** in full alongside the original Japanese specification and **[JAPANESE_LEARNING_VALIDATION.md](JAPANESE_LEARNING_VALIDATION.md)**. The new handoff records the user's actual import/export failure, confirmed native grey/pink editor and editable visual cards, Anki setup cleanup, targeted pedagogical refinements, and Stremio Web-only Image/Video capture requirements. It supersedes earlier design details wherever it explicitly revises them. Work from the current automatic branches, prioritize Brave, and do not run the pinned v1.2.0 publication workflow or publish another release without a new explicit request. Keep the handoff and validation documents current.

## Active Chromium update
Read NEXT_UPDATE_SPEC.md and CODEX_HANDOFF.md in full. Their Chromium-only scope supersedes earlier cross-branch instructions. Work on build-automatic only. Update the handoff, test evidence and continuation prompt at each milestone.
