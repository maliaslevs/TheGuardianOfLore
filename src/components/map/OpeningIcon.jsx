import React, { useEffect, useRef } from 'react';
import { barsOf } from '@/lib/windowBars';
import { drawOpening, formEdges, formOutline, isWindow, openingBase, openingHeights, openingKind, openingSpan, wallSamples } from '@/lib/floorplan';
import { ARCHED_HOMES, drawDoor, usualShape } from '@/lib/doors';

// A door or window drawn small as it looks from the front, for the picker.
//   home: the kind of building it goes in, which decides how its plain doors are made
export default function OpeningIcon({ kind, w = 48, h = 26, home = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = w * dpr; cv.height = h * dpr;
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#efe6d2'; ctx.fillRect(0, 0, w, h);
    if (isWindow(kind)) { // as it looks from the front
      const v = openingKind(kind), [lo, hi] = openingHeights({ kind }), size = Math.min((h - 5) / (hi - lo), (w - 8) / v.width), W = v.width * size, H = (hi - lo) * size, x = (t) => w / 2 + (t * W) / 2, y = (k) => h / 2 + H / 2 - k * H, arch = Math.min(0.62, W / 2 / H);
      const line = v.form ? formOutline(v.form) : v.round ? [[-1, 0], ...Array.from({ length: 17 }, (_, i) => { const a = Math.PI * (1 - i / 16); return [Math.cos(a), 1 - arch + Math.sin(a) * arch]; }), [1, 0]] : [[-1, 0], [-1, 1], [1, 1], [1, 0]];
      const path = new Path2D(); line.forEach(([t, k], i) => (i ? path.lineTo(x(t), y(k)) : path.moveTo(x(t), y(k)))); path.closePath(); ctx.fillStyle = '#a9c9d6'; ctx.fill(path); ctx.save(); ctx.clip(path); ctx.strokeStyle = '#2d2722'; ctx.lineWidth = 0.8; ctx.beginPath();
      if (v.bars) { const e = (u, i) => formEdges(v.form, (u / v.width) * 2)[i] * (hi - lo), G = { u0: -v.width / 2, u1: v.width / 2, lo: 0, hi: hi - lo, bot: (u) => e(u, 0), top: (u) => e(u, 1) }; ctx.lineWidth = 0.6; for (const { a, b } of barsOf(v, G, true)) { ctx.moveTo(w / 2 + a[0] * size, y(a[1] / (hi - lo))); ctx.lineTo(w / 2 + b[0] * size, y(b[1] / (hi - lo))); } } else if (v.rose) for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI; ctx.moveTo(w / 2 - Math.cos(a) * W, h / 2 - Math.sin(a) * W); ctx.lineTo(w / 2 + Math.cos(a) * W, h / 2 + Math.sin(a) * W); } else { ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); }
      ctx.stroke(); ctx.restore(); ctx.strokeStyle = '#2d2722'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.stroke(path); return;
    }
    if (openingBase(kind) !== 'secret') {
      const g = usualShape(kind, 1, { arched: ARCHED_HOMES.has(home), home }), size = Math.min((h - 4) / Math.max(2.3, g.hi), (w - 8) / g.u1), x = (u) => w / 2 + (u - g.u1 / 2) * size, y = (k) => h - 1.5 - k * size;
      ctx.fillStyle = '#d9ccb0'; ctx.fillRect(0, 0, w, h); if (g.kind === 'arch' || g.v.see) { ctx.fillStyle = '#4b4238'; const o = new Path2D(); g.line.forEach(([u, k], i) => (i ? o.lineTo(x(u), y(k)) : o.moveTo(x(u), y(k)))); o.closePath(); ctx.fill(o); }
      const path = g.kind === 'arch' ? null : drawDoor(ctx, g, x, y, size, undefined, !['manor', 'temple', 'other'].includes(home)), edge = path || new Path2D(); if (!path) { g.line.forEach(([u, k], i) => (i ? edge.lineTo(x(u), y(k)) : edge.moveTo(x(u), y(k)))); }
      ctx.strokeStyle = '#8b7b61'; ctx.lineWidth = Math.max(1, 0.09 * size); ctx.lineJoin = 'round'; ctx.stroke(edge); ctx.fillStyle = '#a3957a'; ctx.fillRect(0, h - 1.5, w, 1.5); return;
    }
    const c = 13, L = (w - 4) / c, y = h / 2 / c;
    const nodes = new Map([['a', { id: 'a', x: 2 / c, y }], ['b', { id: 'b', x: 2 / c + L, y }]]);
    const wall = { a: 'a', b: 'b', c: null };
    const o = { kind, t: 0.5, width: Math.min(openingKind(kind).width, 1.4), flip: 0 };
    const sm = wallSamples(wall, nodes);
    const sp = openingSpan(o, sm);
    const ww = 3.2;
    ctx.strokeStyle = '#2d2722'; ctx.lineWidth = ww; ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(2, y * c);
    if (openingBase(kind) === 'secret') ctx.lineTo(w - 2, y * c);
    else { ctx.lineTo(sp.p0[0] * c, y * c); ctx.moveTo(sp.p1[0] * c, y * c); ctx.lineTo(w - 2, y * c); }
    ctx.stroke();
    drawOpening(ctx, o, sm, c, ww, '#2d2722');
  }, [kind, w, h, home]);
  return <canvas ref={ref} style={{ width: w, height: h }} className="rounded" />;
}
