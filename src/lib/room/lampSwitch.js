import * as THREE from 'three';

// Lamps, candles and fires can be put out, one by one or all of a room's at once.
//   ul on a piece: 1 out · 0 lit, though the room's lamps are off · otherwise as the room is
//   lamps_off in the room's design: everything that isn't told otherwise is out
export const isOut = (it, design) => (it?.ul === undefined || it.ul === null ? !!design?.lamps_off : !!it.ul);
// what to keep on the piece so that it is lit, or out
export const lampPatch = (on, design) => ({ ul: on === !design?.lamps_off ? undefined : on ? 0 : 1 });

// ── furniture made ready to use ── (its own lights and glowing paint, which its room colours)
const SHINES = /^(flame|light|led|lit|strip|tulip|ember)$/, GLOWS = /^(flame|light|led|lit|strip|tulip|ember|glow\d?|core|gill\d?|shade|beam|bloom|liquid|thread)$/, NOT = /^(glass|tint|art|rose|lancet|night|day|edge|accent|face|screen)/;
// flames, smoke and shine are not drawn at all; their own paint stays, as the room keeps them moving
const gone = (m, name) => !!m && !Array.isArray(m) && m.visible !== false && (name === 'flame' || m.isShaderMaterial || m.blending === THREE.AdditiveBlending);
const isLight = (o) => o.isPointLight || (o.isHemisphereLight && o.userData.k !== undefined); // (bounced: see softRoom.js)
const daylight = (o) => !!o.userData.day || o.userData.cool > 0.2;

// Does this piece give light? → null, or { point: it lights what is round it }
export function lampIn(root) {
  let point = false, any = false;
  root.traverse((o) => { if (o.isPointLight) point = true; else if (o.isMesh && SHINES.test(o.name)) { any = true; if (o.name === 'flame') point = true; } });
  return point || any ? { point } : null;
}
// the colour a light has when it is lit
export const litColour = (l) => (l.userData.put && l.color.equals(l.userData.put) ? l.userData.lit : l.color);
export const litPaint = (o) => o.userData.lit || o.material;

export function createSwitches() {
  const made = new Map(); // paint → the same, unlit
  const unlit = (m, name, fresh) => {
    if (!m || Array.isArray(m) || m.visible === false) return null; if (!m.color) return null;
    let q = made.get(m); if (q && !fresh) return q;
    if (m.isMeshBasicMaterial) { if (NOT.test(name) || (m.map && !GLOWS.test(name))) return null; if (!q) made.set(m, (q = new THREE.MeshStandardMaterial({ roughness: 0.45, side: m.side }))); const top = Math.max(1, m.color.r, m.color.g, m.color.b); q.map = m.map; q.vertexColors = m.vertexColors; q.color.copy(m.color).multiplyScalar(0.5 / top); return q; }
    if (!m.emissive || !(m.emissiveIntensity > 0.04) || !m.emissive.getHex()) return null; if (!q) made.set(m, (q = m.clone())); q.color.copy(m.color); q.map = m.map; q.emissiveIntensity = 0; return q;
  };
  // k: how much of its light is left, 0 to 1
  const dim = (l, k) => { const u = l.userData; if (k === 1 && !u.put) return; if (!u.put || !l.color.equals(u.put)) (u.lit ||= new THREE.Color()).copy(l.color); l.color.copy(u.lit).multiplyScalar(k); if (l.groundColor) { if (!u.ground || !l.groundColor.equals(u.groundPut)) (u.ground ||= new THREE.Color()).copy(l.groundColor); l.groundColor.copy(u.ground).multiplyScalar(k); (u.groundPut ||= new THREE.Color()).copy(l.groundColor); } (u.put ||= new THREE.Color()).copy(l.color); };
  const paint = (o, out, fresh) => {
    const u = o.userData; if (u.halo || u.station || u.decor) return;
    if (out && gone(litPaint(o), o.name)) { o.layers.disable(0); u.hid = true; return; } if (u.hid) { o.layers.enable(0); delete u.hid; }
    if (out) { if (o.material !== u.unlit) { u.lit = o.material; u.unlit = undefined; } const q = unlit(u.lit, o.name, fresh); if (q) { u.unlit = q; o.material = q; } else { delete u.lit; delete u.unlit; } } else if (u.lit) { if (o.material === u.unlit) o.material = u.lit; delete u.lit; delete u.unlit; }
  };
  return {
    // one piece · fresh: its colours may have changed
    piece(root, out, fresh = true) { root.traverse((o) => { if (isLight(o)) dim(o, out ? 0 : 1); else if (o.isMesh || o.isPoints) paint(o, out, fresh); }); },
    // what is part of the room itself, and belongs to no piece · share: how many of the pieces' lamps are lit, 0 to 1
    room(group, but, out, share) {
      const walk = (o) => { if (o === but || o.userData.piece) return; if (isLight(o)) { if (!daylight(o)) dim(o, out ? 0 : o.isHemisphereLight ? 0.15 + 0.85 * share : 1); } else if (o.isMesh && SHINES.test(o.name)) paint(o, out, true); o.children.forEach(walk); }; group.children.forEach(walk);
    },
    dispose() { made.forEach((m) => m.dispose()); made.clear(); },
  };
}
