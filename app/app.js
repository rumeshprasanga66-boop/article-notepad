'use strict';

/* ---------------------------------------------------------------- store */

const STORE_KEY = 'article-notepad.v1';

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function blankArticle() {
  return { id: uid(), title: '', body: '', updated: Date.now() };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.articles) && parsed.articles.length) {
        return parsed;
      }
    }
  } catch (err) {
    /* corrupt store: fall through to a fresh one */
  }
  const first = blankArticle();
  return { articles: [first], activeId: first.id };
}

let state = loadState();
const ignored = new Set();

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch (err) {
    toast('Could not save locally. Storage may be full.');
  }
}

function activeArticle() {
  return state.articles.find((a) => a.id === state.activeId) || state.articles[0];
}

/* ------------------------------------------------------------- elements */

const el = {
  shelfList: document.getElementById('shelfList'),
  newBtn: document.getElementById('newBtn'),
  importInput: document.getElementById('importInput'),
  title: document.getElementById('titleInput'),
  editor: document.getElementById('editor'),
  statWords: document.getElementById('statWords'),
  statRead: document.getElementById('statRead'),
  statPad: document.getElementById('statPad'),
  scoreNum: document.getElementById('scoreNum'),
  verdict: document.getElementById('verdict'),
  verdictLabel: document.getElementById('verdictLabel'),
  verdictNote: document.getElementById('verdictNote'),
  fillerCount: document.getElementById('fillerCount'),
  fillerFill: document.getElementById('fillerFill'),
  issues: document.getElementById('issues'),
  issueCount: document.getElementById('issueCount'),
  scanBtn: document.getElementById('scanBtn'),
  focusBtn: document.getElementById('focusBtn'),
  guideBtn: document.getElementById('guideBtn'),
  guideModal: document.getElementById('guideModal'),
  guideClose: document.getElementById('guideClose'),
  guidePatterns: document.getElementById('guidePatterns'),
  exportBtn: document.getElementById('exportBtn'),
  trimBtn: document.getElementById('trimBtn'),
  copyBtn: document.getElementById('copyBtn'),
  layout: document.getElementById('layout'),
  toast: document.getElementById('toast'),
};

/* ------------------------------------------------------------ scanning */

function scanAll(re, text) {
  const out = [];
  const rx = re.global ? re : new RegExp(re.source, re.flags + 'g');
  rx.lastIndex = 0;
  let m;
  let guard = 0;
  while ((m = rx.exec(text)) !== null && guard++ < 500) {
    if (m[0].length === 0) {
      rx.lastIndex += 1;
      continue;
    }
    out.push({ index: m.index, length: m[0].length, text: m[0] });
  }
  return out;
}

function scanMany(list, text) {
  const hits = [];
  for (const re of list) hits.push(...scanAll(re, text));
  return hits;
}

function sentencesOf(text) {
  const out = [];
  const rx = /[^.!?\n]+[.!?]*/g;
  let m;
  while ((m = rx.exec(text)) !== null) {
    const value = m[0];
    const lead = value.length - value.trimStart().length;
    const trimmed = value.trim();
    if (!trimmed) continue;
    out.push({ index: m.index + lead, length: trimmed.length, text: trimmed });
  }
  return out;
}

function firstWord(s) {
  const m = s.text.match(/[A-Za-z']+/);
  return m ? m[0].toLowerCase() : '';
}

const SECTIONS = {
  A: 'A. Staging instead of stating',
  B: 'B. Rhythm by rule',
  C: 'C. Inflation and borrowed authority',
  D: 'D. Formatting by rule',
  E: 'E. Leftovers from the chat and the draft',
  F: 'F. Writing for the wrong reader',
  P: 'Filler and hedges',
};

const PATTERNS = [
  {
    n: 1, section: 'A', name: 'Not X but Y', weight: 1,
    why: 'A denial followed by a correction stages the point instead of stating it.',
    fix: 'Keep the half that tells the reader something. Drop the half that invents a position nobody took.',
    find: (t) => scanMany([
      /\bnot (?:just|only|merely|simply)\b[\s\S]{0,90}?\b(?:but|it['’]s|it is)\b/gi,
      /\bless\s+[a-z-]+[^.!?\n]{0,25},\s*more\s+[a-z-]+/gi,
      /\brather than (?:simply|just)\b/gi,
      /\bno (?:guesswork|hacks|shortcuts),? no\b/gi,
    ], t),
    example: ['It\'s not just a faster build tool. It\'s a workflow upgrade that saves hours every week.',
      'The new build tool runs faster and saves hours every week.'],
  },
  {
    n: 2, section: 'A', name: 'One-line closers and dramatic fragments', weight: 1,
    why: 'A verdict that repeats the paragraph, or a run of tiny fragments with a punchline.',
    fix: 'Cut the verdict and stop on the fact. Fold counted repetitions back into the action.',
    find: (t) => scanMany([
      /\bthat['’]s the real (?:win|magic|power)\b/gi,
      /\blet that sink in\b/gi,
      /\bthat['’]s the power of\b[^.!?\n]{0,60}/gi,
      /\b(?:this|that) matters because\b/gi,
      /\b(?:at the end of the day|bottom line|in conclusion|all in all)\b/gi,
      /(?:^|\n)\s*(?:ultimately|overall)\s*,/gi,
    ], t),
    example: ['We cut cold starts in half. No hacks. No workarounds. That\'s the real win.',
      'We cut cold starts in half without adding workarounds.'],
  },
  {
    n: 3, section: 'A', name: 'Sayings that sound deep', weight: 1,
    why: 'A metaphor that makes an ordinary claim sound profound.',
    fix: 'Say what happened. Keep the metaphor only when it makes an unfamiliar idea easier to grasp.',
    find: (t) => scanMany([
      /\bat its core\b/gi,
      /\bwhat really matters\b/gi,
      /\bthe (?:deeper|real) (?:issue|meaning|problem)\b/gi,
      /\bthe currency of\b/gi,
      /\bthe architecture of\b/gi,
      /\bspeaks volumes\b/gi,
      /\bweaves? a (?:rich )?tapestry\b/gi,
    ], t),
    example: ['Trust is the currency of remote work. At its core, it\'s about keeping commitments across time zones.',
      'Remote teams depend on people keeping commitments across time zones.'],
  },
  {
    n: 4, section: 'A', name: 'Staged run-up before the point', weight: 1,
    why: 'An announcement of the next sentence instead of the sentence.',
    fix: 'Delete the run-up and start with the point. Name the thing a vague "the part" points to.',
    find: (t) => scanMany([
      /\bhere['’]s what you need to know\b/gi,
      /\bhere['’]s the thing\b/gi,
      /\blet['’]s (?:dive in|delve in|dive deeper|get started)\b/gi,
      /\b(?:i['’]m|we['’]re) (?:thrilled|excited|delighted|proud) to (?:announce|unveil|share|introduce)\b/gi,
      /\bbuckle up\b/gi,
      /\bthe part (?:nobody|no one) (?:tells|talks about)\b/gi,
      /\b(?:picture|imagine) this\b/gi,
      /\bin today['’]s\b[^.!?\n]{0,40}\b(?:world|landscape|era|age)\b/gi,
      /\bwe['’]ve all been there\b/gi,
    ], t),
    example: ['Here\'s what you need to know. The migration has to finish before Friday.',
      'The migration has to finish before Friday.'],
  },
  {
    n: 5, section: 'A', name: 'Arguing with no one', weight: 1,
    why: 'An objection or discarded alternative that nobody raised.',
    fix: 'Keep a tradeoff the reader actually faces. Otherwise state your position and move on.',
    find: (t) => scanMany([
      /\bi['’]m not saying\b/gi,
      /\bdon['’]t get me wrong\b/gi,
      /\bsome (?:might|may|would) (?:say|argue|claim)\b/gi,
      /\b(?:it could be|one could|you could) (?:argue|say)\b/gi,
      /\ba tempting approach\b/gi,
      /\bto be clear,? i['’]m not\b/gi,
    ], t),
    example: ['I\'m not saying we should skip testing, but we need to ship the fix today.',
      'We need to ship the fix today.'],
  },
  {
    n: 6, section: 'B', name: 'Forced triads', weight: 1,
    why: 'Three items listed to sound complete, where one or two would do.',
    fix: 'Keep the items that differ. Cut the member that only makes the list look balanced.',
    find: (t) => scanAll(
      /\b\w+(?:tion|sion|ity|ness|ance|ence|ment|ism|ship)\b,?\s+\w+(?:tion|sion|ity|ness|ance|ence|ment|ism|ship)\b,?\s+and\s+\w+(?:tion|sion|ity|ness|ance|ence|ment|ism|ship)\b/gi,
      t,
    ),
    example: ['The workshop offers connection, collaboration, and peer feedback on drafts.',
      'You read each other\'s drafts and give feedback.'],
  },
  {
    n: 7, section: 'B', name: 'Repeated sentence openings', weight: 0.7,
    why: 'Consecutive sentences start the same way and read like a list of moves.',
    fix: 'Combine them or open with the action. Keep a deliberate rhythm such as "She came. She saw."',
    find: (t) => {
      const hits = [];
      let run = [];
      const flush = () => {
        if (run.length >= 3) {
          for (const s of run.slice(1, 4)) {
            hits.push({ index: s.index, length: s.length, text: s.text });
          }
        }
        run = [];
      };
      for (const s of sentencesOf(t)) {
        const w = firstWord(s);
        if (!w) continue;
        if (run.length && firstWord(run[run.length - 1]) !== w) flush();
        run.push(s);
      }
      flush();
      return hits;
    },
    example: ['We checked the logs. We checked the config. We restarted the worker.',
      'We checked the logs and config, then restarted the worker.'],
  },
  {
    n: 8, section: 'B', name: 'Dashes as the universal connector', weight: 0.5,
    why: 'Dashes repeatedly join clauses where words or a comma would show the relationship.',
    fix: 'Use words or punctuation that name the connection. Leave dashes in code, ranges, and quotations.',
    find: (t) => {
      const hits = scanAll(/[—–]|\s--\s/g, t);
      const words = countWords(t);
      const limit = Math.max(1, Math.floor(words / 120));
      return hits.length > limit ? hits : [];
    },
    example: ['The rollout — delayed twice already — starts Monday — assuming QA signs off.',
      'The rollout, already delayed twice, starts Monday if QA signs off.'],
  },
  {
    n: 9, section: 'B', name: 'Stacked qualifiers', weight: 0.5,
    why: 'Redundant hedges weaken a claim that the writer can usually state plainly.',
    fix: 'Collapse them and keep the real degree of uncertainty. Keep safety and legal conditions.',
    find: (t) => scanMany([
      /\b(?:could|might|may|would)\s+(?:potentially|possibly|arguably|conceivably)\b/gi,
      /\bvery (?:unique|essential|crucial|important)\b/gi,
      /\babsolutely (?:essential|crucial|vital|necessary)\b/gi,
      /\bcompletely (?:eliminate|destroy|remove)\b/gi,
      /\bbasically\s+(?:the same|identical)\b/gi,
    ], t),
    example: ['It could potentially cost more if we go over 50 seats.',
      'Going over 50 seats could cost more.'],
  },
  {
    n: 10, section: 'B', name: 'Hyphenated pairs everywhere', weight: 0.4,
    why: 'Compound adjectives pile up and the prose starts to look templated.',
    fix: 'Follow the style guide. Predicative forms ("the process is well documented") usually lose the hyphen.',
    find: (t) => {
      const hits = scanAll(/\b(?:well|highly|fast|low|real|self|long|short|easy|user|data|state|cutting|world|game|next|open|top|deep|mission|future|client|results|value|quality|industry)-(?:[a-z]+-)*[a-z]+\b/gi, t);
      return hits.length > 3 ? hits : [];
    },
    example: ['The process is well-documented.', 'The process is well documented.'],
  },
  {
    n: 11, section: 'B', name: 'Passive voice and missing subjects', weight: 0.4,
    why: 'The reader cannot tell who did the thing or who is responsible.',
    fix: 'Name the actor when responsibility matters. Keep the passive when the actor is unknown or irrelevant.',
    find: (t) => scanMany([
      /\b(?:was|were|is|are|been|being|be)\s+(?:\w+ly\s+)?\w+(?:ed|en)\s+by\b/gi,
      /\bmistakes were made\b/gi,
      /\bit (?:was|has been) decided\b/gi,
    ], t),
    example: ['Your application was rejected by the board. A new application may be submitted in May.',
      'The board turned down your application. You can apply again in May.'],
  },
  {
    n: 12, section: 'C', name: 'Overused AI words', weight: 0.8,
    why: 'Stock words that carry a judgment instead of a detail.',
    fix: 'Replace empty praise with detail. A precise term or a word the writer likes can stay.',
    find: (t) => scanAll(/\b(?:additionally|crucial|delve|enduring|intricate|landscape|meaningful|pivotal|quietly|robust|showcase|showcasing|tapestry|testament|underscore|underscores|underscoring|leverage|leveraging|seamless|seamlessly|vibrant|utilize|utilizing|foster|fostering|myriad|plethora|elevate|empower|embark|holistic|synergy|meticulous|multifaceted|realm|paradigm|furthermore|moreover|notably|comprehensive|cutting-edge|game-changer)\b/gi, t),
    example: ['Let\'s delve into the intricate pricing landscape. Plans start at $9 per seat.',
      'Plans start at $9 per seat.'],
  },
  {
    n: 13, section: 'C', name: 'Inflated significance', weight: 1,
    why: 'An ordinary change described as a milestone or a turning point.',
    fix: 'State what changed. Cut predictions of success and stock lines about challenges and prospects.',
    find: (t) => scanMany([
      /\b(?:pivotal|watershed|defining) (?:moment|chapter|shift)\b/gi,
      /\bmarks? a (?:major|significant|pivotal|new) (?:milestone|moment|chapter)\b/gi,
      /\b(?:stands? as|serves? as) a testament to\b/gi,
      /\btestament to\b/gi,
      /\bleaves? an indelible mark\b/gi,
      /\brich (?:history|tapestry|tradition)\b/gi,
      /\bplays? a (?:vital|crucial|key|pivotal) role\b/gi,
      /\bhighlights? the importance of\b/gi,
      /\bonly time will tell\b/gi,
      /\bone thing is certain\b/gi,
    ], t),
    example: ['Opening our Chicago office marks a pivotal moment for our Midwest customers.',
      'We opened an office in Chicago for our Midwest customers.'],
  },
  {
    n: 14, section: 'C', name: 'Vague connection or association', weight: 0.8,
    why: 'The relationship behind "associated with" is hidden, often because it is the point.',
    fix: 'Name the relationship if you know it. Keep the general wording if that is all you know.',
    find: (t) => scanMany([
      /\b(?:associated|connected|linked) (?:with|to)\b/gi,
      /\bin connection with\b/gi,
      /\bhas ties to\b/gi,
    ], t),
    example: ['He was associated with Acme Corp, which he co-founded in 2021.',
      'He co-founded Acme Corp in 2021.'],
  },
  {
    n: 15, section: 'C', name: 'Shallow -ing phrases', weight: 1,
    why: 'A trailing interpretation that the fact may not support.',
    fix: 'Cut the interpretation or make it a claim you can defend. Keep an actual consequence.',
    find: (t) => scanAll(/,\s+(?:highlighting|underscoring|reflecting|showcasing|symbolizing|emphasizing|demonstrating|illustrating|cementing|solidifying|fostering|ensuring)\b[^.!?\n]{0,90}/gi, t),
    example: ['Revenue grew 18% in Q3, underscoring strong execution and reflecting growing demand.',
      'Revenue grew 18% in Q3.'],
  },
  {
    n: 16, section: 'C', name: 'Sales language', weight: 0.9,
    why: 'Praise stands where a description of what the reader gets should be.',
    fix: 'Say what is there. Keep an offer, a price, and a call to action that serve the writer.',
    find: (t) => scanAll(/\b(?:nestled in the heart of|breathtaking|unmatched|unrivaled|unparalleled|must-visit|world-class|state-of-the-art|best-in-class|revolutionary|revolutionize|revolutionizing|immersive|transform your|elevate your|unlock the (?:power|potential) of|take (?:your|it) to the next level|embark on (?:a|your) journey|indulge in|a feast for the senses|hidden gem)\b/gi, t),
    example: ['Nestled in the heart of downtown, our boutique hotel offers breathtaking skyline views and an unmatched guest experience.',
      'The hotel is downtown and has skyline views.'],
  },
  {
    n: 17, section: 'C', name: 'Borrowed authority', weight: 1,
    why: 'A prestige appeal stands in for a source and what it said.',
    fix: 'Name the source and the finding, or remove the appeal and keep your own evidence.',
    find: (t) => scanMany([
      /\b(?:industry )?experts (?:say|agree|believe|note)\b/gi,
      /\bstudies (?:show|suggest|reveal)\b/gi,
      /\bresearch (?:shows|suggests|reveals)\b/gi,
      /\bit is widely (?:believed|known|accepted)\b/gi,
      /\bmany (?:believe|argue|experts)\b/gi,
      /\bobservers (?:note|say)\b/gi,
      /\bscientists say\b/gi,
      /\baccording to (?:experts|industry)\b/gi,
    ], t),
    example: ['Industry experts say long forms hurt conversion. In our test, 7 of 10 users dropped off at step three.',
      'In our test, 7 of 10 users dropped off at step three of the form.'],
  },
  {
    n: 18, section: 'C', name: 'Avoiding is, are, and has', weight: 0.7,
    why: 'A padded verb where "is" or "has" would say the same thing.',
    fix: 'Use the simple verb. Keep verbs that carry a temporary role or an action.',
    find: (t) => scanMany([
      /\bserves? as\b/gi,
      /\bstands? as\b/gi,
      /\bboasts?\b/gi,
      /\bfeatures? (?:a|an|the)?\s*(?:wide|rich|comprehensive|robust|unique|full)\b/gi,
      /\brepresents? a\b/gi,
      /\bis (?:designed|intended) to (?:serve|act|provide)\b/gi,
    ], t),
    example: ['The CLI serves as the main interface and features built-in retries.',
      'The CLI is the main interface and has built-in retries.'],
  },
  {
    n: 19, section: 'D', name: 'Bold as decoration', weight: 0.5,
    why: 'Emphasis on every noun stops carrying information.',
    fix: 'Remove emphasis that only repeats the words. Keep warnings and labels a reader needs to compare.',
    find: (t) => {
      const hits = scanAll(/\*\*[^*\n]{1,60}\*\*/g, t);
      return hits.length > 2 ? hits : [];
    },
    example: ['Your **link** expires in **24 hours**, and the **host** can send a new one.',
      'Your link expires in 24 hours, and the host can send a new one.'],
  },
  {
    n: 20, section: 'D', name: 'Decorative headings', weight: 0.4,
    why: 'Emoji and title case decoration where a plain heading would help the reader find things.',
    fix: 'Use sentence case and a heading that names what is underneath. Keep symbols that carry status.',
    find: (t) => {
      const hits = [];
      const rx = /(^|\n)(#{1,6}[^\n]*)/g;
      let m;
      while ((m = rx.exec(t)) !== null) {
        const line = m[2];
        const index = m.index + m[1].length;
        if (/\p{Extended_Pictographic}/u.test(line)) {
          hits.push({ index, length: line.length, text: line });
        } else if (line.replace(/^#+\s*/, '').split(/\s+/).filter((w) => w.length > 3 && /^[A-Z]/.test(w)).length >= 3) {
          hits.push({ index, length: line.length, text: line });
        }
      }
      return hits;
    },
    example: ['## 🚀 Our Exciting Editor Launch Timeline', '## Editor launch schedule'],
  },
  {
    n: 21, section: 'D', name: 'Curly quotation marks', weight: 0.2,
    why: 'Editors change quote marks automatically, so they can signal where text came from.',
    fix: 'Match the format you are publishing in. Copy existing quotations exactly.',
    find: (t) => scanAll(/[“”‘’]/g, t),
    example: ['Click “Save”, then "Close".', 'Click "Save", then "Close".'],
  },
  {
    n: 22, section: 'E', name: 'Chatbot residue', weight: 1,
    why: 'Greetings, flattery, and offers left over from a chat, inside standalone writing.',
    fix: 'Delete them. Keep a genuine request in correspondence.',
    find: (t) => scanAll(/\b(?:great|excellent|good) question\b|\byou['’]re absolutely right\b|\b(?:i )?hope this helps\b|\bhappy to help\b|\bi['’]d be happy to\b|\blet me know if you['’]d like\b|\bwould you like me to\b|\bfeel free to (?:ask|reach out)\b|\bas an ai\b|\bi['’]m just an ai\b|\bhere['’]s a summary\b/gi, t),
    example: ['Great question! I\'d be happy to help. The Q3 metrics are finalized and ready for review. Let me know if you\'d like me to dive deeper!',
      'The Q3 metrics are finalized and ready for review.'],
  },
  {
    n: 23, section: 'E', name: 'Knowledge-limit disclaimers and guesses', weight: 0.8,
    why: 'Commentary about the model\'s training or search, in writing about a subject.',
    fix: 'Keep an as-of date or a gap in the record when it matters. Otherwise cut the sentence.',
    find: (t) => scanAll(/\bas of my (?:last )?(?:knowledge|training)\b|\bmy (?:knowledge|training) (?:cutoff|data)\b|\bi (?:don['’]t|do not) have access to\b|\bbased on the information (?:available|provided)\b|\bnot (?:publicly )?(?:available|known),? suggesting\b|\bsuggesting (?:that )?(?:he|she|they) (?:prefers?|wants?|values?)\b/gi, t),
    example: ['Little is known about her early career, suggesting she prefers to keep a low profile.',
      'Public sources don\'t cover her early career.'],
  },
  {
    n: 24, section: 'E', name: 'A heading repeated in the first sentence', weight: 0.7,
    why: 'The opening sentence restates the heading and adds nothing.',
    fix: 'Start with the detail the heading cannot carry.',
    find: (t) => {
      const hits = [];
      const lines = t.split('\n');
      let lineStart = 0;
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const heading = line.match(/^#{1,6}\s+(.+)$/);
        if (heading) {
          const words = heading[1].toLowerCase().match(/[a-z]{4,}/g) || [];
          let j = i + 1;
          let nextStart = lineStart + line.length + 1;
          while (j < lines.length && !lines[j].trim()) {
            nextStart += lines[j].length + 1;
            j++;
          }
          if (j < lines.length && words.length) {
            const raw = lines[j];
            const lead = raw.length - raw.trimStart().length;
            const first = raw.trim().split(/(?<=[.!?])\s/)[0] || raw.trim();
            const lower = first.toLowerCase();
            const overlap = words.filter((w) => lower.includes(w)).length;
            if (overlap >= Math.max(1, Math.ceil(words.length * 0.6)) && first.split(/\s+/).length < 40) {
              hits.push({ index: nextStart + lead, length: first.length, text: first });
            }
          }
        }
        lineStart += line.length + 1;
      }
      return hits;
    },
    example: ['## Uptime\n\nUptime matters. We guarantee 99.9% uptime per 30-day month.',
      '## Uptime\n\nWe guarantee 99.9% uptime per 30-day month (about 43 minutes of downtime).'],
  },
  {
    n: 25, section: 'E', name: 'Writing about the document instead of its subject', weight: 0.5,
    why: 'Narration about drafting, sourcing, or layout that the reader does not need.',
    fix: 'Cut it. Keep provenance and methods the reader needs to reproduce the result.',
    find: (t) => scanAll(/\bthe (?:table|figure|list|chart|graph) (?:below|above)\b|\bthe following (?:table|list|chart)\b|\bthis (?:article|post|guide|piece) (?:will|explores|covers|examines)\b|\bbelow,? you['’]ll find\b|\bas (?:mentioned|noted) (?:above|earlier)\b|\bin this (?:post|article),? we\b|\bwas added to replace\b|\bcompiled from\b/gi, t),
    example: ['The table below compares seasonal fares. July tickets cost twice as much as May tickets.',
      'July tickets cost twice as much as May tickets.'],
  },
  {
    n: 26, section: 'F', name: 'Re-explaining what the reader knows', weight: 0.7,
    why: 'Background the reader supplied pushes the answer down the page.',
    fix: 'Lead with the answer. Keep the evidence they asked for and the next step.',
    find: (t) => scanAll(/\bas you know\b|\bas we (?:discussed|agreed)\b|\bneedless to say\b|\bas (?:i|we) mentioned (?:earlier|before)\b|\bper our (?:conversation|previous)\b|\byou may (?:already )?(?:recall|remember)\b/gi, t),
    example: ['As you know, we need 99% of requests under 400 ms before launch. Across 41,228 requests, 99.4% finished under 400 ms, so we can ship today.',
      'We can ship today: 99.4% of 41,228 requests finished under 400 ms.'],
  },
];

/* Filler, hedges, and padding phrases. `to` is the replacement used by Trim. */
const FILLER = [
  { re: /\bin order to\b/gi, to: 'to' },
  { re: /\bdue to the fact that\b/gi, to: 'because' },
  { re: /\bat this point in time\b/gi, to: 'now' },
  { re: /\bin the event that\b/gi, to: 'if' },
  { re: /\bprior to\b/gi, to: 'before' },
  { re: /\bsubsequent to\b/gi, to: 'after' },
  { re: /\bwith regard to\b/gi, to: 'about' },
  { re: /\bin terms of\b/gi, to: 'for' },
  { re: /\ba (?:large|significant) number of\b/gi, to: 'many' },
  { re: /\bit is important to note that\b/gi, to: '' },
  { re: /\bit should be noted that\b/gi, to: '' },
  { re: /\bneedless to say,?\s*\b/gi, to: '' },
  { re: /\bas a matter of fact,?\s*\b/gi, to: '' },
  { re: /\bfor all intents and purposes,?\s*\b/gi, to: '' },
  { re: /\bwhen it comes to\b/gi, to: 'for' },
  { re: /\bthe fact that\b/gi, to: 'that' },
  { re: /\beach and every\b/gi, to: 'every' },
  { re: /\bfirst and foremost\b/gi, to: 'first' },
  { re: /\bvarious different\b/gi, to: 'various' },
  { re: /\bvery\b\s*/gi, to: '' },
  { re: /\breally\b\s*/gi, to: '' },
  { re: /\bquite\b\s*/gi, to: '' },
  { re: /\bbasically\b,?\s*/gi, to: '' },
  { re: /\bactually\b,?\s*/gi, to: '' },
  { re: /\bliterally\b\s*/gi, to: '' },
  { re: /\bsimply\b\s*/gi, to: '' },
  { re: /\btruly\b\s*/gi, to: '' },
  { re: /\bextremely\b\s*/gi, to: '' },
  { re: /\bincredibly\b\s*/gi, to: '' },
];

function countWords(text) {
  const m = text.trim().match(/[\p{L}\p{N}'’–-]+/gu);
  return m ? m.length : 0;
}

function capSentences(text) {
  return text
    .replace(/(^|[.!?]\s+|\n)([a-z])/g, (all, lead, ch) => lead + ch.toUpperCase())
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+([,.;:!?])/g, '$1')
    .replace(/,\s*,/g, ',');
}

function analyze(text) {
  const words = countWords(text);
  const issues = [];

  for (const pattern of PATTERNS) {
    let hits = [];
    try {
      hits = pattern.find(text) || [];
    } catch (err) {
      hits = [];
    }
    if (!hits.length) continue;
    const seen = new Set();
    hits = hits.filter((h) => {
      const key = h.index + ':' + h.length;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).sort((a, b) => a.index - b.index);
    issues.push({ pattern, hits });
  }

  const fillerHits = [];
  for (const entry of FILLER) {
    fillerHits.push(...scanAll(entry.re, text));
  }
  if (fillerHits.length) {
    fillerHits.sort((a, b) => a.index - b.index);
    issues.push({
      pattern: {
        n: 0, section: 'P', name: 'Filler and hedges', weight: 0.6,
        why: 'Words that take space without adding a fact, a reason, or a next step.',
        fix: 'Delete the filler. Keep a hedge only when it carries real uncertainty.',
      },
      hits: fillerHits,
    });
  }

  let weighted = 0;
  for (const issue of issues) {
    weighted += issue.pattern.weight * Math.min(issue.hits.length, 4);
  }
  const density = words ? weighted / (words / 100) : 0;
  const fillerPct = words ? (fillerHits.length / words) * 100 : 0;

  let score = 100 - 20 * Math.sqrt(density) - Math.max(0, fillerPct - 1) * 5;
  score = Math.max(0, Math.min(100, Math.round(score)));

  return { words, issues, fillerHits, fillerPct, density, score };
}

function verdictFor(analysis, hasText) {
  if (!hasText) {
    return { tone: '', label: 'No draft yet', note: 'Write or paste an article, then press Check.' };
  }
  const d = analysis.density;
  let tone = 'good';
  let label = 'Reads human';
  if (d >= 0.8) { tone = 'warn'; label = 'Some AI habits'; }
  if (d >= 2) { tone = 'bad'; label = 'Chatbot-ish'; }
  if (d >= 4) { tone = 'bad'; label = 'Heavy AI tells'; }

  const findings = analysis.issues.reduce((a, i) => a + i.hits.length, 0);
  const note = `${findings} finding${findings === 1 ? '' : 's'} across ${analysis.words} words. Filler at ${analysis.fillerPct.toFixed(1)}%.`;
  return { tone, label, note };
}

/* -------------------------------------------------------------- render */

function renderStats(analysis) {
  el.statWords.textContent = analysis.words;
  el.statRead.textContent = analysis.words ? Math.max(1, Math.round(analysis.words / 230)) : 0;
  el.statPad.textContent = analysis.fillerPct.toFixed(1);
}

function renderVerdict(analysis, hasText) {
  const v = verdictFor(analysis, hasText);
  el.verdict.className = 'verdict ' + v.tone;
  el.scoreNum.textContent = hasText ? analysis.score : '—';
  el.verdictLabel.textContent = v.label;
  el.verdictNote.textContent = v.note;

  el.fillerCount.textContent = `${analysis.fillerHits.length} hit${analysis.fillerHits.length === 1 ? '' : 's'}`;
  const pct = Math.min(100, analysis.fillerPct * 10);
  el.fillerFill.style.width = pct + '%';
  el.fillerFill.style.background = analysis.fillerPct < 1 ? 'var(--good)'
    : analysis.fillerPct < 3 ? 'var(--warn)' : 'var(--bad)';
}

function snippet(hit, pad = 34) {
  const text = el.editor.value;
  const start = Math.max(0, hit.index - pad);
  const end = Math.min(text.length, hit.index + hit.length + pad);
  let out = text.slice(start, end).replace(/\s+/g, ' ');
  if (start > 0) out = '…' + out;
  if (end < text.length) out += '…';
  return out;
}

function renderIssues(analysis, artId) {
  const box = el.issues;
  box.textContent = '';
  const total = analysis.issues.reduce((a, i) => a + i.hits.length, 0);
  el.issueCount.textContent = total;

  if (!analysis.words) {
    const p = document.createElement('p');
    p.className = 'empty';
    p.textContent = 'Findings appear here: padding, staged openers, stock AI words, borrowed authority, chatbot leftovers.';
    box.append(p);
    return;
  }

  const visible = analysis.issues
    .map((issue) => ({
      pattern: issue.pattern,
      hits: issue.hits
        .map((hit, i) => ({ ...hit, key: `${artId}:${issue.pattern.n}:${hit.index}:${i}` }))
        .filter((hit) => !ignored.has(hit.key)),
    }))
    .filter((issue) => issue.hits.length);

  if (!visible.length) {
    const p = document.createElement('p');
    p.className = 'empty';
    p.textContent = 'Nothing flagged. Check that every sentence still carries a fact or a next step.';
    box.append(p);
    return;
  }

  let currentSection = '';
  for (const issue of visible) {
    if (issue.pattern.section !== currentSection) {
      currentSection = issue.pattern.section;
      const head = document.createElement('h3');
      head.className = 'section-label';
      head.textContent = SECTIONS[currentSection] || '';
      box.append(head);
    }

    const card = document.createElement('div');
    card.className = 'issue ' + (issue.pattern.weight >= 0.8 ? 'strong' : 'weak');

    const top = document.createElement('div');
    top.className = 'issue-top';
    const num = document.createElement('span');
    num.className = 'num';
    num.textContent = issue.pattern.n ? `§${issue.pattern.n}` : '§F';
    const name = document.createElement('span');
    name.textContent = issue.pattern.name;
    const count = document.createElement('span');
    count.className = 'count';
    count.textContent = issue.hits.length > 1 ? `${issue.hits.length}×` : '';
    top.append(num, name, count);

    const hitEl = document.createElement('p');
    hitEl.className = 'issue-hit';
    hitEl.textContent = snippet(issue.hits[0]);
    hitEl.title = 'Jump to this passage';

    const why = document.createElement('p');
    why.className = 'issue-why';
    why.textContent = issue.pattern.why;

    const fix = document.createElement('p');
    fix.className = 'issue-fix';
    const strong = document.createElement('b');
    strong.textContent = 'Fix: ';
    fix.append(strong, document.createTextNode(issue.pattern.fix));

    const actions = document.createElement('div');
    actions.className = 'issue-actions';
    const jump = document.createElement('button');
    jump.className = 'link-btn';
    jump.textContent = `Jump to ${issue.hits.length > 1 ? 'first match' : 'match'}`;
    const ignore = document.createElement('button');
    ignore.className = 'link-btn muted';
    ignore.textContent = 'Ignore';
    actions.append(jump, ignore);

    const jumpTo = (hit) => {
      el.editor.focus();
      el.editor.setSelectionRange(hit.index, hit.index + hit.length);
      const lineHeight = parseFloat(getComputedStyle(el.editor).lineHeight) || 30;
      const lines = el.editor.value.slice(0, hit.index).split('\n').length;
      el.editor.scrollTop = Math.max(0, (lines - 3) * lineHeight);
    };

    hitEl.addEventListener('click', () => jumpTo(issue.hits[0]));
    jump.addEventListener('click', () => jumpTo(issue.hits[0]));
    ignore.addEventListener('click', () => {
      issue.hits.forEach((hit) => ignored.add(hit.key));
      refresh();
    });

    card.append(top, hitEl, why, fix, actions);
    box.append(card);
  }
}

function renderShelf() {
  el.shelfList.textContent = '';
  const sorted = [...state.articles].sort((a, b) => b.updated - a.updated);
  for (const article of sorted) {
    const li = document.createElement('li');
    li.className = 'shelf-item' + (article.id === state.activeId ? ' active' : '');
    li.tabIndex = 0;

    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = article.title.trim() || article.body.trim().split('\n')[0].slice(0, 60) || 'Untitled';

    const del = document.createElement('button');
    del.className = 'del';
    del.textContent = '×';
    del.title = 'Delete article';

    li.addEventListener('click', (ev) => {
      if (ev.target === del) return;
      switchTo(article.id);
    });
    li.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') switchTo(article.id);
    });
    del.addEventListener('click', () => removeArticle(article.id));

    li.append(name, del);
    el.shelfList.append(li);
  }
}

/* --------------------------------------------------------------- editor */

let saveTimer = 0;
let scanTimer = 0;

function refresh() {
  const article = activeArticle();
  const analysis = analyze(article.body);
  renderStats(analysis);
  renderVerdict(analysis, article.body.trim().length > 0);
  renderIssues(analysis, article.id);
}

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    const article = activeArticle();
    article.updated = Date.now();
    save();
    renderShelf();
  }, 300);
}

function scheduleScan() {
  clearTimeout(scanTimer);
  scanTimer = window.setTimeout(refresh, 400);
}

function loadArticleIntoEditor() {
  const article = activeArticle();
  el.title.value = article.title;
  el.editor.value = article.body;
  el.editor.scrollTop = 0;
  refresh();
}

function switchTo(id) {
  state.activeId = id;
  save();
  loadArticleIntoEditor();
  renderShelf();
}

function addArticle(article) {
  const art = article || blankArticle();
  state.articles.push(art);
  state.activeId = art.id;
  save();
  loadArticleIntoEditor();
  renderShelf();
  el.title.focus();
}

function removeArticle(id) {
  if (state.articles.length === 1) {
    state.articles = [blankArticle()];
    state.activeId = state.articles[0].id;
  } else {
    state.articles = state.articles.filter((a) => a.id !== id);
    if (state.activeId === id) state.activeId = state.articles[0].id;
  }
  save();
  loadArticleIntoEditor();
  renderShelf();
}

/* ---------------------------------------------------------------- tools */

function toast(message) {
  el.toast.textContent = message;
  el.toast.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = window.setTimeout(() => { el.toast.hidden = true; }, 2600);
}

function applyText(next) {
  el.editor.focus();
  el.editor.setSelectionRange(0, el.editor.value.length);
  let ok = false;
  try {
    ok = document.execCommand('insertText', false, next);
  } catch (err) {
    ok = false;
  }
  if (!ok) el.editor.value = next;
  const article = activeArticle();
  article.body = el.editor.value;
  article.updated = Date.now();
  save();
  renderShelf();
  refresh();
}

function trimFiller() {
  const before = el.editor.value;
  if (!before.trim()) {
    toast('Nothing to trim.');
    return;
  }
  let removed = 0;
  let next = before;
  for (const entry of FILLER) {
    next = next.replace(entry.re, (match) => {
      removed += 1;
      return entry.to;
    });
  }
  next = capSentences(next).replace(/ +\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim() + (before.endsWith('\n') ? '\n' : '');
  if (next === before) {
    toast('No listed filler found.');
    return;
  }
  applyText(next);
  toast(`Removed ${removed} filler hit${removed === 1 ? '' : 's'}. Ctrl/Cmd+Z to undo.`);
}

function exportArticle() {
  const article = activeArticle();
  const name = (article.title.trim() || 'article').replace(/[^\w\d -]+/g, '').trim().replace(/\s+/g, '-').toLowerCase();
  const body = `${article.title.trim() ? `# ${article.title.trim()}\n\n` : ''}${article.body}`;
  const blob = new Blob([body], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name || 'article'}.md`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Exported as Markdown.');
}

async function copyArticle() {
  const text = el.editor.value;
  if (!text.trim()) {
    toast('Nothing to copy.');
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    toast('Copied.');
  } catch (err) {
    el.editor.select();
    document.execCommand('copy');
    toast('Copied.');
  }
}

function buildGuide() {
  for (const [key, title] of Object.entries(SECTIONS)) {
    if (key === 'P') continue;
    const patterns = PATTERNS.filter((p) => p.section === key);
    if (!patterns.length) continue;
    const sectionHead = document.createElement('h3');
    sectionHead.style.marginTop = '20px';
    sectionHead.textContent = title;
    el.guidePatterns.append(sectionHead);

    for (const pattern of patterns) {
      const wrap = document.createElement('div');
      wrap.className = 'guide-pattern';

      const h4 = document.createElement('h4');
      h4.textContent = `§${pattern.n} ${pattern.name}`;
      const tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = pattern.weight >= 0.8 ? 'common tell' : 'check nearby';
      h4.append(tag);

      const pair = document.createElement('div');
      pair.className = 'guide-pair';
      const before = document.createElement('p');
      before.className = 'before';
      before.textContent = pattern.example[0];
      const after = document.createElement('p');
      after.className = 'after';
      after.textContent = pattern.example[1];
      pair.append(before, after);

      wrap.append(h4, pair);
      el.guidePatterns.append(wrap);
    }
  }
}

/* --------------------------------------------------------------- events */

el.editor.addEventListener('input', () => {
  activeArticle().body = el.editor.value;
  scheduleSave();
  scheduleScan();
});

el.title.addEventListener('input', () => {
  activeArticle().title = el.title.value;
  scheduleSave();
  renderShelf();
});

el.newBtn.addEventListener('click', () => addArticle());
el.scanBtn.addEventListener('click', () => {
  refresh();
  toast('Checked.');
});
el.trimBtn.addEventListener('click', trimFiller);
el.copyBtn.addEventListener('click', copyArticle);
el.exportBtn.addEventListener('click', exportArticle);
el.focusBtn.addEventListener('click', () => {
  el.layout.classList.toggle('focus');
  el.focusBtn.classList.toggle('primary', el.layout.classList.contains('focus'));
});
el.guideBtn.addEventListener('click', () => { el.guideModal.hidden = false; });
el.guideClose.addEventListener('click', () => { el.guideModal.hidden = true; });
el.guideModal.addEventListener('click', (ev) => {
  if (ev.target === el.guideModal) el.guideModal.hidden = true;
});

el.importInput.addEventListener('change', async () => {
  const file = el.importInput.files && el.importInput.files[0];
  if (!file) return;
  const text = await file.text();
  const match = text.match(/^\s*#\s*(.+)\n/);
  const title = match ? match[1].trim() : file.name.replace(/\.(md|markdown|txt)$/i, '');
  const body = match ? text.slice(match[0].length).replace(/^\n+/, '') : text;
  addArticle({ id: uid(), title, body, updated: Date.now() });
  el.importInput.value = '';
  toast('Draft imported.');
});

document.addEventListener('keydown', (ev) => {
  const mod = ev.metaKey || ev.ctrlKey;
  if (mod && ev.key === 'Enter') {
    ev.preventDefault();
    refresh();
    toast('Checked.');
  }
  if (mod && ev.key.toLowerCase() === 's') {
    ev.preventDefault();
    exportArticle();
  }
  if (ev.key === 'Escape' && !el.guideModal.hidden) {
    el.guideModal.hidden = true;
  }
});

/* ---------------------------------------------------------------- views */

const toolsView = document.getElementById('toolsView');
const viewTabs = Array.from(document.querySelectorAll('.view-tab'));

function setView(view) {
  for (const tab of viewTabs) {
    const on = tab.dataset.view === view;
    tab.classList.toggle('active', on);
    tab.setAttribute('aria-selected', String(on));
  }
  el.layout.hidden = view !== 'write';
  toolsView.hidden = view !== 'tools';
  if (view === 'tools' && window.WT && window.WT.init) window.WT.init();
}

for (const tab of viewTabs) {
  tab.addEventListener('click', () => setView(tab.dataset.view));
}

window.notepad = {
  draft: () => el.editor.value,
  toast,
};

/* ----------------------------------------------------------------- boot */

buildGuide();
loadArticleIntoEditor();
renderShelf();
