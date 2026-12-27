---
name: article-writer
description: |
  Write or edit an article with no padding: every sentence carries a fact, a claim the
  writer can defend, or a step the reader can take. Use when drafting blog posts, essays,
  launch posts, docs essays, or newsletters, and when trimming a draft that is long but
  says little. Runs the humanizer pass on the result.
license: MIT
metadata:
  version: "1.0.0"
---

# Article writer, no padding

Write the article the reader needs. Padding is anything that takes space without giving the reader a fact, a reason, an example, or a next step. Length follows the material; it never gets padded to hit a number.

Pair this skill with `humanizer`. Humanizer fixes the surface tells. This skill fixes the shape: a point, evidence, and an end.

## Before writing

Answer four questions privately. Do not print them in the article.

1. **Who reads it, and what do they already know?** A reader who arrived from a search result needs the context a subscriber already has.
2. **What is the one thing they should be able to do or say after reading?** That sentence becomes the lede or the conclusion. Not both.
3. **What evidence do I have?** Numbers, dates, names, code, screenshots, measurements, quotes. If there is none, the piece is an opinion. Say so.
4. **What length does the evidence support?** 400 words with four facts beats 1,400 words with one fact and nine restatements.

## Structure

- **Lede.** First sentence states the news, result, or problem. No throat clearing. Never open with "In today's fast-paced world", "In the ever-evolving landscape of", or a definition of the topic.
- **Second paragraph.** What changed, for whom, and what the reader must do. Details a reader can check.
- **Body.** One idea per section. A section that only restates the heading earns nothing; cut it or merge it.
- **Evidence next to the claim.** Put the number, quote, or example in the same paragraph as the claim it supports. Don't park evidence in an appendix the reader must assemble.
- **Trade-offs.** Name what the change costs, who it breaks, and what is still unknown. This is the part readers trust.
- **End.** Stop after the last useful fact, or end on the next step. Do not add a summary of a summary, a moral, a "final thoughts" section, or a call to "embrace the journey".

## Cuts that remove padding

Delete, without rewriting anything else:

| Cut | Example |
|---|---|
| Framing sentences | "Before we dive in, let's set the stage." |
| Topic restatement after a heading | Heading "Uptime" followed by "Uptime matters." |
| Significance claims | "This marks a pivotal moment for the industry." |
| Reader instruction | "As you can see", "It's worth noting that", "Keep in mind that" |
| Empty emphasis | "truly", "incredibly", "extremely", "absolutely essential" |
| Redundant pairs | "each and every", "first and foremost", "various different" |
| Meta about the piece | "In this article, we will explore" → delete, start exploring |
| Padded closers | "Only time will tell", "One thing is certain" |
| Twin conclusions | Say it once. Keep the stronger version. |

Keep hedges that carry real uncertainty ("we tested on one machine"), conditions, safety notes, and legal wording. Keep a short sentence if it lands.

## Checks before returning

- Read the first sentence. Does the article start there?
- Read the last paragraph. Is it new information or a next step? If it repeats, cut it.
- Count facts per 100 words. Fewer than one checkable detail per 100 words usually means padding.
- Every heading: can the reader find something under it? Rename or cut if not.
- Every "and" list: do all items differ? Cut filler members.
- Run the humanizer patterns on the result.
- Compare with the source material. Quotes, numbers, names, dates, and the conclusion must survive intact.

## Output

Return the finished article. State the word count only if the user set a limit. If the draft already works, return it unchanged and say so.
