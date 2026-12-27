// How a written document's pages are designed for a book. Kept in the
// document's page_settings JSON under `book`, so older documents (without it)
// look and export as they always did.

export const DEFAULT_BOOK = {
  look: '',                   // the ready-made look last chosen
  // null = the plain page margin on all sides; else inches { top, bottom, inside, outside }
  margins: null,
  justify: false, indent: false,
  chapter_start: 'flow',      // flow | page | right
  chapter_align: '',          // '' = as written | center
  chapter_space: 0,           // share of the page left empty above a chapter title
  chapter_ornament: '',       // an ORNAMENTS id
  drop_cap: false,
  scene_break: '',            // what a line of *** becomes: an ORNAMENTS id
  author: '',
  head_left: '', head_right: '', // '' | title | author | chapter
  num_pos: '',                // '' | bottom-center | bottom-outside | top-outside
  num_style: 'plain',         // plain | dashes | roman
  num_from: 1,                // the page that is numbered 1; pages before it have no number
  accent: '#6b4e2e',          // ornaments, borders and drop caps
  border: '', border_inset: 0.4, border_skip_first: false,
  paper: '#ffffff',
  bg_url: '', bg_opacity: 0.25,
  spread: false,              // show facing pages side by side
  pictures: [],               // [{ id, url, x, y, w, rot, opacity, behind, on: 'page'|'left'|'right'|'all', page }]
};

export const bookOf = (ps) => ({ ...DEFAULT_BOOK, ...(ps?.book || {}) });

export const ORNAMENTS = [
  { id: 'asterisks', text: '*   *   *' },
  { id: 'stars', text: '✦   ✦   ✦' },
  { id: 'diamond', text: '—  ◆  —' },
  { id: 'leaf', text: '❦' },
  { id: 'asterism', text: '⁂' },
];
export const ornamentText = (id) => ORNAMENTS.find((o) => o.id === id)?.text || '';

export const BORDERS = [
  ['', 'None'], ['line', 'Thin line'], ['double', 'Double line'], ['corners', 'Corners'],
  ['deco', 'Stepped corners'], ['scroll', 'Scrolls'], ['vine', 'Leafy vine'], ['stars', 'Stars'],
];

// Ready-made looks: each only sets how pages look, never the text.
export const LOOKS = [
  { id: 'plain', label: 'Plain', book: { ...DEFAULT_BOOK } },
  { id: 'novel', label: 'Classic novel', book: { margins: { top: 0.8, bottom: 0.8, inside: 0.85, outside: 0.6 }, justify: true, indent: true, chapter_start: 'right', chapter_align: 'center', chapter_space: 0.22, chapter_ornament: '', drop_cap: true, scene_break: 'asterisks', head_left: 'author', head_right: 'title', num_pos: 'bottom-center', num_style: 'plain', accent: '#222222', border: '', paper: '#ffffff', bg_url: '' } },
  { id: 'tome', label: 'Fantasy tome', book: { margins: { top: 1, bottom: 1, inside: 1, outside: 0.9 }, justify: true, indent: true, chapter_start: 'right', chapter_align: 'center', chapter_space: 0.12, chapter_ornament: 'leaf', drop_cap: true, scene_break: 'stars', head_left: '', head_right: '', num_pos: 'bottom-center', num_style: 'dashes', accent: '#7a4a1e', border: 'scroll', border_inset: 0.4, paper: '#f7eed9', bg_url: '' } },
  { id: 'storybook', label: 'Storybook', book: { margins: { top: 1, bottom: 1, inside: 1, outside: 1 }, justify: false, indent: false, chapter_start: 'page', chapter_align: 'center', chapter_space: 0, chapter_ornament: 'stars', drop_cap: true, scene_break: 'leaf', head_left: '', head_right: '', num_pos: 'bottom-outside', num_style: 'plain', accent: '#3f7a4f', border: 'vine', border_inset: 0.4, paper: '#fffdf6', bg_url: '' } },
];

// What a look never touches.
const OWN = ['author', 'num_from', 'spread', 'pictures', 'look'];
const NAMES = {
  margins: 'margins', justify: 'paragraphs', indent: 'paragraphs', scene_break: 'scene breaks',
  chapter_start: 'chapter openings', chapter_align: 'chapter openings', chapter_space: 'chapter openings', chapter_ornament: 'chapter openings', drop_cap: 'large first letter',
  head_left: 'top line', head_right: 'top line', num_pos: 'page numbers', num_style: 'page numbers',
  border: 'border', border_inset: 'border', border_skip_first: 'border', accent: 'colours', paper: 'colours', bg_url: 'background picture', bg_opacity: 'background picture',
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const lookBook = (l) => ({ ...DEFAULT_BOOK, ...l.book });
// The look the pages have now: the one last chosen or, for older documents, the closest.
const lookOf = (book) => LOOKS.find((l) => l.id === book.look)
  || LOOKS.map((l) => [l, Object.keys(NAMES).filter((k) => same(book[k], lookBook(l)[k])).length]).sort((a, b) => b[1] - a[1])[0][0];

// A look for a book that keeps what the writer changed since the last look
// (all: false), or the look exactly as it comes. Returns { patch, kept: ['margins', …] }.
export function applyLook(book, look, { all = false } = {}) {
  const was = lookBook(lookOf(book)), next = lookBook(look), patch = { look: look.id }, kept = new Set();
  for (const [k, v] of Object.entries(next)) {
    if (OWN.includes(k)) continue;
    if (!all && !same(book[k], was[k]) && !same(book[k], v)) kept.add(NAMES[k]);
    else patch[k] = v;
  }
  return { patch, kept: [...kept] };
}

// Page 1 is a right-hand page, so right-hand pages are the odd ones (index 0, 2…).
export const isRight = (index) => index % 2 === 0;

// Pages as they lie open: [null, 0], [1, 2], [3, 4]…
export function spreadsOf(count) {
  const out = [[null, 0]];
  for (let i = 1; i < count; i += 2) out.push([i, i + 1 < count ? i + 1 : null]);
  return out;
}

const ROMAN = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
export function pageNumber(book, index) {
  let n = index + 2 - Math.max(1, Math.round(book.num_from) || 1);
  if (!book.num_pos || n < 1) return '';
  if (book.num_style !== 'roman') return book.num_style === 'dashes' ? `—  ${n}  —` : String(n);
  let s = '';
  for (const [v, r] of ROMAN) while (n >= v) { s += r; n -= v; }
  return s;
}
