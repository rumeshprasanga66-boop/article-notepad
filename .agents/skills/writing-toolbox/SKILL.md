---
name: writing-toolbox
description: |
  Thirty-five writing tools in one place: rephrase in 15 tones, eight paraphrase and rewrite
  styles, sentence shortener and expander, spell, punctuation, proofreading, grammar,
  readability, similarity and text compare, email and text generators, summarizer, paragraph,
  headline, hook, conclusion, idea, outline and content-idea generators, word, character,
  sentence, syllable, reading-time and pages counters, citation, case, title case, lorem ipsum,
  and fancy text. Use when a task needs one of these outputs, or when a draft needs checking
  before it goes out.
license: MIT
metadata:
  version: "1.0.0"
---

# Writing toolbox

Thirty-five tools, all local. The app in `app/` runs them in the browser. This skill says what each one does, what it cannot do, and how to use the output without harming the draft.

Pair it with `humanizer` for the surface tells and `article-writer` for shape and padding. This skill covers the mechanical work in between.

## What is deterministic and what is a template

Know which kind of answer you are giving a writer.

| Kind | Tools | How to treat the output |
|---|---|---|
| **Exact** | word, character, sentence, syllable counters; reading time; words to pages; case and title case; lorem ipsum; fancy text; citation; similarity; text compare; punctuation spacing | Numbers and transformations are arithmetic or string rules. Trust them, and say what assumption a number rests on. |
| **Heuristic** | spell checker, grammar checker, proofreader, readability | Rule lists and formulas. Report a finding as "flagged", not as "wrong". A clean pass does not prove the text is correct. |
| **Template** | email, text generator, paragraph, headline, hook, conclusion, idea, outline, content ideas | Frames with blanks. Fill the blanks with facts from the writer. Never ship a template with invented names, dates, results, or quotes. |
| **Rule-based rewrite** | rephrase, paraphrase, paragraph and text rewriter, article rewriter, shortener, expander | Word and phrase swaps. Every change is shown as a diff. Expect awkward joins; read the diff and fix them. |

There is no language model behind these tools, and no network. Two consequences matter:

- Nothing here fabricates search volume, competitor headings, backlinks, or trend data. The idea and outline tools produce angles and structure only, and say so. Never add numbers the writer did not supply.
- The spell checker covers about one hundred common misspellings, not the dictionary. The summarizer is extractive: it selects the writer's own sentences and never paraphrases from outside knowledge.

## Rewrite tools

Fifteen tones: formal, casual, friendly, professional, confident, tentative, persuasive, empathetic, authoritative, playful, direct, diplomatic, enthusiastic, neutral, urgent.

Eight paraphrase modes: standard, fluency, formal, simple, shorten, expand, creative, academic.

Eight rewrite styles: clear, concise, formal, casual, persuasive, descriptive, simple, academic.

What each pipeline actually changes:

- **Concise, clear, shorten.** Removes listed filler, staged openers, redundant hedges, intensifiers, and some subordinate clauses. Reports the word count before and after.
- **Expand.** Expands contractions and abbreviations, turns semicolons into sentences, and unpacks nominalisations. It does not invent detail.
- **Formal, professional, academic.** Expands contractions and swaps informal words for formal ones.
- **Simple, plain.** Swaps hard words for plain ones.
- **Casual, friendly.** Contracts and swaps formal words.
- **Confident, direct.** Removes hedges and polite padding.
- **Tentative.** Softens absolutes: always to usually, never to rarely, must to should. It cannot add doubt that the writer did not express.
- **Descriptive, creative.** Swaps weak adjectives and verbs for stronger ones.
- **Diplomatic, empathetic.** Softens imperatives.
- **Urgent.** Cuts framing and tightens deadlines.
- **Article rewriter.** Applies one style to a chosen section and leaves the rest untouched.

Rules for using a rewrite:

1. Read the diff. Red is removed, green is added.
2. Keep the writer's facts, names, numbers, and conclusion.
3. Reject any swap that changes a claim, such as a hedge removed where the uncertainty is real.
4. Return the writer's own wording when the rewrite reads worse. A rule-based rewrite is a first pass, not a finished edit.

## Check tools

- **Spell checker.** Common misspellings plus its own corrected text. Report the words it changed.
- **Punctuation checker.** Space before punctuation, missing space after, doubled marks, ranges, ellipses, end punctuation, sentence capitalisation.
- **Grammar checker.** Repeated words, "could of", a/an agreement, "less" with countable nouns, "between X to", and similar safe rules. It does not parse syntax, so it misses most agreement errors.
- **Proofreader.** All of the above plus style notes: sentences over 30 words, passive count, adverb load, exclamation count.
- **Readability.** Flesch reading ease, Flesch-Kincaid, Gunning fog, SMOG, ARI, Coleman-Liau, Linsear Write, and an average. Needs three sentences for SMOG. Appends the hardest sentences.
- **Text similarity.** Jaccard and containment over content words, with shared terms marked in both texts.
- **Text compare.** Word-level diff, side by side.

When reporting a readability number, give the scale and the assumption: "Flesch-Kincaid grade 9, US school years". Do not present a grade as a verdict on quality.

## Generators

- **Email.** New email, reply, cold outreach, follow-up. Three subject lines each. Blanks mark where facts go.
- **Text generator.** Paragraph, tweet, SMS, meta description, ad copy, product description, bio, listicle intro, newsletter blurb, FAQ answer, alt text, thread. Character counts are shown against the platform limit.
- **Summarizer.** One sentence, three bullets, paragraph, TL;DR, key takeaways, or a generated headline plus summary. Extractive only.
- **Paragraph.** Ten structures from blog intro to about section.
- **Headline.** Ten shapes, each scored 0 to 100 on length, number, promise, and clickbait penalty. A score is a checklist, not a prediction of clicks.
- **Hook.** Five openers per platform: TikTok, Reels, YouTube, LinkedIn, X, email, blog, ads.
- **Conclusion.** Eight styles built only from the supplied points.
- **Idea, outline, content ideas.** Angles, structures, and funnel placements. No metrics.

## Count and convert tools

- **Word counter.** Words, characters, sentences, paragraphs, reading and speaking time, keyword density excluding stop words.
- **Character counter.** With and without spaces, against X, meta description, SMS, Instagram, and SEO title limits.
- **Sentence counter.** Each sentence with its length.
- **Syllable counter.** Per line and in total, with a 5-7-5 haiku check. Estimates: proper nouns drift.
- **Reading time.** Any speed, plus speaking time at 130 words per minute.
- **Words to pages.** 500 words per page single spaced, 330 at 1.5, 250 double, at 12 point with one inch margins.
- **Citation generator.** APA 7, MLA 9, Chicago, Harvard, IEEE, and Vancouver from author, title, year, container, publisher, URL, and access date. It formats fields; the writer supplies the facts, and citations still need checking against the style guide.
- **Case converter.** Uppercase, lowercase, title, sentence, capitalised, alternating, inverse.
- **Title case converter.** AP, Chicago, sentence case.
- **Lorem ipsum.** Paragraphs, sentences, words, or list items, as text or HTML.
- **Fancy text.** Twenty Unicode styles. Warn that screen readers handle them poorly.

## Reporting

Give the output first, then one line on what it rests on: "word count 812", "flagged 3 misspellings", "template, blanks marked". If a tool cannot do what was asked, say what it does instead of inventing the missing capability. For example: no search volume without a keyword API, and no full dictionary spell check.
