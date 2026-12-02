# Repository agent instructions

## Japanese learning feature

For any work on Japanese study, sentence mining, Japanese AI prompts/JSON, editor/capture, furigana cards, or Japanese Anki export, read **[JAPANESE_LEARNING_SPEC.md](JAPANESE_LEARNING_SPEC.md)** in full before planning or editing. It is the authoritative user-approved design handoff, with concrete examples, implementation audit, proposed data contract, card UX, compatibility constraints and acceptance tests. Do not reduce the feature to a prompt rewrite. Implement end-to-end and preserve English behavior.

The active browser builds live on `build-automatic` (Chromium) and `build-automatic-firefox` (Firefox); inspect current heads and preserve independent fixes. The default main branch is not the Japanese feature baseline. Do not reset branches or publish releases as part of this work unless explicitly requested. Do not overwrite existing note types or cards. Document technical decisions, test results and unresolved limitations; update the specification when requirements change. Keep relevant documentation synchronized across the two browser branches and main.
