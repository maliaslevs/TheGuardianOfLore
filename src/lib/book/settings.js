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
  chapter_over: '',           // an ornament above the title
  chapter_end: '',            // an ornament where a chapter ends
  chapter_label: '',          // the number over the title: '' | words | digits | roman | digit
  chapter_word: 'Chapter', part_word: 'Part',
  title_style: '',            // a TITLES id
  drop_cap: false,
  cap_style: '', cap_lines: 3, cap_font: '',  // a CAPS id; '' = the heading font
  lead_in: false,             // the first words of a chapter in small capitals
  ornament_size: 1,
  contents: false, contents_title: 'Contents', // a list of chapters before the first one
  scene_break: '',            // what a line of *** becomes: an ORNAMENTS id
  author: '',
  head_left: '', head_right: '', // '' | title | author | chapter | custom
  head_left_text: '', head_right_text: '', head_style: '', head_size: 0.78, head_rule: false,
  num_pos: '',                // '' | bottom-center | bottom-outside | top-outside
  num_style: 'plain',         // a NUMBERS id
  num_from: 1,                // the page that is numbered 1; pages before it have no number
  accent: '#6b4e2e',          // ornaments, borders and drop caps
  border: '', border_inset: 0.4, border_skip_first: false,
  border_wrap: true,          // text keeps clear of it
  border_break: false, border_gap: 10, // the border stops around the pictures on the page, this many points away
  border_on: '', border_weight: 1, // '' = every page | opening | text (all but chapter openings)
  paper: '#ffffff', paper_look: '', // a PAPERS id
  // colours of their own: { book|left|right|opening|'chapter:<id>'|'page:<index>': { paper, text, … } }, see ELEMENTS
  tints: {},
  // about single chapters, by the id on their heading: { status, note, numbered }
  chapters: {},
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
  // drawn ones (art.js): `em` tall, `wide` times as wide as that
  { id: 'flourish', label: 'Flourish', em: 1.5, wide: 7 },
  { id: 'rule', label: 'Line and diamond', em: 0.8, wide: 14 },
  { id: 'sprig', label: 'Leafy sprig', em: 1.4, wide: 6 },
  { id: 'waves', label: 'Waves', em: 0.9, wide: 7 },
  { id: 'moons', label: 'Moons', em: 1.3, wide: 5 },
  { id: 'sun', label: 'Sun', em: 2, wide: 1 },
  { id: 'compass', label: 'Compass', em: 2.4, wide: 1 },
  { id: 'swords', label: 'Crossed swords', em: 1.9, wide: 1.9 },
  { id: 'crown', label: 'Crown', em: 1.6, wide: 1.5 },
  { id: 'feather', label: 'Feather', em: 1.3, wide: 4 },
];
export const ornamentOf = (id) => ORNAMENTS.find((o) => o.id === id);
export const ornamentText = (id) => ORNAMENTS.find((o) => o.id === id)?.text || '';

export const BORDERS = [
  ['', 'None'], ['line', 'Thin line'], ['around', 'Line that stops at pictures'], ['double', 'Double line'], ['corners', 'Corners'],
  ['deco', 'Stepped corners'], ['scroll', 'Scrolls'], ['vine', 'Leafy vine'], ['stars', 'Stars'],
  ['vintage', 'Vintage, stars and beads'], ['filigree', 'Filigree'], ['rope', 'Rope'], ['knot', 'Knotwork'], ['key', 'Greek key'], ['waves', 'Waves'], ['thorns', 'Thorns'], ['dots', 'Beads'],
];
export const TITLES = [['', 'Plain'], ['rule', 'Line under it'], ['lines', 'Between two lines'], ['swash', 'Curled line'], ['plaque', 'Framed'], ['banner', 'Ribbon']];
export const CAPS = [['', 'Plain'], ['box', 'In a square'], ['round', 'In a circle'], ['frame', 'Framed'], ['vine', 'Leafy square']];
export const PAPERS = [['', 'Smooth'], ['aged', 'Aged edges'], ['parchment', 'Parchment'], ['stained', 'Old and stained'], ['laid', 'Laid paper'], ['linen', 'Linen']];
export const NUMBERS = [['plain', '1, 2, 3'], ['dashes', '— 1 —'], ['roman', 'i, ii, iii'], ['stars', '✦ 1 ✦'], ['leaves', '❦ 1 ❦'], ['brackets', '[ 1 ]'], ['page', 'Page 1'], ['circle', '1 in a circle']];

// What can have a colour of its own; without one, each follows the next in line.
export const ELEMENTS = [
  ['paper', 'Page'], ['text', 'Text'], ['heading', 'Headings', 'text'], ['label', 'Chapter numbers', 'heading'], ['link', 'Links'],
  ['accent', 'All decoration'], ['cap', 'Large first letters', 'accent'], ['ornament', 'Ornaments', 'accent'], ['border', 'Border', 'accent'],
  ['head', 'Top line'], ['num', 'Page numbers', 'head'],
];
const PARENT = Object.fromEntries(ELEMENTS.map(([k, , up]) => [k, up]));
const light = (hex) => { const n = parseInt(String(hex).slice(1, 7), 16) || 0; const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export const isDark = (hex) => light(hex) < 0.18;
const PRINT = { text: '#111111', heading: '#111111', label: '#111111', link: '#0066cc', head: '#444444', num: '#444444' };
const ON_DARK = { link: '#9cc4ff', head: '#cfc6b2', num: '#cfc6b2' };

// The colours of one page. page: { chapterId, opens } from the layout. What is
// set for the page counts most, then its chapter, chapter openings, its side
// and the whole book. Writing that couldn't be read on a page's own colour is
// turned light or dark, unless its colour was chosen for that very page.
export function coloursFor(book, page, index) {
  const t = book.tints || {};
  const scopes = [t[`page:${index}`], page?.chapterId && t[`chapter:${page.chapterId}`], page?.opens && t.opening, t[isRight(index) ? 'right' : 'left'], { accent: book.accent, ...t.book, paper: book.paper || '#ffffff' }].map((s) => s || {});
  const find = (el) => { for (let i = 0; i < scopes.length; i++) for (let k = el; k; k = PARENT[k]) if (scopes[i][k]) return [scopes[i][k], i]; return [PRINT[el] || PRINT.text, 99]; };
  const [paper, at] = find('paper'), out = { paper }, seen = !(book.bg_url && book.bg_opacity > 0.4);
  for (const [el] of ELEMENTS) {
    if (el === 'paper') continue;
    const [c, from] = find(el);
    out[el] = seen && from > at && contrast(c, paper) < (from === 99 ? 4 : el in PRINT ? 3 : 1.7) ? (isDark(paper) ? ON_DARK[el] || '#efe6d2' : PRINT[el] || '#4a3a28') : c;
  }
  return out;
}

// What belongs to this document alone, not to a look or a saved format.
const ownTint = (k) => /^(chapter|page):/.test(k);
const pickTints = (tints, own) => Object.fromEntries(Object.entries(tints || {}).filter(([k]) => ownTint(k) === own));
export function formatBook(book = {}) {
  const { pictures, author, num_from, chapters, ...rest } = book; // eslint-disable-line no-unused-vars
  return { ...rest, ...(rest.tints ? { tints: pickTints(rest.tints, false) } : {}) };
}
export const withFormat = (book = {}, format = {}) => ({ ...formatBook(format), pictures: book.pictures || [], author: book.author || '', num_from: book.num_from || 1, chapters: book.chapters || {}, tints: { ...pickTints(format.tints, false), ...pickTints(book.tints, true) } });

// Numbers for chapters and parts.
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const inWords = (n) => (n < 20 ? ONES[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '') : String(n));
const UNNUMBERED = /^(prologue|epilogue|foreword|preface|introduction|afterword|appendix|contents|acknowledge?ments?|dedication|glossary|interlude|about the author|title page|copyright)\b/i;
const NUMBER_SAID = /^(chapter|part|book)\s+([\divxlc]+\b|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|twenty|thirty|forty|fifty)/i;
export const wantsNumber = (book, c) => book.chapters?.[c.id]?.numbered ?? !(UNNUMBERED.test(c.title) || NUMBER_SAID.test(c.title));
// list: [{ id, title, part }] → the same with { n, label } where one is numbered
export function numberChapters(book, list) {
  let ch = 0, pt = 0;
  return list.map((c) => {
    if (!wantsNumber(book, c)) return { ...c, n: 0, label: '' };
    const n = c.part ? ++pt : ++ch, word = (c.part ? book.part_word : book.chapter_word) || '';
    const num = book.chapter_label === 'words' ? inWords(n) : /^roman/.test(book.chapter_label) ? roman(n).toUpperCase() : String(n);
    return { ...c, n, label: !book.chapter_label ? '' : book.chapter_label === 'digit' ? num : `${word} ${num}`.trim() };
  });
}

// Ready-made looks: each only sets how pages look, never the text.
export const LOOKS = [
  { id: 'plain', label: 'Plain', book: { ...DEFAULT_BOOK } },
  { id: 'novel', label: 'Classic novel', book: { margins: { top: 0.8, bottom: 0.8, inside: 0.85, outside: 0.6 }, justify: true, indent: true, chapter_start: 'right', chapter_align: 'center', chapter_space: 0.22, chapter_ornament: '', drop_cap: true, scene_break: 'asterisks', head_left: 'author', head_right: 'title', num_pos: 'bottom-center', num_style: 'plain', accent: '#222222', border: '', paper: '#ffffff', bg_url: '' } },
  { id: 'tome', label: 'Fantasy tome', book: { margins: { top: 1, bottom: 1, inside: 1, outside: 0.9 }, justify: true, indent: true, chapter_start: 'right', chapter_align: 'center', chapter_space: 0.12, chapter_ornament: 'leaf', drop_cap: true, scene_break: 'stars', head_left: '', head_right: '', num_pos: 'bottom-center', num_style: 'dashes', accent: '#7a4a1e', border: 'scroll', border_inset: 0.4, paper: '#f7eed9', bg_url: '' } },
  { id: 'storybook', label: 'Storybook', book: { margins: { top: 1, bottom: 1, inside: 1, outside: 1 }, justify: false, indent: false, chapter_start: 'page', chapter_align: 'center', chapter_space: 0, chapter_ornament: 'stars', drop_cap: true, scene_break: 'leaf', head_left: '', head_right: '', num_pos: 'bottom-outside', num_style: 'plain', accent: '#3f7a4f', border: 'vine', border_inset: 0.4, paper: '#fffdf6', bg_url: '' } },
  { id: 'grimoire', label: 'Grimoire', book: { margins: { top: 1.05, bottom: 1.05, inside: 1, outside: 0.95 }, justify: true, indent: true, chapter_start: 'right', chapter_align: 'center', chapter_space: 0.1, chapter_label: 'roman', chapter_over: 'moons', chapter_ornament: 'flourish', chapter_end: 'sun', drop_cap: true, cap_style: 'vine', cap_lines: 4, scene_break: 'moons', num_pos: 'bottom-center', num_style: 'stars', accent: '#c9a24b', border: 'filigree', border_inset: 0.38, paper: '#1d1813', paper_look: 'parchment', tints: { book: { text: '#e9dfc8', heading: '#e3c477', head: '#b9a987' } } } },
  { id: 'sea', label: 'Sea journal', book: { margins: { top: 0.95, bottom: 0.95, inside: 0.95, outside: 0.85 }, justify: true, indent: true, chapter_start: 'page', chapter_align: 'center', chapter_space: 0.08, chapter_label: 'words', chapter_over: 'compass', title_style: 'lines', chapter_end: 'waves', drop_cap: true, cap_style: 'frame', lead_in: true, scene_break: 'waves', head_left: 'title', head_right: 'chapter', head_style: 'italic', num_pos: 'bottom-outside', accent: '#1f5673', border: 'rope', border_inset: 0.36, paper: '#f3ecd9', paper_look: 'aged', tints: { book: { heading: '#173f56' } } } },
  { id: 'atlas', label: 'Star atlas', book: { margins: { top: 1, bottom: 1, inside: 0.95, outside: 0.9 }, justify: true, chapter_start: 'page', chapter_align: 'center', chapter_space: 0.12, chapter_label: 'digit', chapter_ornament: 'rule', drop_cap: true, cap_style: 'round', scene_break: 'stars', head_right: 'chapter', head_style: 'caps', head_size: 0.68, num_pos: 'bottom-center', num_style: 'circle', accent: '#9fb8e8', border: 'stars', border_inset: 0.36, paper: '#101a33', tints: { book: { text: '#e4eaf7', heading: '#ffffff' } } } },
];

// What a look never touches.
const OWN = ['author', 'num_from', 'spread', 'pictures', 'look', 'chapters', 'head_left_text', 'head_right_text', 'contents', 'contents_title', 'chapter_word', 'part_word'];
const NAMES = {
  margins: 'margins', justify: 'paragraphs', indent: 'paragraphs', scene_break: 'scene breaks',
  chapter_start: 'chapter openings', chapter_align: 'chapter openings', chapter_space: 'chapter openings', chapter_ornament: 'chapter openings', drop_cap: 'large first letter',
  chapter_over: 'chapter openings', chapter_end: 'chapter openings', chapter_label: 'chapter numbers', title_style: 'chapter titles', ornament_size: 'ornaments',
  cap_style: 'large first letter', cap_lines: 'large first letter', cap_font: 'large first letter', lead_in: 'large first letter',
  head_style: 'top line', head_size: 'top line', head_rule: 'top line', border_on: 'border', border_weight: 'border', border_break: 'border', border_wrap: 'border', border_gap: 'border', paper_look: 'paper', tints: 'colours',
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
    if (k === 'tints') { // the colours of single pages and chapters always stay
      const mine = pickTints(book.tints, false), full = (x) => Object.fromEntries(Object.entries(x || {}).filter(([, c]) => Object.values(c || {}).some(Boolean)));
      if (!all && !same(full(mine), full(was.tints)) && !same(full(mine), full(v))) kept.add(NAMES[k]);
      else patch.tints = { ...v, ...pickTints(book.tints, true) };
      continue;
    }
    if (!all && !same(book[k], was[k]) && !same(book[k], v)) kept.add(NAMES[k]);
    else patch[k] = v;
  }
  return { patch, kept: [...kept] };
}

// Page 1 is a right-hand page, so right-hand pages are the odd ones (index 0, 2…).
export const isRight = (index) => index % 2 === 0;

// Is the border on this page? opens: a chapter starts on it.
export const hasBorder = (book, index, opens) => !!book.border && !(book.border_skip_first && index === 0) && (!book.border_on || (book.border_on === 'opening') === !!opens);
export const stopsAtPictures = (book) => book.border === 'around' || !!book.border_break;

// Pages as they lie open: [null, 0], [1, 2], [3, 4]…
export function spreadsOf(count) {
  const out = [[null, 0]];
  for (let i = 1; i < count; i += 2) out.push([i, i + 1 < count ? i + 1 : null]);
  return out;
}

const ROMAN = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
export function roman(n) {
  let s = '';
  for (const [v, r] of ROMAN) while (n >= v) { s += r; n -= v; }
  return s;
}
// Just the number, for the list of chapters: counted from the book's page 1.
export function bareNumber(book, index) {
  const n = index + 2 - Math.max(1, Math.round(book.num_from) || 1);
  return n < 1 ? '' : book.num_style === 'roman' ? roman(n) : String(n);
}
const AROUND = { dashes: ['—  ', '  —'], stars: ['✦  ', '  ✦'], leaves: ['❦  ', '  ❦'], brackets: ['[ ', ' ]'], page: ['Page ', ''] };
export function pageNumber(book, index) {
  const n = bareNumber(book, index);
  if (!book.num_pos || !n) return '';
  const [a, b] = AROUND[book.num_style] || ['', ''];
  return a + n + b;
}
