'use strict';

/* Tool registry and renderer for the Tools view. */

(function (WT) {
  const { esc, diffHtml, changedWords, readability, wordCount, words, splitSentences, syllablesIn } = WT;

  const T = (id, name, group, blurb, fields, run) => ({ id, name, group, blurb, fields, run });

  const draftField = (id, label, rows, placeholder) => ({ id, label, type: 'textarea', rows: rows || 7, draft: true, placeholder: placeholder || '' });

  const select = (id, label, options, value) => ({ id, label, type: 'select', options, value: value || options[0][0] });

  /* ---------------------------------------------------------- rewrite */

  const rewriteField = draftField('text', 'Your text', 8, 'Paste a sentence, paragraph, or article.');
  const styleField = select('style', 'Style', WT.STYLES);

  function rewriteReport(input, output, extra) {
    const before = readability(input);
    const after = readability(output);
    const changed = changedWords(input, output);
    return `<div class="wt-diff">${diffHtml(input, output)}</div>
      <div class="wt-note">
        <span><b>${changed.removed}</b> words out, <b>${changed.added}</b> words in</span>
        <span>Reading ease <b>${Number.isFinite(before.fre) ? Math.round(before.fre) : '—'}</b> → <b>${Number.isFinite(after.fre) ? Math.round(after.fre) : '—'}</b></span>
        <span>Words <b>${before.words}</b> → <b>${after.words}</b></span>
      </div>${extra || ''}
      <pre class="wt-out">${esc(output)}</pre>`;
  }

  const rephrase = T('rephrase', 'Rephrase a sentence', 'Rewrite',
    'Same meaning, fifteen tones. Rule-based swaps, shown word by word.',
    [rewriteField, select('tone', 'Tone', WT.TONES)],
    (v) => rewriteReport(v.text, WT.rewrite(v.text, v.tone)));

  const paraphrase = T('paraphrase', 'Paraphrasing tool', 'Rewrite',
    'Eight modes with the changes highlighted and a readability score for each version.',
    [rewriteField, select('mode', 'Mode', WT.MODES)],
    (v) => {
      const out = WT.rewrite(v.text, v.mode);
      const r = readability(out);
      return rewriteReport(v.text, out, `<div class="wt-note"><span>${esc(r.label)}</span><span>Avg grade <b>${r.average.toFixed(1)}</b></span></div>`);
    });

  function perParagraphRewrite(text, style) {
    return WT.paragraphsOf(text).map((p) => WT.rewrite(p, style)).join('\n\n');
  }

  const paragraphRewriter = T('paragraph-rewriter', 'Paragraph rewriter', 'Rewrite',
    'Rewrite each paragraph in one of eight styles. Every edit is highlighted.',
    [draftField('text', 'Your paragraphs', 9), styleField],
    (v) => rewriteReport(v.text, perParagraphRewrite(v.text, v.style)));

  const textRewriter = T('text-rewriter', 'Text rewriter', 'Rewrite',
    'Rewrite any text and see which words changed.',
    [rewriteField, styleField],
    (v) => rewriteReport(v.text, WT.rewrite(v.text, v.style)));

  const articleRewriter = T('article-rewriter', 'Article rewriter', 'Rewrite',
    'Rewrite one section at a time and keep the rest of the article as it is.',
    [draftField('text', 'Your article', 12), { id: 'section', label: 'Section number (blank for all)', type: 'input', placeholder: '1' }, styleField],
    (v) => {
      const parts = WT.paragraphsOf(v.text);
      if (!parts.length) return '<p class="wt-muted">Paste an article first.</p>';
      const n = parseInt(v.section, 10);
      if (n && parts[n - 1]) {
        const out = parts.slice();
        out[n - 1] = WT.rewrite(parts[n - 1], v.style);
        return rewriteReport(v.text, out.join('\n\n'), `<p class="wt-muted">Rewrote section ${n} of ${parts.length}.</p>`);
      }
      return rewriteReport(v.text, perParagraphRewrite(v.text, v.style), `<p class="wt-muted">Rewrote all ${parts.length} sections.</p>`);
    });

  const shortener = T('sentence-shortener', 'Sentence shortener', 'Rewrite',
    'Cut clauses, filler, and parentheticals. Deletions are struck through.',
    [rewriteField],
    (v) => rewriteReport(v.text, WT.shortenText(v.text)));

  const expander = T('sentence-expander', 'Sentence expander', 'Rewrite',
    'Spell out contractions and abbreviations, and unpack possessives. Additions are underlined.',
    [rewriteField],
    (v) => rewriteReport(v.text, WT.expandText(v.text)));

  /* ------------------------------------------------------------ checks */

  function issueRows(issues) {
    if (!issues.length) return '<p class="wt-ok">Nothing found.</p>';
    return `<table class="wt-table"><thead><tr><th>Kind</th><th>Found</th><th>Note</th></tr></thead><tbody>${
      issues.map((i) => `<tr><td>${esc(i.kind)}</td><td>${esc(i.text)}${i.count > 1 ? ` <span class="wt-muted">×${i.count}</span>` : ''}</td><td>${esc(i.why)}</td></tr>`).join('')
    }</tbody></table>`;
  }

  const spellChecker = T('spell-checker', 'Spell checker', 'Check',
    'Finds misspellings from a built-in list of common errors and returns the corrected text.',
    [draftField('text', 'Your text', 9)],
    (v) => {
      const issues = WT.spellIssues(v.text);
      const fixed = WT.fixSpelling(v.text);
      return issueRows(issues) + `<h4>Corrected</h4><pre class="wt-out">${esc(fixed)}</pre><p class="wt-muted">The list covers common misspellings, not every English word.</p>`;
    });

  const proofreader = T('proofreader', 'Proofreader', 'Check',
    'Spelling, punctuation, grammar, and style notes in one pass, with the corrected text.',
    [draftField('text', 'Your text', 10)],
    (v) => {
      const res = WT.proofread(v.text);
      return issueRows(res.issues) + `<h4>Corrected</h4><div class="wt-diff">${res.diff}</div><pre class="wt-out">${esc(res.fixed)}</pre>`;
    });

  const punctuationChecker = T('punctuation-checker', 'Punctuation checker', 'Check',
    'Commas, spacing, doubled marks, ranges, ellipses, and end punctuation.',
    [draftField('text', 'Your text', 9)],
    (v) => {
      const res = WT.punctuationCheck(v.text);
      return issueRows(res.issues) + `<h4>Corrected</h4><div class="wt-diff">${diffHtml(v.text, res.fixed)}</div><pre class="wt-out">${esc(res.fixed)}</pre>`;
    });

  const grammarChecker = T('grammar-checker', 'Grammar checker', 'Check',
    'Grammar rules plus clarity and style notes. Text only; it does not fetch URLs or PDFs.',
    [draftField('text', 'Your text', 10)],
    (v) => {
      const g = WT.grammarCheck(v.text);
      const notes = WT.styleNotes(g.fixed);
      return issueRows(g.issues.concat(notes)) + `<h4>Corrected</h4><pre class="wt-out">${esc(g.fixed)}</pre>`;
    });

  const readabilityChecker = T('readability-checker', 'Readability checker', 'Check',
    'Eight formulas, a plain-language verdict, and the hardest sentences.',
    [draftField('text', 'Your text', 10)],
    (v) => {
      const r = readability(v.text);
      const fmt = (n) => (Number.isFinite(n) ? n.toFixed(1) : '—');
      const rows = [
        ['Flesch reading ease', fmt(r.fre), '60 to 70 is plain English'],
        ['Flesch-Kincaid grade', fmt(r.fk), 'US school grade'],
        ['Gunning fog', fmt(r.fog), 'Years of education'],
        ['SMOG', fmt(r.smog), 'Needs three sentences'],
        ['Automated readability', fmt(r.ari), 'US school grade'],
        ['Coleman-Liau', fmt(r.cli), 'US school grade'],
        ['Linsear Write', fmt(r.linsear), 'First 100 words'],
        ['Average grade', fmt(r.average), 'Of the five grade scales'],
      ].map(([a, b, c]) => `<tr><td>${a}</td><td class="num">${b}</td><td>${c}</td></tr>`).join('');
      const hard = WT.hardSentences(v.text);
      const hardHtml = hard.length
        ? `<h4>Hardest sentences</h4><ul>${hard.map((h) => `<li>${esc(h.s)} <span class="wt-muted">(${h.n} words)</span></li>`).join('')}</ul>`
        : '<p class="wt-ok">No sentence over 22 words.</p>';
      return `<p class="wt-lead"><b>${esc(r.label)}</b> · ${r.words} words, ${r.sentences} sentences, ${r.syllables} syllables</p>
        <table class="wt-table"><thead><tr><th>Formula</th><th>Score</th><th>Scale</th></tr></thead><tbody>${rows}</tbody></table>${hardHtml}`;
    });

  const similarityChecker = T('similarity-checker', 'Text similarity', 'Check',
    'Compare two texts and see the overlap as a percentage, with shared words marked.',
    [draftField('a', 'Text A', 6), draftField('b', 'Text B', 6)],
    (v) => {
      const s = WT.similarity(v.a, v.b);
      const shared = s.shared.length ? s.shared.map((w) => esc(w)).join(', ') : 'none';
      return `<p class="wt-lead"><b>${s.percent}%</b> overlap · Jaccard ${s.jaccard}% · containment ${s.containment}%</p>
        <p class="wt-muted">Shared terms: ${shared}</p>
        <div class="wt-two"><div class="wt-diff">${WT.highlightShared(v.a, s.shared)}</div><div class="wt-diff">${WT.highlightShared(v.b, s.shared)}</div></div>`;
    });

  const textCompare = T('text-compare', 'Text compare', 'Check',
    'Side by side, word by word. Struck text is only in A; underlined text is only in B.',
    [draftField('a', 'Text A', 8), draftField('b', 'Text B', 8)],
    (v) => {
      const ops = WT.diffTokens(v.a, v.b);
      let left = '';
      let right = '';
      let bufL = '';
      let bufR = '';
      const flush = () => {
        if (bufL) left += `<del>${esc(bufL)}</del>`;
        if (bufR) right += `<ins>${esc(bufR)}</ins>`;
        bufL = '';
        bufR = '';
      };
      for (const op of ops) {
        if (op.op === '=') {
          flush();
          left += esc(op.text);
          right += esc(op.text);
        } else if (op.op === '-') bufL += op.text;
        else bufR += op.text;
      }
      flush();
      const changed = changedWords(v.a, v.b);
      return `<p class="wt-note"><span><b>${changed.removed}</b> removed</span><span><b>${changed.added}</b> added</span></p>
        <div class="wt-two"><div class="wt-diff">${left || '<span class="wt-muted">Text A is empty.</span>'}</div><div class="wt-diff">${right || '<span class="wt-muted">Text B is empty.</span>'}</div></div>`;
    });

  /* -------------------------------------------------------- generators */

  const emailGenerator = T('email-generator', 'Email generator', 'Generate',
    'New email, reply, cold outreach, or follow-up, with subject lines. Blanks are yours to fill.',
    [
      select('type', 'Email type', [['new', 'New email'], ['reply', 'Reply'], ['outreach', 'Cold outreach'], ['followup', 'Follow-up']]),
      { id: 'name', label: 'Recipient name', type: 'input', placeholder: 'Sam' },
      { id: 'topic', label: 'Topic or purpose', type: 'input', placeholder: 'the Q3 report' },
      select('tone', 'Tone', [['neutral', 'Neutral'], ['friendly', 'Friendly'], ['direct', 'Direct'], ['formal', 'Formal']]),
      { id: 'sender', label: 'Your name', type: 'input', placeholder: 'Ari' },
    ],
    WT.email);

  const textGenerator = T('text-generator', 'Text generator', 'Generate',
    'Twelve formats: paragraph, tweet, SMS, meta description, ad copy, product description, bio, listicle intro, newsletter blurb, FAQ answer, alt text, thread.',
    [
      select('format', 'Format', [['paragraph', 'Paragraph'], ['tweet', 'Tweet'], ['sms', 'SMS'], ['meta', 'Meta description'], ['ad', 'Ad copy'], ['product', 'Product description'], ['bio', 'Bio'], ['listicle', 'Listicle intro'], ['newsletter', 'Newsletter blurb'], ['faq', 'FAQ answer'], ['alt', 'Alt text'], ['thread', 'Thread']]),
      { id: 'topic', label: 'Topic', type: 'input', placeholder: 'offline editing' },
      { id: 'point', label: 'The one point', type: 'input', placeholder: 'changes sync when you reconnect' },
      { id: 'audience', label: 'Audience (optional)', type: 'input', placeholder: 'writers' },
      { id: 'name', label: 'Your name (for bios)', type: 'input', placeholder: '' },
    ],
    WT.textFormat);

  const summarizer = T('summarizer', 'Summarizer', 'Generate',
    'Extractive summary: it picks your strongest sentences and leaves the wording alone.',
    [draftField('text', 'Text to summarize', 12), select('format', 'Format', [['paragraph', 'Short paragraph'], ['one', 'One sentence'], ['three', 'Three bullets'], ['tldr', 'TL;DR'], ['takeaways', 'Key takeaways'], ['headline', 'Headline and summary']])],
    (v) => WT.summarize(v.text, v.format) + '<p class="wt-muted">Sentences are taken from your text, never rewritten from outside knowledge.</p>');

  const paragraphGenerator = T('paragraph-generator', 'Paragraph generator', 'Generate',
    'Ten structures: blog intro, product description, conclusion, how-to step, comparison, FAQ answer, announcement, problem and fix, listicle intro, about.',
    [
      select('structure', 'Structure', [['intro', 'Blog intro'], ['product', 'Product description'], ['conclusion', 'Conclusion'], ['step', 'How-to step'], ['compare', 'Comparison'], ['faq', 'FAQ answer'], ['announce', 'Announcement'], ['problem', 'Problem and fix'], ['listicle', 'Listicle intro'], ['about', 'About section']]),
      { id: 'topic', label: 'Topic', type: 'input', placeholder: 'offline editing' },
    ],
    WT.paragraph);

  const headlineGenerator = T('headline-generator', 'Headline generator', 'Generate',
    'Ten headline shapes with a score out of 100 for each: length, number, promise, and clickbait penalty.',
    [
      { id: 'topic', label: 'Topic as a phrase', type: 'input', placeholder: 'offline editing' },
      { id: 'audience', label: 'Audience (optional)', type: 'input', placeholder: 'writers' },
      { id: 'number', label: 'Number to use', type: 'input', value: '7' },
    ],
    WT.headline);

  const hookGenerator = T('hook-generator', 'Hook generator', 'Generate',
    'Five openers for each platform: TikTok, Reels, YouTube, LinkedIn, X, email, blog, ads.',
    [{ id: 'topic', label: 'Topic', type: 'input', placeholder: 'offline editing' }, select('platform', 'Platform', [['tiktok', 'TikTok'], ['reels', 'Reels'], ['youtube', 'YouTube'], ['linkedin', 'LinkedIn'], ['x', 'X'], ['email', 'Email'], ['blog', 'Blog'], ['ads', 'Ads']])],
    WT.hook);

  const conclusionGenerator = T('conclusion-generator', 'Conclusion generator', 'Generate',
    'Eight styles, built only from the points in your draft.',
    [draftField('text', 'Your points', 8), select('style', 'Style', [['summary', 'Summary'], ['cta', 'Call to action'], ['question', 'Question'], ['forward', 'Forward looking'], ['oneliner', 'One line'], ['takeaways', 'Takeaways'], ['callback', 'Callback'], ['next', 'Next steps']])],
    WT.conclusion);

  const ideaGenerator = T('idea-generator', 'Idea generator', 'Generate',
    'Twelve article angles for a topic. No search volume: this tool has no keyword data and will not invent any.',
    [{ id: 'topic', label: 'Topic', type: 'input', placeholder: 'offline editing' }],
    WT.ideas);

  const outlineGenerator = T('outline-generator', 'Outline generator', 'Generate',
    'Nine outline formats: blog, listicle, how-to, comparison, pillar page, case study, launch, FAQ, tutorial.',
    [
      { id: 'topic', label: 'Topic', type: 'input', placeholder: 'offline editing' },
      select('format', 'Format', [['blog', 'Blog post'], ['listicle', 'Listicle'], ['howto', 'How-to'], ['comparison', 'Comparison'], ['pillar', 'Pillar page'], ['casestudy', 'Case study'], ['launch', 'Launch note'], ['faq', 'FAQ'], ['tutorial', 'Tutorial']]),
    ],
    WT.outline);

  const contentIdeas = T('content-idea-generator', 'Content ideas', 'Generate',
    'Twelve ideas across the funnel with a channel for each.',
    [{ id: 'topic', label: 'Topic', type: 'input', placeholder: 'offline editing' }],
    WT.contentIdeas);

  /* ------------------------------------------------------------- count */

  const wordCounter = T('word-counter', 'Word counter', 'Count',
    'Words, characters, sentences, paragraphs, reading time, and keyword density.',
    [draftField('text', 'Your text', 10)],
    (v) => {
      const s = WT.stats(v.text);
      return `<p class="wt-lead"><b>${s.words}</b> words · <b>${s.chars}</b> characters · <b>${s.sentences}</b> sentences · <b>${s.paragraphs}</b> paragraphs</p>
        <p class="wt-note"><span>Reading ${Math.max(1, Math.round(s.reading))} min</span><span>Speaking ${Math.max(1, Math.round(s.speaking))} min</span></p>
        <h4>Keyword density</h4>${WT.keywordRows(s.density)}`;
    });

  const characterCounter = T('character-counter', 'Character counter', 'Count',
    'Characters with and without spaces, plus common platform limits.',
    [draftField('text', 'Your text', 8)],
    (v) => {
      const s = WT.stats(v.text);
      const limits = [['X post', 280], ['Meta description', 155], ['SMS', 160], ['Instagram caption', 2200], ['SEO title', 60]]
        .map(([name, max]) => {
          const left = max - s.chars;
          return `<tr><td>${name}</td><td class="num">${max}</td><td class="num">${left >= 0 ? `${left} left` : `${-left} over`}</td></tr>`;
        }).join('');
      return `<p class="wt-lead"><b>${s.chars}</b> with spaces · <b>${s.charsNoSpace}</b> without</p>
        <table class="wt-table"><thead><tr><th>Limit</th><th>Max</th><th>Status</th></tr></thead><tbody>${limits}</tbody></table>`;
    });

  const sentenceCounter = T('sentence-counter', 'Sentence counter', 'Count',
    'Each sentence with its word count.',
    [draftField('text', 'Your text', 10)],
    (v) => {
      const list = splitSentences(v.text);
      if (!list.length) return '<p class="wt-muted">Paste text first.</p>';
      return `<p class="wt-lead"><b>${list.length}</b> sentences</p><ol>${list.map((s) => `<li>${esc(s)} <span class="wt-muted">(${wordCount(s)} words)</span></li>`).join('')}</ol>`;
    });

  const syllableCounter = T('syllable-counter', 'Syllable counter', 'Count',
    'Syllables per line and per word, plus a haiku check for 5-7-5.',
    [draftField('text', 'Your text, one line per line of verse', 8)],
    (v) => {
      const lines = v.text.split('\n').filter((l) => l.trim());
      const perLine = lines.map((l) => ({ line: l, n: words(l).reduce((a, w) => a + syllablesIn(w), 0) }));
      const total = perLine.reduce((a, l) => a + l.n, 0);
      const rows = perLine.map((l) => `<tr><td>${esc(l.line)}</td><td class="num">${l.n}</td></tr>`).join('');
      const haiku = perLine.length === 3 && perLine[0].n === 5 && perLine[1].n === 7 && perLine[2].n === 5;
      return `<p class="wt-lead"><b>${total}</b> syllables in ${perLine.length} lines</p>
        <table class="wt-table"><thead><tr><th>Line</th><th>Syllables</th></tr></thead><tbody>${rows || '<tr><td colspan="2" class="wt-muted">No lines.</td></tr>'}</tbody></table>
        <p class="wt-muted">${perLine.length === 3 ? (haiku ? 'This is a 5-7-5 haiku.' : `Not a haiku: ${perLine.map((l) => l.n).join('-')}.`) : 'Counts are estimates; proper nouns and unusual words drift.'}</p>`;
    });

  const readingTime = T('reading-time', 'Reading time', 'Count',
    'Reading time at any speed and speaking time for scripts.',
    [draftField('text', 'Your text', 10), { id: 'wpm', label: 'Reading speed (words per minute)', type: 'input', value: '230' }],
    (v) => {
      const w = wordCount(v.text);
      const wpm = Math.max(60, parseInt(v.wpm, 10) || 230);
      const read = w / wpm;
      const speak = w / 130;
      const fmt = (m) => (m < 1 ? `${Math.round(m * 60)} sec` : `${Math.floor(m)} min ${Math.round((m % 1) * 60)} sec`);
      return `<p class="wt-lead"><b>${w}</b> words</p>
        <p class="wt-note"><span>Reading at ${wpm} wpm: <b>${fmt(read)}</b></span><span>Speaking at 130 wpm: <b>${fmt(speak)}</b></span></p>`;
    });

  const pagesConverter = T('words-to-pages', 'Words to pages', 'Count',
    'Estimate pages from a word count at 12 point, one inch margins.',
    [{ id: 'count', label: 'Word count', type: 'input', value: '1000' }, select('spacing', 'Spacing', [['single', 'Single'], ['onehalf', '1.5'], ['double', 'Double']])],
    (v) => {
      const r = WT.wordsToPages(v.count, v.spacing);
      return `<p class="wt-lead"><b>${r.pages.toFixed(1)}</b> pages at about ${r.perPage} words per page</p>
        <p class="wt-muted">Estimates for 12 point Times New Roman, one inch margins. Tables, headings, and images change the count.</p>`;
    });

  /* ----------------------------------------------------------- convert */

  const citationGenerator = T('citation-generator', 'Citation generator', 'Convert',
    'APA, MLA, Chicago, Harvard, IEEE, and Vancouver from the fields you supply.',
    [
      { id: 'author', label: 'Author (Family, Given)', type: 'input', placeholder: 'Doe, Jane' },
      { id: 'title', label: 'Title', type: 'input', placeholder: 'The title of the work' },
      { id: 'year', label: 'Year', type: 'input', placeholder: '2024' },
      { id: 'container', label: 'Journal, site, or book', type: 'input', placeholder: 'The Atlantic' },
      { id: 'publisher', label: 'Publisher (optional)', type: 'input', placeholder: '' },
      { id: 'url', label: 'URL', type: 'input', placeholder: 'https://' },
      { id: 'accessed', label: 'Accessed date (Harvard)', type: 'input', placeholder: '27 December 2026' },
    ],
    WT.citations);

  const caseConverter = T('case-converter', 'Case converter', 'Convert',
    'Uppercase, lowercase, title, sentence, capitalised, alternating, and inverse.',
    [draftField('text', 'Your text', 8), select('mode', 'Case', [['upper', 'UPPERCASE'], ['lower', 'lowercase'], ['title', 'Title Case'], ['sentence', 'Sentence case'], ['capitalized', 'Capitalized Words'], ['alternating', 'aLtErNaTiNg'], ['inverse', 'InVeRsE']])],
    (v) => {
      const out = WT.convertCase(v.text, v.mode);
      return `<pre class="wt-out">${esc(out)}</pre>`;
    });

  const titleCaseConverter = T('title-case-converter', 'Title case converter', 'Convert',
    'AP, Chicago, or sentence case, as you type.',
    [draftField('text', 'Your headline', 3), select('style', 'Style', [['ap', 'AP'], ['chicago', 'Chicago'], ['sentence', 'Sentence case']])],
    (v) => `<pre class="wt-out">${esc(WT.titleCase(v.text, v.style))}</pre>`);

  const loremGenerator = T('lorem-ipsum', 'Lorem ipsum', 'Convert',
    'Placeholder paragraphs, sentences, words, or list items, as plain text or HTML.',
    [select('kind', 'Kind', [['paragraphs', 'Paragraphs'], ['sentences', 'Sentences'], ['words', 'Words'], ['list', 'List items']]), { id: 'count', label: 'How many', type: 'input', value: '3' }, select('format', 'Output', [['plain', 'Plain text'], ['html', 'HTML']])],
    (v) => {
      const out = WT.lorem(v.kind, v.count, v.format === 'html');
      return `<pre class="wt-out">${esc(out)}</pre>`;
    });

  const fancyGenerator = T('fancy-text', 'Fancy text', 'Convert',
    'Twenty Unicode styles for bios, posts, and usernames.',
    [draftField('text', 'Your text', 3), select('style', 'Style', WT.STYLE_NAMES)],
    (v) => {
      const out = WT.fancy(v.text, v.style);
      return `<pre class="wt-out">${esc(out)}</pre><p class="wt-muted">These characters may not display in every app, and screen readers read them poorly.</p>`;
    });

  WT.TOOLS = [
    rephrase, paraphrase, paragraphRewriter, textRewriter, articleRewriter, shortener, expander,
    spellChecker, proofreader, punctuationChecker, grammarChecker, readabilityChecker, similarityChecker, textCompare,
    emailGenerator, textGenerator, summarizer, paragraphGenerator, headlineGenerator, hookGenerator, conclusionGenerator, ideaGenerator, outlineGenerator, contentIdeas,
    wordCounter, characterCounter, sentenceCounter, syllableCounter, readingTime, pagesConverter,
    citationGenerator, caseConverter, titleCaseConverter, loremGenerator, fancyGenerator,
  ];

  /* ---------------------------------------------------------------- ui */

  const el = {
    list: document.getElementById('toolList'),
    search: document.getElementById('toolSearch'),
    panel: document.getElementById('toolPanel'),
  };

  let current = 'rephrase';
  let lastPlain = '';

  const GROUP_ORDER = ['Rewrite', 'Check', 'Generate', 'Count', 'Convert'];

  function renderList(filter) {
    const q = (filter || '').trim().toLowerCase();
    el.list.textContent = '';
    for (const group of GROUP_ORDER) {
      const tools = WT.TOOLS.filter((t) => t.group === group && (!q || t.name.toLowerCase().includes(q) || t.blurb.toLowerCase().includes(q)));
      if (!tools.length) continue;
      const head = document.createElement('h3');
      head.className = 'tool-group';
      head.textContent = group;
      el.list.append(head);
      for (const tool of tools) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tool-item' + (tool.id === current ? ' active' : '');
        btn.textContent = tool.name;
        btn.addEventListener('click', () => open(tool.id));
        el.list.append(btn);
      }
    }
    if (!el.list.children.length) {
      const p = document.createElement('p');
      p.className = 'wt-muted';
      p.textContent = 'No tool matches that.';
      el.list.append(p);
    }
  }

  function fieldHtml(f) {
    const id = `f-${f.id}`;
    const head = `<div class="wt-field-head"><label for="${id}">${esc(f.label)}</label>${
      f.draft ? `<button type="button" class="wt-link" data-draft="${f.id}">Use draft</button>` : ''
    }</div>`;
    let control = '';
    if (f.type === 'select') {
      control = `<select id="${id}">${f.options.map(([v, l]) => `<option value="${esc(v)}"${v === f.value ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    } else if (f.type === 'textarea') {
      control = `<textarea id="${id}" rows="${f.rows || 6}" placeholder="${esc(f.placeholder || '')}">${esc(f.value || '')}</textarea>`;
    } else {
      control = `<input id="${id}" type="text" value="${esc(f.value || '')}" placeholder="${esc(f.placeholder || '')}">`;
    }
    return `<div class="wt-field">${head}${control}</div>`;
  }

  function open(id) {
    const tool = WT.TOOLS.find((t) => t.id === id) || WT.TOOLS[0];
    current = tool.id;
    lastPlain = '';
    el.panel.innerHTML = `
      <header class="wt-head">
        <h1>${esc(tool.name)}</h1>
        <p>${esc(tool.blurb)}</p>
      </header>
      <form id="wtForm" class="wt-form">${tool.fields.map(fieldHtml).join('')}
        <div class="wt-actions">
          <button type="submit" class="btn primary">Run</button>
          <button type="button" class="btn" id="wtCopy">Copy output</button>
        </div>
      </form>
      <div class="wt-output" id="wtOutput"><p class="wt-muted">Output appears here.</p></div>`;

    const form = document.getElementById('wtForm');
    const out = document.getElementById('wtOutput');

    el.panel.querySelectorAll('[data-draft]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const field = document.getElementById(`f-${btn.dataset.draft}`);
        const draft = window.notepad ? window.notepad.draft() : '';
        if (!draft.trim()) {
          if (window.notepad) window.notepad.toast('The draft is empty.');
          return;
        }
        field.value = draft;
        field.focus();
      });
    });

    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const values = {};
      let empty = true;
      for (const f of tool.fields) {
        const input = document.getElementById(`f-${f.id}`);
        values[f.id] = input ? input.value : '';
        if (f.type !== 'select' && values[f.id].trim()) empty = false;
      }
      if (empty) {
        out.innerHTML = '<p class="wt-muted">Fill in a field, or use the draft, then run again.</p>';
        lastPlain = '';
        return;
      }
      try {
        out.innerHTML = tool.run(values);
        const probe = document.createElement('div');
        probe.innerHTML = out.innerHTML;
        lastPlain = probe.textContent.replace(/\n{3,}/g, '\n\n').trim();
      } catch (err) {
        out.innerHTML = `<p class="wt-muted">That input broke the tool: ${esc(err.message)}</p>`;
        lastPlain = '';
      }
    });

    document.getElementById('wtCopy').addEventListener('click', async () => {
      if (!lastPlain) {
        if (window.notepad) window.notepad.toast('Run the tool first.');
        return;
      }
      try {
        await navigator.clipboard.writeText(lastPlain);
        if (window.notepad) window.notepad.toast('Copied.');
      } catch (err) {
        if (window.notepad) window.notepad.toast('Copy blocked by the browser.');
      }
    });

    renderList(el.search.value);
    el.panel.scrollIntoView({ block: 'start' });
  }

  el.search.addEventListener('input', () => renderList(el.search.value));

  WT.init = () => {
    if (!el.list.children.length) {
      renderList('');
      open(current);
    }
  };
  WT.openTool = open;
  WT.listTools = () => WT.TOOLS.map((t) => `${t.group}: ${t.name}`);
})(window.WT);
