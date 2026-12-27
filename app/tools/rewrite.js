'use strict';

/* Rule-based rewriting. Every change is shown to the reader as a diff. */

(function (WT) {
  const { tidy, capSentences, splitSentences } = WT;

  const CONTRACT = [
    [/\bdo not\b/gi, "don't"], [/\bdoes not\b/gi, "doesn't"], [/\bdid not\b/gi, "didn't"],
    [/\bis not\b/gi, "isn't"], [/\bare not\b/gi, "aren't"], [/\bwas not\b/gi, "wasn't"],
    [/\bwere not\b/gi, "weren't"], [/\bcannot\b/gi, "can't"], [/\bcan not\b/gi, "can't"],
    [/\bwill not\b/gi, "won't"], [/\bwould not\b/gi, "wouldn't"], [/\bshould not\b/gi, "shouldn't"],
    [/\bcould not\b/gi, "couldn't"], [/\bhave not\b/gi, "haven't"], [/\bhas not\b/gi, "hasn't"],
    [/\bit is\b/gi, "it's"], [/\bthat is\b/gi, "that's"], [/\bthere is\b/gi, "there's"],
    [/\bthey are\b/gi, "they're"], [/\bwe are\b/gi, "we're"], [/\byou are\b/gi, "you're"],
    [/\bI am\b/g, "I'm"], [/\bwe will\b/gi, "we'll"], [/\byou will\b/gi, "you'll"],
    [/\bwe have\b/gi, "we've"], [/\bthey have\b/gi, "they've"],
  ];

  const EXPAND = [
    [/\bcan't\b/gi, 'cannot'], [/\bwon't\b/gi, 'will not'], [/\bdon't\b/gi, 'do not'],
    [/\bdoesn't\b/gi, 'does not'], [/\bdidn't\b/gi, 'did not'], [/\bisn't\b/gi, 'is not'],
    [/\baren't\b/gi, 'are not'], [/\bwasn't\b/gi, 'was not'], [/\bweren't\b/gi, 'were not'],
    [/\bshouldn't\b/gi, 'should not'], [/\bcouldn't\b/gi, 'could not'], [/\bwouldn't\b/gi, 'would not'],
    [/\bhaven't\b/gi, 'have not'], [/\bhasn't\b/gi, 'has not'], [/\bit's\b/gi, 'it is'],
    [/\bthat's\b/gi, 'that is'], [/\bthere's\b/gi, 'there is'], [/\bthey're\b/gi, 'they are'],
    [/\bwe're\b/gi, 'we are'], [/\byou're\b/gi, 'you are'], [/\bI'm\b/g, 'I am'],
    [/\bwe'll\b/gi, 'we will'], [/\byou'll\b/gi, 'you will'], [/\bwe've\b/gi, 'we have'],
    [/\bthey've\b/gi, 'they have'], [/\blet's\b/gi, 'let us'], [/\bI've\b/g, 'I have'],
  ];

  const ABBREV = [
    [/\be\.g\.,?\s*/gi, 'for example, '], [/\bi\.e\.,?\s*/gi, 'that is, '],
    [/\betc\./gi, 'and so on'], [/\bvs\.\s*/gi, 'versus '], [/\bapprox\.\s*/gi, 'approximately '],
  ];

  const LEX = {
    formal: {
      get: 'obtain', got: 'received', help: 'assist', helps: 'assists', show: 'demonstrate',
      shows: 'demonstrates', buy: 'purchase', need: 'require', needs: 'requires', start: 'begin',
      starts: 'begins', end: 'conclude', big: 'substantial', small: 'minor', kids: 'children',
      guys: 'people', okay: 'acceptable', thing: 'matter', things: 'matters', stuff: 'material',
      ask: 'request', find: 'identify', use: 'employ', make: 'produce', look: 'examine',
      tell: 'inform', put: 'place', want: 'wish', fix: 'resolve', try: 'attempt',
    },
    plain: {
      utilize: 'use', utilise: 'use', facilitate: 'help', demonstrate: 'show',
      approximately: 'about', commence: 'start', terminate: 'end', endeavour: 'try',
      endeavor: 'try', ascertain: 'find out', numerous: 'many', purchase: 'buy',
      obtain: 'get', require: 'need', additional: 'more', subsequently: 'later',
      furthermore: 'also', moreover: 'also', additionally: 'also', consequently: 'so',
      regarding: 'about', initiate: 'start', leverage: 'use', optimize: 'improve',
      methodology: 'method', paradigm: 'model', substantial: 'large', sufficient: 'enough',
      assist: 'help', inquire: 'ask', prior: 'earlier', aforementioned: 'earlier',
      henceforth: 'from now on', notwithstanding: 'despite',
    },
    casual: {
      obtain: 'get', assist: 'help', demonstrate: 'show', purchase: 'buy', require: 'need',
      commence: 'start', terminate: 'end', utilize: 'use', approximately: 'about',
      subsequently: 'later', additionally: 'also', however: 'but', therefore: 'so',
      regarding: 'about', sufficient: 'enough', numerous: 'many', inquire: 'ask',
      individual: 'person', endeavor: 'try',
    },
    vivid: {
      big: 'enormous', large: 'vast', small: 'tiny', fast: 'rapid', quick: 'swift',
      slow: 'sluggish', good: 'solid', bad: 'dire', many: 'countless', hard: 'gruelling',
      hot: 'sweltering', cold: 'freezing', tired: 'drained', happy: 'elated', sad: 'gutted',
    },
    playful: {
      good: 'great', very: 'super', problem: 'hiccup', big: 'whopping', small: 'teeny',
      fast: 'zippy', difficult: 'fiddly', interesting: 'neat', serious: 'weighty',
    },
    urgent: { soon: 'today', later: 'now', eventually: 'now', should: 'need to', consider: 'decide now' },
  };

  function matchCase(src, rep) {
    if (src.length > 1 && src === src.toUpperCase() && /[A-Z]/.test(src)) return rep.toUpperCase();
    if (/^[A-Z]/.test(src)) return rep.charAt(0).toUpperCase() + rep.slice(1);
    return rep;
  }

  function mapWords(map) {
    return (text) => text.replace(/\b[\p{L}'’-]+\b/gu, (w) => {
      const key = w.toLowerCase();
      if (!Object.prototype.hasOwnProperty.call(map, key)) return w;
      return matchCase(w, map[key]);
    });
  }

  const applyAll = (pairs) => (text) => pairs.reduce((acc, [rx, rep]) => acc.replace(rx, rep), text);

  const contract = applyAll(CONTRACT);
  const expandContractions = applyAll(EXPAND);
  const expandAbbrev = applyAll(ABBREV);

  const dropFillers = applyAll([
    [/\bin order to\b/gi, 'to'],
    [/\bdue to the fact that\b/gi, 'because'],
    [/\bat this point in time\b/gi, 'now'],
    [/\bin the event that\b/gi, 'if'],
    [/\bit is important to note that\b/gi, ''],
    [/\bit should be noted that\b/gi, ''],
    [/\bneedless to say,?\s*/gi, ''],
    [/\bas a matter of fact,?\s*/gi, ''],
    [/\bfor all intents and purposes,?\s*/gi, ''],
    [/\bwhen it comes to\b/gi, 'for'],
    [/\bthe fact that\b/gi, 'that'],
    [/\beach and every\b/gi, 'every'],
    [/\bfirst and foremost\b/gi, 'first'],
    [/\bvarious different\b/gi, 'various'],
    [/^in today['’]s\b[^,\n]{0,40},\s*/gim, ''],
    [/^in (?:this|the) (?:post|article|guide),?\s*/gim, ''],
    [/\bvery\s+/gi, ''],
    [/\breally\s+/gi, ''],
    [/\bquite\s+/gi, ''],
    [/\bbasically\b,?\s*/gi, ''],
    [/\bactually\b,?\s*/gi, ''],
    [/\bliterally\b\s*/gi, ''],
    [/\bsimply\b\s*/gi, ''],
  ]);

  const dropHedges = applyAll([
    [/\bI think\b,?\s*/gi, ''],
    [/\bI believe\b,?\s*/gi, ''],
    [/\bperhaps\b,?\s*/gi, ''],
    [/\bmaybe\b,?\s*/gi, ''],
    [/\bsort of\b\s*/gi, ''],
    [/\bkind of\b\s*/gi, ''],
    [/\barably\b,?\s*/gi, ''],
    [/\bpossibly\b\s*/gi, ''],
    [/\bsomewhat\b\s*/gi, ''],
    [/\bI would say\b,?\s*/gi, ''],
    [/\bit seems (?:that|to me that)\b\s*/gi, ''],
  ]);

  const addHedges = applyAll([
    [/\balways\b/gi, 'usually'], [/\bnever\b/gi, 'rarely'], [/\bdefinitely\b/gi, 'likely'],
    [/\bguaranteed\b/gi, 'expected'], [/\bimpossible\b/gi, 'unlikely'], [/\bmust\b/gi, 'should'],
    [/\beveryone\b/gi, 'most people'], [/\bnobody\b/gi, 'few people'],
  ]);

  const makeDirect = applyAll([
    [/\bI just wanted to\b/gi, 'I am writing to'],
    [/\bI was wondering if you (?:could|would)\b/gi, 'Please'],
    [/\bWould it be possible to\b/gi, 'Please'],
    [/\bIf it's not too much trouble,?\s*/gi, ''],
    [/\bI hope this (?:email|message) finds you well\.?\s*/gi, ''],
    [/\bSorry to bother you,?\s*but\s*/gi, ''],
    [/\bJust a quick note to say\b/gi, ''],
  ]);

  const makeDiplomatic = applyAll([
    [/\byou must\b/gi, 'it would help if you'],
    [/\byou have to\b/gi, 'you may want to'],
    [/\byou need to\b/gi, 'consider'],
    [/\byou should\b/gi, 'consider'],
    [/\bthat's wrong\b/gi, 'that may not hold'],
    [/\byou failed to\b/gi, 'the draft does not'],
  ]);

  const makeEmpathetic = applyAll([
    [/\byou must\b/gi, 'you may want to'],
    [/\byou need to\b/gi, 'it may help to'],
    [/\byou should\b/gi, 'it might be worth'],
    [/\bobviously\b,?\s*/gi, ''],
    [/\bclearly\b,?\s*/gi, ''],
  ]);

  const makeEnthusiastic = applyAll([
    [/\bgood\b/gi, 'great'], [/\bfine\b/gi, 'excellent'], [/\bokay\b/gi, 'excellent'], [/\bnice\b/gi, 'brilliant'],
  ]);

  function shortenSentence(s) {
    let out = s;
    out = out.replace(/^(?:although|though|while|even though|despite|because|since|when|if)\b[^,]{0,60},\s*/i, '');
    out = out.replace(/^in today['’]s\b[^,]{0,40},\s*/i, '');
    out = out.replace(/^in (?:this|the) (?:post|article|guide),?\s*/i, '');
    out = out.replace(/\s*\((?:[^()]{0,80})\)/g, '');
    out = out.replace(/,\s*(?:which|who|that)\b[^.]{0,80}(?=[.,])/gi, '');
    out = out.replace(/\b(?:in order to|so as to)\b/gi, 'to');
    out = out.replace(/\bin the event that\b/gi, 'if');
    out = out.replace(/\bdue to the fact that\b/gi, 'because');
    out = out.replace(/\b(?:a total of|as a matter of fact|it is worth noting that)\b,?\s*/gi, '');
    out = out.replace(/\s+\b(?:extremely|really|very|quite|rather|somewhat|partly)\b/gi, '');
    out = out.replace(/\b(?:in|at) this (?:moment|point in time)\b/gi, 'now');
    out = out.replace(/\bthe reason why\b/gi, 'why');
    return out.replace(/\s{2,}/g, ' ').trim();
  }

  const shortenText = (text) => capSentences(tidy(splitSentences(text).map((s) => shortenSentence(dropFillers(s))).join(' ')));

  function expandOne(s) {
    let out = expandContractions(s);
    out = expandAbbrev(out);
    out = out.replace(/;\s+/g, '. ');
    out = out.replace(/\b(\w+)\s*&\s*(\w+)\b/g, '$1 and $2');
    return out.replace(/\s{2,}/g, ' ').trim();
  }

  const expandText = (text) => capSentences(tidy(splitSentences(text).map(expandOne).join(' ')));

  const unpackNominalisations = (text) => text
    .replace(/\bthe implementation of\b/gi, 'how we implement')
    .replace(/\bthe utilization of\b/gi, 'the use of')
    .replace(/\bthe optimization of\b/gi, 'how we improve')
    .replace(/\bthe reduction of\b/gi, 'cutting')
    .replace(/\bthe improvement of\b/gi, 'improving')
    .replace(/\bthe analysis of\b/gi, 'analysing')
    .replace(/\bthe creation of\b/gi, 'creating');

  const PIPELINES = {
    standard: [dropFillers, tidy],
    fluency: [tidy, capSentences],
    formal: [expandContractions, mapWords(LEX.formal), dropFillers, tidy, capSentences],
    simple: [mapWords(LEX.plain), dropFillers, tidy, capSentences],
    shorten: [shortenText, dropFillers, tidy, capSentences],
    expand: [expandText, unpackNominalisations, tidy, capSentences],
    creative: [mapWords(LEX.vivid), dropFillers, tidy, capSentences],
    academic: [expandContractions, mapWords(LEX.formal), dropFillers, tidy, capSentences],
    clear: [dropFillers, shortenText, tidy, capSentences],
    concise: [dropFillers, shortenText, tidy, capSentences],
    casual: [contract, mapWords(LEX.casual), tidy, capSentences],
    persuasive: [dropHedges, dropFillers, makeDirect, tidy, capSentences],
    descriptive: [mapWords(LEX.vivid), expandAbbrev, tidy, capSentences],
    friendly: [contract, mapWords(LEX.casual), tidy, capSentences],
    professional: [expandContractions, mapWords(LEX.formal), dropFillers, tidy, capSentences],
    confident: [dropHedges, dropFillers, tidy, capSentences],
    tentative: [addHedges, tidy, capSentences],
    empathetic: [makeEmpathetic, contract, tidy, capSentences],
    authoritative: [dropHedges, makeDirect, dropFillers, tidy, capSentences],
    playful: [contract, mapWords(LEX.playful), tidy, capSentences],
    direct: [makeDirect, dropHedges, dropFillers, tidy, capSentences],
    diplomatic: [makeDiplomatic, tidy, capSentences],
    enthusiastic: [makeEnthusiastic, contract, tidy, capSentences],
    neutral: [dropFillers, tidy, capSentences],
    urgent: [makeDirect, mapWords(LEX.urgent), shortenText, tidy, capSentences],
  };

  function rewrite(text, mode) {
    const steps = PIPELINES[mode] || PIPELINES.standard;
    let out = text;
    for (const step of steps) out = step(out);
    out = tidy(out);
    return capSentences(out);
  }

  WT.rewrite = rewrite;
  WT.shortenText = shortenText;
  WT.expandText = expandText;
  WT.dropFillers = dropFillers;
  WT.TONES = [
    ['formal', 'Formal'], ['casual', 'Casual'], ['friendly', 'Friendly'], ['professional', 'Professional'],
    ['confident', 'Confident'], ['tentative', 'Tentative'], ['persuasive', 'Persuasive'],
    ['empathetic', 'Empathetic'], ['authoritative', 'Authoritative'], ['playful', 'Playful'],
    ['direct', 'Direct'], ['diplomatic', 'Diplomatic'], ['enthusiastic', 'Enthusiastic'],
    ['neutral', 'Neutral'], ['urgent', 'Urgent'],
  ];
  WT.STYLES = [
    ['clear', 'Clear'], ['concise', 'Concise'], ['formal', 'Formal'], ['casual', 'Casual'],
    ['persuasive', 'Persuasive'], ['descriptive', 'Descriptive'], ['simple', 'Simple'], ['academic', 'Academic'],
  ];
  WT.MODES = [
    ['standard', 'Standard'], ['fluency', 'Fluency'], ['formal', 'Formal'], ['simple', 'Simple'],
    ['shorten', 'Shorten'], ['expand', 'Expand'], ['creative', 'Creative'], ['academic', 'Academic'],
  ];
})(window.WT);
