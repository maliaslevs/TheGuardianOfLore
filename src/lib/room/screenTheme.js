import * as THREE from 'three';
import { fontUrl } from '@/lib/fonts';

// Dresses the app, while it runs on a room's screen, in that room's colours
// and fonts: panels in its darks, buttons in its screen colour.
const hsl = (c) => { const o = c.getHSL({}, THREE.SRGBColorSpace); return `${(o.h * 360).toFixed(1)} ${(o.s * 100).toFixed(1)}% ${(o.l * 100).toFixed(1)}%`; };
const light = (c) => { const [r, g, b] = [c.r, c.g, c.b]; return 0.2126 * r + 0.7152 * g + 0.0722 * b; }; // three keeps colours in linear light

export function screenVars({ glass, text = '#eef7ff', main, accent }) {
  const C = (h) => new THREE.Color(h), M = C(main), A = C(accent), base = C(glass), dark = light(base) < 0.35, ink = C(text);
  const step = (k) => { const c = base.clone(); const o = c.getHSL({}, THREE.SRGBColorSpace); return c.setHSL(o.h, o.s * 0.9, Math.max(0, Math.min(1, o.l + (dark ? k : -k) * 0.01)), THREE.SRGBColorSpace); };
  const mix = (a, b, k) => { const x = a.clone().convertLinearToSRGB(), y = b.clone().convertLinearToSRGB(); return x.lerp(y, k).convertSRGBToLinear(); };
  const on = (c) => (light(c) > 0.2 ? '220 60% 6%' : '0 0% 100%');
  const F = hsl(ink), panel = hsl(step(3)), soft = hsl(step(7)), line = hsl(mix(base, M, 0.34)), P = hsl(M);
  return {
    '--background': hsl(base), '--foreground': F, '--card': panel, '--card-foreground': F, '--popover': hsl(step(4)), '--popover-foreground': F,
    '--primary': P, '--primary-foreground': on(M), '--secondary': soft, '--secondary-foreground': F, '--muted': soft, '--muted-foreground': hsl(mix(ink, base, 0.3)),
    '--accent': hsl(A), '--accent-foreground': on(A), '--border': line, '--input': line, '--ring': P,
    '--sidebar-background': hsl(step(1)), '--sidebar-foreground': F, '--sidebar-border': line, '--sidebar-primary': P, '--sidebar-primary-foreground': on(M), '--sidebar-accent': soft, '--sidebar-accent-foreground': F, '--sidebar-ring': P,
    '--bg-gradient': `radial-gradient(ellipse at 50% 0%, hsl(${hsl(mix(base, M, 0.16))}) 0%, hsl(${hsl(base)}) 62%)`,
    dark,
  };
}

// The ship's glass is a deep shade of the space outside it.
export const shipGlass = (d) => { const c = new THREE.Color(d.sky1), o = c.getHSL({}, THREE.SRGBColorSpace); return `#${c.setHSL(o.h, Math.min(0.6, o.s), 0.055, THREE.SRGBColorSpace).getHexString()}`; };

export function dressScreen(doc, look) {
  const { dark, ...vars } = screenVars(look), root = Object.entries(vars).map(([k, v]) => `${k}:${v} !important`).join(';');
  for (const u of [look.titles, look.words].map(fontUrl)) if (u && ![...doc.querySelectorAll('link[rel=stylesheet]')].some((l) => l.href === u)) { const l = doc.createElement('link'); l.rel = 'stylesheet'; l.href = u; doc.head.appendChild(l); }
  // Written pages, cards with fonts of their own and code keep their fonts.
  const css = `:root{${root};color-scheme:${dark ? 'dark' : 'light'} !important}
body{background:var(--bg-gradient) !important;font-family:${look.words}}
h1,h2,h3{font-family:${look.titles}} .ql-editor h1,.ql-editor h2,.ql-editor h3,[contenteditable] h1,[contenteditable] h2,[contenteditable] h3{font-family:inherit}
::selection{background:hsl(var(--primary) / .4)} *{scrollbar-color:hsl(var(--primary) / .6) transparent}`;
  let el = doc.getElementById('room-theme'); if (!el) { el = doc.createElement('style'); el.id = 'room-theme'; }
  if (el.textContent !== css) el.textContent = css;
  if (!el.isConnected) doc.head.appendChild(el);
}
