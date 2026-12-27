'use strict';

/* Generators. Templates and extraction only. No invented metrics, quotes, or facts. */

(function (WT) {
  const { esc, words, wordCount, splitSentences, paragraphsOf, tidy } = WT;

  const STOP = new Set(("a an the and or but if then than that this these those of in on at to for from with without by as is are was were be been being it its their there here he she they we you i not no do does did have has had will would can could should may might must about into over under more most other some such only own same so very just also it's we're they're you're that's there's don't doesn't isn't aren't wasn't weren't can't won't i'm i've").split(' '));

  function keyTerms(text, limit) {
    const freq = new Map();
    for (const w of words(text)) {
      const k = w.toLowerCase();
      if (k.length < 4 || STOP.has(k)) continue;
      freq.set(k, (freq.get(k) || 0) + 1);
    }
    return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit || 8).map(([w]) => w);
  }

  function rankSentences(text) {
    const freq = new Map();
    for (const w of words(text)) {
      const k = w.toLowerCase();
      if (k.length < 4 || STOP.has(k)) continue;
      freq.set(k, (freq.get(k) || 0) + 1);
    }
    return splitSentences(text).map((s, i) => {
      let score = 0;
      for (const w of words(s)) {
        const k = w.toLowerCase();
        if (freq.has(k)) score += freq.get(k);
      }
      const len = wordCount(s);
      score = score / Math.max(6, len);
      if (i === 0) score *= 1.35;
      if (len < 6) score *= 0.4;
      if (/^(?:and|but|so|which|that)\b/i.test(s)) score *= 0.6;
      return { s, i, score, len };
    }).sort((a, b) => b.score - a.score);
  }

  function trimSentence(s, max) {
    const w = words(s);
    if (w.length <= max) return s;
    return w.slice(0, max).join(' ') + '…';
  }

  function summarize(text, format) {
    const ranked = rankSentences(text);
    if (!ranked.length) return '<p class="wt-muted">Paste some text to summarize.</p>';
    const byOrder = (list) => list.slice().sort((a, b) => a.i - b.i);
    const take = (n) => byOrder(ranked.slice(0, n));
    const bullets = (list, max) => '<ul>' + list.map((x) => `<li>${esc(trimSentence(x.s, max || 26))}</li>`).join('') + '</ul>';

    if (format === 'one') {
      return `<p>${esc(trimSentence(ranked[0].s, 32))}</p>`;
    }
    if (format === 'three') {
      return bullets(take(3));
    }
    if (format === 'tldr') {
      return `<p><b>TL;DR:</b> ${esc(trimSentence(ranked[0].s, 26))}</p>`;
    }
    if (format === 'takeaways') {
      return bullets(take(5), 22);
    }
    if (format === 'headline') {
      const terms = keyTerms(text, 4);
      const head = terms.length ? terms.map((t) => t.charAt(0).toUpperCase() + t.slice(1)).join(' and ') : 'Summary';
      return `<h4>${esc(head)}</h4><p>${esc(trimSentence(ranked[0].s, 30))}</p>`;
    }
    return `<p>${esc(take(3).map((x) => trimSentence(x.s, 30)).join(' '))}</p>`;
  }

  const TONE_OPENER = {
    neutral: '', friendly: 'Quick update: ', formal: '', direct: '', confident: '', warm: '',
  };

  function greeting(name) {
    return name && name.trim() ? `Hi ${name.trim()},` : 'Hello,';
  }

  function email(values) {
    const name = values.name || '';
    const topic = (values.topic || 'the project').trim();
    const type = values.type || 'new';
    const tone = values.tone || 'neutral';
    const sender = (values.sender || '').trim();
    const sign = sender ? `\n\n${sender}` : '';
    const opener = TONE_OPENER[tone] || '';

    const subjects = {
      new: [`${topic}: next steps`, `About ${topic}`, `${topic} — what happens next`],
      reply: [`Re: ${topic}`, `${topic}: answers to your questions`, `Following up on ${topic}`],
      outreach: [`Idea for ${topic}`, `Quick question about ${topic}`, `${topic}: 15 minutes this week?`],
      followup: [`Following up on ${topic}`, `${topic}: still need a decision`, `Checking in on ${topic}`],
    }[type] || [`${topic}`];

    const bodies = {
      new: `${greeting(name)}\n\n${opener}I am writing about ${topic}. Here is what I need from you, and by when.\n\n- What: \n- Why it matters: \n- By when: \n\nReply with the date you can commit to and I will take it from there.${sign}`,
      reply: `${greeting(name)}\n\n${opener}Thanks for your message about ${topic}. Short answer first, then the detail.\n\nAnswer: \n\nWhy: \n\nWhat I need from you next: \n\nIf any of that changes, tell me before Friday and we will adjust.${sign}`,
      outreach: `${greeting(name)}\n\n${opener}I work on ${topic}. I read what your team shipped recently and have one specific idea about it.\n\nWhat I noticed: \nWhat I would change: \nWhat it would cost you: one 15-minute call.\n\nWorth a look?${sign}`,
      followup: `${greeting(name)}\n\n${opener}We spoke about ${topic} and I have not heard back. That is fine, but I need to close the loop.\n\nWhere things stand: \nWhat I still need: \nWhat happens if I hear nothing by Friday: I will park it.\n\nOne line back is enough.${sign}`,
    };

    const body = (bodies[type] || bodies.new) + '\n';
    const subjectHtml = subjects.map((s) => `<li>${esc(s)}</li>`).join('');
    return `<div class="wt-block"><b>Subject lines</b><ul>${subjectHtml}</ul></div><pre class="wt-out">${esc(body)}</pre>
      <p class="wt-muted">Fill the blanks with facts. The tool does not invent names, dates, or claims.</p>`;
  }

  const FORMATS = {
    paragraph: (t) => `<p>${esc(topicSentence(t))}</p>`,
    tweet: (t) => {
      const s = trimTo(`${t.topic}: ${t.point}`, 200);
      return `<p>${esc(s)}</p><p class="wt-muted">${s.length}/280 characters</p>`;
    },
    sms: (t) => {
      const s = trimTo(t.point || t.topic, 130);
      return `<p>${esc(s)}</p><p class="wt-muted">${s.length}/160 characters</p>`;
    },
    meta: (t) => {
      const s = trimTo(`${t.topic} — ${t.point}`, 150);
      return `<p>${esc(s)}</p><p class="wt-muted">${s.length}/155 characters</p>`;
    },
    ad: (t) => `<ul>
      <li><b>Hook:</b> ${esc(trimTo(t.topic, 40))}. ${esc(trimTo(t.point, 60))}</li>
      <li><b>Body:</b> ${esc(t.point)} ${esc(t.topic)} without the usual setup work.</li>
      <li><b>Call to action:</b> Start today. Price and terms on the page.</li>
      <li><b>Headlines:</b> ${esc(t.topic)} that works · Try ${esc(t.topic)} free</li>
    </ul>`,
    product: (t) => `<p><b>${esc(t.topic)}</b></p><p>${esc(t.point)} What it replaces: manual work. Who it is for: ${esc(t.audience || 'the people doing that work today')}.</p><ul><li>What you get: </li><li>What it costs: </li><li>What it does not do: </li></ul>`,
    bio: (t) => {
      const s = trimTo(`${t.name ? t.name + ' writes about ' : 'I write about '}${t.topic}. ${t.point}`, 160);
      return `<p>${esc(s)}</p><p class="wt-muted">${s.length}/160 characters</p>`;
    },
    listicle: (t) => `<p>${esc(t.topic)} looks simple until you try it. These are the parts that cost the most time.</p><ol><li>Start with the one step that blocks the rest.</li><li>Measure before you change anything.</li><li>Cut the step nobody can explain.</li></ol>`,
    newsletter: (t) => `<p><b>This week:</b> ${esc(t.topic)}. ${esc(t.point)}</p><p>Read the full note on the site. Reply if you want the numbers behind it.</p>`,
    faq: (t) => `<p><b>Q: ${esc(t.topic)}?</b></p><p>A: ${esc(t.point)} If your case differs, the difference is usually the data you started from.</p>`,
    alt: (t) => `<p>${esc(trimTo(`${t.topic}, ${t.point}`, 120))}</p><p class="wt-muted">Describe what is visible, not what it means.</p>`,
    thread: (t) => `<ol><li>${esc(t.topic)}. Here is the short version.</li><li>${esc(t.point)}</li><li>What we changed: </li><li>The result: </li><li>What I would do differently: </li></ol>`,
  };

  function topicSentence(t) {
    return `${t.topic}. ${t.point}`;
  }

  function trimTo(s, n) {
    const clean = tidy(String(s || '')).replace(/\s+/g, ' ');
    if (clean.length <= n) return clean;
    return clean.slice(0, n - 1).replace(/[,;:\s]+$/, '') + '…';
  }

  function textFormat(values) {
    const t = {
      topic: (values.topic || 'the topic').trim(),
      point: (values.point || 'Say what changed and who it affects.').trim(),
      audience: (values.audience || '').trim(),
      name: (values.name || '').trim(),
    };
    const fn = FORMATS[values.format] || FORMATS.paragraph;
    return fn(t) + '<p class="wt-muted">Template. Replace the blanks with facts from your draft.</p>';
  }

  function headline(values) {
    const topic = (values.topic || 'the topic').trim();
    const audience = (values.audience || '').trim();
    const n = parseInt(values.number, 10) || 7;
    const ideas = [
      `A ${n}-step plan for ${topic}`,
      `${n} things to know about ${topic}`,
      `${topic}: a practical guide`,
      `What nobody tells you about ${topic}`,
      `Why ${topic} fails, and what to do instead`,
      audience ? `${topic} for ${audience}` : `${topic}, without the jargon`,
      `The ${n}-minute ${topic} checklist`,
      `Before you start ${topic}, read this`,
      `Is ${topic} worth it? What the numbers say`,
      `${topic} without the setup work`,
    ];
    const scored = ideas
      .map((h) => h.charAt(0).toUpperCase() + h.slice(1))
      .map((h) => ({ h, score: scoreHeadline(h) }))
      .sort((a, b) => b.score - a.score);
    const rows = scored.map(({ h, score }) => {
      const len = h.length;
      return `<tr><td>${esc(h)}</td><td class="num">${score}</td><td class="num">${len}</td></tr>`;
    }).join('');
    return `<table class="wt-table"><thead><tr><th>Headline</th><th>Score</th><th>Chars</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="wt-muted">Score: length near 50 to 60 characters, a number, a clear promise, no clickbait words. 100 is a full mark.</p>`;
  }

  function scoreHeadline(h) {
    let s = 45;
    const len = h.length;
    const reasons = [];
    if (len >= 40 && len <= 60) { s += 18; reasons.push('good length'); }
    else if (len <= 70) { s += 10; reasons.push('a little long'); }
    else if (len > 90) { s -= 12; reasons.push('too long for a search result'); }
    if (/\d/.test(h)) { s += 10; reasons.push('has a number'); }
    if (/^(how|why|what|when|is|should)/i.test(h)) { s += 8; reasons.push('question or how-to'); }
    if (/(guide|checklist|template|examples|steps)/i.test(h)) { s += 6; reasons.push('concrete promise'); }
    if (/(ultimate|secret|hack|insane|shocking|you won't believe|mind-blowing)/i.test(h)) { s -= 18; reasons.push('clickbait'); }
    if (/\?$/.test(h)) { s += 3; }
    if (/\b(vs|versus|without|instead)\b/i.test(h)) { s += 4; reasons.push('sets a contrast'); }
    return WT.clamp(Math.round(s), 0, 100);
  }

  const HOOKS = {
    tiktok: (t) => [`Nobody warns you about ${t}.`, `${t}, but the part that actually matters is not the obvious one.`, `I tried ${t} for 30 days. Here is what broke.`, `Stop doing ${t} this way.`, `Three seconds is all ${t} gets. Here is the fix.`],
    reels: (t) => [`${t} in 20 seconds.`, `The ${t} mistake I made three times.`, `Watch this before you try ${t}.`, `This is what ${t} looks like when it works.`, `${t}: the version nobody posts.`],
    youtube: (t) => [`${t}, explained without the filler.`, `I tested every ${t} method. Only two worked.`, `The ${t} guide I wish I had two years ago.`, `${t}: what the tutorials skip.`, `Why your ${t} keeps failing.`],
    linkedin: (t) => [`We changed one thing about ${t}. It saved a week.`, `${t} taught me a lesson that cost money to learn.`, `Most advice about ${t} is written by people who never shipped it.`, `A short note on ${t}, and the number that changed my mind.`, `${t} is not a strategy problem. It is a sequencing problem.`],
    x: (t) => [`${t}: a thread.`, `Everyone is wrong about ${t}. Here is the data.`, `The fastest win in ${t} is deleting something.`, `${t}, in one sentence: do the boring part first.`, `I spent a month on ${t}. Five lines of what I learned.`],
    email: (t) => [`Subject: ${t}, in one line`, `Subject: The part of ${t} we kept getting wrong`, `Subject: 15 minutes on ${t}?`, `Subject: ${t}: the number that surprised us`, `Subject: Before you spend on ${t}`],
    blog: (t) => [`${t} sounds simple. The second step is where teams stall.`, `Most ${t} advice starts in the wrong place.`, `We measured ${t} for a month. The results were not close.`, `A practical guide to ${t}, with the trade-offs.`, `${t}: what changed, and what it cost.`],
    ads: (t) => [`${t} without the setup work.`, `Cut the busywork out of ${t}.`, `${t} in half the time.`, `Stop paying for ${t} you do not need.`, `${t} that fits the way you already work.`],
  };

  function hook(values) {
    const topic = (values.topic || 'the topic').trim().replace(/[.!?]+$/, '');
    const list = (HOOKS[values.platform] || HOOKS.blog)(topic);
    return `<ol>${list.map((h) => `<li>${esc(h)}</li>`).join('')}</ol>
      <p class="wt-muted">Hooks are templates. Keep the ones that state something true about your material.</p>`;
  }

  function conclusion(values) {
    const points = splitSentences(values.text || '').slice(0, 6);
    const topic = (values.topic || (points[0] || 'this')).replace(/[.!?]+$/, '').toLowerCase();
    const style = values.style || 'summary';
    const first = points[0] ? trimSentence(points[0], 24) : `the main point about ${topic}`;
    const last = points.length > 1 ? trimSentence(points[points.length - 1], 24) : first;
    const map = {
      summary: `<p>${esc(first)} ${esc(last)}</p>`,
      cta: `<p>${esc(first)} Pick the one step you can finish this week, and start there.</p>`,
      question: `<p>${esc(first)} Which part is still unclear for your team?</p>`,
      forward: `<p>${esc(first)} The next version of ${esc(topic)} decides whether this holds.</p>`,
      oneliner: `<p>${esc(first)}</p>`,
      takeaways: `<ul>${points.slice(0, 3).map((p) => `<li>${esc(trimSentence(p, 22))}</li>`).join('')}</ul>`,
      callback: `<p>${esc(first)} That is the same problem this piece opened with, and it is why the detail matters.</p>`,
      next: `<p>${esc(first)} To move next: name an owner, set a date, and decide what you will measure.</p>`,
    };
    return (map[style] || map.summary) + '<p class="wt-muted">Built from the points you supplied. No new claims added.</p>';
  }

  function paragraph(values) {
    const topic = (values.topic || 'the topic').trim();
    const structure = values.structure || 'intro';
    const map = {
      intro: `<p>${esc(topic)} is the part of the work people skip and then pay for twice. Here is what changed, why it matters, and what to do first.</p>`,
      product: `<p>${esc(topic)} does one job: it removes the setup work between deciding to start and having something to show. It runs where your files already are, and it reports what it changed.</p>`,
      conclusion: `<p>${esc(topic)} comes down to one decision. Make it, write down why, and check the result in a month.</p>`,
      step: `<p><b>Step:</b> ${esc(topic)}. Do this before the next step, because everything after it depends on the state you leave behind.</p>`,
      compare: `<p>${esc(topic)} differs on three things: cost, control, and how much you have to change to adopt it. Write down which of the three you cannot trade away.</p>`,
      faq: `<p><b>Q: ${esc(topic)}?</b></p><p>A: Usually the answer depends on volume. Below a few hundred a day, the simple approach wins.</p>`,
      announce: `<p>${esc(topic)} is live today. It replaces the manual step, keeps the old behaviour by default, and you can turn it off from settings.</p>`,
      problem: `<p><b>The problem:</b> ${esc(topic)}. <b>Why it persists:</b> nobody owns the fix. <b>The fix:</b> give one person the decision and a date.</p>`,
      listicle: `<p>${esc(topic)} is easy to describe and hard to do. These are the parts that cost the most time, in order.</p>`,
      about: `<p>We work on ${esc(topic)}. We publish what we measure, including the parts that did not work.</p>`,
    };
    return (map[structure] || map.intro) + '<p class="wt-muted">Template paragraph. Swap in your facts.</p>';
  }

  const ANGLES = [
    ['How-to', (t) => `How to ${t}: the steps, in order, with the failure point of each`],
    ['Mistakes', (t) => `The ${t} mistakes that cost the most time`],
    ['Checklist', (t) => `A one-page ${t} checklist`],
    ['Comparison', (t) => `${t}: two approaches, compared on cost and control`],
    ['Case study', (t) => `What changed when a team rebuilt its ${t} process`],
    ['Tools', (t) => `The tools we actually use for ${t}`],
    ['Numbers', (t) => `What we measured about ${t}, and what surprised us`],
    ['Beginner guide', (t) => `${t} for people starting from zero`],
    ['Advanced', (t) => `The ${t} problems only show up at scale`],
    ['FAQ', (t) => `The ${t} questions people ask us most`],
    ['Myths', (t) => `${t} myths that survive because they sound sensible`],
    ['Template', (t) => `A ${t} template you can copy today`],
  ];

  function ideas(values) {
    const topic = (values.topic || 'the topic').trim().replace(/[.!?]+$/, '').toLowerCase();
    const rows = ANGLES.map(([name, fn]) => `<li><b>${esc(name)}.</b> ${esc(fn(topic))}</li>`).join('');
    return `<ol>${rows}</ol><p class="wt-muted">Angles only. This tool has no keyword data, so it will not invent search volume or trend numbers.</p>`;
  }

  const OUTLINES = {
    blog: (t) => ['Open with the result or the problem', `What ${t} is, in one paragraph`, 'The part most guides skip', 'How to do it, step by step', 'What it costs and what breaks', 'What to do next'],
    listicle: (t) => ['Short intro: who this is for', ...Array.from({ length: 7 }, (_, i) => `Item ${i + 1}: one ${t} tactic, with an example`)],
    howto: (t) => ['What you need before you start', ...Array.from({ length: 5 }, (_, i) => `Step ${i + 1}`), 'How to check it worked', 'Common failures'],
    comparison: (t) => ['What is being compared', `Option A for ${t}`, `Option B for ${t}`, 'Where the costs land', 'Which to pick, and when', 'What to revisit in six months'],
    pillar: (t) => [`What ${t} means`, 'The pieces that make it work', 'How the pieces fit together', 'Measuring it', 'Failure modes', 'Where to go deeper'],
    casestudy: (t) => ['The situation before', 'The constraint that forced a change', `What they changed about ${t}`, 'The result, with numbers', 'What they would do differently'],
    launch: (t) => ['What ships', 'Who it is for', 'What changed for existing users', 'How to turn it on', 'What is next'],
    faq: (t) => ['Direct answers, one per question', 'What to do if the usual answer does not fit', 'Where to get help'],
    tutorial: (t) => ['What you will build', 'Setup', 'Build it, step by step', 'Test it', 'Ship it', 'Extend it'],
  };

  function outline(values) {
    const topic = (values.topic || 'the topic').trim();
    const fn = OUTLINES[values.format] || OUTLINES.blog;
    const items = fn(topic);
    return `<ol>${items.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
      <p class="wt-muted">Structure only, no competitor headings and no search volume. Those need a keyword API.</p>`;
  }

  const FUNNEL = [
    ['Awareness', 'blog', 'Explain the problem before the product'],
    ['Awareness', 'short video', 'Show the failure everyone recognises'],
    ['Awareness', 'newsletter', 'One number that reframes the problem'],
    ['Consideration', 'comparison post', 'Two ways to solve it, honest trade-offs'],
    ['Consideration', 'checklist', 'What to verify before you buy or build'],
    ['Consideration', 'webinar', 'Live walkthrough with questions'],
    ['Consideration', 'case study', 'One team, the constraint, the result'],
    ['Decision', 'demo page', 'The exact steps, with time estimates'],
    ['Decision', 'pricing note', 'What changes at each tier'],
    ['Decision', 'migration guide', 'How to move without downtime'],
    ['Retention', 'changelog', 'What shipped and what it fixes'],
    ['Retention', 'advanced guide', 'What people hit at month three'],
  ];

  function contentIdeas(values) {
    const topic = (values.topic || 'the topic').trim();
    const rows = FUNNEL.map(([stage, channel, angle]) => `<tr><td>${esc(stage)}</td><td>${esc(channel)}</td><td>${esc(angle)}: ${esc(topic)}</td></tr>`).join('');
    return `<table class="wt-table"><thead><tr><th>Funnel</th><th>Format</th><th>Idea</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="wt-muted">Twelve ideas across the funnel. No volume or trend estimates.</p>`;
  }

  WT.keyTerms = keyTerms;
  WT.summarize = summarize;
  WT.email = email;
  WT.textFormat = textFormat;
  WT.headline = headline;
  WT.scoreHeadline = scoreHeadline;
  WT.hook = hook;
  WT.conclusion = conclusion;
  WT.paragraph = paragraph;
  WT.ideas = ideas;
  WT.outline = outline;
  WT.contentIdeas = contentIdeas;
  WT.trimTo = trimTo;
  WT.paragraphsOf = paragraphsOf;
})(window.WT);
