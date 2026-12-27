// A turning page: a copy of both its sides, cut into upright strips that each
// lean a little further than the last, so the paper bends as it goes over.
const clamp = (x) => Math.max(0, Math.min(1, x)), ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

// How far each strip turns from the one before it, in degrees, from the spine
// outwards. The outer edge is lifted first and the rest follows.
export function bends(t, n, lag = 0.34) {
  const at = (u) => -180 * ease(clamp(t * (1 + lag) - lag * (1 - u))), out = []; let was = 0;
  for (let k = 0; k < n; k++) { const a = at((k + 0.5) / n); out.push(a - was); was = a; }
  return out;
}

const div = (css, parent) => { const d = document.createElement('div'); d.style.cssText = css; parent?.append(d); return d; };
// a copy of a page, pictures drawn on it and all
export function copyOf(page) {
  const c = page.cloneNode(true); c.style.visibility = 'visible'; c.removeAttribute('data-page'); c.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'));
  const from = page.querySelectorAll('canvas'); c.querySelectorAll('canvas').forEach((x, i) => { const o = from[i]; if (!o?.width) return; x.width = o.width; x.height = o.height; x.getContext('2d').drawImage(o, 0, 0); });
  return c;
}

// front: the page being lifted · back: the page on its other side (or none: plain paper) · W, H: a page · x: where the spine is
export function curlLeaf({ front, back, W, H, x, n = 12, paper }) {
  const el = div(`position:absolute;left:${x}px;top:0;width:${W}px;height:${H}px;transform-style:preserve-3d;transform:translateZ(1px);pointer-events:none`), w = W / n, strips = [];
  el.setAttribute('aria-hidden', 'true'); let on = el;
  for (let k = 0; k < n; k++) {
    const s = div(`position:absolute;left:${k ? w : 0}px;top:0;width:${w}px;height:${H}px;transform-style:preserve-3d;transform-origin:0 50%`, on), face = `position:absolute;top:0;left:0;width:${w + (k < n - 1 ? 1.4 : 0)}px;height:${H}px;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden;`;
    const f = div(face, s), b = div(`${face}transform:rotateY(180deg)${k < n - 1 ? ' translateX(1.4px)' : ''};background:${paper}`, s);
    const put = (page, into, left) => { if (!page) return; const c = copyOf(page); c.style.left = `${left}px`; c.style.top = '0'; c.style.right = 'auto'; into.append(c); };
    put(front, f, -k * w); put(back, b, -(W - (k + 1) * w));
    strips.push({ s, f: div('position:absolute;inset:0', f), b: div('position:absolute;inset:0', b) }); on = s;
  }
  const set = (t) => { let a = 0; const lean = bends(t, n), up = lean.map((d) => { a += d; return Math.sin((-a * Math.PI) / 180); }), dim = (f, k) => { const at = (j) => f(up[Math.max(0, Math.min(n - 1, j))]), here = at(k); return [(at(k - 1) + here) / 2, (here + at(k + 1)) / 2].map((v) => `rgb(20 12 2 / ${Math.max(0, v).toFixed(3)})`); };
    lean.forEach((d, k) => { const p = strips[k], [f0, f1] = dim((e) => 0.36 * e, k), [b0, b1] = dim((e) => 0.28 * e + 0.05 * (1 - t), k); p.s.style.transform = `rotateY(${d.toFixed(3)}deg)`; p.f.style.background = `linear-gradient(90deg, ${f0}, ${f1})`; p.b.style.background = `linear-gradient(270deg, ${b0}, ${b1})`; }); };
  set(0); return { el, set };
}
// A slab is drawn aside from the pile, or a sheet of light rises and fades.
export function slideLeaf({ pages, W, H, width, light }) {
  const el = div(`position:absolute;left:0;top:0;width:${width}px;height:${H}px;pointer-events:none;transform:translateZ(1px);transform-origin:40% 120%`); el.setAttribute('aria-hidden', 'true');
  pages.forEach(({ page, left }) => { if (!page) return; const c = copyOf(page); c.style.left = `${left}px`; c.style.right = 'auto'; el.append(c); });
  const set = light ? (t) => { const e = ease(t); el.style.opacity = (1 - e).toFixed(3); el.style.transform = `translateZ(1px) translateY(${(-e * H * 0.06).toFixed(1)}px) scale(${(1 + e * 0.09).toFixed(4)})`; }
    : (t) => { const e = ease(t); el.style.transform = `translateZ(1px) translateX(${(-e * (width + W * 0.45)).toFixed(1)}px) rotate(${(-e * 7).toFixed(2)}deg)`; };
  set(0); return { el, set };
}

// Runs step(0…1) over that long. → { done: promise, end(): finish now }. A hidden tab, which draws nothing, goes straight to the end.
export function run(ms, step) {
  let raf = 0, over = false, t0 = 0, ok; const done = new Promise((r) => { ok = r; });
  const end = () => { if (over) return; over = true; cancelAnimationFrame(raf); clearTimeout(late); step(1); ok(); };
  const late = setTimeout(end, ms + 250), go = (now) => { if (over) return; t0 = t0 || now; const k = (now - t0) / ms; if (k >= 1) { end(); return; } step(k); raf = requestAnimationFrame(go); };
  if (ms <= 0 || document.hidden) end(); else raf = requestAnimationFrame(go);
  return { done, end };
}
