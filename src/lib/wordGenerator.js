/**
 * WordGenerator Engine — modular, seedable, style-aware.
 *
 * New generation algorithms can be registered via registerGenerator()
 * so the feature extends without redesign (phonotactic, root-based,
 * historical sound change, AI-assisted, etc.).
 */

// ── Seeded RNG (mulberry32) ──────────────────────────────────────────
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seed) {
  if (seed == null || seed === '') return Math.random;
  const num = typeof seed === 'number' ? Math.floor(seed) : hashSeed(String(seed));
  return mulberry32(num >>> 0);
}

// ── Default phoneme inventories (fallback when no conlang phonology) ─
const DEFAULTS = {
  consonants: ['b', 'p', 't', 'd', 'k', 'g', 'm', 'n', 'l', 'r', 's', 'f', 'v', 'h', 'w', 'y'],
  vowels: ['a', 'e', 'i', 'o', 'u'],
  structures: ['CV', 'CVC', 'CV', 'VC', 'CVC', 'CCV'],
};

// ── Consonant classification (so styles can bias phoneme selection) ──
const CATEGORIES = {
  stop: ['b', 'p', 't', 'd', 'k', 'g', 'q', 'c'],
  fricative: ['f', 'v', 's', 'z', 'h', 'x', 'kh', 'gh', 'sh', 'zh', 'th', 'dh', 'ch', 'j'],
  nasal: ['m', 'n', 'ng', 'ny', 'ñ'],
  liquid: ['l', 'r', 'rh', 'll', 'rr'],
  approximant: ['w', 'y', 'j', 'wh'],
  affricate: ['ts', 'dz', 'tl', 'tx', 'pf'],
};

function classifyConsonant(c) {
  const lc = c.toLowerCase();
  if (lc.includes("'") || lc.includes('ʔ') || lc.includes('ʼ') || lc.includes('\'')) return 'ejective';
  for (const [cat, list] of Object.entries(CATEGORIES)) {
    if (list.includes(lc)) return cat;
  }
  if (lc.length > 1) {
    for (const [cat, list] of Object.entries(CATEGORIES)) {
      if (list.includes(lc[0])) return cat;
    }
  }
  return 'other';
}

// ── Style profiles ───────────────────────────────────────────────────
const STYLES = {
  random: {
    label: 'Completely Random',
    description: 'Random characters with no syllable structure',
    categories: null,
    structures: ['C', 'V', 'CV', 'CC', 'CVC', 'CCV', 'VC', 'CVCC'],
    transform: (w) => w,
  },
  pronounceable: {
    label: 'Pronounceable',
    description: 'Strictly alternating consonants and vowels, easy to say',
    categories: null,
    alternate: true,
    structures: ['CV', 'CVC', 'VC', 'CV', 'CVC', 'VCCV'],
    transform: (w) => w,
  },
  naturalistic: {
    label: 'Naturalistic',
    description: 'Your syllable shapes, with common and rare sounds as in real languages',
    categories: null,
    uneven: true,
    structures: ['CV', 'CVC', 'CVC', 'CVCC', 'CCV', 'VC', 'CV', 'CVC', 'CCVC'],
    transform: (w) => w,
  },
  alien: {
    label: 'Alien / Exotic',
    description: 'Unusual clusters and glottal sounds',
    categories: ['ejective', 'fricative', 'affricate', 'stop'],
    structures: ['CV', 'CVC', 'CCV', 'CVCC', 'VC', 'CCCV', 'CVC'],
    transform: (w, rng) => {
      if (w.length > 2 && rng() < 0.22) {
        const pos = 1 + Math.floor(rng() * (w.length - 1));
        if (!isVowelChar(w[pos])) w = w.slice(0, pos) + "'" + w.slice(pos);
      }
      return w;
    },
  },
  fantasy: {
    label: 'Fantasy',
    description: 'Melodic and grand with flowing consonants',
    categories: ['liquid', 'approximant', 'nasal', 'fricative'],
    structures: ['CV', 'CVC', 'CVV', 'CCV', 'CVCC', 'CVC', 'CCVC'],
    transform: (w, rng) => {
      if (w.length > 3 && rng() < 0.15) {
        const idx = firstVowelIndex(w);
        if (idx >= 0) w = w.slice(0, idx) + w[idx] + w.slice(idx);
      }
      return w;
    },
  },
  aggressive: {
    label: 'Aggressive / Harsh',
    description: 'Guttural, staccato, harsh consonants',
    categories: ['stop', 'fricative', 'affricate', 'ejective'],
    structures: ['CVC', 'CCVC', 'CVC', 'CCV', 'CVCC', 'VC', 'CVCCV'],
    transform: (w) => w,
  },
  soft: {
    label: 'Soft / Melodic',
    description: 'Gentle, flowing, liquid sounds',
    categories: ['liquid', 'nasal', 'approximant'],
    structures: ['CV', 'CV', 'CVC', 'CVV', 'VCV', 'CVC', 'CCVV'],
    transform: (w, rng) => {
      if (w.length > 3 && rng() < 0.12) {
        const idx = firstVowelIndex(w);
        if (idx >= 0) w = w.slice(0, idx) + w[idx] + w.slice(idx);
      }
      return w;
    },
  },
};

// ── Helpers ─────────────────────────────────────────────────────────
function isVowelChar(ch, vowels) {
  if (!ch) return false;
  if (vowels) return vowels.some((v) => v.toLowerCase() === ch.toLowerCase());
  return 'aeiouàèìòùáéíóúäëïöü'.includes(ch.toLowerCase());
}

function firstVowelIndex(word) {
  for (let i = 0; i < word.length; i++) {
    if ('aeiouàèìòùáéíóúäëïöü'.includes(word[i].toLowerCase())) return i;
  }
  return -1;
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// ── Resolve phonology from the conlang, or fall back to defaults ────
export function resolvePhonology(language) {
  let phon = null;
  try {
    phon = language?.phonology ? JSON.parse(language.phonology) : null;
  } catch {
    phon = null;
  }
  if (phon && (phon.consonants?.length || phon.vowels?.length)) {
    return {
      consonants: phon.consonants?.length ? phon.consonants : DEFAULTS.consonants,
      vowels: phon.vowels?.length ? phon.vowels : DEFAULTS.vowels,
      structures: phon.syllableStructures?.length ? phon.syllableStructures : DEFAULTS.structures,
      hasPhonology: true,
    };
  }
  return { ...DEFAULTS, hasPhonology: false };
}

export function hasConlangPhonology(language) {
  return resolvePhonology(language).hasPhonology;
}

// ── Filter consonants by style category preference ─────────────────
function filterConsonants(consonants, style) {
  if (!style.categories) return consonants;
  const preferred = consonants.filter((c) => style.categories.includes(classifyConsonant(c)));
  if (preferred.length < 2) return consonants;
  // Weight preferred phonemes to appear more often, but keep others available
  const rest = consonants.filter((c) => !preferred.includes(c));
  return [...preferred, ...preferred, ...rest];
}

// ── Generate a single syllable ─────────────────────────────────────
// (after: the last sound was a consonant (true), a vowel (false) or there was none (null))
function generateSyllable(rng, phon, style, after = null) {
  const structures = phon.hasPhonology ? phon.structures : style.structures;
  const struct = pick(rng, structures);
  const consonants = filterConsonants(phon.consonants, style);
  const vowels = phon.vowels;
  // real languages use a few of their sounds far more than the rest: those listed first here
  const take = (list) => (style.uneven ? list[Math.floor(rng() ** 1.9 * list.length)] : pick(rng, list));
  let syl = '', last = after, was = '';
  for (const ch of struct) {
    if (ch !== 'C' && ch !== 'V') { syl += ch; last = null; continue; } // literal character from the structure string
    const hard = ch === 'C'; if (style.alternate && last === hard) continue;
    const flow = style.uneven && hard && last && consonants.filter((c) => /^[lrwyjɹɾʎ]/.test(c)), from = flow?.length ? flow : hard ? consonants : vowels; // two together run on: br, pl
    let s = take(from); if (style.uneven && s === was) s = take(from); // doubled sounds are rarer
    syl += s; was = s; last = hard;
  }
  if (style.alternate && !syl) { last = !after; syl = take(last ? consonants : vowels); } // every slot would have repeated the last sound
  return { syl, last };
}

// ── Generate a single word ──────────────────────────────────────────
function generateWord(rng, phon, style, options) {
  const minLen = Math.max(1, options.minLength ?? 3);
  const maxLen = Math.max(minLen, options.maxLength ?? 8);

  // "random" style: pick raw characters ignoring syllable structure
  if (style === STYLES.random) {
    const pool = [...phon.consonants, ...phon.vowels];
    if (!pool.length) return '';
    const len = minLen + Math.floor(rng() * (maxLen - minLen + 1));
    let w = '';
    while (w.length < len) w += pick(rng, pool);
    return w.slice(0, len);
  }

  const maxSyl = options.syllables ?? null;
  let word = '';
  let tries = 0;
  while ((word.length < minLen || word.length > maxLen) && tries < 12) {
    word = '';
    const numSyl = maxSyl ?? (1 + Math.floor(rng() * 3));
    let last = null;
    for (let i = 0; i < numSyl; i++) { const made = generateSyllable(rng, phon, style, last); word += made.syl; last = made.last; }
    tries++;
  }
  if (word.length > maxLen) word = word.slice(0, maxLen);
  word = style.transform(word, rng);
  return word;
}

// ── Analyze a word's CV structure (for "generate similar") ──────────
function wordToStructure(word, vowels) {
  let struct = '';
  for (let i = 0; i < word.length; i++) {
    if (isVowelChar(word[i], vowels)) struct += 'V';
    else struct += 'C';
  }
  return struct;
}

// ── Generate a similar word (same CV skeleton, different phonemes) ──
function generateSimilarWord(baseWord, rng, phon, style) {
  const struct = wordToStructure(baseWord, phon.vowels);
  if (!struct) return generateWord(rng, phon, style, { minLength: 3, maxLength: 8 });
  const consonants = filterConsonants(phon.consonants, style);
  let result = '';
  for (const slot of struct) {
    if (slot === 'V') result += pick(rng, phon.vowels);
    else result += pick(rng, consonants);
  }
  return style.transform(result, rng);
}

// ── Public: generate a batch of words ───────────────────────────────
export function generateWords(options) {
  const {
    language,
    style: styleKey = 'pronounceable',
    count = 10,
    minLength = 3,
    maxLength = 8,
    syllables,
    seed,
  } = options;

  const style = STYLES[styleKey] || STYLES.pronounceable;
  const phon = resolvePhonology(language);
  const rng = makeRng(seed);

  const words = [];
  const seen = new Set();
  let attempts = 0;
  const maxAttempts = count * 30;

  while (words.length < count && attempts < maxAttempts) {
    const w = generateWord(rng, phon, style, { minLength, maxLength, syllables });
    attempts++;
    if (w && w.length >= minLength && w.length <= maxLength && !seen.has(w)) {
      seen.add(w);
      words.push({ word: w, favorite: false });
    }
  }
  return words;
}

// ── Public: generate one word similar to a given word ───────────────
export function generateSimilar(baseWord, options) {
  const { language, style: styleKey = 'pronounceable', seed } = options;
  const style = STYLES[styleKey] || STYLES.pronounceable;
  const phon = resolvePhonology(language);
  const rng = makeRng(seed);
  return generateSimilarWord(baseWord, rng, phon, style);
}

// ── Public: regenerate a single word (fresh seed) ──────────────────
export function regenerateOne(options) {
  const { language, style: styleKey = 'pronounceable', minLength = 3, maxLength = 8, syllables, seed } = options;
  const style = STYLES[styleKey] || STYLES.pronounceable;
  const phon = resolvePhonology(language);
  const rng = makeRng(seed);
  let w = '';
  let tries = 0;
  while ((!w || w.length < minLength || w.length > maxLength) && tries < 20) {
    w = generateWord(rng, phon, style, { minLength, maxLength, syllables });
    tries++;
  }
  return w;
}

// ── Public: list available styles ──────────────────────────────────
export function getStyles() {
  return Object.entries(STYLES).map(([key, s]) => ({
    key,
    label: s.label,
    description: s.description,
  }));
}

// ── Public: generate derived word suggestions from a root ───────────
export function generateDerivedWords(rootWord, affixes = [], count = 5) {
  const prefixes = affixes.filter(a => a.type === 'prefix');
  const suffixes = affixes.filter(a => a.type === 'suffix');
  const infixes = affixes.filter(a => a.type === 'infix');

  const useDefined = prefixes.length > 0 || suffixes.length > 0;

  const genericPrefixes = ['a', 'e', 'i', 'ka', 'ta', 'na', 'sa', 'ra', 'ma', 'va', ''];
  const genericSuffixes = ['ar', 'en', 'is', 'ic', 'or', 'an', 'er', 'in', 'al', 'un', 'os', 'im'];

  const suggestions = [];
  const seen = new Set([rootWord.toLowerCase()]);
  let attempts = 0;
  const maxAttempts = count * 12;

  while (suggestions.length < count && attempts < maxAttempts) {
    attempts++;
    let word = rootWord;
    const usedAffixes = [];

    const prefixPool = useDefined ? prefixes : genericPrefixes.map(p => ({ form: p, meaning: '' }));
    const suffixPool = useDefined ? suffixes : genericSuffixes.map(s => ({ form: s, meaning: '' }));

    if (prefixPool.length > 0 && Math.random() > 0.3) {
      const p = prefixPool[Math.floor(Math.random() * prefixPool.length)];
      const form = (p.form || '').replace(/[-‐]/g, '');
      if (form) { word = form + word; usedAffixes.push({ form: p.form, meaning: p.meaning, type: 'prefix' }); }
    }

    if (suffixPool.length > 0 && Math.random() > 0.2) {
      const s = suffixPool[Math.floor(Math.random() * suffixPool.length)];
      const form = (s.form || '').replace(/[-‐]/g, '');
      if (form) { word = word + form; usedAffixes.push({ form: s.form, meaning: s.meaning, type: 'suffix' }); }
    }

    if (infixes.length > 0 && Math.random() > 0.7) {
      const inf = infixes[Math.floor(Math.random() * infixes.length)];
      const form = (inf.form || '').replace(/[-‐]/g, '');
      const idx = word.search(/[aeiouàèìòùáéíóúäëïöü]/i);
      if (form && idx >= 0) {
        word = word.slice(0, idx + 1) + form + word.slice(idx + 1);
        usedAffixes.push({ form: inf.form, meaning: inf.meaning, type: 'infix' });
      }
    }

    if (!seen.has(word.toLowerCase()) && word !== rootWord && word.length >= 3) {
      seen.add(word.toLowerCase());
      suggestions.push({ word, affixes: usedAffixes });
    }
  }

  return suggestions;
}

// ── Future compatibility: register custom generation algorithms ────
const customGenerators = {};
export function registerGenerator(name, fn) {
  customGenerators[name] = fn;
}
export function getGenerator(name) {
  return customGenerators[name] || null;
}