'use strict';

/* Checks: spelling, punctuation, proofreading, grammar notes, similarity. */

(function (WT) {
  const { words, wordCount, splitSentences, syllablesIn, diffHtml, esc } = WT;

  const MISSPELL = {
    accomodate: 'accommodate', acheive: 'achieve', adress: 'address', arguement: 'argument',
    becuase: 'because', begining: 'beginning', beleive: 'believe', calender: 'calendar',
    catagory: 'category', cemetary: 'cemetery', changable: 'changeable', collegue: 'colleague',
    comming: 'coming', commited: 'committed', committe: 'committee', concious: 'conscious',
    curiousity: 'curiosity', definately: 'definitely', dilemna: 'dilemma', dissapear: 'disappear',
    embarass: 'embarrass', enviroment: 'environment', exsist: 'exist', experiance: 'experience',
    familar: 'familiar', finaly: 'finally', foriegn: 'foreign', fourty: 'forty',
    freind: 'friend', goverment: 'government', grammer: 'grammar', garantee: 'guarantee',
    happend: 'happened', harrass: 'harass', immediatly: 'immediately', independant: 'independent',
    interupt: 'interrupt', knowlege: 'knowledge', liason: 'liaison', libary: 'library',
    lisence: 'license', maintanance: 'maintenance', millenium: 'millennium', mispell: 'misspell',
    neccessary: 'necessary', noticable: 'noticeable', occured: 'occurred', occassion: 'occasion',
    offical: 'official', oppurtunity: 'opportunity', parliment: 'parliament', pasttime: 'pastime',
    percieve: 'perceive', persistant: 'persistent', posession: 'possession', preceed: 'precede',
    prefered: 'preferred', priviledge: 'privilege', probaly: 'probably', proceedure: 'procedure',
    pronounciation: 'pronunciation', publically: 'publicly', questionaire: 'questionnaire',
    recieve: 'receive', recomend: 'recommend', refered: 'referred', relevent: 'relevant',
    religous: 'religious', remeber: 'remember', resouce: 'resource', rythm: 'rhythm',
    seperate: 'separate', sieze: 'seize', similiar: 'similar', sincerly: 'sincerely',
    succesful: 'successful', supercede: 'supersede', suprise: 'surprise', teh: 'the',
    thier: 'their', tommorow: 'tomorrow', truely: 'truly', untill: 'until', usefull: 'useful',
    vaccum: 'vacuum', wether: 'whether', wierd: 'weird', withing: 'within', writting: 'writing',
    alot: 'a lot', alright: 'all right', infront: 'in front', incase: 'in case',
    eachother: 'each other', everytime: 'every time', noone: 'no one', inspite: 'in spite',
    anyways: 'anyway', irregardless: 'regardless', orientate: 'orient', preventative: 'preventive',
  };

  function spellIssues(text) {
    const out = [];
    const rx = /\b[\p{L}'’]+\b/gu;
    let m;
    while ((m = rx.exec(text)) !== null) {
      const key = m[0].toLowerCase();
      if (MISSPELL[key]) {
        out.push({ index: m.index, text: m[0], suggestion: MISSPELL[key], kind: 'spelling', why: `Spelling: "${MISSPELL[key]}".` });
      }
    }
    return out;
  }

  function fixSpelling(text) {
    return text.replace(/\b[\p{L}'’]+\b/gu, (w) => {
      const rep = MISSPELL[w.toLowerCase()];
      if (!rep) return w;
      if (w === w.toUpperCase() && w.length > 1) return rep.toUpperCase();
      if (/^[A-Z]/.test(w)) return rep.charAt(0).toUpperCase() + rep.slice(1);
      return rep;
    });
  }

  const PUNCT_RULES = [
    { id: 'space-before', re: /[ \t]+([,.;:!?])/g, fix: (m, p) => p, why: 'Remove the space before punctuation.' },
    { id: 'space-after', re: /([,;:])(?=[\p{L}])/gu, fix: (m, p) => p + ' ', why: 'Put one space after a comma, semicolon, or colon.' },
    { id: 'double-punct', re: /,{2,}|(?<!\.)\.\.(?!\.)|!{2,}|\?{2,}/g, fix: (m) => m[0], why: 'Collapse repeated punctuation.' },
    { id: 'space-after-sentence', re: /([.!?])(?=[\p{Lu}])/gu, fix: (m, p) => p + ' ', why: 'Put one space after a sentence.' },
    { id: 'space-before-close', re: /[ \t]+([)\]}"”’])/g, fix: (m, p) => p, why: 'Remove the space before a closing mark.' },
    { id: 'space-paren', re: /([([{])[ \t]+/g, fix: (m, p) => p, why: 'Remove the space after an opening mark.' },
    { id: 'hyphen-range', re: /\b(\d+)\s*-\s*(\d+)\b/g, fix: (m, a, b) => `${a}–${b}`, why: 'Use an en dash in a numeric range.' },
    { id: 'ellipsis', re: /\.\.\./g, fix: () => '…', why: 'One ellipsis character replaces three dots.' },
    { id: 'double-space', re: /[ \t]{2,}/g, fix: () => ' ', why: 'One space between words.' },
  ];

  function punctuationCheck(text) {
    const issues = [];
    let fixed = text;
    for (const rule of PUNCT_RULES) {
      const hits = [];
      let m;
      const rx = new RegExp(rule.re.source, rule.re.flags);
      while ((m = rx.exec(text)) !== null) {
        hits.push(m[0]);
        if (m[0].length === 0) rx.lastIndex += 1;
      }
      if (hits.length) {
        issues.push({ kind: 'punctuation', text: hits.slice(0, 3).join(' '), count: hits.length, why: rule.why });
      }
      fixed = fixed.replace(rule.re, rule.fix);
    }
    const sentenceStarts = fixed.replace(/(^|[.!?]\s+|\n\s*)([a-z])/g, (all, lead, ch) => lead + ch.toUpperCase());
    if (sentenceStarts !== fixed) {
      issues.push({ kind: 'punctuation', text: 'lowercase sentence start', count: 1, why: 'Capitalise the first word of each sentence.' });
      fixed = sentenceStarts;
    }
    if (fixed.trim() && !/[.!?…]["'”’)]?$/.test(fixed.trim())) {
      issues.push({ kind: 'punctuation', text: 'missing end punctuation', count: 1, why: 'End the last sentence with a full stop.' });
      fixed = fixed.trim() + '.';
    }
    if (fixed !== fixed.replace(/[ \t]+\n/g, '\n')) fixed = fixed.replace(/[ \t]+\n/g, '\n');
    return { fixed, issues };
  }

  const GRAMMAR_RULES = [
    {
      id: 'double-word', re: /\b(\w+)\s+\1\b/gi, fix: (m, w) => w,
      why: 'The same word appears twice in a row.', kind: 'grammar',
    },
    {
      id: 'could-of', re: /\b(could|would|should|might|must)\s+of\b/gi, fix: (m, w) => `${w} have`,
      why: '"Could of" should be "could have".', kind: 'grammar',
    },
    {
      id: 'a-an', re: /\b(a)\s+(?=[aeiou])/gi, fix: () => 'an',
      why: 'Use "an" before a vowel sound.', kind: 'grammar', skip: /\ba\s+(?:university|union|user|unique|one|european|useful)\b/gi,
    },
    {
      id: 'an-consonant', re: /\b(an)\s+(?=[bcdfgjklmnpqrstvwxyz])/gi, fix: () => 'a',
      why: 'Use "a" before a consonant sound.', kind: 'grammar', skip: /\ban\s+(?:hour|honest|honour|honor|heir)\b/gi,
    },
    {
      id: 'their-there', re: /\bthere\s+(own|car|house|idea|plan|team)\b/gi, fix: (m, w) => `their ${w}`,
      why: 'Possession takes "their".', kind: 'grammar',
    },
    {
      id: 'less-count', re: /\bless\s+(people|items|users|files|words|ways|things)\b/gi, fix: (m, w) => `fewer ${w}`,
      why: 'Countable nouns take "fewer".', kind: 'grammar',
    },
    {
      id: 'between-to', re: /\bbetween\s+([\w\s]{2,20})\s+to\s+/gi, fix: (m, a) => `between ${a} and `,
      why: '"Between" pairs with "and".', kind: 'grammar',
    },
  ];

  function grammarCheck(text) {
    let fixed = text;
    const issues = [];
    for (const rule of GRAMMAR_RULES) {
      const skip = rule.skip ? (rule.skip.source) : null;
      const hits = [];
      let m;
      const rx = new RegExp(rule.re.source, rule.re.flags);
      while ((m = rx.exec(text)) !== null) {
        if (skip && new RegExp(skip, 'gi').test(m[0])) continue;
        hits.push(m[0]);
        if (m[0].length === 0) rx.lastIndex += 1;
      }
      if (hits.length) {
        issues.push({ kind: rule.kind, text: hits.slice(0, 3).join(' | '), count: hits.length, why: rule.why });
        fixed = fixed.replace(rule.re, rule.fix);
      }
    }
    return { fixed, issues };
  }

  function styleNotes(text) {
    const notes = [];
    const sentences = splitSentences(text);
    const long = sentences.filter((s) => wordCount(s) > 30);
    if (long.length) {
      notes.push({ kind: 'style', text: `${long.length} sentence${long.length === 1 ? '' : 's'} over 30 words`, count: long.length, why: 'Split or trim the longest ones. Readers lose the thread after about 25 words.' });
    }
    const passive = text.match(/\b(?:was|were|is|are|been|being|be)\s+(?:\w+ly\s+)?\w+(?:ed|en)\b/gi) || [];
    if (passive.length > 2) {
      notes.push({ kind: 'style', text: `${passive.length} passive constructions`, count: passive.length, why: 'Name the actor when responsibility matters.' });
    }
    const adverbs = (text.match(/\b\w+ly\b/gi) || []).length;
    if (adverbs > wordCount(text) / 40) {
      notes.push({ kind: 'style', text: `${adverbs} -ly adverbs`, count: adverbs, why: 'A stronger verb usually beats an adverb.' });
    }
    const exclam = (text.match(/!/g) || []).length;
    if (exclam > 1) notes.push({ kind: 'style', text: `${exclam} exclamation marks`, count: exclam, why: 'One per piece is plenty.' });
    return notes;
  }

  function proofread(text) {
    const spelling = spellIssues(text);
    let fixed = fixSpelling(text);
    const punct = punctuationCheck(fixed);
    fixed = punct.fixed;
    const grammar = grammarCheck(fixed);
    fixed = grammar.fixed;
    const issues = [
      ...spelling.map((s) => ({ kind: 'spelling', text: s.text, count: 1, why: s.why })),
      ...punct.issues,
      ...grammar.issues,
      ...styleNotes(fixed),
    ];
    return { fixed, issues, diff: diffHtml(text, fixed) };
  }

  const STOP = new Set(("a an the and or but if then than that this these those of in on at to for from with without by as is are was were be been being it its their there here he she they we you i not no do does did have has had will would can could should may might must about into over under more most other some such only own same so very just also it's we're they're you're that's there's don't doesn't isn't aren't wasn't weren't can't won't i'm i've").split(' '));

  function contentTokens(text) {
    return new Set(words(text).map((w) => w.toLowerCase()).filter((w) => w.length > 2 && !STOP.has(w)));
  }

  function similarity(a, b) {
    const A = contentTokens(a);
    const B = contentTokens(b);
    if (!A.size || !B.size) return { percent: 0, shared: [] };
    const shared = [...A].filter((w) => B.has(w));
    const union = new Set([...A, ...B]);
    const jaccard = shared.length / union.size;
    const containment = shared.length / Math.min(A.size, B.size);
    const percent = Math.round((jaccard * 0.5 + containment * 0.5) * 100);
    return { percent, shared: shared.sort(), jaccard: Math.round(jaccard * 100), containment: Math.round(containment * 100) };
  }

  function highlightShared(text, shared) {
    const set = new Set(shared);
    return esc(text).replace(/\b[\p{L}\p{N}'’]+\b/gu, (w) => (set.has(w.toLowerCase()) ? `<mark>${w}</mark>` : w));
  }

  WT.MISSPELL = MISSPELL;
  WT.spellIssues = spellIssues;
  WT.fixSpelling = fixSpelling;
  WT.punctuationCheck = punctuationCheck;
  WT.grammarCheck = grammarCheck;
  WT.styleNotes = styleNotes;
  WT.proofread = proofread;
  WT.similarity = similarity;
  WT.highlightShared = highlightShared;
  WT.contentTokens = contentTokens;
})(window.WT);
