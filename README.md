# Article Notepad

A writing notepad for articles that says more with fewer words. It drafts, counts, and checks your text for padding and the AI-sounding patterns from [blader/humanizer](https://github.com/blader/humanizer).

## Run

```bash
./run.sh              # serves app/ on http://localhost:12000
PORT=8080 ./run.sh    # any other port
```

**Live:** [open the app](https://htmlpreview.github.io/?https://github.com/rumeshprasanga66-boop/article-notepad/blob/main/app/index.html) — it renders straight from this repo, no hosting setup needed.

GitHub Pages is wired up in `.github/workflows/pages.yml`: enable Pages in Settings → Pages (the workflow token cannot create the site itself), and every push to `main` publishes `app/` as the site.

No build step and no dependencies. The app is plain HTML, CSS, and JavaScript; drafts are saved in the browser's local storage.

The root `index.html` redirects to `app/`, so GitHub Pages can serve the repo from the branch root without extra configuration.

## What it does

- **Editor.** Title, body, word count, reading time, autosave, several articles in one shelf, Markdown export, Markdown/TXT import, focus mode.
- **Check.** Flags the 26 humanizer patterns (not-X-but-Y, staged run-ins, forced triads, dashes, stock AI words, inflated significance, shallow `-ing` phrases, borrowed authority, chatbot residue, and the rest) plus filler words and hedges. Each finding shows the matched passage, why it reads that way, and what to change. Click a finding to jump to the passage. Auto-checks 400 ms after you stop typing, or press Ctrl/Cmd + Enter.
- **Filler meter and Trim filler.** Filler density per 100 words. Trim deletes the listed filler phrases and swaps padded phrases for plain ones (`in order to` → `to`, `prior to` → `before`). Ctrl/Cmd + Z undoes it.
- **Rules.** The 26 patterns with before/after examples, plus the article padding cuts.

Scoring: 100 means nothing flagged. Points come off for weighted findings per 100 words and for filler above 1%. Labels run from "Reads human" to "Heavy AI tells". A flag is a prompt to look, not a verdict: keep a deliberate dash, a hedge that carries real uncertainty, or a repeated opening that sets a rhythm.

## Tools

The **Tools** tab holds 35 writing tools. Every one runs locally; nothing is uploaded.

- **Rewrite (7).** Rephrase in 15 tones, paraphrasing in 8 modes, paragraph rewriter, text rewriter, article rewriter (one section at a time), sentence shortener, sentence expander. Every change is shown as a diff with words out, words in, and reading ease before and after.
- **Check (7).** Spell checker, proofreader, punctuation checker, grammar checker, readability checker (8 formulas plus the hardest sentences), text similarity, text compare.
- **Generate (10).** Email (new, reply, cold outreach, follow-up), text generator (12 formats), summarizer, paragraph generator, headline generator (with 0-100 scores), hook generator, conclusion generator, idea generator, outline generator, content ideas.
- **Count (6).** Word counter with keyword density, character counter with platform limits, sentence counter, syllable counter with haiku check, reading time, words to pages.
- **Convert (5).** Citation generator (6 styles), case converter, title case converter (AP, Chicago), lorem ipsum, fancy text.

What these are, plainly: counters, converters, and diffs are exact. Checkers are rule-based, so a flag means "look here", not "wrong". Rewrites are word and phrase swaps. Generators are templates with blanks for your facts. Nothing invents search volume, trend data, quotes, or results, and the summarizer only selects your own sentences.

## Skills

`.agents/skills/` holds the skills this notepad is built on:

- `humanizer` — copied verbatim from [blader/humanizer](https://github.com/blader/humanizer) v5.0.2 (MIT, see `LICENSE` and `SOURCE.txt`). The app's pattern list is derived from it.
- `article-writer` — no-padding article writing: lede first, evidence next to the claim, cut framing and twin conclusions, run the humanizer pass before returning.
- `writing-toolbox` — what each of the 35 tools does, which outputs are exact and which are templates, and the rules for using a rewrite safely.

To have an agent rewrite a draft, ask it to humanize the file or paste the text; the skill carries the rules. The app's **Rules** panel is the same material in readable form.

## Layout

```
index.html            redirect to app/ for GitHub Pages
app/index.html        markup for both views
app/styles.css        notepad styles
app/app.js            editor, storage, the 26 pattern detectors, filler list, scoring
app/tools/tools.css   tools view styles
app/tools/core.js     counters, word diff, readability formulas
app/tools/rewrite.js  tone and style pipelines, shortener, expander
app/tools/checks.js   spelling, punctuation, grammar, proofreading, similarity
app/tools/generators.js  email, text formats, summary, headline, hook, conclusion, ideas, outline
app/tools/converters.js  case, title case, lorem, fancy text, citations, page estimates
app/tools/ui.js       tool registry and form rendering
.agents/skills/       humanizer (upstream), article-writer, writing-toolbox
```

## Attribution

Patterns and examples come from Humanizer by Siqi Chen (blader/humanizer), MIT licensed, which draws on Wikipedia's [Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing). The app itself is MIT.
