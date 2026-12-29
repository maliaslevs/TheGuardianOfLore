import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { wearCustoms } from '@/lib/character/attachCustom';
import { buildFigure } from '@/lib/character/buildFigure';
import { DEFAULT_APPEARANCE, parseAppearance } from '@/lib/character/catalog';
import { loadCharacterMesh } from '@/lib/character/loadCharacterMesh';
import { disposeProc } from '@/lib/character/mesh';
import { poseOf } from '@/lib/character/rig/pose';
import { kitsIn, listKits, loadKit } from '@/lib/character/rig/partKits';
import { DOOR_PAINT } from '@/lib/doors';
import { openingHeights, openingKind } from '@/lib/floorplan';
import { readyFor } from '@/lib/landscape/buildingArt';
import { createBuildings } from '@/lib/landscape/buildings';
import { shellMap } from '@/lib/landscape/houseShells';
import { PLANTS, plantMaterial } from '@/lib/landscape/plants';
import { TREES, metresOf, plantName } from '@/lib/landscape/trees';
import { about, buildPiece, buildPlan, createPaints, freeShapes, tonesOf } from '@/lib/room/decor';
import { buildCase } from '@/lib/room/decor/bookcase';
import { buildMapTable } from '@/lib/room/decor/mapTable';
import { planSize } from '@/lib/room/decor/planPieces';
import { TOWER_DESIGN } from '@/lib/room/design';
import { createDonors } from '@/lib/room/donors';
import { createSwitches } from '@/lib/room/lampSwitch';
import { openingShapes } from '@/lib/room/openingTool';
import { readyOf } from '@/lib/beasts/ready';
import { showOne } from '@/lib/sea/showOne';
import { tameAsset } from '@/lib/creature/tame';
import { READY_MADE } from '@/lib/character/readyMade';
import { putOn } from '@/lib/character/wearKinds';
import { readDesign, slotOf } from '@/lib/fashion/design';

// Makes any 3D model there is by itself, to look at: see lib/models/list.js for the app's, 'person' for a character
// on a lore card and 'model' for an upload. One at a time: free what it made before asking for the next.
//   make(item, { assets }) → { object, focus: what to look at (a box), from: which way to look at it, bones, free() }
const V = (x, y, z) => new THREE.Vector3(x, y, z), boxOf = (o) => new THREE.Box3().setFromObject(o);
const VIEWS = { wall: V(0.25, 0.1, 1), flat: V(0.55, 1.6, 1), stand: V(0.55, 0.42, 1), hang: V(0.55, 0.15, 1), figure: V(0.42, 0.12, 1), face: V(0.5, 0.05, 1), front3: V(0.24, 0.03, 1), nose: V(0.62, -0.04, 1), behind: V(-0.75, 0.2, -1), house: V(0.62, 0.42, 1), front: V(0.3, 0.12, 1) };
// parts of a face to look at: how far up from the middle of the head and in front of it, and how much round there (for a head 0.25 high), and how far beside its middle
const NEAR = { hair: [-0.012, 0, 0.098], crown: [0.018, 0, 0.12], face: [-0.012, 0.03, 0.078], eyes: [0.003, 0.07, 0.034], eye: [-0.001, 0.07, 0.0165, 0.036], brows: [0.022, 0.07, 0.041], nose: [-0.03, 0.08, 0.029], lips: [-0.068, 0.07, 0.027], bust: [-0.035, 0, 0.135] };
const BACKWARDS = new Set(['back', 'tail']);

export function createBench() {
  const design = TOWER_DESIGN, tones = tonesOf(design, 'plan'), paints = createPaints(); let donors = null, leaves = null, doors = null, switches = null;
  const plain = (object, put) => { object.children.filter((m) => m.userData.loose).forEach((m) => object.remove(m)); return { object, from: VIEWS[put] || VIEWS.stand }; };
  const owned = () => { const l = []; return [(x) => { l.push(x); return x; }, () => l.forEach((x) => x.dispose?.())]; };

  const figure = async (a, assets = [], rough = false) => {
    const kits = {}, all = listKits(assets); await Promise.all(kitsIn(a).map(async (id) => { const kit = all.find((k) => k.id === id); if (kit) try { kits[id] = await loadKit(kit); } catch (err) { console.warn('Could not load part file', kit.label, err); } }));
    const fig = buildFigure(a, kits, { rough }); if (a.customs.length) { const { rig, failed } = await wearCustoms(fig, a, assets); if (failed.length) console.warn('Models that did not load', failed); if (rig !== fig) rig.set(poseOf(a)); }
    return { fig, free: () => { disposeProc(fig.group); fig.group.traverse((o) => { if (o.userData.ownMat) o.material.dispose(); }); } };
  };
  const near = (fig, x) => { // the part of the figure a thing is on
    fig.group.updateMatrixWorld(true);
    if (x.near === 'head') { const c = fig.at('head'), r = fig.partDims.head.len * 0.95; return new THREE.Box3(V(c.x - r, c.y - r * 0.5, c.z - r), V(c.x + r, c.y + r * 1.5, c.z + r)); }
    const N = NEAR[x.near]; if (N) { const c = fig.at('head'), k = fig.partDims.head.len / 0.25, h = N[2] * k; c.add(V((N[3] || 0) * k, (0.133 + N[0]) * k, N[1] * k)); return new THREE.Box3(c.clone().subScalar(h), c.clone().addScalar(h)); }
    if (x.near === 'torso' || x.near === 'legs') { const b = boxOf(fig.group), c = b.getCenter(V(0, 0, 0)), h = b.max.y - b.min.y, y = b.min.y + h * (x.near === 'torso' ? 0.65 : 0.27), r = h * (x.near === 'torso' ? 0.115 : 0.15); return new THREE.Box3(V(c.x - r, y - r, c.z - r), V(c.x + r, y + r, c.z + r)); }
    if (x.near === 'feet') { const b = boxOf(fig.group); b.max.y = b.min.y + (b.max.y - b.min.y) * 0.2; return b; } return null;
  };

  const MAKE = {
    plan: (x) => { const [w, d] = planSize(x.q), it = { k: 'plan', q: x.q, w, d, p: [0, 0, 0] }; return plain(buildPlan(it, { high: 2.7, open: true }, tones, paints), about(it).put); },
    small: (x) => plain(buildPiece(x.k, {}, tones, paints), about({ k: x.k }).put),
    case: (x) => { const [own, free] = owned(), c = buildCase({ i: 'bench', k: 'case', st: x.st, p: [0, 0, 0] }, { tones, design, theme: 'plan', paints, own, papers: new Map() }); return { object: c.group, from: VIEWS.stand, free }; },
    map: (x) => { const [own, free] = owned(), T = buildMapTable({ i: 'bench', k: 'maptable', p: [0, 0, 0], ...x.how }, { tones, paints, own, font: design.font_title, textures: new Map() }); return { object: T.group, from: VIEWS.stand, free }; },
    room: async (x) => {
      if (!donors) { switches = createSwitches(); donors = createDonors({ ship: {}, home: 'bench', scope: 'world', switches }); donors.setDesign({ ...design, theme: 'plan' }, tones); }
      const e = await donors.get(x.from), t = e && donors.twin(e, x.q); if (!t) throw new Error(`${x.from} ${x.q} could not be made`); t.lights.forEach((l) => { l.visible = false; }); return { object: t.group, focus: t.box.clone(), from: VIEWS[x.put] || VIEWS.stand, free: t.free };
    },
    tree: (x) => { leaves ||= plantMaterial(true); const T = TREES[x.tree], g = PLANTS[plantName([x.tree, T.bark, T.leaf])](true), m = new THREE.Mesh(g, leaves), box = g.boundingBox || (g.computeBoundingBox(), g.boundingBox); m.scale.setScalar(metresOf(x.tree) / (box.max.y || 1)); m.castShadow = true; return { object: m, from: VIEWS.stand, free: () => g.dispose() }; },
    tame: (x) => ({ object: tameAsset(x.k).make().clone(), from: V(0.8, 0.3, 0.9), free() {} }),
    sea: async (x) => { const s = await showOne({ look: x.sea }); return { object: s.object, focus: s.focus, from: s.from, free: s.free, tick: s.tick }; },
    beast: async (x) => { const s = await showOne({ look: 'beast', beast: x.spec || readyOf(x.beast).spec }); s.object.scale.setScalar(1); const k = 1 / s.scale; s.focus.min.multiplyScalar(k); s.focus.max.multiplyScalar(k); return { object: s.object, focus: s.focus, from: s.from, free: s.free, tick: (dt) => s.tick(dt, 'stand') }; },
    house: async (x) => {
      const map = shellMap(x.house), layer = new THREE.Group(); if (!map) throw new Error('No such building'); await readyFor([map]); const all = createBuildings({ layer, metre: 1, heightHere: () => 0 }), b = all.add('it', map, 0, 0, {}); all.mark([]); if (b.model.outer?.own) all.nearer(0, 0, 1);
      const { width: w, depth: d, height: h } = b.model; return { object: layer, focus: new THREE.Box3(V(-w / 2, 0, -d / 2), V(w / 2, h, d / 2)), from: VIEWS.house, free: () => all.dispose() };
    },
    open: (x) => {
      doors ||= Object.fromEntries(Object.entries(DOOR_PAINT).map(([k, c]) => { const iron = k === 'iron' || k === 'brass'; return [k, new THREE.MeshStandardMaterial({ color: c[1], roughness: iron ? 0.45 : 0.75, metalness: iron ? 0.6 : 0, side: THREE.DoubleSide, ...(k === 'glass' ? { transparent: true, opacity: 0.6 } : {}) })]; }));
      const o = { kind: x.open }, [lo, hi] = openingHeights(o, 1), object = openingShapes(o, { wide: openingKind(x.open).width, lo, hi }).build(doors); return { object, from: VIEWS.front, free: () => object.traverse((m) => m.geometry?.dispose()) };
    },
    look: async (x) => { const { fig, free } = await figure(parseAppearance(JSON.stringify({ ...DEFAULT_APPEARANCE, ...x.look })));
      if (x.near === 'hand' && fig.held.R) { const o = fig.things.R.I.clone(); o.position.set(0, 0, 0); o.quaternion.identity(); return { object: o, from: VIEWS.figure, free }; } // (a thing to hold, by itself)
      return { object: fig.group, focus: near(fig, x), from: BACKWARDS.has(x.id.split(':')[1]) ? VIEWS.behind : x.near === 'head' ? VIEWS.face : VIEWS.figure, free }; },
    race: (x) => MAKE.look(x),
    // a choice in the character creator, quickly made: a coarse figure that holds still (a nose is seen from so near that its face is a fine one)
    tile: async (x, { assets = [] } = {}) => {
      const { fig, free } = await figure({ ...parseAppearance(JSON.stringify(x.look)), quick: x.near === 'nose' ? 'fine' : true }, assets, true); if (x.near === 'hand' && fig.held.R) { const o = fig.things.R.I.clone(); o.position.set(0, 0, 0); o.quaternion.identity(); return { object: o, from: VIEWS.figure, free }; }
      return { object: fig.group, focus: near(fig, x), from: x.behind ? VIEWS.behind : x.near === 'nose' ? VIEWS.nose : x.near === 'hair' || x.near === 'crown' ? VIEWS.face : NEAR[x.near] ? VIEWS.front3 : VIEWS.figure, free };
    },
    person: async (x, { assets }) => { const { fig, free } = await figure(parseAppearance(x.appearance), assets); return { object: fig.group, from: VIEWS.figure, free }; },
    model: async (x, { assets = [] } = {}) => {
      if (x.asset.design) { // (a garment: on somebody)
        const a = parseAppearance(JSON.stringify(READY_MADE[x.asset.id.charCodeAt(x.asset.id.length - 1) % 2 ? 0 : 1].look)), on = { ...a, ...putOn(a, x.asset, slotOf(readDesign(x.asset.design))) }, { fig, free } = await figure(on, [...assets, x.asset]); return { object: fig.group, from: VIEWS.figure, free };
      }
      const { object } = await loadCharacterMesh(x.asset), o = clone(object); let bones = false; o.traverse((m) => { if (m.isSkinnedMesh) bones = true; if (m.isMesh) m.frustumCulled = false; }); return { object: o, from: bones ? VIEWS.figure : VIEWS.stand, bones }; },
  };
  return {
    async make(x, more = {}) {
      const made = await MAKE[x.kind](x, more); made.object.updateMatrixWorld(true); let focus = made.focus; if (!focus) focus = boxOf(made.object); if (focus.isEmpty()) throw new Error('Nothing to look at');
      return { bones: false, free() {}, ...made, focus };
    },
    dispose() { donors?.dispose(); switches?.dispose(); leaves?.dispose(); if (doors) Object.values(doors).forEach((m) => m.dispose()); freeShapes(); paints.dispose(); },
  };
}

// The light things are looked at in. → what lets go of it
export function lightFor(scene, env) {
  scene.environment = env; scene.environmentIntensity = 0.55; const sun = new THREE.DirectionalLight('#fff4e0', 2.4); sun.position.set(2, 3, 3); scene.add(sun, new THREE.HemisphereLight('#eaf2ff', '#8b7c5e', 0.5)); return sun;
}
// Puts the camera where all of a made thing is in the picture. wide: how much wider the picture is than high
export function lookAtIt(camera, { focus, from }, wide = 1, slack = 1.04) {
  const c = focus.getCenter(V(0, 0, 0)), r = Math.max(0.01, focus.getSize(V(0, 0, 0)).length() / 2), half = (camera.fov * Math.PI) / 360, d = (r / Math.sin(Math.min(half, Math.atan(Math.tan(half) * wide)))) * slack;
  camera.position.copy(c).addScaledVector(from.clone().normalize(), d); camera.near = d / 100; camera.far = d * 20; camera.updateProjectionMatrix(); camera.lookAt(c); return { c, r, d };
}
