'use strict';

/* Counters and converters: numbers, case, lorem, fancy text, citations. */

(function (WT) {
  const { words, wordCount, splitSentences, paragraphsOf, syllablesIn, totalSyllables, esc, clamp } = WT;

  const STOP = new Set(("a an the and or but if then than that this these those of in on at to for from with without by as is are was were be been being it its their there here he she they we you i not no do does did have has had will would can could should may might must about into over under more most other some such only own same so very just also it's we're they're you're that's there's don't doesn't isn't aren't wasn't weren't can't won't i'm i've").split(' '));

  function stats(text) {
    const w = words(text);
    const sentences = splitSentences(text);
    const paras = paragraphsOf(text);
    const chars = text.length;
    const charsNoSpace = text.replace(/\s/g, '').length;

    const freq = new Map();
    for (const word of w) {
      const k = word.toLowerCase();
      if (k.length < 3 || STOP.has(k)) continue;
      freq.set(k, (freq.get(k) || 0) + 1);
    }
    const density = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)
      .map(([term, count]) => ({ term, count, pct: w.length ? (count / w.length) * 100 : 0 }));

    return {
      words: w.length,
      chars,
      charsNoSpace,
      sentences: sentences.length,
      paragraphs: paras.length,
      reading: w.length / 230,
      speaking: w.length / 130,
      syllables: totalSyllables(text),
      density,
      sentencesList: sentences,
    };
  }

  function keywordRows(density) {
    if (!density.length) return '<p class="wt-muted">No repeated keywords yet.</p>';
    return `<table class="wt-table"><thead><tr><th>Term</th><th>Count</th><th>Density</th></tr></thead><tbody>${
      density.map((d) => `<tr><td>${esc(d.term)}</td><td class="num">${d.count}</td><td class="num">${d.pct.toFixed(1)}%</td></tr>`).join('')
    }</tbody></table>`;
  }

  /* ---------------------------------------------------------------- case */

  function titleCase(text, style) {
    const SMALL_AP = new Set('a an and at but by for in nor of on or so the to up yet'.split(' '));
    const SMALL_CHICAGO = new Set('a an and as at but by for from in into nor of on onto or over per the to up via with within without'.split(' '));
    const small = style === 'chicago' ? SMALL_CHICAGO : SMALL_AP;
    const sentences = String(text).split(/([.!?:]\s+)/);

    return sentences.map((chunk) => {
      if (/^[.!?:]\s+$/.test(chunk)) return chunk;
      const parts = chunk.split(/(\s+)/);
      let wordIndex = 0;
      const lastWord = parts.filter((p) => p.trim()).length - 1;
      return parts.map((p) => {
        if (!p.trim()) return p;
        const isLast = wordIndex === lastWord;
        wordIndex += 1;
        if (/^[A-Z0-9]{2,}$/.test(p) || /[a-z][A-Z]/.test(p)) return p;
        const lower = p.toLowerCase();
        if (style !== 'sentence' && !isLast && wordIndex > 1 && small.has(lower.replace(/[^a-z]/g, ''))) return lower;
        return lower.replace(/(^|[-/])([a-z])/g, (m, sep, ch) => sep + ch.toUpperCase());
      }).join('');
    }).join('');
  }

  function convertCase(text, mode) {
    switch (mode) {
      case 'upper': return text.toUpperCase();
      case 'lower': return text.toLowerCase();
      case 'title': return titleCase(text, 'ap');
      case 'sentence': {
        const lower = text.toLowerCase();
        return lower.replace(/(^|[.!?]\s+|\n)([a-z])/g, (m, lead, ch) => lead + ch.toUpperCase());
      }
      case 'capitalized': return text.replace(/\b[\p{L}]/gu, (ch) => ch.toUpperCase());
      case 'alternating': {
        let i = 0;
        return [...text].map((ch) => {
          if (!/\p{L}/u.test(ch)) return ch;
          const out = i % 2 === 0 ? ch.toLowerCase() : ch.toUpperCase();
          i += 1;
          return out;
        }).join('');
      }
      case 'inverse': {
        return [...text].map((ch) => {
          if (ch === ch.toLowerCase()) return ch.toUpperCase();
          if (ch === ch.toUpperCase()) return ch.toLowerCase();
          return ch;
        }).join('');
      }
      default: return text;
    }
  }

  /* --------------------------------------------------------------- lorem */

  const LOREM = ('lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum').split(' ');

  function loremWords(n) {
    const out = [];
    for (let i = 0; i < n; i++) out.push(LOREM[Math.floor(Math.random() * LOREM.length)]);
    return out;
  }

  function loremSentence() {
    const n = 6 + Math.floor(Math.random() * 8);
    const s = loremWords(n).join(' ');
    return s.charAt(0).toUpperCase() + s.slice(1) + '.';
  }

  function lorem(kind, count, asHtml) {
    const n = clamp(parseInt(count, 10) || 3, 1, 50);
    if (kind === 'words') return loremWords(n).join(' ');
    if (kind === 'sentences') {
      return Array.from({ length: n }, loremSentence).join(' ');
    }
    if (kind === 'list') {
      const items = Array.from({ length: n }, () => loremSentence().replace(/\.$/, ''));
      return asHtml ? `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>` : items.map((i) => `- ${i}`).join('\n');
    }
    const paras = Array.from({ length: n }, () => {
      const k = 3 + Math.floor(Math.random() * 3);
      return Array.from({ length: k }, loremSentence).join(' ');
    });
    return asHtml ? paras.map((p) => `<p>${p}</p>`).join('') : paras.join('\n\n');
  }

  /* ---------------------------------------------------------- fancy text */

  function rangeMap(upperBase, lowerBase, exceptions, digitBase) {
    const map = {};
    for (let i = 0; i < 26; i++) {
      const up = String.fromCodePoint(upperBase + i);
      const low = String.fromCodePoint(lowerBase + i);
      map[String.fromCharCode(65 + i)] = exceptions[String.fromCharCode(65 + i)] || up;
      map[String.fromCharCode(97 + i)] = exceptions[String.fromCharCode(97 + i)] || low;
    }
    if (digitBase) for (let i = 0; i < 10; i++) map[String(i)] = String.fromCodePoint(digitBase + i);
    return map;
  }

  const STYLES = {
    bold: rangeMap(0x1d400, 0x1d41a, {}, 0x1d7ce),
    italic: rangeMap(0x1d434, 0x1d44e, { h: 'ℎ' }),
    boldItalic: rangeMap(0x1d468, 0x1d482, {}),
    script: rangeMap(0x1d49c, 0x1d4b6, {
      B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ',
      e: 'ℯ', g: 'ℊ', o: 'ℴ',
    }),
    boldScript: rangeMap(0x1d4d0, 0x1d4ea, {}),
    fraktur: rangeMap(0x1d504, 0x1d51e, { C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' }),
    doubleStruck: rangeMap(0x1d538, 0x1d552, { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' }, 0x1d7d8),
    monospace: rangeMap(0x1d670, 0x1d68a, {}, 0x1d7f6),
    sansBold: rangeMap(0x1d5d4, 0x1d5ee, {}, 0x1d7ec),
    sansItalic: rangeMap(0x1d608, 0x1d622, {}),
    fullwidth: rangeMap(0xff21, 0xff41, {}, 0xff10),
    circled: rangeMap(0x24b6, 0x24d0, {}, null),
    parenthesized: rangeMap(0x249c, 0x249c, {}),
  };

  const SMALLCAPS = { a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'Q', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ' };
  const UPSIDE = { a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z', A: '∀', B: '𐐒', C: 'Ɔ', D: '◖', E: 'Ǝ', F: 'Ⅎ', G: '⅁', H: 'H', I: 'I', J: 'ſ', K: 'ʞ', L: '˥', M: 'W', N: 'N', O: 'O', P: 'Ԁ', Q: 'Ό', R: 'ᴚ', S: 'S', T: '⊥', U: '∩', V: 'Λ', W: 'M', X: 'X', Y: '⅄', Z: 'Z', '.': '˙', ',': "'", '?': '¿', '!': '¡', "'": ',', '"': '„', '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{' };

  function fancy(text, style) {
    if (style === 'smallcaps') return [...text].map((c) => SMALLCAPS[c] || SMALLCAPS[c.toLowerCase()] || c).join('');
    if (style === 'upside') return [...text].reverse().map((c) => UPSIDE[c] || c).join('');
    if (style === 'strike') return [...text].map((c) => (c === ' ' ? c : c + '\u0336')).join('');
    if (style === 'underline') return [...text].map((c) => (c === ' ' ? c : c + '\u0332')).join('');
    if (style === 'slash') return [...text].map((c) => (c === ' ' ? c : c + '\u0338')).join('');
    if (style === 'wide') return [...text].join(' ');
    if (style === 'mock') {
      let i = 0;
      return [...text].map((c) => {
        if (!/\p{L}/u.test(c)) return c;
        const out = i % 2 === 0 ? c.toLowerCase() : c.toUpperCase();
        i += 1;
        return out;
      }).join('');
    }
    const map = STYLES[style];
    if (!map) return text;
    return [...text].map((c) => map[c] || c).join('');
  }

  const STYLE_NAMES = [
    ['bold', 'Bold'], ['italic', 'Italic'], ['boldItalic', 'Bold italic'], ['script', 'Script'],
    ['boldScript', 'Bold script'], ['fraktur', 'Fraktur'], ['doubleStruck', 'Double struck'],
    ['monospace', 'Monospace'], ['sansBold', 'Sans bold'], ['sansItalic', 'Sans italic'],
    ['smallcaps', 'Small caps'], ['fullwidth', 'Full width'], ['circled', 'Circled'],
    ['upside', 'Upside down'], ['strike', 'Strikethrough'], ['underline', 'Underline'],
    ['slash', 'Slashed'], ['wide', 'Wide'], ['mock', 'Mocking'], ['parenthesized', 'Parenthesised'],
  ];

  /* ------------------------------------------------------------ citations */

  function splitAuthor(raw) {
    const a = (raw || '').trim();
    if (!a) return { family: '', given: '' };
    if (a.includes(',')) {
      const [family, given] = a.split(',').map((s) => s.trim());
      return { family, given: given || '' };
    }
    const parts = a.split(/\s+/);
    const family = parts.pop() || '';
    return { family, given: parts.join(' ') };
  }

  function initials(given) {
    return given.split(/\s+/).filter(Boolean).map((n) => {
      if (n.includes('.')) return n.toUpperCase();
      return n.charAt(0).toUpperCase() + '.';
    }).join(' ');
  }

  function citation(f, style) {
    const { family, given } = splitAuthor(f.author);
    const title = (f.title || 'Title of the work').trim();
    const container = (f.container || '').trim();
    const year = (f.year || 'n.d.').trim();
    const url = (f.url || '').trim();
    const accessed = (f.accessed || '').trim();
    const publisher = (f.publisher || '').trim();
    const ini = initials(given);
    const dateAccess = accessed || 'today';

    switch (style) {
      case 'mla':
        return `${family ? `${family}, ${given}. ` : ''}"${title}." ${container ? `${container}, ` : ''}${year}${url ? `, ${url}` : ''}.`;
      case 'chicago':
        return `${family ? `${family}, ${given}. ` : ''}"${title}." ${container ? `${container} ` : ''}(${year})${url ? `. ${url}` : ''}.`;
      case 'harvard':
        return `${family ? `${family}, ${ini ? `${ini} ` : ''}` : ''}(${year}) '${title}', ${container || publisher || 'Publication'}${url ? `. Available at: ${url} (Accessed: ${dateAccess})` : ''}.`;
      case 'ieee':
        return `${family ? `${ini} ${family}, ` : ''}"${title}," ${container ? `${container}, ` : ''}${year}${url ? `. [Online]. Available: ${url}` : ''}.`;
      case 'vancouver':
        return `${family ? `${family} ${ini ? `${ini.replace(/\./g, '')} ` : ''}` : ''}${title}. ${container ? `${container}. ` : ''}${year}${url ? `. Available from: ${url}` : ''}.`;
      default:
        return `${family ? `${family}, ${ini ? `${ini} ` : ''}` : ''}(${year}). ${title}. ${container || publisher}${url ? `. ${url}` : ''}.`;
    }
  }

  const CITATION_STYLES = [['apa', 'APA 7'], ['mla', 'MLA 9'], ['chicago', 'Chicago'], ['harvard', 'Harvard'], ['ieee', 'IEEE'], ['vancouver', 'Vancouver']];

  function citations(f) {
    return CITATION_STYLES.map(([id, name]) => `<div class="wt-block"><b>${esc(name)}</b><p class="wt-cite">${esc(citation(f, id))}</p></div>`).join('');
  }

  /* ------------------------------------------------------------ estimates */

  function wordsToPages(count, spacing) {
    const perPage = spacing === 'double' ? 250 : spacing === 'onehalf' ? 330 : 500;
    const n = Math.max(0, parseInt(count, 10) || 0);
    return { perPage, pages: n / perPage, words: n };
  }

  WT.stats = stats;
  WT.keywordRows = keywordRows;
  WT.titleCase = titleCase;
  WT.convertCase = convertCase;
  WT.lorem = lorem;
  WT.fancy = fancy;
  WT.STYLE_NAMES = STYLE_NAMES;
  WT.citation = citation;
  WT.citations = citations;
  WT.CITATION_STYLES = CITATION_STYLES;
  WT.wordsToPages = wordsToPages;
  WT.syllablesIn = syllablesIn;
})(window.WT);
