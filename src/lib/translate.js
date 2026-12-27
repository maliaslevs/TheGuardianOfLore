// Word-by-word translator between English and a conlang lexicon.

export const classifyPOS = (posName) => {
  const p = (posName || '').toLowerCase();
  if (p.includes('verb') && !p.includes('adverb')) return 'V';
  if (p.includes('noun') || p.includes('pron')) return 'N';
  if (p.includes('adj') || p.includes('adv')) return 'A';
  if (p.includes('prep') || p.includes('post')) return 'P';
  if (p.includes('conj')) return 'C';
  return null;
};

const isPronoun = (l) => (l?.part_of_speech || '').toLowerCase().includes('pron');

export const getStems = (word) => {
  const w = word.toLowerCase().replace(/[^a-z'\- ]/g, '');
  const results = [w];
  if (w.length > 4 && w.endsWith('ing')) results.push(w.slice(0, -3));
  if (w.length > 3 && w.endsWith('ed')) results.push(w.slice(0, -2));
  if (w.length > 3 && w.endsWith('es')) results.push(w.slice(0, -2));
  if (w.length > 2 && w.endsWith('s') && !w.endsWith('ss')) results.push(w.slice(0, -1));
  return results;
};

// "remove / take away (by hand)" → ["remove", "take away"]
const glossesOf = (translation) =>
  (translation || '').toLowerCase().replace(/\([^)]*\)/g, ' ')
    .split(/[\/,;]/).map((g) => g.replace(/\s+/g, ' ').trim()).filter(Boolean);

const add = (map, key, l) => { if (!key) return; (map[key] ||= []); if (!map[key].includes(l)) map[key].push(l); };

export const buildMaps = (lexemes) => {
  const enToCon = {}, conToEn = {};
  // exact glosses first so they win over stemmed ones
  lexemes.forEach((l) => glossesOf(l.translation).forEach((g) => add(enToCon, g, l)));
  lexemes.forEach((l) => glossesOf(l.translation).forEach((g) => getStems(g).slice(1).forEach((s) => add(enToCon, s, l))));
  lexemes.forEach((l) => add(conToEn, (l.word || '').toLowerCase().trim(), l));
  return { enToCon, conToEn };
};

const ARTICLES = ['the', 'a', 'an'];

// Choose among words sharing a meaning: after a verb or pronoun, prefer a non-noun ("bring her back").
const pick = (cands, prev) => {
  if (cands.length > 1 && prev && (prev.role === 'V' || isPronoun(prev.lexeme))) {
    const alt = cands.find((c) => classifyPOS(c.part_of_speech) !== 'N');
    if (alt) return alt;
  }
  return cands[0];
};

// The order of subject, verb and object: each once, and any left out of a saved order at the end.
export const wordOrder = (pattern) => { const own = (Array.isArray(pattern) ? pattern : []).filter((k, i, l) => 'SVO'.includes(k) && k.length === 1 && l.indexOf(k) === i); return [...own, ...['S', 'V', 'O'].filter((k) => !own.includes(k))]; };

const reorderSegment = (seg, pattern) => {
  const vIdx = seg.findIndex((m) => m.role === 'V');
  if (vIdx === -1) return seg;
  const sIdx = seg.slice(0, vIdx).findIndex((m) => m.role === 'N');
  const oRel = seg.slice(vIdx + 1).findIndex((m) => m.role === 'N');
  const entries = [];
  if (sIdx !== -1) entries.push({ role: 'S', idx: sIdx });
  entries.push({ role: 'V', idx: vIdx });
  if (oRel !== -1) entries.push({ role: 'O', idx: vIdx + 1 + oRel });
  const ordered = pattern.filter((r) => entries.some((e) => e.role === r)).map((r) => entries.find((e) => e.role === r));
  const words = ordered.map((e) => seg[e.idx].translated);
  const out = seg.map((m) => ({ ...m }));
  entries.forEach((e, i) => { out[e.idx].translated = words[i]; });
  return out;
};

export const translateText = (input, { maps, isEnToCon, pattern }) => {
  const tokens = input.match(/[\w'-]+|[^\w\s]+/g) || [];
  const map = isEnToCon ? maps.enToCon : maps.conToEn;
  const mapped = [];
  let hits = 0, misses = 0;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!/\w/.test(token)) { mapped.push({ token, translated: token, role: 'PUNCT' }); continue; }
    // Longest multi-word match first (e.g. "thank you", "take away")
    let found = null, span = 1;
    for (let n = Math.min(3, tokens.length - i); n >= 1 && !found; n--) {
      const words = tokens.slice(i, i + n);
      if (words.some((w) => !/\w/.test(w))) continue;
      const phrase = words.join(' ');
      const key = getStems(phrase).find((s) => map[s]);
      if (key) { found = map[key]; span = n; }
    }
    if (found) {
      const prev = [...mapped].reverse().find((m) => m.lexeme);
      const lexeme = pick(found, prev);
      hits++;
      mapped.push({
        token, lexeme, role: classifyPOS(lexeme.part_of_speech),
        translated: isEnToCon ? lexeme.word : (glossesOf(lexeme.translation)[0] || lexeme.translation),
      });
      i += span - 1;
      continue;
    }
    if (isEnToCon && ARTICLES.includes(token.toLowerCase())) continue; // no articles in the conlang
    misses++;
    mapped.push({ token, translated: token, role: null });
  }

  // Reorder each clause (split at punctuation and conjunctions) to the conlang's word order
  const result = [];
  let seg = [];
  const order = wordOrder(pattern);
  const flush = () => { result.push(...reorderSegment(seg, order)); seg = []; };
  mapped.forEach((m) => {
    if (m.role === 'PUNCT' || m.role === 'C') { flush(); result.push(m); } else seg.push(m);
  });
  flush();

  const output = result.map((m) => m.translated).join(' ').replace(/\s+([,.!?;:])/g, '$1');
  return { output, hits, misses };
};