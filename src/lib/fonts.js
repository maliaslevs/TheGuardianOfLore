// The app's font library, grouped by category. Google fonts load on demand the
// first time they are used, so the full list costs nothing until it's picked.
// `css` is what gets stored on pins, labels and maps (a CSS font-family list).

const g = (label, family, fallback, weights = '400;700') => ({
  label, family, google: `${family.replace(/ /g, '+')}${weights ? `:wght@${weights}` : ''}`,
  css: `"${family}", ${fallback}`,
});
const sys = (label, css) => ({ label, css, google: null });

export const FONT_CATEGORIES = [
  {
    id: 'basic', label: 'Basic',
    fonts: [
      sys('Sans', 'ui-sans-serif, system-ui, sans-serif'),
      sys('Serif', 'Georgia, "Times New Roman", serif'),
      sys('Mono', 'ui-monospace, Menlo, monospace'),
    ],
  },
  {
    id: 'fantasy', label: 'Fantasy & medieval',
    fonts: [
      g('Cinzel', 'Cinzel', 'Georgia, serif', '400;500;700'),
      g('Cinzel Decorative', 'Cinzel Decorative', 'Georgia, serif', '400;700'),
      g('Medieval', 'MedievalSharp', 'Georgia, serif', null),
      g('Uncial', 'Uncial Antiqua', 'Georgia, serif', null),
      g('Pirata One', 'Pirata One', 'Georgia, serif', null),
      g('Almendra', 'Almendra', 'Georgia, serif'),
      g('Almendra Display', 'Almendra Display', 'Georgia, serif', null),
      g('Metamorphous', 'Metamorphous', 'Georgia, serif', null),
      g('New Rocker', 'New Rocker', 'Georgia, serif', null),
      g('Grenze Gotisch', 'Grenze Gotisch', 'Georgia, serif', '400;700'),
      g('UnifrakturMaguntia', 'UnifrakturMaguntia', 'Georgia, serif', null),
      g('Germania One', 'Germania One', 'Georgia, serif', null),
      g('Macondo', 'Macondo', 'Georgia, serif', null),
      g('Eagle Lake', 'Eagle Lake', 'Georgia, serif', null),
    ],
  },
  {
    id: 'oldstyle', label: 'Old print & classical',
    fonts: [
      g('Old Print', 'IM Fell English', 'Georgia, serif', null),
      g('Old Print Caps', 'IM Fell English SC', 'Georgia, serif', null),
      g('IM Fell DW Pica', 'IM Fell DW Pica', 'Georgia, serif', null),
      g('Cormorant', 'Cormorant Garamond', 'Georgia, serif', '400;600;700'),
      g('EB Garamond', 'EB Garamond', 'Georgia, serif', '400;600;700'),
      g('Spectral', 'Spectral', 'Georgia, serif', '400;600;700'),
      g('Marcellus SC', 'Marcellus SC', 'Georgia, serif', null),
      g('Libre Baskerville', 'Libre Baskerville', 'Georgia, serif', '400;700'),
      g('Playfair Display', 'Playfair Display', 'Georgia, serif', '400;700'),
    ],
  },
  {
    id: 'handwritten', label: 'Handwritten & script',
    fonts: [
      g('Tangerine', 'Tangerine', 'cursive', '400;700'),
      g('Great Vibes', 'Great Vibes', 'cursive', null),
      g('Dancing Script', 'Dancing Script', 'cursive', '400;700'),
      g('Parisienne', 'Parisienne', 'cursive', null),
      g('Pinyon Script', 'Pinyon Script', 'cursive', null),
      g('Kaushan Script', 'Kaushan Script', 'cursive', null),
      g('Caveat', 'Caveat', 'cursive', '400;700'),
      g('Homemade Apple', 'Homemade Apple', 'cursive', null),
      g('Kalam', 'Kalam', 'cursive', '400;700'),
      g('Architects Daughter', 'Architects Daughter', 'cursive', null),
    ],
  },
  {
    id: 'display', label: 'Display & adventure',
    fonts: [
      g('Bebas Neue', 'Bebas Neue', 'sans-serif', null),
      g('Oswald', 'Oswald', 'sans-serif', '400;700'),
      g('Alfa Slab One', 'Alfa Slab One', 'serif', null),
      g('Bangers', 'Bangers', 'cursive', null),
      g('Creepster', 'Creepster', 'cursive', null),
      g('Nosifer', 'Nosifer', 'cursive', null),
      g('Abril Fatface', 'Abril Fatface', 'serif', null),
      g('Rye', 'Rye', 'serif', null),
      g('Special Elite', 'Special Elite', 'cursive', null),
    ],
  },
  {
    id: 'scifi', label: 'Sci-fi & modern',
    fonts: [
      g('Orbitron', 'Orbitron', 'sans-serif', '400;700'),
      g('Audiowide', 'Audiowide', 'sans-serif', null),
      g('Exo 2', 'Exo 2', 'sans-serif', '400;700'),
      g('Rajdhani', 'Rajdhani', 'sans-serif', '400;700'),
      g('Share Tech Mono', 'Share Tech Mono', 'monospace', null),
      g('Michroma', 'Michroma', 'sans-serif', null),
      g('Montserrat', 'Montserrat', 'sans-serif', '400;700'),
      g('Raleway', 'Raleway', 'sans-serif', '400;700'),
      g('Josefin Sans', 'Josefin Sans', 'sans-serif', '400;700'),
    ],
  },
];

export const ALL_FONTS = FONT_CATEGORIES.flatMap((c) => c.fonts);
export const fontByCss = (css) => ALL_FONTS.find((f) => f.css === css) || null;

// Fonts that come in one weight look smeared when a canvas fakes a bold.
export const hasBold = (css) => { const f = fontByCss(css); return !f?.google || /wght@.*700/.test(f.google); };

// First family named in a CSS font list, e.g. '"Cinzel", Georgia, serif' -> 'Cinzel'.
export const primaryFamily = (css) => (css || '').split(',')[0].trim().replace(/^["']|["']$/g, '');

// Where a library font's stylesheet lives (null for fonts every computer has).
export const fontUrl = (css) => { const f = fontByCss(css); return f?.google ? `https://fonts.googleapis.com/css2?family=${f.google}&display=swap` : null; };

const sheets = new Map(); // google name -> promise that its stylesheet has arrived
// Loads a library font (by its CSS list) the first time it's needed.
// Resolves once the browser has it, so canvas drawing can wait for it.
export function ensureFont(css, sizePx = 32) {
  const f = fontByCss(css) || ALL_FONTS.find((x) => x.family && x.family === primaryFamily(css));
  if (!f?.google) return Promise.resolve();
  if (!sheets.has(f.google)) {
    sheets.set(f.google, new Promise((done) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = `https://fonts.googleapis.com/css2?family=${f.google}&display=swap`;
      link.onload = done; link.onerror = done;
      document.head.appendChild(link);
    }));
  }
  if (!document.fonts?.load) return Promise.resolve();
  // the list of faces has to arrive before the browser can fetch one of them
  return sheets.get(f.google)
    .then(() => Promise.all([400, 700].map((w) => document.fonts.load(`${w} ${sizePx}px "${f.family}"`))))
    .then(() => undefined).catch(() => undefined);
}

// Loads the whole library in one request (when a font menu opens, for previews).
let allLoaded = false;
export function ensureAllFonts() {
  if (allLoaded) return;
  allLoaded = true;
  const fams = [...new Set(ALL_FONTS.filter((f) => f.google).map((f) => f.google))];
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?${fams.map((x) => `family=${x}`).join('&')}&display=swap`;
  document.head.appendChild(link);
}
