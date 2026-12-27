// Builds the app's English dictionary from WordNet 3.1 (definitions, parts of
// speech, usage frequency) and the CMU Pronouncing Dictionary (pronunciation,
// converted to IPA). Data files are read as text; nothing from them is run.
// Usage: node build-dict.mjs <wordnet dict dir> <cmu index.js> <out.json>
import fs from 'node:fs';
import path from 'node:path';

const [wnDir, cmuFile, outFile] = process.argv.slice(2);

// ── CMU → IPA ──
const cmu = new Map();
for (const m of fs.readFileSync(cmuFile, 'utf8').matchAll(/^\s*"([^"]+)":\s*"([^"]+)",?$/gm)) {
  if (!cmu.has(m[1])) cmu.set(m[1], m[2]);
}
const V = { AA: 'ɑ', AE: 'æ', AH: 'ʌ', AO: 'ɔ', AW: 'aʊ', AY: 'aɪ', EH: 'ɛ', ER: 'ɝ', EY: 'eɪ', IH: 'ɪ', IY: 'i', OW: 'oʊ', OY: 'ɔɪ', UH: 'ʊ', UW: 'u' };
const C = { B: 'b', CH: 'tʃ', D: 'd', DH: 'ð', F: 'f', G: 'ɡ', HH: 'h', JH: 'dʒ', K: 'k', L: 'l', M: 'm', N: 'n', NG: 'ŋ', P: 'p', R: 'ɹ', S: 's', SH: 'ʃ', T: 't', TH: 'θ', V: 'v', W: 'w', Y: 'j', Z: 'z', ZH: 'ʒ' };
// Consonant pairs that can start an English syllable (so stress goes before them).
const ONSETS = new Set(['pl', 'pɹ', 'bl', 'bɹ', 'tɹ', 'dɹ', 'kl', 'kɹ', 'kw', 'ɡl', 'ɡɹ', 'fl', 'fɹ', 'θɹ', 'ʃɹ', 'sl', 'sm', 'sn', 'sp', 'st', 'sk', 'sw', 'tw', 'dw', 'pj', 'bj', 'kj', 'fj', 'mj', 'vj', 'hj']);
function toIPA(arpa) {
  const segs = arpa.split(' ').map((p) => {
    const m = p.match(/^([A-Z]+)([012])?$/);
    if (!m) return null;
    const [, ph, st] = m;
    if (V[ph]) {
      let v = V[ph];
      if (ph === 'AH' && st === '0') v = 'ə';
      if (ph === 'ER' && st !== '1') v = 'ɚ';
      return { v: true, s: v, stress: st };
    }
    return { v: false, s: C[ph] || '' };
  });
  if (segs.some((x) => !x)) return '';
  const vowels = segs.filter((x) => x.v).length;
  const out = [];
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    if (seg.v && (seg.stress === '1' || seg.stress === '2') && vowels > 1) {
      // Mark stress before the syllable's onset: up to two consonants that can start a syllable.
      let k = out.length;
      const prev1 = i > 0 && !segs[i - 1].v ? segs[i - 1].s : null;
      const prev2 = i > 1 && !segs[i - 2].v && prev1 ? segs[i - 2].s : null;
      if (prev1) k -= 1;
      if (prev2 && ONSETS.has(prev2 + prev1)) k -= 1;
      out.splice(k, 0, seg.stress === '1' ? 'ˈ' : 'ˌ');
    }
    out.push(seg.s);
  }
  return `/${out.join('')}/`;
}

// ── WordNet ──
const POS = { noun: 'Noun', verb: 'Verb', adj: 'Adjective', adv: 'Adverb' };
const words = new Map(); // word -> { pos, count, offset, file }
for (const f of Object.keys(POS)) {
  const data = fs.readFileSync(path.join(wnDir, `data.${f}`), 'latin1');
  for (const line of fs.readFileSync(path.join(wnDir, `index.${f}`), 'latin1').split('\n')) {
    if (!line || line.startsWith(' ')) continue;
    const t = line.trim().split(' ');
    const lemma = t[0];
    if (!/^[a-z]+(-[a-z]+)?$/.test(lemma) || lemma.length < 2) continue; // single plain words
    const pCnt = Number(t[3]);
    const tagged = Number(t[5 + pCnt]);
    const firstOffset = t[6 + pCnt];
    const prev = words.get(lemma);
    if (!prev || tagged > prev.count) words.set(lemma, { pos: POS[f], count: tagged, total: (prev?.total || 0) + tagged, offset: firstOffset, data });
    else prev.total += tagged;
  }
}

// The gloss of a synset: its definition, without the example sentences.
// A synset's offset is its byte position in the data file (read as latin1, so
// one character per byte).
const lineAt = (data, offset) => { const i = Number(offset); return data.slice(i, data.indexOf('\n', i)); };
function gloss(data, offset) {
  const line = lineAt(data, offset);
  if (!line.startsWith(offset)) return '';
  let g = line.slice(line.indexOf('| ') + 2).trim();
  g = g.split(/;\s*"/)[0].replace(/"/g, '').trim().replace(/;$/, '');
  return g ? g[0].toUpperCase() + g.slice(1) : '';
}

// Is the word written with a capital in its synset (a proper name: a place, person…)?
function isProper(data, offset, word) {
  const line = lineAt(data, offset);
  const t = line.split(' ');
  const n = parseInt(t[3], 16);
  for (let k = 0; k < n; k++) {
    const w = t[4 + k * 2].replace(/\(.*\)$/, '');
    if (w.toLowerCase() === word) return w !== word;
  }
  return false;
}
const TAXON = /^(a |any |the )?(genus|family|order|class|subclass|phylum|division|suborder|subfamily|superfamily|tribe|subgenus|subphylum|superorder|infraorder) /i;
const TAXON_END = /(idae|aceae|ales|ineae|iformes|oidea|inae|phyta|mycetes|opsida)$/;

const out = [];
let dropped = 0;
for (const [word, w] of words) {
  const def = gloss(w.data, w.offset);
  if (!def) continue;
  const arpa = cmu.get(word);
  // Words without a CMU pronunciation are kept unless they're scientific names,
  // proper names or abbreviations.
  if (!arpa && (TAXON.test(def) || TAXON_END.test(word) || isProper(w.data, w.offset, word) || !/[aeiouy]/.test(word) || /abbreviation/i.test(def))) { dropped++; continue; }
  if (arpa && isProper(w.data, w.offset, word) && !w.total) { dropped++; continue; }
  out.push([word, w.pos, arpa ? toIPA(arpa) : '', def, w.total]);
}
console.log('dropped', dropped);
// Most used first (by WordNet's tagged-corpus counts), then words with a
// pronunciation (the more common ones), then A–Z.
out.sort((a, b) => b[4] - a[4] || (b[2] ? 1 : 0) - (a[2] ? 1 : 0) || a[0].localeCompare(b[0]));
fs.writeFileSync(outFile, JSON.stringify(out.map((r) => r.slice(0, 4))));
console.log('words:', out.length, 'bytes:', fs.statSync(outFile).size);
console.log(out.slice(0, 8).map((r) => r.slice(0, 4).join(' | ')).join('\n'));
console.log(out.slice(20000, 20004).map((r) => r.slice(0, 4).join(' | ')).join('\n'));
