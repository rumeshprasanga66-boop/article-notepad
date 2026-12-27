# Guide for agents

This repository holds Article Notepad: a static writing app plus the agent skills it is built on.

## What is here

- `app/` — the whole app. `index.html`, `styles.css`, `app.js`. No build step, no dependencies, no framework. Drafts live in `localStorage` under `article-notepad.v1`.
- `app/tools/` — the Tools view, loaded as five classic scripts in this order: `core.js`, `rewrite.js`, `checks.js`, `generators.js`, `converters.js`, then `ui.js`. Each file adds to the shared `window.WT` namespace; `ui.js` holds the tool registry (`WT.TOOLS`) and renders the forms. `app.js` owns view switching and exposes `window.notepad.draft()` for the "Use draft" buttons.
- `run.sh` — serves `app/` with `python3 -m http.server` on `$PORT` (default 12000).
- `.agents/skills/humanizer/SKILL.md` — upstream [blader/humanizer](https://github.com/blader/humanizer) v5.0.2, copied verbatim. Do not edit it here; re-copy from upstream and update `SOURCE.txt` if it changes.
- `.agents/skills/article-writer/SKILL.md` — local skill for writing articles without padding. Edit freely.
- `.agents/skills/writing-toolbox/SKILL.md` — what each of the 35 tools does and which outputs are exact, heuristic, template, or rule-based. Keep it in step with `WT.TOOLS`.

## How the checks work

`app/app.js` has three data structures that must stay in agreement with the skill:

1. `PATTERNS` — one entry per humanizer pattern: `n`, `section` (A–F), `name`, `weight`, `why`, `fix`, `find(text)`, `example` (before/after shown in the Rules panel). Programmatic detectors (repeated openings §7, dashes §8, heading repeated §24) are written as `find` functions rather than regex lists.
2. `FILLER` — padding phrases with the replacement used by **Trim filler**. Only add a replacement when it is safe without reading the sentence.
3. `analyze()` — weights findings per 100 words, adds a filler penalty, and produces the 0–100 score. Change the curve there, not in the UI.

A detector must be conservative: a false positive on good prose is worse than a missed tell. Patterns marked weak upstream (dashes, stacked qualifiers, hyphenation, passive, curly quotes, document narration) use weight below 0.8 and often a density threshold.

## Rules for the tools

- Keep the honesty line. No tool may invent search volume, trend data, quotes, results, author names, or dates. Ideas, outlines, and content ideas stay metric-free and say so in their output.
- Label each tool's nature in its blurb: counters and converters are exact, checkers are rule-based, rewrites are swaps, generators are templates.
- Every rewrite must render a diff (`WT.diffHtml`) so the writer sees what changed. Never return a rewrite without its diff.
- Keep templates noun-safe: the writer supplies a topic as a phrase, so frames must read correctly for both nouns and verbs (`a 7-step plan for X`, not `how to X in 7 steps`).
- `WT.TOOLS` order defines the nav. Groups are `Rewrite`, `Check`, `Generate`, `Count`, `Convert`.

## Rules for changes

- Keep `PATTERNS` names and numbering in sync with `.agents/skills/humanizer/SKILL.md`. Renumbering upstream patterns means renumbering `PATTERNS`, the `example` pairs, and any `§` references in the UI copy.
- Keep the Rules panel honest: it renders `PATTERNS`, so no separate prose list to update.
- Escape-free regexes only if they stay readable; the detectors run on every keystroke after a 400 ms debounce, so avoid catastrophic backtracking (`[\s\S]{0,90}?`-style bounded quantifiers, not unbounded `.*` across a whole document).
- Preserve the writing style of the app's copy: plain words, active voice, no claims the app cannot back.
- There are no tests. Verify by serving the app and loading a draft with known tells; the three drafts used during development were: padded launch post (expect heavy flags), reliability notes (expect §6, §7, §24, filler), and a clean export note (expect 100, no findings).

## Checks before finishing

```bash
node --check app/app.js
for f in app/tools/*.js; do node --check "$f"; done
./run.sh   # then load http://localhost:12000, press Check on a draft, and open Tools
```

There is no test suite. To exercise every tool headlessly, load `core`, `rewrite`, `checks`, `generators`, `converters`, and `ui` into a `vm` with stubbed `window` and `document`, then call each `WT.TOOLS[i].run(values)`. A crash there is a real defect.
