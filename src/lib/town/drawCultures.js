// Top-down dwellings from many cultures. Same conventions as drawBuildings:
// centred on 0,0 within roughly an `s`-wide box, light from the top-left.
import { gableRoof, coneRoof, ROOFS } from '@/lib/town/drawBuildings';

const INK = 'rgba(30,20,12,0.85)';
const TAU = Math.PI * 2;

function poly(ctx, pts, fill) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
}

function disc(ctx, x, y, r, fill, stroke, lw = 1) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function dome(ctx, x, y, r, light, dark) {
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.05, x, y, r);
  g.addColorStop(0, light); g.addColorStop(1, dark);
  disc(ctx, x, y, r, g, INK, Math.max(0.8, r * 0.08));
}

function line(ctx, x0, y0, x1, y1) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }

// Hip roof: four slopes meeting at a ridge (a point when square). Courses run
// parallel to the eaves, the way tiles and thatch are laid.
export function hipRoof(ctx, w, h, [light, mid, dark], courses = 5) {
  const x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2;
  const wide = w >= h, d = Math.abs(w - h) / 2;
  const [ax, ay] = wide ? [-d, 0] : [0, -d];
  const [bx, by] = wide ? [d, 0] : [0, d];
  if (wide) {
    poly(ctx, [[x0, y0], [x1, y0], [bx, by], [ax, ay]], light);
    poly(ctx, [[x0, y0], [ax, ay], [x0, y1]], mid);
    poly(ctx, [[x1, y0], [x1, y1], [bx, by]], dark);
    poly(ctx, [[x0, y1], [ax, ay], [bx, by], [x1, y1]], dark);
  } else {
    poly(ctx, [[x0, y0], [x1, y0], [ax, ay]], light);
    poly(ctx, [[x0, y0], [ax, ay], [bx, by], [x0, y1]], mid);
    poly(ctx, [[x1, y0], [x1, y1], [bx, by], [ax, ay]], dark);
    poly(ctx, [[x0, y1], [bx, by], [x1, y1]], dark);
  }
  const m = Math.min(w, h) / 2;
  ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = Math.max(0.5, m * 0.03);
  for (let k = 1; k < courses; k++) {
    const i = (m * k) / courses;
    ctx.strokeRect(x0 + i, y0 + i, w - 2 * i, h - 2 * i);
  }
  ctx.strokeStyle = 'rgba(255,240,215,0.35)'; ctx.lineWidth = Math.max(0.8, m * 0.06);
  ctx.beginPath();
  if (wide) {
    ctx.moveTo(x0, y0); ctx.lineTo(ax, ay); ctx.lineTo(x0, y1);
    ctx.moveTo(x1, y0); ctx.lineTo(bx, by); ctx.lineTo(x1, y1);
  } else {
    ctx.moveTo(x0, y0); ctx.lineTo(ax, ay); ctx.lineTo(x1, y0);
    ctx.moveTo(x0, y1); ctx.lineTo(bx, by); ctx.lineTo(x1, y1);
  }
  ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, m * 0.05);
  ctx.strokeRect(x0, y0, w, h);
}

// A hip-roofed wing with a heavy ridge cap, placed and turned.
function wing(ctx, x, y, rot, w, h, pal, cap) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  hipRoof(ctx, w, h, pal, 5);
  const d = Math.abs(w - h) / 2;
  ctx.strokeStyle = cap; ctx.lineWidth = Math.min(w, h) * 0.14; ctx.lineCap = 'round';
  if (w >= h) line(ctx, -d, 0, d, 0); else line(ctx, 0, -d, 0, d);
  ctx.restore();
}

export const CULTURES = {
  // Japanese farmhouse: hipped tile or thatch roof with a heavy ridge
  minka: (ctx, s, r, v) => {
    const thatch = v % 2 === 1;
    const pal = thatch ? ['#c2a768', '#9c8448', '#76612f'] : ['#66727e', '#4c5660', '#363d45'];
    wing(ctx, 0, 0, 0, s, s * 0.62, pal, thatch ? '#4d3c1e' : '#262b31');
  },
  // East Asian tiered tower with upturned eaves
  pagoda: (ctx, s, r, v) => {
    const pal = [['#4c8068', '#356150', '#234436'], ['#b8442f', '#8e3222', '#622217'], ['#58626d', '#424b55', '#2d343b']][v % 3];
    ctx.fillStyle = '#bdb5a5'; ctx.fillRect(-s * 0.5, -s * 0.5, s, s);
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(-s * 0.5, -s * 0.5, s, s);
    for (let i = 0; i < 4; i++) {
      const w = s * (0.9 - i * 0.2);
      hipRoof(ctx, w, w, pal, 3);
      ctx.strokeStyle = pal[2]; ctx.lineWidth = Math.max(1, s * 0.03); ctx.lineCap = 'round';
      for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const x = (cx * w) / 2, y = (cy * w) / 2;
        ctx.beginPath(); ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + cx * s * 0.05, y, x + cx * s * 0.06, y + cy * s * 0.06); ctx.stroke();
      }
      ctx.lineCap = 'butt';
    }
    disc(ctx, 0, 0, s * 0.05, '#d8b24a', INK, 0.8);
  },
  // Chinese siheyuan: four grey-tiled wings around a paved courtyard
  courtyard: (ctx, s) => {
    const tile = ['#808890', '#626970', '#474d53'], cap = '#33383d';
    ctx.fillStyle = '#cdbf9f'; ctx.fillRect(-s * 0.46, -s * 0.46, s * 0.92, s * 0.92);
    ctx.strokeStyle = 'rgba(90,70,40,0.25)'; ctx.lineWidth = 0.5;
    for (let k = -0.4; k < 0.45; k += 0.08) { line(ctx, -s * 0.46, s * k, s * 0.46, s * k); line(ctx, s * k, -s * 0.46, s * k, s * 0.46); }
    disc(ctx, s * 0.1, s * 0.04, s * 0.08, '#4f7a34', INK, 0.6);
    wing(ctx, 0, -s * 0.31, 0, s * 0.92, s * 0.3, tile, cap);
    wing(ctx, 0, s * 0.35, 0, s * 0.92, s * 0.22, tile, cap);
    wing(ctx, -s * 0.36, s * 0.02, Math.PI / 2, s * 0.4, s * 0.18, tile, cap);
    wing(ctx, s * 0.36, s * 0.02, Math.PI / 2, s * 0.4, s * 0.18, tile, cap);
    ctx.fillStyle = '#9a2b20'; ctx.fillRect(-s * 0.07, s * 0.44, s * 0.14, s * 0.06);
  },
  // Steppe felt yurt with a crown ring and decorated band
  yurt: (ctx, s, r, v) => {
    const rad = s * 0.45;
    dome(ctx, 0, 0, rad, '#f6f0e2', '#c4b89c');
    ctx.strokeStyle = 'rgba(120,100,70,0.35)'; ctx.lineWidth = 0.6;
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; line(ctx, Math.cos(a) * rad * 0.2, Math.sin(a) * rad * 0.2, Math.cos(a) * rad * 0.95, Math.sin(a) * rad * 0.95); }
    ctx.strokeStyle = ['#a8322a', '#2d5f8a', '#b8842a'][v % 3]; ctx.lineWidth = s * 0.045;
    ctx.beginPath(); ctx.arc(0, 0, rad * 0.78, 0, TAU); ctx.stroke();
    disc(ctx, 0, 0, rad * 0.2, '#8a5a30', INK, 0.8);
    ctx.strokeStyle = '#e8d8b0'; ctx.lineWidth = 0.8;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; line(ctx, 0, 0, Math.cos(a) * rad * 0.18, Math.sin(a) * rad * 0.18); }
    ctx.fillStyle = '#c0602a'; ctx.fillRect(rad * 0.9, -s * 0.06, s * 0.07, s * 0.12);
    ctx.strokeStyle = INK; ctx.strokeRect(rad * 0.9, -s * 0.06, s * 0.07, s * 0.12);
  },
  // Plains tipi: painted hide cone with the pole bundle at its peak
  tipi: (ctx, s, r, v) => {
    const rad = s * 0.4;
    dome(ctx, 0, 0, rad, '#e6d3a8', '#a48a58');
    const band = [['#a8322a', '#2a2420'], ['#2d5f8a', '#e8dcc0'], ['#b8842a', '#5a2a1a']][v % 3];
    ctx.lineWidth = s * 0.05;
    for (let i = 0; i < 16; i++) {
      ctx.strokeStyle = band[i % 2];
      ctx.beginPath(); ctx.arc(0, 0, rad * 0.68, (i / 16) * TAU, ((i + 1) / 16) * TAU); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(80,60,30,0.4)'; ctx.lineWidth = 0.7;
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; line(ctx, 0, 0, Math.cos(a) * rad, Math.sin(a) * rad); }
    ctx.strokeStyle = '#4a3218'; ctx.lineWidth = Math.max(1, s * 0.022); ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + r() * 0.3;
      line(ctx, Math.cos(a) * rad * 0.04, Math.sin(a) * rad * 0.04, Math.cos(a) * rad * 0.34, Math.sin(a) * rad * 0.34);
    }
    ctx.lineCap = 'butt';
    disc(ctx, 0, 0, rad * 0.07, '#2a1e12');
  },
  // Southern African round hut: mud wall under a conical thatch
  rondavel: (ctx, s, r) => {
    disc(ctx, 0, 0, s * 0.46, '#a8703f', INK, 1);
    coneRoof(ctx, s * 0.42, ROOFS[2], 18);
    ctx.strokeStyle = 'rgba(240,215,150,0.45)'; ctx.lineWidth = 0.6;
    for (let i = 0; i < 60; i++) {
      const a = r() * TAU, d0 = r() * s * 0.36;
      line(ctx, Math.cos(a) * d0, Math.sin(a) * d0, Math.cos(a) * (d0 + s * 0.05), Math.sin(a) * (d0 + s * 0.05));
    }
  },
  // Celtic roundhouse with a thatched porch
  roundhouse: (ctx, s, r) => {
    ctx.save(); ctx.translate(s * 0.4, 0); ctx.rotate(Math.PI / 2); gableRoof(ctx, s * 0.2, s * 0.22, ROOFS[2], r, false); ctx.restore();
    disc(ctx, 0, 0, s * 0.47, '#7a5a36', INK, 1);
    coneRoof(ctx, s * 0.44, ROOFS[2], 22);
    disc(ctx, 0, 0, s * 0.05, '#2a1e12');
  },
  // Arctic snow-block dome with an entrance tunnel
  igloo: (ctx, s) => {
    const rad = s * 0.4;
    ctx.fillStyle = '#e4edf4'; ctx.fillRect(rad * 0.6, -s * 0.1, rad * 0.85, s * 0.2);
    ctx.strokeStyle = 'rgba(60,80,100,0.8)'; ctx.lineWidth = 1; ctx.strokeRect(rad * 0.6, -s * 0.1, rad * 0.85, s * 0.2);
    ctx.fillStyle = '#2a3a4a'; ctx.fillRect(rad * 1.38, -s * 0.06, rad * 0.07, s * 0.12);
    dome(ctx, 0, 0, rad, '#ffffff', '#b4c6d6');
    const rings = [0.28, 0.52, 0.76, 1];
    ctx.strokeStyle = 'rgba(110,135,160,0.55)'; ctx.lineWidth = 0.7;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath(); ctx.arc(0, 0, rad * rings[k], 0, TAU); ctx.stroke();
      const n = 5 + k * 4;
      for (let i = 0; i < n; i++) {
        const a = ((i + k * 0.5) / n) * TAU;
        line(ctx, Math.cos(a) * rad * rings[k], Math.sin(a) * rad * rings[k], Math.cos(a) * rad * rings[k + 1], Math.sin(a) * rad * rings[k + 1]);
      }
    }
  },
  // Pueblo: stacked flat-roofed adobe blocks, beam ends and a ladder
  pueblo: (ctx, s, r, v) => {
    const block = (x, y, w, h, col) => {
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x + s * 0.03, y + s * 0.04, w, h);
      ctx.fillStyle = col; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(120,80,40,0.18)';
      for (let i = 0; i < 25; i++) ctx.fillRect(x + r() * w, y + r() * h, 1.2, 1.2);
      ctx.strokeStyle = '#e8c592'; ctx.lineWidth = Math.max(1, s * 0.03);
      ctx.strokeRect(x + s * 0.015, y + s * 0.015, w - s * 0.03, h - s * 0.03);
      ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = '#5a3a20';
      for (let xx = x + w * 0.12; xx < x + w * 0.95; xx += w * 0.16) {
        ctx.fillRect(xx, y - s * 0.03, s * 0.025, s * 0.03); ctx.fillRect(xx, y + h, s * 0.025, s * 0.03);
      }
    };
    const left = v % 2 === 0;
    block(-s * 0.46, -s * 0.3, s * 0.92, s * 0.62, '#cd9c62');
    block(left ? -s * 0.4 : -s * 0.02, -s * 0.24, s * 0.42, s * 0.34, '#d8ab72');
    ctx.fillStyle = '#3a2614'; ctx.fillRect(left ? s * 0.18 : -s * 0.3, s * 0.12, s * 0.08, s * 0.08);
    const lx = left ? s * 0.04 : -s * 0.12;
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = Math.max(0.8, s * 0.018);
    line(ctx, lx, s * 0.08, lx, s * 0.28); line(ctx, lx + s * 0.06, s * 0.08, lx + s * 0.06, s * 0.28);
    for (let y = s * 0.11; y < s * 0.28; y += s * 0.045) line(ctx, lx, y, lx + s * 0.06, y);
  },
  // North African riad: flat roof around a tiled courtyard and fountain
  riad: (ctx, s) => {
    const h = s * 0.44, c = s * 0.17;
    ctx.fillStyle = '#ece2cc'; ctx.fillRect(-h, -h, h * 2, h * 2);
    ctx.strokeStyle = '#d6c8aa'; ctx.lineWidth = s * 0.03; ctx.strokeRect(-h + s * 0.015, -h + s * 0.015, h * 2 - s * 0.03, h * 2 - s * 0.03);
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(-h, -h, h * 2, h * 2);
    const q = (c * 2) / 4;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#2f7a7a' : '#c98a5a';
      ctx.fillRect(-c + i * q, -c + j * q, q, q);
    }
    ctx.strokeStyle = INK; ctx.strokeRect(-c, -c, c * 2, c * 2);
    disc(ctx, 0, 0, c * 0.35, '#4fa3c7', '#e8e0cc', 1.2);
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) disc(ctx, x * c * 0.72, y * c * 0.72, c * 0.22, '#4f7a34', INK, 0.5);
    dome(ctx, h * 0.62, -h * 0.62, s * 0.11, '#fbf6ea', '#c8b898');
  },
  // Domed mosque with corner domes and a minaret
  mosque: (ctx, s, r, v) => {
    const [light, dark] = [['#5aa585', '#24563f'], ['#5a8fd0', '#244878'], ['#ecc964', '#94741f']][v % 3];
    const h = s * 0.42;
    ctx.fillStyle = '#e9dfc9'; ctx.fillRect(-h, -h, h * 2, h * 2);
    ctx.strokeStyle = '#d4c6a8'; ctx.lineWidth = s * 0.025; ctx.strokeRect(-h + s * 0.02, -h + s * 0.02, h * 2 - s * 0.04, h * 2 - s * 0.04);
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(-h, -h, h * 2, h * 2);
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) dome(ctx, x * s * 0.27, y * s * 0.27, s * 0.085, light, dark);
    const rad = s * 0.25;
    dome(ctx, 0, 0, rad, light, dark);
    ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 0.6;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; line(ctx, Math.cos(a) * rad * 0.15, Math.sin(a) * rad * 0.15, Math.cos(a) * rad, Math.sin(a) * rad); }
    disc(ctx, 0, 0, s * 0.03, '#e8c34a', INK, 0.6);
    disc(ctx, h, -h, s * 0.09, '#e9dfc9', INK, 1);
    ctx.save(); ctx.translate(h, -h); coneRoof(ctx, s * 0.065, [light, dark, 'rgba(0,0,0,0.25)'], 8); ctx.restore();
  },
  // Mediterranean villa: terracotta hipped wings around a pool terrace
  villa: (ctx, s) => {
    const pal = ['#d47c4c', '#b06036', '#7e3f22'];
    ctx.fillStyle = '#e6d8b8'; ctx.fillRect(-s * 0.46, -s * 0.04, s * 0.52, s * 0.48);
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(-s * 0.46, -s * 0.04, s * 0.52, s * 0.48);
    ctx.fillStyle = '#4fa8c9'; ctx.fillRect(-s * 0.38, s * 0.08, s * 0.32, s * 0.2);
    ctx.strokeStyle = '#f0ead8'; ctx.lineWidth = s * 0.02; ctx.strokeRect(-s * 0.38, s * 0.08, s * 0.32, s * 0.2);
    disc(ctx, -s * 0.4, s * 0.37, s * 0.045, '#3f6a2a', INK, 0.5);
    ctx.save(); ctx.translate(s * 0.27, s * 0.17); hipRoof(ctx, s * 0.38, s * 0.5, pal, 5); ctx.restore();
    ctx.save(); ctx.translate(0, -s * 0.22); hipRoof(ctx, s * 0.92, s * 0.4, pal, 6); ctx.restore();
  },
  // Alpine chalet: broad shingle roof weighed down with stones
  chalet: (ctx, s, r, v) => {
    const w = s * 0.86, h = s * 0.72;
    gableRoof(ctx, w, h, ['#7a5434', '#5a3c22', '#3a2612'], r, true);
    for (let i = 0; i < 12; i++) disc(ctx, (r() - 0.5) * w * 0.88, (r() - 0.5) * h * 0.86, s * (0.025 + r() * 0.02), '#9d978c', 'rgba(30,20,12,0.6)', 0.5);
    if (v % 3 === 0) {
      ctx.save(); ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w, h); ctx.clip();
      ctx.fillStyle = 'rgba(248,251,255,0.82)';
      for (let i = 0; i < 18; i++) {
        ctx.beginPath(); ctx.ellipse((r() - 0.5) * w, (r() - 0.5) * h, s * (0.06 + r() * 0.08), s * (0.03 + r() * 0.04), 0, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
  },
  // Southeast Asian / Pacific stilt house on a plank deck
  stilt: (ctx, s, r) => {
    ctx.fillStyle = '#8a6440'; ctx.fillRect(s * 0.4, -s * 0.06, s * 0.36, s * 0.12);
    ctx.strokeStyle = 'rgba(50,30,15,0.6)'; ctx.lineWidth = 0.6;
    for (let x = s * 0.45; x < s * 0.76; x += s * 0.05) line(ctx, x, -s * 0.06, x, s * 0.06);
    ctx.fillStyle = '#a07a4c'; ctx.fillRect(-s * 0.46, -s * 0.34, s * 0.92, s * 0.68);
    ctx.strokeStyle = 'rgba(60,40,20,0.35)';
    for (let x = -s * 0.4; x < s * 0.46; x += s * 0.06) line(ctx, x, -s * 0.34, x, s * 0.34);
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(-s * 0.46, -s * 0.34, s * 0.92, s * 0.68);
    for (const x of [-0.46, 0, 0.46]) for (const y of [-0.34, 0.34]) disc(ctx, x * s, y * s, s * 0.03, '#4a3218');
    ctx.save(); ctx.translate(-s * 0.05, 0);
    gableRoof(ctx, s * 0.72, s * 0.5, ROOFS[2], r, false);
    ctx.strokeStyle = '#5a4020'; ctx.lineWidth = s * 0.04; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-s * 0.44, -s * 0.05); ctx.quadraticCurveTo(0, s * 0.02, s * 0.44, -s * 0.05); ctx.stroke();
    ctx.restore();
  },
  // Mesoamerican step pyramid with a stair and summit shrine
  pyramid: (ctx, s, r) => {
    for (let i = 0; i < 5; i++) {
      const w = s * (0.96 - i * 0.17), x = -w / 2, t = i / 5;
      ctx.fillStyle = `rgb(${Math.round(150 + t * 40)},${Math.round(140 + t * 36)},${Math.round(115 + t * 30)})`;
      ctx.fillRect(x, x, w, w);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(x, -x - s * 0.03, w, s * 0.03); ctx.fillRect(-x - s * 0.03, x, s * 0.03, w);
      ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.strokeRect(x, x, w, w);
    }
    ctx.fillStyle = '#9a8f78'; ctx.fillRect(-s * 0.08, 0, s * 0.16, s * 0.48);
    ctx.strokeStyle = 'rgba(40,30,20,0.5)'; ctx.lineWidth = 0.6;
    for (let y = s * 0.03; y < s * 0.48; y += s * 0.035) line(ctx, -s * 0.08, y, s * 0.08, y);
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(-s * 0.08, 0, s * 0.16, s * 0.48);
    gableRoof(ctx, s * 0.2, s * 0.16, ['#9a4a32', '#7a3624', '#4e2216'], r, false);
  },
  // Classical temple: a ring of columns around a pitched roof
  temple: (ctx, s, r, v) => {
    const w = s * 0.96, h = s * 0.62;
    ctx.fillStyle = '#d6cfbf'; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(-w / 2, -h / 2, w, h);
    const col = (x, y) => disc(ctx, x, y, s * 0.026, '#f4f0e6', 'rgba(30,20,12,0.6)', 0.5);
    for (let i = 0; i < 8; i++) {
      const x = -w / 2 + w * 0.06 + (i * w * 0.88) / 7;
      col(x, -h / 2 + h * 0.09); col(x, h / 2 - h * 0.09);
    }
    for (let j = 1; j < 4; j++) {
      const y = -h / 2 + h * 0.09 + (j * h * 0.82) / 4;
      col(-w / 2 + w * 0.06, y); col(w / 2 - w * 0.06, y);
    }
    const pal = v % 2 ? ['#c97f56', '#a45f3a', '#6e3c22'] : ['#ece6d6', '#cfc7b3', '#a59c86'];
    gableRoof(ctx, w * 0.8, h * 0.64, pal, r, false);
  },
  // Slavic church: cross-shaped roofs crowned with onion domes
  onion: (ctx, s, r, v) => {
    const roof = ['#7a9a84', '#5a7864', '#3c5446'];
    gableRoof(ctx, s * 0.9, s * 0.3, roof, r, false);
    ctx.save(); ctx.rotate(Math.PI / 2); gableRoof(ctx, s * 0.76, s * 0.3, roof, r, false); ctx.restore();
    const [a, b] = [['#e8c25a', '#9c7a22'], ['#5a8fd0', '#22457a'], ['#4caa78', '#1d5a3a'], ['#d84a3a', '#7e2219']][v % 4];
    const onion = (x, y, rad) => {
      dome(ctx, x, y, rad, a, b);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = Math.max(0.6, rad * 0.12);
      for (let i = 0; i < 6; i++) {
        const t = (i / 6) * TAU;
        ctx.beginPath(); ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + Math.cos(t + 0.9) * rad * 0.7, y + Math.sin(t + 0.9) * rad * 0.7, x + Math.cos(t) * rad, y + Math.sin(t) * rad);
        ctx.stroke();
      }
      ctx.strokeStyle = '#e8c34a'; ctx.lineWidth = Math.max(0.8, rad * 0.12);
      line(ctx, x - rad * 0.25, y, x + rad * 0.25, y); line(ctx, x, y - rad * 0.3, x, y + rad * 0.3);
    };
    for (const [x, y] of [[-0.4, 0], [0.4, 0], [0, -0.33], [0, 0.33]]) onion(x * s, y * s, s * 0.07);
    onion(0, 0, s * 0.17);
  },
  // Halfling burrow: a grassy mound with a round door
  burrow: (ctx, s, r, v) => {
    const rx = s * 0.46, ry = s * 0.38;
    const g = ctx.createRadialGradient(-rx * 0.35, -ry * 0.4, s * 0.05, 0, 0, rx);
    g.addColorStop(0, '#9fcc68'); g.addColorStop(1, '#4f7a2c');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(35,60,20,0.7)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = '#3d6522'; ctx.lineWidth = 0.7;
    for (let i = 0; i < 40; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 0.9, x = Math.cos(a) * rx * d, y = Math.sin(a) * ry * d;
      line(ctx, x, y, x + 1, y - 2);
    }
    for (let i = 0; i < 8; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 0.8;
      disc(ctx, Math.cos(a) * rx * d, Math.sin(a) * ry * d, s * 0.015, ['#f2d24a', '#e86a8a', '#f4f4f4'][i % 3]);
    }
    ctx.fillStyle = '#8a8178'; ctx.fillRect(-s * 0.16, -s * 0.2, s * 0.07, s * 0.07);
    ctx.fillStyle = '#2a2420'; ctx.fillRect(-s * 0.145, -s * 0.185, s * 0.04, s * 0.04);
    ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.strokeRect(-s * 0.16, -s * 0.2, s * 0.07, s * 0.07);
    for (const x of [-0.22, 0.22]) disc(ctx, x * s, ry * 0.78, s * 0.045, '#f0dc8a', '#6b4a2a', 1.2);
    disc(ctx, 0, ry * 0.9, s * 0.09, '#8a7a5a', INK, 1);
    disc(ctx, 0, ry * 0.9, s * 0.07, v % 2 ? '#d8b04a' : '#3f7a34');
    disc(ctx, s * 0.03, ry * 0.9, s * 0.012, '#e8c34a');
  },
};