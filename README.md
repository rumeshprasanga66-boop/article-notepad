# Article Notepad

A writing notepad for articles that says more with fewer words. It drafts, counts, and checks your text for padding and the AI-sounding patterns from [blader/humanizer](https://github.com/blader/humanizer).

## Run

```bash
./run.sh              # serves app/ on http://localhost:12000
PORT=8080 ./run.sh    # any other port
```

No build step and no dependencies. The app is plain HTML, CSS, and JavaScript; drafts are saved in the browser's local storage.

## What it does

- **Editor.** Title, body, word count, reading time, autosave, several articles in one shelf, Markdown export, Markdown/TXT import, focus mode.
- **Check.** Flags the 26 humanizer patterns (not-X-but-Y, staged run-ins, forced triads, dashes, stock AI words, inflated significance, shallow `-ing` phrases, borrowed authority, chatbot residue, and the rest) plus filler words and hedges. Each finding shows the matched passage, why it reads that way, and what to change. Click a finding to jump to the passage. Auto-checks 400 ms after you stop typing, or press Ctrl/Cmd + Enter.
- **Filler meter and Trim filler.** Filler density per 100 words. Trim deletes the listed filler phrases and swaps padded phrases for plain ones (`in order to` → `to`, `prior to` → `before`). Ctrl/Cmd + Z undoes it.
- **Rules.** The 26 patterns with before/after examples, plus the article padding cuts.

Scoring: 100 means nothing flagged. Points come off for weighted findings per 100 words and for filler above 1%. Labels run from "Reads human" to "Heavy AI tells". A flag is a prompt to look, not a verdict: keep a deliberate dash, a hedge that carries real uncertainty, or a repeated opening that sets a rhythm.

## Skills

`.agents/skills/` holds the skills this notepad is built on:

- `humanizer` — copied verbatim from [blader/humanizer](https://github.com/blader/humanizer) v5.0.2 (MIT, see `LICENSE` and `SOURCE.txt`). The app's pattern list is derived from it.
- `article-writer` — no-padding article writing: lede first, evidence next to the claim, cut framing and twin conclusions, run the humanizer pass before returning.

To have an agent rewrite a draft, ask it to humanize the file or paste the text; the skill carries the rules. The app's **Rules** panel is the same material in readable form.

## Layout

```
app/index.html   markup
app/styles.css   styles
app/app.js       editor, storage, the 26 pattern detectors, filler list, scoring
.agents/skills/  humanizer (upstream) and article-writer
```

## Attribution

Patterns and examples come from Humanizer by Siqi Chen (blader/humanizer), MIT licensed, which draws on Wikipedia's [Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing). The app itself is MIT.
