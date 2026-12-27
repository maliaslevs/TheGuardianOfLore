import { litColour, litPaint } from './lampSwitch';
import * as THREE from 'three';
import { createAncient } from './ancient';
import { addDayNight } from './dayNight';
import { ANCIENT_DESIGN, DEFAULT_DESIGN, EDEN_DESIGN, GARDEN_DESIGN, GENIE_DESIGN, OFFICE_DESIGN, SEA_DESIGN, TOWER_DESIGN, outsideOf } from './design';
import { createEden } from './eden';
import { addUniverse } from './extras';
import { createGarden } from './garden';
import { createGenie } from './genie';
import { createOffice } from './office';
import { KEPT_COLOURS } from './planLook';
import { createShip } from './ship';
import { createSeaShip } from './seaship';
import { slotOf } from './slots';
import { createTower } from './tower';
import { createWorld } from './worlds';
import { WORLD_DESIGNS, WORLD_KEYS } from './worlds/designs';

// Furniture lent from one room to another. The room it comes from is made out
// of sight the first time something of its is wanted, painted in the colours of
// the room it goes to and given the same library, so its clocks run, its globe
// turns and its shelves fill just as they do at home. What is lent is a twin: it
// shares the shapes and paint of the original and moves the way that does.
const MAKE = { office: [createOffice, OFFICE_DESIGN], tower: [createTower, TOWER_DESIGN], ancient: [createAncient, ANCIENT_DESIGN], sea: [createSeaShip, SEA_DESIGN], genie: [createGenie, GENIE_DESIGN], garden: [createGarden, GARDEN_DESIGN], eden: [createEden, EDEN_DESIGN], ship: [createShip, DEFAULT_DESIGN], ...Object.fromEntries(WORLD_KEYS.map((k) => [k, [createWorld(k), WORLD_DESIGNS[k].base]])) };

// The other room's own settings, with this room's colours (tones: see tonesOf).
// What this room has no colour for (clay, hides, woven grass) stays as it is at home.
const paintedAs = (theme, design, t, look) => {
  const base = MAKE[theme][1], here = { ...base, look, bright: design.bright, time: design.time, font_title: design.font_title, font_text: design.font_text, font_size: design.font_size, lights: design.lights, screens: design.screens, accent: design.accent, paper: t.paper, ink: t.ink, sway: outsideOf(design) === 'sea' ? design.sway || 'still' : 'still' };
  const same = { wood: t.wood, metal: t.metal, fabric: t.fabric, seats: design.seats || t.fabric, walls: t.stone, columns: t.stone, beams: design.beams, rug: design.rug || t.fabric, cloth: design.cloth || design.accent, clay: design.clay, weave: design.weave, hides: design.hides, hull: t.hullwhite, trim: t.dark, holo: t.glow };
  for (const [k, v] of Object.entries(same)) if (k in base && v) here[k] = v;
  if (design.theme === 'plan') for (const [k] of KEPT_COLOURS) if (k in base && design[k]) here[k] = design[k]; // a control room that became a floorplan
  return here;
};

export function createDonors({ ship, home, scope, switches }) {
  const rooms = new Map([[home, { room: ship, here: true }]]), fed = { sections: null, planet: null, system: null }, twins = new Set(), queue = new Map(), wanted = new Set(), held = new Map(); let look = null, dead = false, count = 0;
  const give = (e, names = Object.keys(fed)) => { for (const n of names) { if (!fed[n]) continue; if (n === 'sections') e.room.setContent(Object.fromEntries(fed.sections.map((s) => [slotOf(e.theme, scope, s.role), s]).filter(([id]) => id))); else e.room[n === 'planet' ? 'setPlanet' : 'setSystem']?.(...fed[n]); } };
  const paint = (e, theme, from) => { const d = paintedAs(theme, look.design, look.tones, from.split('/')[1]), key = JSON.stringify([d, document.fonts?.check?.(`20px ${d.font_title}`), document.fonts?.check?.(`20px ${d.font_text}`)]); if (key !== e.key) { e.key = key; e.room.setDesign(d); } };
  const build = (from) => {
    if (rooms.has(from)) return rooms.get(from); const [theme, style] = from.split('/'); if (!MAKE[theme]) return null;
    const room = addDayNight(MAKE[theme][0]({ look: style, width: 8.4, depth: 8.4, landed: false }), theme); if (theme !== 'ship') addUniverse(room, theme);
    const e = { room, theme }; rooms.set(from, e); if (look) paint(e, theme, from); give(e); room.group.updateMatrixWorld(true); return e;
  };
  // one room is made at a time, so this one keeps moving
  //   brief: only to look at (its picture), so it can be let go of again with drop()
  const get = (from, brief = false) => { if (!brief) wanted.add(from); else held.set(from, (held.get(from) || 0) + 1); if (rooms.has(from)) return Promise.resolve(rooms.get(from)); if (!queue.has(from)) queue.set(from, new Promise((done) => { setTimeout(() => { queue.delete(from); let e = null; if (!dead) try { e = build(from); } catch (err) { console.error('This room’s furniture could not be made', from, err); } done(e); }, 30 + 60 * queue.size); })); return queue.get(from); };

  const copyOf = (o, far) => {
    if (far && o.isLight) return new THREE.Group(); if (o.isSprite && o.userData.halo) return null;
    if (o.isInstancedMesh) { const m = new THREE.InstancedMesh(o.geometry, o.material, 1); m.instanceMatrix = o.instanceMatrix; m.instanceColor = o.instanceColor; m.count = o.count; return m; }
    if (o.isMesh) return [].concat(o.material)[0]?.visible === false ? null : new THREE.Mesh(o.geometry, o.material);
    if (o.isPoints) return new THREE.Points(o.geometry, o.material); if (o.isLineSegments) return new THREE.LineSegments(o.geometry, o.material); if (o.isLine) return new THREE.Line(o.geometry, o.material); if (o.isSprite) return new THREE.Sprite(o.material);
    if (o.isPointLight) return new THREE.PointLight(o.color, o.intensity, o.distance, o.decay); if (o.isLight) return null;
    return new THREE.Group();
  };
  const match = (from, to) => {
    to.position.copy(from.position); to.quaternion.copy(from.quaternion); to.scale.copy(from.scale); if (!to.isLight) to.visible = from.visible; else { to.color.copy(litColour(from)); to.intensity = from.intensity * (to.userData.on ? 1 : 0); }
    if (from.geometry && to.geometry !== from.geometry) to.geometry = from.geometry; const m = from.material && litPaint(from); if (m && to.userData.base) to.userData.base = m; /* painted in this room: that stays */ else if (m && to.material !== m) to.material = m; if (from.isInstancedMesh) { to.count = from.count; to.instanceMatrix = from.instanceMatrix; to.instanceColor = from.instanceColor; }
  };
  const sizeOf = (o) => { let n = 0; o.traverse(() => { n++; }); return n; };
  // → { group, box, name, put, back, lights, books } : `group` goes wherever the piece is wanted · far: it stands in another room, to be looked at only
  const twin = (e, id, far = false) => {
    const f = e?.room.furniture?.all.get(id); if (!f?.ready) return null; const group = new THREE.Group(), t = { group, box: f.box, name: f.name, put: f.put, back: f.back, lights: [], books: [], pairs: [], size: 0 };
    const grow = (from, into) => { const to = copyOf(from, far); if (!to) return; if (far) to.userData.world = true; to.name = from.name; to.castShadow = !!from.castShadow && !to.isLight; to.receiveShadow = from.receiveShadow; to.renderOrder = from.renderOrder; to.frustumCulled = from.frustumCulled; to.onBeforeRender = from.onBeforeRender; if (from.userData.loose) to.userData.loose = true; if (from.userData.book && !far) { to.userData.book = from.userData.book; t.books.push(to); } if (to.isLight) t.lights.push(to); match(from, to); t.pairs.push([from, to]); into.add(to); for (const c of from.children) grow(c, to); };
    t.make = () => { group.clear(); t.lights.length = t.books.length = t.pairs.length = 0; grow(f.inner, group); t.size = sizeOf(f.inner); };
    t.sync = () => { t.pairs.forEach(([a, b]) => match(a, b)); if (t.out) switches.piece(group, true, false); };
    t.check = () => { if (sizeOf(f.inner) === t.size) return false; t.make(); return true; }; // something in it was made anew
    t.free = () => { twins.delete(t); group.clear(); }; t.make(); twins.add(t); return t;
  };
  return {
    get, twin, home, drop(from) { const n = (held.get(from) || 1) - 1, e = rooms.get(from); held.set(from, n); if (n || !e || e.here || wanted.has(from)) return; rooms.delete(from); e.room.dispose(); },
    feed(name, value) { fed[name] = value; rooms.forEach((e) => { if (!e.here) give(e, [name]); }); },
    setDesign(design, tones) { look = { design, tones }; rooms.forEach((e, from) => { if (!e.here) paint(e, e.theme, from); }); },
    // → true when a piece has been made anew
    update(dt, still) { if (!twins.size) return false; rooms.forEach((e) => { if (!e.here) e.room.update(dt, still); }); let anew = false; if (++count % 40 === 0) twins.forEach((t) => { anew = t.check() || anew; }); twins.forEach((t) => t.sync()); return anew; },
    dispose() { dead = true; rooms.forEach((e) => { if (!e.here) e.room.dispose(); }); rooms.clear(); twins.clear(); },
  };
}
