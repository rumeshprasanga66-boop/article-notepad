'use strict';

/* Shared text engine for the writing toolbox. Nothing leaves the browser. */

window.WT = window.WT || {};

(function (WT) {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  function words(text) {
    return text.match(/[\p{L}\p{N}'’]+/gu) || [];
  }

  function wordCount(text) {
    return words(text).length;
  }

  function splitSentences(text) {
    const out = [];
    const rx = /[^.!?\n]+[.!?]+["'”’)]*|[^.!?\n]+$/g;
    let m;
    while ((m = rx.exec(text)) !== null) {
      const trimmed = m[0].trim();
      if (trimmed) out.push(trimmed);
    }
    return out;
  }

  function paragraphsOf(text) {
    return text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  }

  function syllablesIn(word) {
    const s = String(word).toLowerCase().replace(/[^a-z]/g, '');
    if (!s) return 0;
    if (s.length <= 3) return 1;
    const t = s.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
    const groups = t.match(/[aeiouy]{1,2}/g);
    return Math.max(1, groups ? groups.length : 1);
  }

  function totalSyllables(text) {
    return words(text).reduce((sum, w) => sum + syllablesIn(w), 0);
  }

  function tidy(text) {
    return text
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/[ \t]+([,.;:!?])/g, '$1')
      .replace(/([,.;:!?])(?=[\p{L}])/gu, '$1 ')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function capSentences(text) {
    return text.replace(/(^|[.!?]\s+|\n\s*)([a-z])/g, (all, lead, ch) => lead + ch.toUpperCase());
  }

  /* ------------------------------------------------------------ word diff */

  function tokenize(text) {
    return String(text).match(/\s+|[^\s]+/g) || [];
  }

  function diffTokens(aText, bText) {
    const A = tokenize(aText);
    const B = tokenize(bText);
    if (A.length * B.length > 4e6) {
      return [{ op: '-', text: aText }, { op: '+', text: bText }];
    }
    const n = A.length;
    const m = B.length;
    const dp = new Int32Array((n + 1) * (m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        dp[i * (m + 1) + j] = A[i] === B[j]
          ? dp[(i + 1) * (m + 1) + j + 1] + 1
          : Math.max(dp[(i + 1) * (m + 1) + j], dp[i * (m + 1) + j + 1]);
      }
    }
    const ops = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (A[i] === B[j]) {
        ops.push({ op: '=', text: A[i] });
        i += 1;
        j += 1;
      } else if (dp[(i + 1) * (m + 1) + j] >= dp[i * (m + 1) + j + 1]) {
        ops.push({ op: '-', text: A[i] });
        i += 1;
      } else {
        ops.push({ op: '+', text: B[j] });
        j += 1;
      }
    }
    while (i < n) ops.push({ op: '-', text: A[i++] });
    while (j < m) ops.push({ op: '+', text: B[j++] });
    return ops;
  }

  function diffHtml(aText, bText) {
    let html = '';
    let buf = '';
    let mode = '=';
    const flush = () => {
      if (!buf) return;
      if (mode === '=') html += esc(buf);
      else if (mode === '-') html += '<del>' + esc(buf) + '</del>';
      else html += '<ins>' + esc(buf) + '</ins>';
      buf = '';
    };
    for (const op of diffTokens(aText, bText)) {
      if (op.op !== mode) {
        flush();
        mode = op.op;
      }
      buf += op.text;
    }
    flush();
    return html;
  }

  function changedWords(aText, bText) {
    let removed = 0;
    let added = 0;
    for (const op of diffTokens(aText, bText)) {
      if (!op.text.trim()) continue;
      if (op.op === '-') removed += 1;
      if (op.op === '+') added += 1;
    }
    return { removed, added };
  }

  /* ----------------------------------------------------------- readability */

  function easeLabel(fre) {
    if (!Number.isFinite(fre)) return 'not enough text';
    if (fre >= 90) return 'very easy, about 5th grade';
    if (fre >= 80) return 'easy, about 6th grade';
    if (fre >= 70) return 'fairly easy, about 7th grade';
    if (fre >= 60) return 'plain English, 8th to 9th grade';
    if (fre >= 50) return 'fairly hard, 10th to 12th grade';
    if (fre >= 30) return 'hard, college level';
    return 'very hard, graduate level';
  }

  function readability(text) {
    const w = words(text);
    const sentenceList = splitSentences(text);
    const s = Math.max(1, sentenceList.length);
    const syl = totalSyllables(text);
    const per = Math.max(1, w.length);
    const chars = text.replace(/\s/g, '').length;
    const complex = w.filter((x) => syllablesIn(x) >= 3).length;

    const fre = 206.835 - 1.015 * (per / s) - 84.6 * (syl / per);
    const fk = 0.39 * (per / s) + 11.8 * (syl / per) - 15.59;
    const fog = 0.4 * (per / s + 100 * (complex / per));
    const smog = sentenceList.length >= 3 ? 1.043 * Math.sqrt(complex * (30 / s)) + 3.1291 : Number.NaN;
    const ari = 4.71 * (chars / per) + 0.5 * (per / s) - 21.43;
    const cli = 0.0588 * ((chars / per) * 100) - 0.296 * ((s / per) * 100) - 15.8;

    const first100 = w.slice(0, 100);
    let easy = 0;
    let hard = 0;
    for (const word of first100) {
      if (syllablesIn(word) <= 2) easy += 1;
      else hard += 3;
    }
    const lwSentences = Math.max(1, splitSentences(first100.join(' ')).length);
    const lwRaw = (easy + hard) / lwSentences;
    const linsear = lwRaw > 20 ? lwRaw / 2 : (lwRaw - 2) / 2;

    const grades = [fk, fog, ari, cli, linsear].filter((n) => Number.isFinite(n));
    const average = grades.reduce((a, b) => a + b, 0) / Math.max(1, grades.length);

    return { words: w.length, sentences: sentenceList.length, syllables: syl, fre, fk, fog, smog, ari, cli, linsear, average, label: easeLabel(fre), sentenceList };
  }

  function hardSentences(text, minWords) {
    return splitSentences(text)
      .map((s) => ({ s, n: wordCount(s), score: wordCount(s) + words(s).filter((w) => syllablesIn(w) >= 3).length * 2 }))
      .filter((x) => x.n >= (minWords || 22))
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);
  }

  WT.esc = esc;
  WT.clamp = clamp;
  WT.words = words;
  WT.wordCount = wordCount;
  WT.splitSentences = splitSentences;
  WT.paragraphsOf = paragraphsOf;
  WT.syllablesIn = syllablesIn;
  WT.totalSyllables = totalSyllables;
  WT.tidy = tidy;
  WT.capSentences = capSentences;
  WT.tokenize = tokenize;
  WT.diffTokens = diffTokens;
  WT.diffHtml = diffHtml;
  WT.changedWords = changedWords;
  WT.easeLabel = easeLabel;
  WT.readability = readability;
  WT.hardSentences = hardSentences;
})(window.WT);
