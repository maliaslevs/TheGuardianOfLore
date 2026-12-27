import * as THREE from 'three';
import { hasBold } from '@/lib/fonts';
import { Builder } from '../builder';
import { CROWN, FOOT, archedRail, moulding, panel, planks, post, shelfBoard } from '../joinery';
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
  // one part of it, made of many shapes (each part has paint of its own, by its place in the list: keep their order)
  const part = (word, make, m = mat, to = g) => { const q = new Builder(); make(q); const o = q.build({ p: m }, m === mat && grain ? { p: 0.8 } : {}).children[0]; o.name = ''; o.userData.word = word; own(o.geometry); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  const joined = grain || caseOpt(it, 'fin') === 'painted' || caseOpt(it, 'fin') === 'lacquer', edge = joined ? 0.004 : 0.0015; // (metal and stone are not put together from boards)
  const ends = caseOpt(it, 'be') !== 'none' ? 0.035 : 0, rows = [], tags = []; let bounds;
  const row = (x, y, z, w, h, d) => rows.push({ m: new THREE.Matrix4().makeTranslation(x + ends, y, z), w: w - ends * 2, h, d });

  if (st === 'case') {
    const D = 0.34, H = clamp(caseOpt(it, 'ht'), 0.5, 3.2), base = 0.08, gap = (H - T - base) / n;
    const zf = D / 2 - 0.012, tidy = Math.min(gap - T - 0.03, 0.05);
    for (const s of [-1, 1]) part('Side', (b) => { b.box('p', T, H - 0.01, D - 0.012, { p: [s * (W / 2 - T / 2), H / 2 - 0.005, -0.006] }, edge / 2); if (!joined) return; post(b, 'p', s * (W / 2 - 0.021), base - 0.005, H - 0.04, zf, { w: 0.042 }); const half = H > 1.2 ? 2 : 1, y0 = base + 0.05, l = (H - 0.09 - y0) / half; for (let k = 0; k < half; k++) panel(b, 'p', D - 0.09, l - 0.03, new THREE.Matrix4().makeRotationY((s * Math.PI) / 2).setPosition(s * (W / 2 - 0.001), y0 + l * (k + 0.5), -0.01), 0.007); });
    part('Back', (b) => { if (joined) planks(b, 'p', -W / 2 + 0.004, W / 2 - 0.004, 0.01, H - 0.01, -D / 2 + 0.014, { thick: 0.013 }); else b.box('p', W - 0.008, H - 0.02, 0.012, { p: [0, H / 2, -D / 2 + 0.007] }, 0); });
    part('Foot', (b) => { b.box('p', W - 2 * T, base - 0.002, 0.02, { p: [0, base / 2, D / 2 - 0.024] }, 0.001); if (joined) moulding(b, 'p', W, -D / 2 + 0.001, D / 2 - 0.002, 0, FOOT(0.012, base * 0.9)); });
    part('Top', (b) => { if (!joined) { b.box('p', W + 0.03, T, D + 0.02, { p: [0, H - T / 2, 0.005] }, 0.003); return; } b.box('p', W + 0.004, T - 0.004, D - 0.002, { p: [0, H - T / 2 - 0.002, 0] }, 0); moulding(b, 'p', W, -D / 2 + 0.001, D / 2, H - 0.05, CROWN(0.015, 0.05)); b.box('p', W + 0.026, 0.004, D + 0.011, { p: [0, H - 0.003, 0.0065] }, 0.001); if (tidy > 0.02) archedRail(b, 'p', -W / 2 + T, W / 2 - T, H - T + 0.004, zf + 0.004, { deep: tidy, drop: tidy * 0.45 }); });
    for (let k = n - 1; k >= 0; k--) { const y = base + k * gap; part('Shelf', (b) => { if (joined) shelfBoard(b, 'p', -W / 2 + T, W / 2 - T, y + T, -D / 2 + 0.013, zf + 0.004, { thick: T - 0.004, lip: T + 0.006 }); else b.box('p', W - 2 * T, T, D - 0.027, { p: [0, y + T / 2, 0] }, edge); }); row(-W / 2 + T + 0.008, y + T, D / 2 - 0.025, W - 2 * T - 0.016, Math.min(gap - T - 0.025, 0.3), D - 0.06); tags.push([y + T / 2, joined ? zf + 0.0055 : D / 2 - 0.012]); }
    bounds = [[-W / 2 - 0.015, 0, -D / 2], [W / 2 + 0.015, H, D / 2 + 0.015]];
  } else if (st === 'wall') {
    const D = 0.24, step = 0.36, H = n * step, iron = own(new THREE.MeshStandardMaterial({ color: it.d || tones.metal, roughness: 0.35, metalness: 0.85 }));
    for (let k = n - 1; k >= 0; k--) {
      const y = -H / 2 + k * step; part('Shelf', (b) => { b.box('p', W, T - 0.004, D - 0.004, { p: [0, y + T / 2 + 0.002, D / 2 - 0.002] }, joined ? 0.009 : edge); if (joined) { b.box('p', W - 0.02, 0.012, D - 0.022, { p: [0, y + 0.004, D / 2 - 0.008] }, 0.005); b.box('p', W - 0.05, 0.03, 0.014, { p: [0, y - 0.012, 0.008] }, 0.004); } });
      for (const s of [-1, 1]) { const x = s * (W / 2 - 0.1), reach = D * 0.8; // a plate on the wall with a drop at its foot, and an arm that curls back to it
        part('Bracket', (b) => { b.box('p', 0.024, 0.128, 0.006, { p: [x, y - 0.066, 0.004] }, 0.002); b.add('p', new THREE.SphereGeometry(0.0085, 14, 10), { p: [x, y - 0.13, 0.009] }); for (const q of [-0.022, -0.108]) b.add('p', new THREE.SphereGeometry(0.0055, 12, 8), { p: [x, y + q, 0.007], s: [1, 1, 0.6] }); }, iron);
        part('Bracket', (b) => { const tube = (pts, r, n = 36) => b.add('p', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([z, h]) => new THREE.Vector3(x, y + h, z))), n, r, 8), {}), curl = (z, h, r, from, turns) => Array.from({ length: 15 }, (_, i) => { const a = from + (i / 14) * turns * Math.PI * 2, q = r * (1 - (i / 14) * 0.72); return [z + Math.cos(a) * q, h + Math.sin(a) * q]; }); b.box('p', 0.014, 0.008, reach, { p: [x, y - 0.006, reach / 2] }, 0.002); tube([[0.008, -0.122], [0.03, -0.112], [reach * 0.42, -0.078], [reach * 0.74, -0.04], [reach * 0.93, -0.012]], 0.0048); tube(curl(reach * 0.24, -0.042, 0.031, -1.2, 1.35), 0.0036); tube(curl(reach * 0.94, -0.022, 0.013, 1.6, -1.1), 0.0034, 20); }, iron); }
      row(-W / 2 + 0.01, y + T, D - 0.02, W - 0.02, Math.min(step - T - 0.03, 0.3), D - 0.04); tags.push([y + T / 2, D + 0.001]);
    }
    bounds = [[-W / 2, -H / 2 - 0.14, 0], [W / 2, H / 2, D]];
  } else {
    const D = 0.2; part('Shelf', (b) => b.box('p', W, 0.014, D, { p: [0, 0.007, 0] }, joined ? 0.005 : edge)); row(-W / 2 + 0.005, 0.014, D / 2 - 0.01, W - 0.01, 0.26, D - 0.03); tags.push([0.007, D / 2 + 0.001]);
    bounds = [[-W / 2, 0, -D / 2], [W / 2, 0.3, D / 2]];
  }

  // the books, each on the shelf it was put on
  const docs = (it.bk || []).slice(0, n).flatMap((list, i) => (list || []).map((id) => papers.get(id)).filter(Boolean).map((d) => ({ ...d, _row: i })));
  const shelf = createShelf({ rows, style: theme === 'ancient' ? 'ancient' : ['tower', 'sea', 'genie', 'garden', 'eden', ...WORLD_KEYS].includes(theme) ? 'tower' : 'office', fixed: true });
  shelf.set(docs, { fabric: tones.fabric, seats: tones.fabric, wood: tones.wood, screens: tones.screen, hides: tones.hide, clay: tones.clay, weave: tones.fabric, ...design, accent: tones.accent, metal: tones.metal, paper: tones.paper, ink: tones.ink });
  shelf.group.children.forEach((m, i) => { m.userData.word = i ? 'Pages of the books' : 'Books'; }); g.add(shelf.group);

  // bookends either side of the books
  const be = caseOpt(it, 'be');
  if (be !== 'none') {
    const hue = BOOKEND_HUES(tones)[be], look = { wood: it.bc ? own(new THREE.MeshStandardMaterial({ color: it.bc, roughness: rough, metalness: metal, map: mat.map })) : mat, brass: own(new THREE.MeshStandardMaterial({ color: it.bc || hue, roughness: 0.3, metalness: 0.9 })), stone: own(new THREE.MeshStandardMaterial({ color: it.bc || hue, roughness: 0.85 })), iron: own(new THREE.MeshStandardMaterial({ color: it.bc || hue, roughness: 0.45, metalness: 0.7 })) }[be];
    const reach = shelf.ends();
    rows.forEach((r, i) => {
      if (!reach[i] && st !== 'row') return;
      for (const [x, s] of [[0, 1], [reach[i] + 0.004, -1]]) {
        const e = new THREE.Group(), out = -s; // out: away from the books
        const plate = (pts, t, z = -0.07) => { const q = new THREE.Shape(); pts(q); const o = new THREE.ExtrudeGeometry(q, { depth: t, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.0012, bevelSegments: 2, curveSegments: 20 }); o.rotateY(-Math.PI / 2); o.translate(out > 0 ? t + 0.0012 : -0.0012, 0, z); return o; }; // cut from a sheet standing across the shelf, against the last book
        if (be === 'brass') { part('Bookend', (b) => { b.add('p', plate((q) => { q.moveTo(-0.052, 0.002); q.lineTo(0.052, 0.002); q.lineTo(0.052, 0.09); q.quadraticCurveTo(0.052, 0.112, 0.034, 0.118); q.quadraticCurveTo(0.03, 0.158, 0, 0.16); q.quadraticCurveTo(-0.03, 0.158, -0.034, 0.118); q.quadraticCurveTo(-0.052, 0.112, -0.052, 0.09); q.closePath(); }, 0.004), {}); b.add('p', new THREE.TorusGeometry(0.026, 0.0028, 8, 30), { p: [out * 0.006, 0.084, -0.07], r: [0, Math.PI / 2, 0] }); b.add('p', new THREE.SphereGeometry(0.011, 16, 10), { p: [out * 0.006, 0.084, -0.07], s: [0.5, 1, 1] }); }, look, e); part('Bookend', (b) => b.box('p', 0.07, 0.003, 0.104, { p: [s * 0.035, 0.0015, -0.07] }, 0.001), look, e); }
        else if (be === 'iron') { part('Bookend', (b) => { const wire = (pts, t) => b.add('p', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([z, h]) => new THREE.Vector3(out * 0.006, h, z - 0.07))), 40, t, 8), {}), curl = (z, h, q, from, turns) => Array.from({ length: 14 }, (_, k) => { const a = from + (k / 13) * turns * Math.PI * 2, c = q * (1 - (k / 13) * 0.75); return [z + Math.cos(a) * c, h + Math.sin(a) * c]; }); b.box('p', 0.006, 0.01, 0.104, { p: [out * 0.004, 0.006, -0.07] }, 0.002); b.box('p', 0.008, 0.146, 0.01, { p: [out * 0.006, 0.076, -0.07] }, 0.002); for (const k of [-1, 1]) { wire([[k * 0.047, 0.01], [k * 0.049, 0.06], [k * 0.042, 0.105], [k * 0.016, 0.136], [0, 0.148]], 0.0042); wire(curl(k * 0.025, 0.048, 0.02, k > 0 ? -1.2 : -1.94, k * 1.3), 0.0032); wire(curl(k * 0.02, 0.1, 0.014, k > 0 ? 1.9 : 1.24, k * -1.2), 0.0028); } }, look, e); part('Bookend', (b) => b.add('p', new THREE.SphereGeometry(0.0145, 18, 12), { p: [out * 0.006, 0.162, -0.07] }), look, e); }
        else if (be === 'stone') part('Bookend', (b) => { b.box('p', 0.034, 0.03, 0.124, { p: [out * 0.017, 0.015, -0.07] }, 0.004); b.box('p', 0.026, 0.086, 0.108, { p: [out * 0.013, 0.07, -0.07] }, 0.005); b.box('p', 0.034, 0.02, 0.12, { p: [out * 0.017, 0.121, -0.07] }, 0.006); }, look, e);
        else part('Bookend', (b) => { b.box('p', 0.034, 0.022, 0.124, { p: [out * 0.017, 0.011, -0.07] }, 0.005); b.add('p', plate((q) => { q.moveTo(-0.055, 0.02); q.lineTo(0.055, 0.02); q.lineTo(0.055, 0.1); q.quadraticCurveTo(0.053, 0.128, 0.036, 0.13); q.quadraticCurveTo(0.034, 0.168, 0, 0.17); q.quadraticCurveTo(-0.034, 0.168, -0.036, 0.13); q.quadraticCurveTo(-0.053, 0.128, -0.055, 0.1); q.closePath(); }, 0.022), {}); b.add('p', new THREE.CylinderGeometry(0.03, 0.033, 0.005, 28), { p: [out * 0.0265, 0.088, -0.07], r: [0, 0, Math.PI / 2] }); b.add('p', new THREE.SphereGeometry(0.012, 16, 10), { p: [out * 0.0285, 0.088, -0.07], s: [0.5, 1, 1] }); }, look, e);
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