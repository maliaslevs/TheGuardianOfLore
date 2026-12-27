// Text labels on the globe, drawn onto a transparent world-map (equirectangular)
// canvas that wraps the planet. Label positions are 0–1 across and down that map.
// A label's line is kept as control points in "label pixels" relative to its
// spot; rows near the poles are squeezed on the sphere, so each label is drawn
// widened by 1 / cos(latitude) to look right on the globe.
import { arcControls, splinePoints, readable, drawTextAlongPath, applyCase } from '@/lib/curvedText';

const DEFAULT_FONT = 'Georgia, "Times New Roman", serif';
export const globeStretch = (y) => 1 / Math.max(0.2, Math.cos((0.5 - y) * Math.PI));
const HANDLE_R = 14;

const parsePts = (s) => { try { const p = s ? JSON.parse(s) : []; return Array.isArray(p) ? p : []; } catch { return []; } };

function layout(ctx, l) {
  const size = l.size || 28;
  const text = applyCase(l.text, l.text_case);
  ctx.font = `${l.italic ? 'italic ' : ''}${size}px ${l.font || DEFAULT_FONT}`;
  const w = ctx.measureText(text).width + text.length * (l.spacing ?? 0.1) * size;
  return { size, text, width: Math.max(w * 1.1, size * 2) };
}

// The label's control points (label pixels, relative to its spot): its own
// shaped line, else an arc from its curve and rotation.
export function globeControls(ctx, l) {
  const own = parsePts(l.path);
  if (own.length >= 2) return own;
  const { width } = layout(ctx, l);
  return arcControls(0, 0, width, l.curve || 0, l.rotation || 0);
}

// Control points and "+" points (between them) in canvas pixels, for one copy.
function handlePositions(ctx, l, W, H, ox = 0) {
  const k = globeStretch(l.y ?? 0.5);
  const cx = (l.x ?? 0.5) * W + ox, cy = (l.y ?? 0.5) * H;
  const ctrl = globeControls(ctx, l);
  const toCanvas = ([x, y]) => [cx + x * k, cy + y];
  const mids = splinePoints(ctrl, 2).filter((_, i) => i % 2 === 1);
  return { ctrl, pts: ctrl.map(toCanvas), mids: mids.map(toCanvas), midLocal: mids };
}

export function drawGlobeLabels(ctx, W, H, labels, selectedId = null) {
  ctx.clearRect(0, 0, W, H);
  for (const l of labels) {
    const { size, text } = layout(ctx, l);
    const cx = (l.x ?? 0.5) * W, cy = (l.y ?? 0.5) * H, k = globeStretch(l.y ?? 0.5);
    const ctrl = globeControls(ctx, l);
    const line = splinePoints(readable(ctrl));
    const span = Math.max(...line.map((p) => Math.abs(p[0]))) * k + size;
    for (const ox of [-W, 0, W]) { // copies either side so a label can cross the date line
      if (cx + ox + span < 0 || cx + ox - span > W) continue;
      ctx.save();
      ctx.translate(cx + ox, cy);
      ctx.scale(k, 1);
      drawTextAlongPath(ctx, text, line, {
        font: l.font || DEFAULT_FONT,
        size, color: l.color || '#e0f2fe', spacing: l.spacing ?? 0.1, opacity: l.opacity ?? 1,
        halo: l.halo !== false ? (l.halo_color || '#0b2a4a') : null, haloWidth: Math.max(2, size * 0.18),
        italic: !!l.italic,
      });
      if (l.id === selectedId) {
        // the line itself, faintly
        ctx.strokeStyle = 'rgba(167,139,250,0.9)';
        ctx.lineWidth = 2 / k;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      }
      ctx.restore();
      if (l.id === selectedId) {
        // handles, drawn unstretched so they stay round
        const { pts, mids } = handlePositions(ctx, l, W, H, ox);
        ctx.save();
        ctx.setLineDash([]);
        for (const [x, y] of mids) {
          ctx.beginPath(); ctx.arc(x, y, HANDLE_R * 0.75, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(17,24,39,0.85)'; ctx.fill();
          ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 4; ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.moveTo(x, y - 6); ctx.lineTo(x, y + 6); ctx.stroke();
        }
        for (const [x, y] of pts) {
          ctx.beginPath(); ctx.arc(x, y, HANDLE_R, 0, Math.PI * 2);
          ctx.fillStyle = '#a78bfa'; ctx.fill();
          ctx.strokeStyle = '#111827'; ctx.lineWidth = 5; ctx.stroke();
        }
        ctx.restore();
      }
    }
  }
}

// A handle of the selected label under a point (0–1 map coordinates):
// { kind: 'point' | 'mid', index, ctrl, local } or null.
export function hitGlobeHandle(ctx, W, H, label, x, y) {
  if (!label) return null;
  const px = x * W, py = y * H;
  for (const ox of [-W, 0, W]) {
    const { ctrl, pts, mids, midLocal } = handlePositions(ctx, label, W, H, ox);
    const reach = HANDLE_R * 1.5;
    const pi = pts.findIndex(([hx, hy]) => Math.hypot(hx - px, hy - py) <= reach);
    if (pi >= 0) return { kind: 'point', index: pi, ctrl };
    const mi = mids.findIndex(([hx, hy]) => Math.hypot(hx - px, hy - py) <= reach);
    if (mi >= 0) return { kind: 'mid', index: mi, ctrl, local: midLocal[mi] };
  }
  return null;
}

// Converts a point (0–1 map coordinates) into a label's own pixel space.
export function toLabelLocal(label, x, y, W, H) {
  let dx = (x - (label.x ?? 0.5)) * W;
  if (dx > W / 2) dx -= W;
  if (dx < -W / 2) dx += W;
  return [Math.round((dx / globeStretch(label.y ?? 0.5)) * 10) / 10, Math.round((y - (label.y ?? 0.5)) * H * 10) / 10];
}

// The label under a point (0–1 map coordinates), if any: near its line.
export function hitGlobeLabel(ctx, W, H, labels, x, y) {
  let best = null, bd = Infinity;
  for (const l of labels) {
    const { size } = layout(ctx, l);
    const [lx, ly] = toLabelLocal(l, x, y, W, H);
    const line = splinePoints(globeControls(ctx, l), 6);
    for (const [qx, qy] of line) {
      const d = Math.hypot(qx - lx, qy - ly);
      if (d <= size * 0.9 && d < bd) { bd = d; best = l; }
    }
  }
  return best;
}
