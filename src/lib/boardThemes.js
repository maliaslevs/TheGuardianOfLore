import { hexToHsl } from '@/lib/ThemeContext';
import { ensureFont } from '@/lib/fonts';

// Looks for boards. A board's theme only changes the board itself.
export const BOARD_PRESETS = [
  { id: 'default', label: 'App theme', colors: null, pattern: 'dots', font: '' },
  { id: 'cork', label: 'Corkboard', colors: { canvas: '#b4804f', card: '#fffaf0', text: '#2b1d0e', accent: '#c0392b' }, pattern: 'cork', font: '' },
  { id: 'blueprint', label: 'Blueprint', colors: { canvas: '#1e4b8f', card: '#24579f', text: '#e8f1ff', accent: '#ffd43b' }, pattern: 'grid', font: '"Share Tech Mono", monospace' },
  { id: 'parchment', label: 'Parchment', colors: { canvas: '#e9d9b6', card: '#f6ecd4', text: '#3b2410', accent: '#8b2e16' }, pattern: 'none', font: '"IM Fell English", Georgia, serif' },
  { id: 'chalk', label: 'Chalkboard', colors: { canvas: '#26332b', card: '#2f3e35', text: '#f2f5ef', accent: '#f4d35e' }, pattern: 'none', font: '"Caveat", cursive' },
  { id: 'clean', label: 'Clean paper', colors: { canvas: '#f4f5f7', card: '#ffffff', text: '#1f2937', accent: '#2563eb' }, pattern: 'dots', font: '' },
  { id: 'midnight', label: 'Midnight', colors: { canvas: '#0b1020', card: '#141a33', text: '#e6e9f5', accent: '#a78bfa' }, pattern: 'dots', font: '' },
  { id: 'forest', label: 'Forest', colors: { canvas: '#1d2b21', card: '#26382b', text: '#e7efe4', accent: '#8fbf6a' }, pattern: 'lines', font: '' },
];
export const PATTERNS = [['dots', 'Dots'], ['grid', 'Grid'], ['lines', 'Lines'], ['cork', 'Speckled'], ['none', 'Plain']];

// The kinds of thing on a board whose look can be set on their own.
// parts: which colours apply (fill, text, edge).
export const ELEMENT_KINDS = [
  { key: 'lore', label: 'Lore cards', parts: ['bg', 'text', 'border'] },
  { key: 'note', label: 'Notes', parts: ['bg', 'text', 'border'] },
  { key: 'event', label: 'Event cards', parts: ['bg', 'text', 'border'] },
  { key: 'map', label: 'Maps', parts: ['bg', 'text', 'border'] },
  { key: 'image', label: 'Pictures', parts: ['bg', 'text', 'border'] },
  { key: 'figure', label: '3D figures', parts: ['bg', 'text', 'border'] },
  { key: 'link', label: 'Links', parts: ['bg', 'text', 'border'] },
  { key: 'pdf', label: 'Documents', parts: ['bg', 'text', 'border'] },
  { key: 'table', label: 'Tables', parts: ['bg', 'text', 'border'] },
  { key: 'column', label: 'Columns', parts: ['bg', 'text', 'border'] },
  { key: 'heading', label: 'Headings', parts: ['text'] },
];
export const SHADOWS = [['none', 'None'], ['soft', 'Soft'], ['strong', 'Strong']];
export const LINE_DASHES = [['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted']];

export const parseBoardTheme = (s) => { try { return s ? JSON.parse(s) : null; } catch { return null; } };

const hex = (h) => (/^#[0-9a-f]{6}$/i.test(h || '') ? h : null);
const mix = (a, b, t) => {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `#${pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
};
const light = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.55; };

// The full set of colours, pattern and font for a saved theme (or null = app theme).
export function resolveBoardTheme(theme) {
  if (!theme) return null;
  const preset = BOARD_PRESETS.find((p) => p.id === theme.preset);
  const base = preset?.colors || null;
  const colors = {
    canvas: hex(theme.canvas) || base?.canvas, card: hex(theme.card) || base?.card,
    text: hex(theme.text) || base?.text, accent: hex(theme.accent) || base?.accent,
  };
  const hasColors = colors.canvas && colors.card && colors.text && colors.accent;
  return {
    colors: hasColors ? colors : null,
    pattern: theme.pattern || preset?.pattern || 'dots',
    patternColor: hex(theme.patternColor) || null,
    patternOpacity: Number.isFinite(theme.patternOpacity) ? Math.min(1, Math.max(0.05, theme.patternOpacity)) : null,
    font: theme.font ?? preset?.font ?? '',
    titleFont: theme.titleFont || '',
    // each kind of element: { bg, text, border }
    cards: Object.fromEntries(ELEMENT_KINDS.map(({ key }) => {
      const c = theme.cards?.[key] || {};
      return [key, { bg: hex(c.bg), text: hex(c.text), border: hex(c.border) }];
    })),
    loreByCategory: !!theme.loreByCategory,
    radius: Number.isFinite(theme.radius) ? Math.min(28, Math.max(0, theme.radius)) : null,
    borderWidth: Number.isFinite(theme.borderWidth) ? Math.min(6, Math.max(0, theme.borderWidth)) : null,
    shadow: theme.shadow || null,
    link: { color: hex(theme.link?.color), width: Number.isFinite(theme.link?.width) ? theme.link.width : null, dash: theme.link?.dash || null },
  };
}

// The look of one card from the board's theme (fill, text, edge, corners,
// shadow); the card's own colours are applied on top of this.
export function cardLook(t, kind) {
  if (!t) return {};
  const k = t.cards?.[kind] || {};
  const out = {};
  if (k.bg) out.background = kind === 'column' ? `${k.bg}73` : k.bg;
  if (k.border) out.borderColor = k.border;
  if (k.text) Object.assign(out, textVars(k.text), { '--muted-foreground': hexToHsl(mix(k.text, k.bg || '#888888', 0.4)) });
  if (t.radius != null) out.borderRadius = t.radius;
  if (t.borderWidth != null && kind !== 'heading') out.borderWidth = t.borderWidth;
  if (t.shadow === 'none') out.boxShadow = 'none';
  if (t.shadow === 'strong') out.boxShadow = '0 12px 28px rgba(0, 0, 0, 0.38), 0 2px 6px rgba(0, 0, 0, 0.25)';
  return out;
}
// CSS variables that make a card's text (and its fainter text) this colour.
export const textVars = (text) => ({
  '--card-foreground': hexToHsl(text), '--foreground': hexToHsl(text), color: text,
});
export { mix as mixColour };

// CSS variables (scoped to the board) plus background pattern and font.
export function boardStyle(theme) {
  const t = resolveBoardTheme(theme);
  const style = {};
  const op = t?.patternOpacity ?? null; // pattern strength, 0.05–1 (null = the style's own)
  const rgba = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)}, ${parseInt(h.slice(3, 5), 16)}, ${parseInt(h.slice(5, 7), 16)}, ${a})`;
  let line = `hsl(var(--muted-foreground) / ${op ?? 0.35})`;
  if (t?.colors) {
    const { canvas, card, text, accent } = t.colors;
    Object.assign(style, {
      '--muted': hexToHsl(canvas), '--card': hexToHsl(card), '--popover': hexToHsl(card),
      '--card-foreground': hexToHsl(text), '--foreground': hexToHsl(text), '--popover-foreground': hexToHsl(text),
      '--muted-foreground': hexToHsl(mix(text, card, 0.4)), '--border': hexToHsl(mix(card, text, 0.18)),
      '--primary': hexToHsl(accent), '--primary-foreground': light(accent) ? '0 0% 10%' : '0 0% 100%',
    });
    line = op == null ? mix(canvas, text, 0.3) : rgba(mix(canvas, text, 0.6), op);
  }
  if (t?.patternColor) line = rgba(t.patternColor, op ?? 0.6);
  if (t?.font) { style.fontFamily = t.font; style['--font-heading'] = t.font; ensureFont(t.font); }
  if (t?.titleFont) { style['--board-title-font'] = t.titleFont; style['--font-heading'] = t.titleFont; ensureFont(t.titleFont); }
  return { style, pattern: t?.pattern || 'dots', line, theme: t };
}

// Background for the canvas at a given zoom and pan.
export function patternBackground(pattern, line, zoom, x, y) {
  const s = 20 * zoom;
  const pos = `${x}px ${y}px`;
  if (pattern === 'grid') return { backgroundImage: `linear-gradient(${line} 1px, transparent 1px), linear-gradient(90deg, ${line} 1px, transparent 1px)`, backgroundSize: `${s}px ${s}px`, backgroundPosition: pos };
  if (pattern === 'lines') return { backgroundImage: `linear-gradient(${line} 1px, transparent 1px)`, backgroundSize: `${s * 1.5}px ${s * 1.5}px`, backgroundPosition: pos };
  if (pattern === 'cork') return { backgroundImage: `radial-gradient(rgba(60,30,10,0.35) 1.2px, transparent 1.6px), radial-gradient(rgba(255,240,210,0.25) 1px, transparent 1.4px)`, backgroundSize: `${s * 0.45}px ${s * 0.45}px, ${s * 0.7}px ${s * 0.7}px`, backgroundPosition: `${pos}, ${x + s * 0.2}px ${y + s * 0.3}px` };
  if (pattern === 'none') return {};
  return { backgroundImage: `radial-gradient(${line} 1px, transparent 1px)`, backgroundSize: `${s}px ${s}px`, backgroundPosition: pos };
}
