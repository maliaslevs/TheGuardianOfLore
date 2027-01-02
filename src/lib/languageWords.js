// The words of a universe's languages, as they turn up in running text: which
// words of a passage belong to one of them, and what they mean.

const SAID = '\\p{L}\\p{M}\\p{N}\\p{Co}'; // (Co: letters of scripts people draw themselves)
const WORD = new RegExp(`[${SAID}]+(?:['’ʼ\\-‐‑][${SAID}]+)*['’ʼ]?`, 'gu');
const plain = (s) => String(s || '').normalize('NFC').toLowerCase().replace(/[’ʼ]/g, "'").replace(/[‐‑]/g, '-');

// The words of a text and where they are: [{ at, end, key }]
export function wordsIn(text) {
  return [...String(text || '').matchAll(WORD)].map((m) => ({ at: m.index, end: m.index + m[0].length, key: plain(m[0]) }));
}

const withoutNotes = (s) => String(s || '').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
const parse = (s) => { try { const v = JSON.parse(s); return Array.isArray(v) ? v : []; } catch { return []; } };
const LONGEST = 6; // most words looked up together

// What the languages know. `words`: every single word, for the spell check;
// `langs`: for each language, its entries by the words they are made of.
export function makeVocabulary(languages, lexemes) {
  const words = new Set(), langs = languages.map((l) => ({ id: l.id, name: l.name, worldId: l.world_id || '', entries: new Map() }));
  const byId = new Map(langs.map((l) => [l.id, l]));
  const put = (lang, written, entry) => {
    const keys = wordsIn(written).map((w) => w.key);
    if (!keys.length) return;
    keys.forEach((k) => words.add(k));
    const at = keys.join(' '), have = lang.entries.get(at) || [];
    if (!have.some((e) => e.meaning === entry.meaning)) lang.entries.set(at, [...have, entry]);
  };
  for (const x of lexemes) {
    const lang = byId.get(x.language_id);
    if (!lang) continue;
    const entry = { word: x.word, meaning: (x.translation || x.definition || '').trim() };
    for (const form of new Set([x.word, x.romanization, x.native_script])) for (const one of withoutNotes(form).split(/[/,;]/)) put(lang, one, entry);
  }
  // phrases too, once they say what they mean (without that it may just be a note in English)
  for (const l of languages) for (const p of parse(l.phrasebook)) if (p?.phrase && p.translation?.trim()) put(byId.get(l.id), p.phrase, { word: p.phrase, meaning: p.translation.trim(), phrase: true });
  return { words, langs };
}

// A word as it stands in the text: itself, before an English 's, or without a closing quote mark
const forms = (key) => [...new Set([key, key.replace(/'$/, ''), key.replace(/'s$/, '')])];

// Where the known words are in a text: [[start, end]]
export function knownIn(text, words) {
  const out = [];
  if (!words.size) return out;
  for (const w of wordsIn(text)) {
    if (forms(w.key).some((k) => words.has(k))) { out.push([w.at, w.end]); continue; }
    if (!w.key.includes('-')) continue;
    let at = w.at; // joined with a hyphen: each part by itself
    for (const part of w.key.split('-')) { if (forms(part).some((k) => words.has(k))) out.push([at, at + part.length]); at += part.length + 1; }
  }
  return out;
}

const look = (lang, tokens, i) => {
  for (let n = Math.min(LONGEST, tokens.length - i); n >= 1; n--) {
    const last = forms(tokens[i + n - 1].key), before = tokens.slice(i, i + n - 1).map((t) => t.key);
    for (const k of last) { const found = lang.entries.get([...before, k].join(' ')); if (found) return { found, n }; }
  }
  return null;
};
const short = (meaning) => withoutNotes(meaning).replace(/\s*\/\s*/g, '/');

// What a passage says. Only when it is in one of the languages: most of its
// words are, or several in a row (a chant in the middle of an English page).
// { language, text, words: [{ word, meanings }], unknown } or null
export function meaningOf(text, vocabulary, worldId) {
  const tokens = wordsIn(text);
  if (!tokens.length || !vocabulary?.langs.length) return null;
  let best = null;
  for (const lang of vocabulary.langs) {
    const hits = [];
    for (let i = 0; i < tokens.length;) { const f = look(lang, tokens, i); if (f) { hits.push({ i, ...f }); i += f.n; } else i += 1; }
    const count = hits.reduce((s, h) => s + h.n, 0);
    if (count && (!best || count > best.count || (count === best.count && lang.worldId === worldId && best.lang.worldId !== worldId))) best = { lang, hits, count };
  }
  if (!best) return null;
  let parts;
  if (best.count * 2 >= tokens.length) parts = [[0, tokens.length]];
  else { // the stretches of it that are in the language
    parts = [];
    for (const h of best.hits) { const last = parts.at(-1); if (last && last[1] === h.i) last[1] += h.n; else parts.push([h.i, h.i + h.n]); }
    parts = parts.filter(([a, b]) => b - a > 1);
    if (!parts.length) return null;
  }
  const list = new Map(); let unknown = 0;
  const said = parts.map(([from, to]) => {
    let out = '', at = tokens[from].at;
    for (let i = from; i < to;) {
      const h = best.hits.find((x) => x.i === i), end = tokens[i + (h?.n || 1) - 1].end;
      out += text.slice(at, tokens[i].at); at = end;
      if (h) {
        const key = text.slice(tokens[i].at, end).replace(/['’ʼ]$/, ''), meanings = [...new Set(h.found.map((e) => e.meaning).filter(Boolean))];
        out += meanings.length ? short(h.found.find((e) => e.meaning).meaning) : key;
        if (!list.has(plain(key))) list.set(plain(key), { word: key, meanings });
        i += h.n;
      } else { out += text.slice(tokens[i].at, end); unknown += 1; i += 1; }
    }
    return out + (to === tokens.length ? text.slice(at) : '');
  }).join(' … ').replace(/\s+/g, ' ').trim();
  return { language: best.lang.name, text: said, words: [...list.values()], unknown };
}
