import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PANE, settlementModel } from '@/lib/landscape/settlement';
import { scatter } from '@/lib/landscape/plants';
import { atNewDetail } from '@/lib/detailSetting';
import { glassSky, setGlassSky, windowGlass } from '@/lib/grain/glass';

// The buildings one sees from a window: the very ones the 3D map draws for a town, each made once and
// then put wherever it stands. Close by they have framed windows, courses on the roof and round towers.
const BIG = 44, kept = new Map(), pane = new THREE.Color(PANE).toArray(); // (made as large as a cottage usually is, for how thick its boards are)
atNewDetail(() => kept.clear());

// → [the building, the panes of its windows], as wide as 1 for a building that takes up 1
function shapeOf(id, variant, tint, much, fine) {
  const key = [id, variant, tint, much, fine].join('|'); if (kept.has(key)) return kept.get(key);
  const { geo } = settlementModel({ id: 'view', canvas_data: JSON.stringify({ v: 2, base: 'grass', strokes: [], stamps: [{ id: 1, stampId: id, x: 400, y: 300, size: BIG, rot: 0, seed: `${id}${variant}`, variant, ...(tint ? { tint, tintAmt: much } : {}) }] }) }, 'hamlet', [], null, fine);
  const list = Object.values(geo).filter((g) => g.attributes.position.count), all = mergeGeometries(list.map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); g.userData = {}; return g; })), c = all.attributes.color, parts = [[], []]; list.forEach((g) => g.dispose());
  for (let i = 0; i < c.count; i += 3) parts[Math.abs(c.getX(i) - pane[0]) + Math.abs(c.getY(i) - pane[1]) + Math.abs(c.getZ(i) - pane[2]) < 0.004 ? 1 : 0].push(i, i + 1, i + 2);
  const k = 1 / (BIG * 0.25), out = parts.map((ix) => { const g = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(all.attributes)) { const to = new Float32Array(ix.length * 3); ix.forEach((j, i) => { for (let q = 0; q < 3; q++) to[i * 3 + q] = a.array[j * 3 + q]; }); g.setAttribute(name, new THREE.BufferAttribute(to, 3)); } return g.scale(k, k, k); });
  all.dispose(); kept.set(key, out); return out;
}

// list: [{ id, x, y, z, s (how much room it takes up, in metres), turn, tint?, variant?, dye?, dyed?, fine }] → the meshes for them
export function houses(list, wall, glass) {
  const groups = new Map(), out = []; for (const p of list) { const key = [p.id, p.variant || 0, p.dye, p.dyed, !!p.fine].join('|'); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(p); }
  for (const l of groups.values()) { const [p] = l, [body, panes] = shapeOf(p.id, p.variant || 0, p.dye, p.dyed ?? 0.8, !!p.fine); out.push(scatter(body, l, wall)); if (panes.attributes.position.count) out.push(scatter(panes, l.map((q) => ({ ...q, tint: 1 })), glass)); }
  return out;
}
// the panes: dark by day, and lit from within once it is evening. glow: see HOURS in lib/sky
export const wallMaterial = () => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
export const paneMaterial = () => { const sky = glassSky(), m = windowGlass({ solid: true, sky, emissive: '#ffb95e', emissiveIntensity: 0 }); m.userData.sky = sky; return m; };
// h: the sky that they mirror
export const lightPanes = (m, glow, h) => { m.emissiveIntensity = Math.max(0, glow - 0.12) * 0.95; if (h) setGlassSky(m.userData.sky, h.low, h.top, h.stars > 0.5 ? 1 : 0); };
