import { litPaint } from './lampSwitch';
import * as THREE from 'three';
import { areaOf, boxUv, isWall } from './builder';
import { finishOf, patternOf } from './finishes';
import { canMark, kindFor, stuffOf } from '@/lib/grain/wear';
import { EVERY, OUT } from './outerWalls';

// Lets every surface of a room be painted: its walls one by one, its floor and
// ceiling, and each material of each piece of furniture. Kept in the settings as
//   skin: { [look]: { [key]: { c: colour, f: pattern ('pic': a picture, src, ar), z: pattern size, r: shine, m: metal, o: how solid (0: hidden), g: glow, k: what it feels like (see lib/grain), w: how worn, u: how much dust, t: how many fingerprints } } }
//   key: 'piece/material', with nothing before the / for the room itself and '*' for everything made of it,
//   and for a wall '/wall@90' (the way it faces) or '/wall^' (overhead)
// The outside of a building is painted wall by wall too, kept in its plan: see outerWalls.js
const WALLS = new Set(['wall', 'hull', 'r0|wall']), V = (x, y, z) => new THREE.Vector3(x, y, z);
const WORDS = { bookblue: 'Blue books', bookgreen: 'Green books', bookpages: 'Pages of the books', booklabel: 'Labels on the books', bookgilt: 'Gilding on the books', wall: 'Walls', hull: 'Hull', roof: 'Ceiling', ceil: 'Ceiling', floor: 'Floor', trim: 'Trim', wood: 'Wood', top: 'Polished wood', carve: 'Carving', shaft: 'Columns', stone: 'Stone', metal: 'Metal', iron: 'Iron', gold: 'Gold', dark: 'Dark parts', seat: 'Seat', seats: 'Seats', fabric: 'Cloth', cloth: 'Cloth', pillow: 'Cushions', pale: 'Pale cloth', sheer: 'Sheer cloth', glass: 'Glass', pane: 'Window glass', tint: 'Coloured glass', art: 'Stained glass', rose: 'Rose window', lead: 'Leading', led: 'Hidden lights', light: 'Lights', lit: 'Lights', flame: 'Flames', wax: 'Candles', leaf: 'Leaves', bark: 'Bark', petal: 'Petals', bloom: 'Glowing petals', soil: 'Soil', clay: 'Clay', page: 'Pages', paper: 'Paper', leather: 'Leather', rope: 'Rope', frame: 'Ironwork', rust: 'Rusty metal', shade: 'Lampshade', beam: 'Beams', plank: 'Planks', rug: 'Rug', mat: 'Mat', hide: 'Hide', weave: 'Woven grass', rock: 'Rock', main: 'Main colour', second: 'Second colour', smooth: 'Smooth panels', accent: 'Highlights', dome: 'Painted dome', canopy: 'Painted canopy', marble: 'Marble', banner: 'Banner', rod: 'Rod', log: 'Logs', iris: 'Irises', wall2: 'Smooth walls', shell: 'Gilded shell', strip: 'Light strips', blade: 'Grass', blossom: 'White blossom', water: 'Water' };
const ownWall = (n) => /^(r0\|)?wall~/.test(n); // walls with a material of their own
const wordOf = (n) => { const k = n.replace(/^r0\|/, '').replace(/^(door|iron|brass|trim|stone|glaze)~.*/, '$1'), b = k.replace(/\d+$/, ''); if (/^wall~/.test(k)) return 'Wall with its own look'; if (/^fence~/.test(k)) return { leaf: 'Hedge', sprig: 'Hedge leaves', rope: 'Rope of the fence', cap: 'Coping of the wall', gate: 'Gate' }[k.split('~')[1]] || 'Fence'; return WORDS[k] || WORDS[b] || (/^~/.test(k) ? 'Other part' : b.charAt(0).toUpperCase() + b.slice(1)); };
const SIDES = ['back', 'back right', 'right', 'front right', 'front', 'front left', 'left', 'back left'];
export const sideOf = (nx, nz) => SIDES[Math.round((((Math.atan2(-nx, -nz) * 180) / Math.PI + 360) % 360) / 45) % 8]; // what the wall that faces this way is called
const pictures = new Map(), pictureOf = (src, done) => { let e = pictures.get(src); if (!e) { e = { tex: null, wait: [] }; pictures.set(src, e); const img = new Image(); img.crossOrigin = 'anonymous'; img.onload = () => { const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); e.tex = new THREE.CanvasTexture(c); e.tex.colorSpace = THREE.SRGBColorSpace; e.tex.anisotropy = 8; e.tex.wrapS = e.tex.wrapT = THREE.RepeatWrapping; e.wait.splice(0).forEach((f) => f()); }; img.onerror = () => pictures.delete(src); img.src = src; } if (!e.tex && done && !e.wait.includes(done)) e.wait.push(done); return e.tex; };

// a paint's colour, as a swatch shows it (lights are brighter than white)
const plainHue = (m) => { const c = m.color ? m.color.clone() : new THREE.Color('#ccc'); return `#${c.multiplyScalar(1 / Math.max(1, c.r, c.g, c.b)).getHexString()}`; };

// how solid something is once painted: clear glass takes enough of the paint to show it, until a see-through is chosen
export const solidAs = (o, s) => (s?.o !== undefined ? s.o : o < 0.3 && (s?.c || s?.f) ? (s.f && s.f !== 'plain' ? 0.9 : 0.3) : o);

const ELSEWHERE = /^(r[1-9]\d*|o\d+)\||^roofs$/; // other rooms of the building, as seen from this one

// within: only what is in this group, instead of the whole room
export function createSurfaces({ room, look, nameOf, within = null }) {
  const root = within || room.ship.group, made = new Map(), maps = new Map(), changed = new Set(), overlay = new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), none = new THREE.MeshBasicMaterial({ visible: false });
  const words = new Map(); let lids = 0, skin = {}, outside = {}, design = null, dead = false, soon = 0, over = null, chosen = null, flash = 0, shown = null, listener = null, unnamed = 0;

  // ── the walls, one by one ── triangles are put in order of the wall they belong to
  const regroup = (m, of, ids, zone) => { const g = m.geometry; // of: which of `ids` each triangle belongs to
    const at0 = new Map(ids.map((id) => [id, []])); of.forEach((o, i) => at0.get(o).push(i)); const order = ids.map((id) => at0.get(id)), out = {}; for (const [k, at] of Object.entries(g.attributes)) { const s = at.itemSize, src = at.array, to = new src.constructor(src.length); let q = 0; for (const list of order) for (const i of list) { to.set(src.subarray(i * 3 * s, i * 3 * s + 3 * s), q); q += 3 * s; } out[k] = new THREE.BufferAttribute(to, s, at.normalized); } for (const [k, at] of Object.entries(out)) g.setAttribute(k, at);
    g.clearGroups(); let from = 0; m.userData.zones = ids.map((id, i) => { const count = order[i].length * 3, z = { from, count, ...zone(id) }; g.addGroup(from, count, i); from += count; return z; }); };
  // the outside of the building: by the wall of the plan it is the outside of. d: the way it faces, as `split` has it
  const F = room.ship.facade, facade = (o) => !!F && (!!o.userData.facade || (!!o.name && F.is(o.name)));
  const splitOut = (m) => {
    if (m.userData.zones) return; const g = m.geometry; if (!g.attributes.normal || g.index) { m.userData.whole = true; return; } const p = g.attributes.position, a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0), of = [], faces = new Map();
    const tris = []; for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); const n = b.clone().sub(a).cross(c.clone().sub(a)), area = n.length(); n.normalize(); tris.push({ n, area, p: [a.clone(), b.clone(), c.clone()], mid: a.clone().add(b).add(c).divideScalar(3) }); }
    for (let i = 1; i < tris.length; i++) { const q = tris[i - 1], r = tris[i]; if (q.two || q.n.dot(r.n) < 0.999 || r.p.filter((v) => q.p.some((w) => w.distanceToSquared(v) < 1e-8)).length !== 2) continue; const mid = q.mid.clone().multiplyScalar(q.area).addScaledVector(r.mid, r.area).divideScalar(q.area + r.area || 1); q.mid = r.mid = mid; q.two = r.two = true; } // the halves of a panel stay together
    for (const { n, area, mid } of tris) { const id = F.at(mid.x, mid.y, mid.z, n.x, n.y, n.z) || ''; of.push(id); if (Math.abs(n.y) < 0.15 && area > (faces.get(id)?.area || 0)) faces.set(id, { area, d: ((Math.round(Math.atan2(-n.x, -n.z) / (Math.PI / 36)) * 5) + 360) % 360 }); }
    regroup(m, of, [...new Set(of)].sort(), (id) => ({ tag: '', wall: null, out: id || null, run: F.walls.of.get(id) || null, d: faces.get(id)?.d }));
  };
  const split = (m, each) => { // each: every wall by itself, not only what is overhead
    if (m.userData.zones) return; if (!m.geometry.attributes.normal || m.geometry.index) { m.userData.whole = true; return; } const g = m.geometry, p = g.attributes.position, n = p.count / 3, a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0), tri = [], dirs = new Map();
    for (let i = 0; i < n; i++) { a.fromBufferAttribute(p, i * 3); b.fromBufferAttribute(p, i * 3 + 1); c.fromBufferAttribute(p, i * 3 + 2); const mid = a.clone().add(b).add(c).divideScalar(3), nor = b.clone().sub(a).cross(c.sub(a)), area = nor.length() / 2; nor.normalize(); tri.push({ mid, nor, area }); if (Math.abs(nor.y) < 0.15 && nor.x * mid.x + nor.z * mid.z < -0.5) { const d = ((Math.round(Math.atan2(-nor.x, -nor.z) / (Math.PI / 36)) * 5) + 360) % 360, e = dirs.get(d) || { d, area: 0, off: 0 }; e.area += area; e.off += (nor.x * mid.x + nor.z * mid.z) * area; dirs.set(d, e); } }
    let walls = !each ? [] : [...dirs.values()].filter((e) => e.area > 1.5).map((e) => ({ ...e, off: e.off / e.area, x: -Math.sin((e.d * Math.PI) / 180), z: -Math.cos((e.d * Math.PI) / 180) })); if (walls.length > 14) walls = []; // a round room has one wall
    // each belongs to the wall it lies in, if it faces the same way; what faces another way, like the sides of a window, to the nearest
    walls.forEach((w) => { w.flat = []; }); for (const t of tri) { if (Math.abs(t.nor.y) > 0.15) continue; const d = ((Math.round(Math.atan2(-t.nor.x, -t.nor.z) / (Math.PI / 36)) * 5) + 360) % 360, w = walls.find((q) => q.d === d); if (!w) continue; const off = t.nor.x * t.mid.x + t.nor.z * t.mid.z; let f = w.flat.find((q) => Math.abs(q.off - off) < 0.03 && q.x * t.nor.x + q.z * t.nor.z > 0.9998); if (!f) w.flat.push((f = { off, x: t.nor.x, z: t.nor.z, area: 0 })); f.area += t.area; }
    walls.forEach((w) => { const most = Math.max(...w.flat.map((f) => f.area)); w.flat = w.flat.filter((f) => f.area > Math.min(1.5, most * 0.9)); });
    const of = tri.map((t) => { let best = -1, far = Infinity, own = false; walls.forEach((w, i) => { for (const f of w.flat) { const q = Math.abs(f.x * t.mid.x + f.z * t.mid.z - f.off), same = q < 0.05 && f.x * t.nor.x + f.z * t.nor.z > 0.99; if (same === own ? q < far : same) { far = q; best = i; own = same; } } }); return t.nor.y < -0.6 && t.mid.y > 2 && (far > 0.35 || !walls.length) ? 'up' : best; }), ceiling = tri.reduce((s, t, i) => s + (of[i] === 'up' ? t.area : 0), 0) > 3; if (!ceiling) of.forEach((o, i) => { if (o === 'up') of[i] = walls.length ? 0 : -1; });
    const ids = [...new Set(of)].sort((q, w) => String(q).localeCompare(String(w))); if (ids.length < 2 && !(ownWall(m.name) && walls.length)) { m.userData.whole = true; return; }
    regroup(m, of, ids, (id) => ({ tag: id === 'up' ? '^' : walls[id] ? `@${walls[id].d}` : '', wall: walls[id] || null }));
  };

  // ── what there is ──
  const skip = (o, m) => !m || o.isSprite || o.isPoints || o.isLine || m.isShaderMaterial || m.blending === THREE.AdditiveBlending || m.colorWrite === false || o.userData.station || (o.userData.world && !o.userData.facade) || o.userData.toggle || o.userData.loose || o.userData.decor || o.userData.halo || o.userData.straw || o.userData.overlay || o.userData.person;
  const info = (o) => { // → { pid, name } the piece it is part of and what it is made of
    let pid = ''; for (let q = o; q && q !== root; q = q.parent) { if (q.userData.item) { pid = q.userData.item; break; } if (q.userData.piece) { pid = `own:${q.userData.piece}`; break; } }
    if (!o.name && !o.userData.tag) { const m = [].concat(o.material)[0]; if (o.geometry?.type === 'PlaneGeometry' && m.map) o.userData.tag = '-'; else if (pid) { let q = o; while (q.parent && !q.userData.item && !q.userData.piece) q = q.parent; let k = 0; q.traverse((x) => { if (x.isMesh && !x.name && x.userData.tag?.startsWith('~')) k++; }); o.userData.tag = `~${k}`; o.userData.word ||= o.isInstancedMesh && /lore|documents/i.test(pid) ? 'Books' : m.map ? 'Picture' : ''; } else o.userData.tag = `~${unnamed++}`; }
    if (o.userData.word) words.set(`${pid}/${o.userData.tag}`, o.userData.word); return { pid, name: o.name || o.userData.tag };
  };
  const meshes = () => { const list = []; root.traverse((o) => { if (!o.isMesh) return; const base = o.userData.base || litPaint(o); if (o.userData.overlay || Array.isArray(base)) return; const { pid, name } = info(o); if (skip(o, base) || (!o.userData.base && base.visible === false)) return; if ((name === '-' && !pid) || (ELSEWHERE.test(name) && !facade(o))) return; if (facade(o)) splitOut(o); else if (!pid && o.name && !/^(r0\|)?(roof|ceil|dome|canopy|floor|glass|pane|tint|art|beam|metal|iron|gold|frame|led|light|wood|top|rope|dark)/.test(name) && !o.isInstancedMesh && !o.userData.whole) split(o, WALLS.has(name) || ownWall(name)); list.push({ o, pid, name }); }); return list; };
  const keysOf = ({ o, pid, name }) => (o.userData.zones || [null]).map((z) => (z?.run ? `${OUT}${z.run.id}` : `${pid}/${name}${z?.tag || ''}`));
  const runOf = (key) => (F && key?.startsWith(OUT) ? F.walls.of.get(key.slice(OUT.length)) : null);
  const said = (key) => { const run = runOf(key); if (run) return { key, pid: '', name: key.slice(1), tag: '', piece: '', what: run.label, label: run.label, wide: EVERY, out: true }; const [, pid, name, tag] = /^([^/]*)\/([^@^]*)(.*)$/.exec(key), piece = pid && pid !== '*' ? nameOf?.(pid) || 'Piece' : '', what = tag === '^' ? (WALLS.has(name) || lids < 2 ? 'Ceiling' : `Ceiling, ${wordOf(name).toLowerCase()}`) : tag ? `Wall, ${SIDES[Math.round((Number(tag.slice(1)) % 360) / 45) % 8]}` : words.get(`${pid}/${name}`) || (name === '-' ? 'Picture or writing' : name.startsWith('~') ? `Other part ${Number(name.slice(1)) + 1}` : wordOf(name)); return { key, pid, name, tag, piece, what, wide: `*/${name}`, label: piece ? `${piece} · ${what.toLowerCase()}` : what }; };

  // ── painting ──
  const before = (pid, name, z) => ({ ...skin[`*/${name}`], ...skin[`${pid}/${name}`], ...skin[`${pid}/${name}@${z.d}`] }); // (a yard's own walls, as they were painted before their paint went on the plan)
  const styleOf = (pid, name, tag, z) => { const s = z?.out ? { ...(ELSEWHERE.test(name) ? null : before(pid, name, z)), ...skin[EVERY], ...skin[`${OUT}${z.out}`] } : { ...(tag === '^' ? null : skin[`*/${name}`]), ...skin[`${pid}/${name}`], ...(tag ? skin[`${pid}/${name}${tag}`] : null) }; return Object.keys(s).length ? s : null; };
  const mapOf = (s, own) => { // the pattern, at its size
    const pic = s.f === 'pic', t = pic ? s.src && pictureOf(s.src, later) : patternOf(s.f); if (!t) return null; const size = (pic ? 1.5 : finishOf(s.f)?.[2] || 1) * (s.z || 1), key = `${pic ? s.src : s.f} ${size} ${own}`; let c = maps.get(key);
    if (!c) { c = t.clone(); c.repeat.set(1 / size, (pic ? s.ar || 1 : 1) / size); if (own) c.repeat.set(Math.max(1, Math.round(1 / size)), Math.max(1, Math.round(1 / size))); c.needsUpdate = true; maps.set(key, c); } return c;
  };
  const plainly = () => {};
  const paint = (id, base, s, own) => {
    const was = made.get(id); let m = was?.m; if (!m || m.type !== base.type) { m?.dispose(); m = base.clone(); } else m.copy(base); m.onBeforeCompile = (base.userData.moss || base.userData.ownRock) && s.f ? plainly : base.onBeforeCompile; m.customProgramCacheKey = m.onBeforeCompile === plainly ? THREE.Material.prototype.customProgramCacheKey : base.customProgramCacheKey; /* a pattern covers a cave's bare rock */ const lit = m.isMeshStandardMaterial;
    if (s.f) { const map = mapOf(s, own); m.map = map; if (lit) { const deep = map && s.f !== 'pic' ? finishOf(s.f)?.[3] || 0 : 0; m.bumpMap = deep ? map : null; m.bumpScale = deep || 1; m.normalMap = m.emissiveMap = null; } if (!s.c) { if (s.f === 'pic') m.color.set('#ffffff'); else m.color.setRGB(Math.min(1, m.color.r), Math.min(1, m.color.g), Math.min(1, m.color.b)); } }
    if (s.c) { m.color.set(s.c); if (!lit && !m.transparent) m.color.multiplyScalar(Math.max(1, Math.min(2.4, Math.max(base.color.r, base.color.g, base.color.b)))); else if (lit && base.emissiveIntensity > 0 && base.emissive.getHex() && !base.emissiveMap) m.emissive.set(s.c); }
    if (lit && s.r !== undefined) m.roughness = 1 - s.r * 0.97; if (lit && s.m !== undefined) m.metalness = s.m;
    if (s.g && lit) { m.emissive.copy(m.color); m.emissiveIntensity = s.g * 1.6; if (s.f && m.map) m.emissiveMap = m.map; } else if (s.g) m.color.multiplyScalar(1 + s.g * 2);
    if (s.o !== undefined) { m.opacity = s.o; m.transparent = s.o < 0.99; m.depthWrite = s.o >= 0.99; m.visible = s.o > 0.01; } else if (base.transparent) m.opacity = solidAs(base.opacity, s);
    if (s.k !== undefined && s.k !== 'auto') m.userData.stuff = s.k; else if (s.f) m.userData.stuff = stuffOf(s.f); if (s.w !== undefined) m.userData.worn = s.w; if (s.u !== undefined) m.userData.dusty = s.u; if (s.t !== undefined) m.userData.touched = s.t;
    const sig = [m.onBeforeCompile === plainly, !!m.onBeforeCompile.yearly, !!m.map, !!m.bumpMap, !!m.emissiveMap, m.transparent].join(); if (sig !== was?.sig) m.needsUpdate = true; made.set(id, { m, sig }); return m;
  };
  // metres instead of the shape's own texture coordinates, where a pattern was chosen; a picture is never back to front
  const measure = (o, on) => {
    const u = o.userData, key = on.join(); if (u.measured === key) return; if (!u.uv0) { if (!on.some(Boolean)) return; let g = o.geometry; g = g.index ? g.toNonIndexed() : g.clone(); if (o.geometry.userData.mine) o.geometry.dispose(); g.userData.mine = true; if (u.zones) { g.clearGroups(); u.zones.forEach((z, i) => g.addGroup(z.from, z.count, i)); } u.shape0 = o.geometry; o.geometry = g; u.uv0 = g.attributes.uv ? g.attributes.uv.clone() : new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2); if (!g.attributes.normal) g.computeVertexNormals(); }
    const g = o.geometry, uv = u.uv0.clone(), p = g.attributes.position, { sheds } = g.userData, bare = sheds && p.array.slice(); if (sheds) p.array.set(sheds.base); if (on.some(Boolean)) { // (a tree is measured with all its leaves on, or a pattern put on it in winter would be wrong in spring)
       g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2)); const way = boxUv(g, 1, isWall(o.name) || !!o.userData.facade); const box = g.attributes.uv; (u.zones || [{ from: 0, count: p.count }]).forEach((z, i) => { if (!on[i]) return; for (let k = z.from; k < z.from + z.count; k++) { if (way?.[k]) uv.setXY(k, box.getX(k) * way[k], box.getY(k)); else if (z.wall && Math.abs(g.attributes.normal.getY(k)) < 0.6) uv.setXY(k, p.getX(k) * z.wall.z - p.getZ(k) * z.wall.x, p.getY(k)); else { const nx = g.attributes.normal.getX(k), ny = g.attributes.normal.getY(k), nz = g.attributes.normal.getZ(k), up = Math.abs(ny) >= Math.max(Math.abs(nx), Math.abs(nz)), back = !up && (Math.abs(nx) > Math.abs(nz) ? nx > 0 : nz < 0); if (up && on[i] === 'pic') uv.setXY(k, p.getX(k), p.getZ(k) * (ny > 0 ? -1 : 1)); else uv.setXY(k, box.getX(k) * (back ? -1 : 1), box.getY(k)); } } }); }
    if (bare) p.array.set(bare); g.setAttribute('uv', uv); u.measured = key;
  };
  const apply = () => {
    if (dead) return; soon = 0; const any = Object.keys(skin).length; if (!any && !changed.size) return; const used = new Set();
    for (const { o, pid, name } of meshes()) {
      const zones = o.userData.zones || [null], styles = zones.map((z) => styleOf(pid, name, z?.tag || '', z)), own = !!o.isInstancedMesh;
      if (!styles.some(Boolean)) { if (o.userData.base) { o.material = o.userData.base; delete o.userData.base; if (o.userData.uv0) measure(o, zones.map(() => false)); if (o.userData.cast !== undefined) o.castShadow = o.userData.cast; o.userData.onPaint?.(); } changed.delete(o); continue; }
      if (!o.userData.base) { o.userData.base = litPaint(o); o.userData.cast = o.castShadow; o.userData.onPaint?.(); } const base = o.userData.base; changed.add(o); if (!own) measure(o, styles.map((s) => (s?.f === 'pic' ? 'pic' : !!s?.f && s.f !== 'plain')));
      const list = styles.map((s, i) => { if (!s) return base; const id = `${o.uuid} ${i}`; used.add(id); return paint(id, base, cutOut({ o, name }) ? { ...s, f: undefined } : s, own); }); /* (a pattern would hide its outline) */ o.material = o.userData.zones ? list : list[0]; o.castShadow = o.userData.cast && styles.every((s) => (s?.o ?? 1) > 0.4);
    }
    made.forEach((e, id) => { if (!used.has(id)) { e.m.dispose(); made.delete(id); } }); changed.forEach((o) => { let q = o; while (q.parent) q = q.parent; if (!q.isScene) { changed.delete(o); if (o.geometry.userData.mine) o.geometry.dispose(); } }); room.shadows(true);
    room.decor?.switchAll(); // a painted lamp that is out stays out
  };
  const later = () => { if (!soon && !dead) soon = requestAnimationFrame(apply); };

  // ── pointing at them ──
  let seen = null; const inSight = (o) => { for (let q = o.userData.onPaint ? o.parent : o; q && q !== root; q = q.parent) if (!q.visible) return false; return true; }; // (onPaint: it only shows once it is painted, in place of something that can't be)
  const targets = () => (seen ||= meshes().filter(({ o }) => inSight(o)));
  // screens and signs of the room itself: they have colours of their own, and what is behind them is not meant
  const signs = () => { const l = []; root.traverse((o) => { if (!o.isMesh || o.name || o.userData.tag !== '-') return; const m = [].concat(o.material)[0]; if (m.visible && m.opacity > 0.3 && !skip(o, m) && !info(o).pid && inSight(o)) l.push(o); }); return l; };
  const cutOut = ({ o, name }) => { const m = [].concat(o.userData.base || o.material)[0]; return name === '-' && (m.transparent || m.alphaTest > 0); }; // a picture with its own outline
  // the other rooms, seen through a door or a window: they are painted from inside, and nothing behind them is meant either
  // · all: whatever else stands there too, which takes longer
  const beyond = (all) => { const l = []; root.traverse((o) => { if (!o.isMesh || facade(o) || !(ELSEWHERE.test(o.name) || (o.userData.world && (all || o.name === 'beyond')))) return; const m = [].concat(o.material)[0]; if (m?.visible && m.opacity > 0.3 && !m.isShaderMaterial && !o.isInstancedMesh && !o.userData.overlay && inSight(o)) l.push(o); }); return l; };
  let shut = ''; // the last thing pointed at was one of those: 'sign' | 'room' | 'roof'
  const zoneAt = (o, h) => (o.userData.zones ? o.userData.zones.findIndex((z) => h.faceIndex * 3 >= z.from && h.faceIndex * 3 < z.from + z.count) : 0);
  const at = (ray, all) => { shut = ''; const by = new Map(targets().map((t) => [t.o, t])), hits = ray.intersectObjects([...by.keys(), ...signs(), ...beyond(all)], false), outer = (x) => { const z = by.has(x.object) && x.object.userData.zones?.[zoneAt(x.object, x)]; return !!z && !!z.run; }; for (const h of hits) { const t = by.get(h.object), of = t && (!t.o.userData.facade && !ELSEWHERE.test(t.name) ? true : outer(h)); if (!of) { const far = !!t || h.object.userData.world || ELSEWHERE.test(h.object.name); if (far && hits.some((x) => by.has(x.object) && (Math.abs(x.distance - h.distance) < 0.06 || (/^o\d+\|/.test(h.object.name) && x.distance > h.distance && x.distance < h.distance + 0.5 && outer(x))))) continue; /* (beams and mouldings on a wall: the wall is meant) */ shut = !far ? 'sign' : /^(roofs|beyond)$/.test(h.object.name) ? 'roof' : 'room'; return null; } const i = zoneAt(t.o, h), m = Array.isArray(t.o.material) ? t.o.material[i] : t.o.material; if (i < 0 || !m || m.visible === false) continue; if (cutOut(t) && !t.o.userData.sheets && hits.some((x) => x !== h && x.distance >= h.distance && x.distance < h.distance + 0.15 && by.get(x.object)?.pid === t.pid && by.get(x.object).name !== '-')) continue; /* (writing with nothing round it: what it is written on is meant) */ return { ...t, i, key: keysOf(t)[i], far: h.distance }; } return null; };
  const show = (t) => { shown?.forEach((q) => { q.parent?.remove(q); if (q.userData.own) q.geometry.dispose(); }); shown = null; if (!t || t.o.isInstancedMesh) return; const run = t.o.userData.zones?.[t.i]?.run; shown = run ? targets().filter(({ o }) => o.userData.zones?.some((z) => z.run === run)).map((q) => light(q.o, (z) => z.run === run)) : [light(t.o, (_, i) => i === t.i)]; };
  const light = (o, on) => { const q = new THREE.Mesh(o.geometry, o.userData.zones ? o.userData.zones.map((z, i) => (on(z, i) ? overlay : none)) : overlay); q.userData.overlay = q.userData.loose = true; q.raycast = () => {}; q.renderOrder = 5; if (o.visible) o.add(q); else { o.updateMatrix(); o.matrix.decompose(q.position, q.quaternion, q.scale); o.parent.add(q); } return q; };
  const find = (key) => { for (const t of targets()) { const i = keysOf(t).indexOf(key); if (i >= 0) return { ...t, i, key }; } return null; };
  // a wall of the plan, where there is one: { id, edges: [[x, z], [x, z]] …, high }
  const lit = new THREE.MeshBasicMaterial().copy(overlay), showWall = (w) => { show(null); const p = w.edges.flatMap(([a, b]) => [[a, 0], [b, 0], [b, w.high], [a, 0], [b, w.high], [a, w.high]].flatMap(([q, y]) => [q[0], y, q[1]])), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const q = new THREE.Mesh(g, lit); q.userData.overlay = q.userData.loose = q.userData.own = true; q.raycast = () => {}; q.renderOrder = 5; root.add(q); shown = [q]; };
  const wallOf = (t) => { const z = t?.o.userData.zones?.[t.i]; if (z?.run) return listener?.outer?.(z.run) || null; if (!z?.wall || !listener?.near) return null; const p = t.o.geometry.attributes.position, by = new Map(); for (let k = z.from; k < z.from + z.count; k += 3) { const a = V(0, 0, 0).fromBufferAttribute(p, k), b = V(0, 0, 0).fromBufferAttribute(p, k + 1), c = V(0, 0, 0).fromBufferAttribute(p, k + 2), size = b.clone().sub(a).cross(c.clone().sub(a)).length(), m = a.add(b).add(c).divideScalar(3), w = listener.near(m.x, m.z, z.wall.x, z.wall.z); if (w) by.set(w.id, { w, size: (by.get(w.id)?.size || 0) + size }); } return [...by.values()].sort((a, b) => b.size - a.size)[0]?.w || null; };
  const choose = (key, w, byHand = false) => { // byHand: someone pointed at it, so a paint in hand goes on it
    chosen = key; const t = key && find(key), wall = w === undefined ? wallOf(t) : w; if (wall?.edges) { showWall(wall); flash = 1; } else if (t) { show(t); flash = 1; } listener?.choose(key ? said(key) : null, wall, byHand); };
  const tool = {
    down: () => false, move() {}, up() {}, key: () => false,
    over: (ray) => { const t = at(ray); if (t?.key !== over) { over = t?.key || null; if (!(flash > 0)) show(t); listener?.over(t ? said(t.key) : null); } return t ? 'crosshair' : null; },
    click: (ray) => { // the wall that was clicked too, unless a piece of furniture, the floor or the ceiling is in front of it
      const t = at(ray, true), outer = !!t?.o.userData.zones?.[t.i]?.run, w0 = listener?.wall?.(ray) || null, w = outer && w0 && (w0.fence || w0.far < t.far - 0.45) ? null : w0, flat = t && (t.pid || /^(r0\|)?(floor|roof|ceil|dome|canopy|beam|rug)/.test(t.name) || t.key.endsWith('^'));
      if (shut) { listener?.shut?.(shut); return true; }
      const rock = t && !w?.fence && (t.o.userData.base || [].concat(t.o.material)[0])?.userData?.moss; // a cave's rock swells far out from the line its wall is drawn on
      if (w && t && !rock && t.far > w.far + 0.45) choose(null, w, true); else if (t) choose(t.key, w && !flat && w.far < t.far + 0.45 ? w : outer ? undefined : null, true); else if (w) choose(null, w, true); return true; },
  };
  // the colour, shine and so on it has now
  const usual = (key) => { const t = find(key) || targets().find((x) => `*/${x.name}` === key); if (!t) return null; const b = t.o.userData.base || litPaint(t.o), c = plainHue(b); return { c, r: b.roughness === undefined ? null : Math.max(0, (1 - b.roughness) / 0.97), m: b.metalness ?? null, o: b.transparent ? b.opacity : 1, k: b.isMeshStandardMaterial ? kindFor(b, t.o) || '' : null, marks: canMark(b, t.o) }; };
  return {
    apply, later, choose, usual, said,
    // coats: the paint on the outside of the building (left out: as it was)
    set(d, coats) { if (coats) outside = coats; design = d; skin = { ...outside, ...design.skin?.[look] }; seen = null; apply(); },
    list: () => { seen = null; lids = new Set(targets().flatMap((t) => keysOf(t).filter((k) => k.endsWith('^')))).size; const keys = new Map(); for (const t of targets()) for (const k of keysOf(t)) if (!keys.has(k) && (k.startsWith(OUT) || !facade(t.o) || !(t.o.userData.facade || ELSEWHERE.test(t.name)))) keys.set(k, said(k)); return [...keys.values()]; },
    // the parts of one piece, as hues.js lists them: { name, word, hex: as it comes, area } · from: its group
    of(pid, from) {
      const out = new Map(); from.traverse((o) => {
        if (!o.isMesh || o.userData.overlay) return; const base = o.userData.base || litPaint(o); if (Array.isArray(base)) return; const { pid: whose, name } = info(o); if (whose !== pid || name === '-' || skip(o, base) || base.visible === false || !base.color || (o.isInstancedMesh && o.instanceColor) || (pid.startsWith('own:') && name.startsWith('~') && base.map && plainHue(base) === '#ffffff')) return; // (books have the colours of their documents; a picture, such as the map on a globe, its own: Paint can still tint it)
        const e = out.get(name) || { at: null, name, word: name.startsWith('~') && !words.has(`${pid}/${name}`) ? 'Other parts' : said(`${pid}/${name}`).what, hex: plainHue(base), follows: pid.startsWith('own:'), area: 0 }; e.area += areaOf(o.geometry) * (o.isInstancedMesh ? o.count : 1); out.set(name, e); }); return [...out.values()];
    },
    start(l) { listener = l; seen = null; room.setTool(tool); }, stop() { listener = null; over = chosen = null; flash = 0; show(null); room.setTool(null); },
    // a straight wall outside may be several in the plan: the keys of all of them · older: what its paint was kept under before, in this yard
    together: (key) => runOf(key)?.ids.map((id) => `${OUT}${id}`) || [key],
    older: (key) => { const run = runOf(key), l = new Set(); if (run) for (const { o, pid, name } of targets()) if (facade(o) && !o.userData.facade && !ELSEWHERE.test(name)) for (const z of o.userData.zones || []) if (z.run === run) for (const k of [`${pid}/${name}`, `${pid}/${name}@${z.d}`]) l.add(k); return [...l]; },
    keyOf: (id, out) => { const run = out && F?.walls.of.get(id.split(',')[0]); if (run && targets().some(({ o }) => o.userData.zones?.some((z) => z.run === run))) return `${OUT}${run.id}`; for (const t of targets()) for (let i = 0; i < (t.o.userData.zones?.length || 0); i++) if (wallOf({ ...t, i })?.id === id) return keysOf(t)[i]; return null; }, // the surface of a wall of the plan
    chosen: () => chosen, fresh: () => { seen = null; later(); },
    update(dt) { if (flash > 0) { flash -= dt / 0.9; overlay.opacity = lit.opacity = Math.max(0, 0.55 * Math.abs(Math.sin(flash * Math.PI * 2))); if (flash <= 0) show(over && find(over)); } else overlay.opacity = shown ? 0.16 : 0; },
    dispose() { dead = true; cancelAnimationFrame(soon); show(null); made.forEach((e) => e.m.dispose()); maps.forEach((t) => t.dispose()); changed.forEach((o) => { if (o.userData.base) o.material = o.userData.base; }); overlay.dispose(); lit.dispose(); none.dispose(); },
  };
}