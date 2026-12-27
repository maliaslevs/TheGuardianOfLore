// Seamless painted ground textures for town maps, generated once per session.
const TILE = 256;

export const TEXTURES = [
  { id: 'grass', label: 'Grass', swatch: '#5f8c3e' },
  { id: 'meadow', label: 'Meadow', swatch: '#7fa04a' },
  { id: 'forest', label: 'Forest Floor', swatch: '#3d5f2c' },
  { id: 'dirt', label: 'Dirt Path', swatch: '#8d6b45' },
  { id: 'cobble', label: 'Cobblestone', swatch: '#857f74' },
  { id: 'sand', label: 'Sand', swatch: '#d8c38c' },
  { id: 'rock', label: 'Rock', swatch: '#7b7870' },
  { id: 'snow', label: 'Snow', swatch: '#e9eef4' },
  { id: 'water', label: 'Water', swatch: '#2f6e98' },
];

export const rng = (seed) => {
  let s = 0;
  const str = String(seed);
  for (let i = 0; i < str.length; i++) s = ((s << 5) - s + str.charCodeAt(i)) | 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return ((s >>> 8) & 0xffffff) / 0xffffff; };
};

// Draw at every wrap offset so features crossing an edge continue on the other side.
const wrapped = (fn) => { for (const ox of [-TILE, 0, TILE]) for (const oy of [-TILE, 0, TILE]) fn(ox, oy); };

const speckle = (ctx, r, n, colors, minR, maxR) => {
  for (let i = 0; i < n; i++) {
    const x = r() * TILE, y = r() * TILE, rad = minR + r() * (maxR - minR);
    ctx.fillStyle = colors[Math.floor(r() * colors.length)];
    wrapped((ox, oy) => { ctx.beginPath(); ctx.arc(x + ox, y + oy, rad, 0, Math.PI * 2); ctx.fill(); });
  }
};

const blades = (ctx, r, n, colors, len) => {
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = r() * TILE, y = r() * TILE, a = -Math.PI / 2 + (r() - 0.5) * 1.2, l = len * (0.5 + r());
    ctx.strokeStyle = colors[Math.floor(r() * colors.length)];
    ctx.lineWidth = 0.8 + r() * 0.8;
    wrapped((ox, oy) => {
      ctx.beginPath(); ctx.moveTo(x + ox, y + oy);
      ctx.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); ctx.stroke();
    });
  }
};

const PAINTERS = {
  grass: (ctx, r) => {
    speckle(ctx, r, 60, ['rgba(70,110,40,0.35)', 'rgba(120,160,70,0.3)'], 6, 16);
    blades(ctx, r, 900, ['#4f7a32', '#6e9c45', '#83ad55', '#3f6628'], 4);
  },
  meadow: (ctx, r) => {
    speckle(ctx, r, 50, ['rgba(150,170,80,0.35)', 'rgba(100,140,60,0.3)'], 6, 16);
    blades(ctx, r, 700, ['#8fb055', '#6f9a42', '#a5bf62'], 4);
    speckle(ctx, r, 70, ['#f2e9a0', '#f4f0e6', '#d9a3c9'], 0.8, 1.6);
  },
  forest: (ctx, r) => {
    speckle(ctx, r, 120, ['rgba(30,50,20,0.4)', 'rgba(90,70,40,0.35)', 'rgba(70,100,45,0.4)'], 2, 7);
    blades(ctx, r, 400, ['#2f4c22', '#4d6e33'], 3);
  },
  dirt: (ctx, r) => {
    speckle(ctx, r, 80, ['rgba(110,80,50,0.35)', 'rgba(160,125,85,0.3)'], 5, 14);
    speckle(ctx, r, 500, ['#7a5a38', '#a07c52', '#6b4e30'], 0.6, 1.6);
    speckle(ctx, r, 40, ['#9d9488', '#827a6e'], 1.5, 3);
  },
  cobble: (ctx, r) => {
    const step = 18;
    for (let gy = 0; gy < TILE; gy += step) {
      const shift = (gy / step) % 2 ? step / 2 : 0;
      for (let gx = 0; gx < TILE; gx += step) {
        const x = gx + shift + (r() - 0.5) * 3, y = gy + (r() - 0.5) * 3;
        const w = step - 3 - r() * 2, h = step - 3 - r() * 2;
        const l = 105 + Math.floor(r() * 40);
        wrapped((ox, oy) => {
          ctx.fillStyle = `rgb(${l},${l - 4},${l - 12})`;
          ctx.beginPath(); ctx.roundRect(x + ox, y + oy, w, h, 5); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.beginPath(); ctx.roundRect(x + ox + 1, y + oy + 1, w * 0.6, h * 0.4, 3); ctx.fill();
        });
      }
    }
  },
  sand: (ctx, r) => {
    speckle(ctx, r, 60, ['rgba(200,175,120,0.4)', 'rgba(235,215,165,0.4)'], 6, 18);
    speckle(ctx, r, 900, ['#c9b07a', '#e6d4a2', '#bca06a'], 0.4, 1);
  },
  rock: (ctx, r) => {
    speckle(ctx, r, 80, ['rgba(90,88,80,0.4)', 'rgba(150,146,138,0.35)'], 8, 22);
    ctx.lineWidth = 1;
    for (let i = 0; i < 40; i++) {
      let x = r() * TILE, y = r() * TILE;
      ctx.strokeStyle = 'rgba(40,38,34,0.45)';
      const pts = [[x, y]];
      for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 18; y += (r() - 0.5) * 18; pts.push([x, y]); }
      wrapped((ox, oy) => {
        ctx.beginPath(); pts.forEach(([px, py], j) => (j ? ctx.lineTo(px + ox, py + oy) : ctx.moveTo(px + ox, py + oy))); ctx.stroke();
      });
    }
  },
  snow: (ctx, r) => {
    speckle(ctx, r, 70, ['rgba(200,215,235,0.45)', 'rgba(255,255,255,0.6)'], 6, 18);
    speckle(ctx, r, 300, ['#d5e0ee', '#ffffff'], 0.5, 1.2);
  },
  water: (ctx, r) => {
    speckle(ctx, r, 30, ['rgba(30,80,120,0.12)', 'rgba(70,130,170,0.1)'], 14, 34);
    ctx.lineCap = 'round';
    for (let i = 0; i < 45; i++) {
      const x = r() * TILE, y = r() * TILE, w = 4 + r() * 8;
      ctx.strokeStyle = `rgba(190,225,245,${0.08 + r() * 0.14})`;
      ctx.lineWidth = 1 + r();
      wrapped((ox, oy) => { ctx.beginPath(); ctx.arc(x + ox, y + oy, w, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); });
    }
  },
};

const tiles = {};
export function getTile(id) {
  if (tiles[id]) return tiles[id];
  const def = TEXTURES.find((t) => t.id === id) || TEXTURES[0];
  const c = document.createElement('canvas');
  c.width = c.height = TILE;
  const ctx = c.getContext('2d');
  ctx.fillStyle = def.swatch;
  ctx.fillRect(0, 0, TILE, TILE);
  PAINTERS[def.id](ctx, rng(def.id));
  tiles[id] = c;
  return c;
}

const patterns = new WeakMap();
export function getPattern(ctx, id) {
  let m = patterns.get(ctx);
  if (!m) { m = {}; patterns.set(ctx, m); }
  if (!m[id]) m[id] = ctx.createPattern(getTile(id), 'repeat');
  return m[id];
}