import * as THREE from 'three';
import { hasBold } from '@/lib/fonts';
import { createShelf } from '../shelf';
import { sheet } from '../officeArt';
import { WORLD_KEYS } from '../worlds/designs';

// Bookcases you build and fill yourself: a standing bookcase, shelves on a
// wall, or a row of books between bookends that stands on any furniture.
// Kept as decor: { k: 'case', st: style, w: width, ht: height, n: shelves,
//   c: wood colour, d: bracket colour, fin: finish, be: bookends,
//   lb: [label per shelf], bk: [[document ids] per shelf, top shelf first] }
export const CASE_STYLES = [['case', 'Bookcase'], ['wall', 'Wall shelves'], ['row', 'Row of books']];
export const FINISHES = [['oiled', 'Oiled wood'], ['polished', 'Polished wood'], ['rough', 'Rough-sawn wood'], ['painted', 'Painted'], ['lacquer', 'Glossy lacquer'], ['metal', 'Metal'], ['stone', 'Stone']];
export const BOOKENDS = [['none', 'None'], ['wood', 'Wooden blocks'], ['brass', 'Brass'], ['stone', 'Stone'], ['iron', 'Wrought iron']];
export const BOOKEND_HUES = (tones) => ({ wood: tones.wood, brass: tones.gold, stone: tones.stone, iron: tones.dark }); // as they come (wooden ones like the case)
export const CASE_DEFAULTS = { case: { w: 1, ht: 1.8, n: 4, fin: 'oiled', be: 'none' }, wall: { w: 1, n: 2, fin: 'oiled', be: 'brass' }, row: { w: 0.5, n: 1, fin: 'oiled', be: 'wood' } };
const FIN = { oiled: [0.55, 0, true], polished: [0.18, 0, true], rough: [0.92, 0, true], painted: [0.6, 0, false], lacquer: [0.12, 0.05, false], metal: [0.32, 0.85, false], stone: [0.82, 0, false] };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const styleOf = (it) => (CASE_DEFAULTS[it.st] ? it.st : 'case');
export const shelvesOf = (it) => (styleOf(it) === 'row' ? 1 : clamp(Math.round(it.n || CASE_DEFAULTS[styleOf(it)].n), 1, 8));
export const caseName = (it) => CASE_STYLES.find(([k]) => k === styleOf(it))[1];
export const caseOpt = (it, k) => it[k] ?? CASE_DEFAULTS[styleOf(it)][k];

// → { group, box, shelf }
export function buildCase(it, { tones, design, theme, paints, own, papers }) {
  const st = styleOf(it), W = clamp(caseOpt(it, 'w'), 0.3, 4), n = shelvesOf(it), T = 0.03, g = new THREE.Group(), [rough, metal, grain] = FIN[caseOpt(it, 'fin')] || FIN.oiled;
  const mat = own(new THREE.MeshStandardMaterial({ color: it.c || (caseOpt(it, 'fin') === 'stone' ? tones.stone : tones.wood), roughness: rough, metalness: metal, map: grain ? paints.get('wood', '#ffffff').map : null, userData: { tone: caseOpt(it, 'fin') === 'stone' ? 'stone' : metal > 0.5 ? 'metal' : grain ? 'wood' : 'paint' } }));
  const box = (w, h, d, x, y, z, m = mat, to = g) => { const o = new THREE.Mesh(own(new THREE.BoxGeometry(w, h, d)), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  const ends = caseOpt(it, 'be') !== 'none' ? 0.035 : 0, rows = [], tags = []; let bounds;
  const row = (x, y, z, w, h, d) => rows.push({ m: new THREE.Matrix4().makeTranslation(x + ends, y, z), w: w - ends * 2, h, d });

  if (st === 'case') {
    const D = 0.34, H = clamp(caseOpt(it, 'ht'), 0.5, 3.2), base = 0.08, gap = (H - T - base) / n;
    for (const s of [-1, 1]) box(T, H, D, s * (W / 2 - T / 2), H / 2, 0);
    box(W, H, 0.012, 0, H / 2, -D / 2 + 0.006); box(W - 2 * T, base, 0.02, 0, base / 2, D / 2 - 0.03); box(W + 0.03, T, D + 0.02, 0, H - T / 2, 0.005);
    for (let k = n - 1; k >= 0; k--) { const y = base + k * gap; box(W - 2 * T, T, D - 0.015, 0, y + T / 2, 0); row(-W / 2 + T + 0.008, y + T, D / 2 - 0.025, W - 2 * T - 0.016, Math.min(gap - T - 0.025, 0.3), D - 0.06); tags.push([y + T / 2, D / 2 - 0.006]); }
    bounds = [[-W / 2 - 0.015, 0, -D / 2], [W / 2 + 0.015, H, D / 2 + 0.015]];
  } else if (st === 'wall') {
    const D = 0.24, step = 0.36, H = n * step, iron = own(new THREE.MeshStandardMaterial({ color: it.d || tones.metal, roughness: 0.35, metalness: 0.85 }));
    for (let k = n - 1; k >= 0; k--) {
      const y = -H / 2 + k * step; box(W, T, D, 0, y + T / 2, D / 2);
      for (const s of [-1, 1]) { box(0.018, 0.14, 0.018, s * (W / 2 - 0.1), y - 0.07, 0.009, iron); box(0.018, 0.018, D * 0.8, s * (W / 2 - 0.1), y - 0.009, D * 0.4, iron); }
      row(-W / 2 + 0.01, y + T, D - 0.02, W - 0.02, Math.min(step - T - 0.03, 0.3), D - 0.04); tags.push([y + T / 2, D + 0.001]);
    }
    bounds = [[-W / 2, -H / 2 - 0.14, 0], [W / 2, H / 2, D]];
  } else {
    const D = 0.2; box(W, 0.014, D, 0, 0.007, 0); row(-W / 2 + 0.005, 0.014, D / 2 - 0.01, W - 0.01, 0.26, D - 0.03); tags.push([0.007, D / 2 + 0.001]);
    bounds = [[-W / 2, 0, -D / 2], [W / 2, 0.3, D / 2]];
  }

  // the books, each on the shelf it was put on
  const docs = (it.bk || []).slice(0, n).flatMap((list, i) => (list || []).map((id) => papers.get(id)).filter(Boolean).map((d) => ({ ...d, _row: i })));
  const shelf = createShelf({ rows, style: theme === 'ancient' ? 'ancient' : ['tower', 'sea', 'genie', 'garden', 'eden', ...WORLD_KEYS].includes(theme) ? 'tower' : 'office', fixed: true });
  shelf.set(docs, { fabric: tones.fabric, seats: tones.fabric, wood: tones.wood, screens: tones.screen, hides: tones.hide, clay: tones.clay, weave: tones.fabric, ...design, accent: tones.accent, metal: tones.metal, paper: tones.paper, ink: tones.ink });
  g.add(shelf.group);

  // bookends either side of the books
  const be = caseOpt(it, 'be');
  if (be !== 'none') {
    const hue = BOOKEND_HUES(tones)[be], look = { wood: it.bc ? own(new THREE.MeshStandardMaterial({ color: it.bc, roughness: rough, metalness: metal, map: mat.map })) : mat, brass: own(new THREE.MeshStandardMaterial({ color: it.bc || hue, roughness: 0.3, metalness: 0.9 })), stone: own(new THREE.MeshStandardMaterial({ color: it.bc || hue, roughness: 0.85 })), iron: own(new THREE.MeshStandardMaterial({ color: it.bc || hue, roughness: 0.45, metalness: 0.7 })) }[be];
    const reach = shelf.ends();
    rows.forEach((r, i) => {
      if (!reach[i] && st !== 'row') return;
      for (const [x, s] of [[0, 1], [reach[i] + 0.004, -1]]) {
        const e = new THREE.Group(), out = -s; // out: away from the books
        if (be === 'brass') { box(0.005, 0.16, 0.11, out * 0.003, 0.08, -0.07, look, e); box(0.07, 0.004, 0.11, s * 0.035, 0.002, -0.07, look, e); }
        else if (be === 'iron') { box(0.008, 0.15, 0.1, out * 0.004, 0.075, -0.07, look, e); const b = new THREE.Mesh(own(new THREE.SphereGeometry(0.016, 14, 10)), look); b.position.set(out * 0.004, 0.165, -0.07); e.add(b); }
        else box(0.03, be === 'stone' ? 0.13 : 0.17, 0.12, out * 0.015, be === 'stone' ? 0.065 : 0.085, -0.07, look, e);
        e.applyMatrix4(r.m.clone().multiply(new THREE.Matrix4().makeTranslation(x, 0, 0))); g.add(e);
      }
    });
  }

  // a name plate on the front of each shelf
  (it.lb || []).slice(0, n).forEach((text, i) => {
    const t = String(text || '').trim(); if (!t) return;
    const w = Math.min(0.22, W * 0.5), h = 0.024, s = sheet(w, h, 512), x = s.c.getContext('2d'), f = design.font_title || 'serif', C = s.c;
    x.fillStyle = tones.gold; x.fillRect(0, 0, C.width, C.height); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 3; x.strokeRect(4, 4, C.width - 8, C.height - 8);
    let px = C.height * 0.7; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#241a12'; do { x.font = `${hasBold(f) ? 700 : 400} ${px}px ${f}`; px -= 2; } while (x.measureText(t).width > C.width * 0.9 && px > 8); x.fillText(t, C.width / 2, C.height * 0.54); s.tex.needsUpdate = true;
    const m = new THREE.Mesh(own(new THREE.PlaneGeometry(w, h)), own(new THREE.MeshStandardMaterial({ map: own(s.tex), roughness: 0.4, metalness: 0.4 }))); m.position.set(0, tags[i][0], tags[i][1]); g.add(m);
  });

  return { group: g, box: new THREE.Box3(new THREE.Vector3(...bounds[0]), new THREE.Vector3(...bounds[1])), shelf };
}