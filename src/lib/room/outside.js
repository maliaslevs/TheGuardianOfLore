import * as THREE from 'three';
import { coverById, groundColour, hash, soft } from '@/lib/landscape/land';
import { HOUSES, PLANTS, houseFor, plantMaterial, scatter } from '@/lib/landscape/plants';
import { seeded } from './builder';
import { rolling, swell, waterMaterial } from './sail';
import { HOURS, airOf } from '@/lib/sky';
import { skyColours, skyDome } from '@/lib/skyDome';
import { createFall, fallsWhen } from '@/lib/landscape/falling';
import { createYear, landTakes, yearly } from '@/lib/landscape/yearLook';

// The land outside a room's windows, seen from where its building stands.
// Close by things are true to size; further off the map is drawn in, so the
// next hills, coast and towns can be seen from the window.
const R = 1300, BEND = 1.55, TOWN = 0.3; // metres; TOWN: metres per unit of a town map

export const TIMES = [['sunset', 'Sunset'], ['day', 'Day'], ['night', 'Night'], ['dawn', 'Dawn'], ['clock', 'Follow my clock']];
export const isNight = (time) => hourOf(time) === HOURS.night;
export const hourOf = (time) => { if (HOURS[time]) return HOURS[time]; const h = new Date().getHours(); return HOURS[h < 5 || h >= 20 ? 'night' : h < 8 ? 'dawn' : h < 17 ? 'day' : 'sunset']; };

export { skyColours, skyDome };
// The way to the sun as a window sees it, from the planet's clock ([east, up, south]) · way: the way the window faces on the map.
// all: there are windows all round; otherwise the sun is always kept in front of the window, or the room would never see it.
export const sunFrom = ([e, y, so], way = [0, -1], all = true) => { const d = new THREE.Vector3(e * -way[1] + so * way[0], y, -(e * way[0] + so * way[1])); if (!all) d.z = -Math.max(0.35, Math.abs(d.z)); return d.normalize(); };

// A pleasant nowhere, for offices whose building isn't on a map yet.
export function dreamLand(seed = 1) {
  const o = (seed % 97) * 3.1, up = (x, y) => { const d = Math.hypot(x, y), far = Math.max(0, Math.min(1, (d - 26) / 70)); return 0.09 + soft(x * 0.05 + o, y * 0.05) * 0.06 + far * far * (soft(x * 0.055 + o, y * 0.055 + 7) ** 1.6) * 1.15 - Math.max(0, soft(x * 0.045 + 30 + o, y * 0.045) - 0.66) * 0.7; };
  return { up, dream: true, cover: (x, y) => { const u = up(x, y); return coverById(u > 0.5 ? 'mountain' : soft(x * 0.12 + o, y * 0.12) > 0.42 ? 'taiga' : 'grassland'); }, cell: (x, y) => [x, y], cols: 800, map: { width: 800 } };
}

// indoors: how much soft daylight finds its way in · afloat: out on the water, with the coast all round · wake: under way
// round: windows on every side, so there is land all round and the sun goes from east to west · bare: the room itself is out in the open
export function createOutside({ world, moons = [], indoors = 1, reach = 9, afloat = false, wake = false, round = false, clear: cleared = reach, bare = false } = {}) {
  const group = new THREE.Group(), scenery = new THREE.Group(), heavens = new THREE.Group(); group.add(scenery, heavens);
  const u = skyColours();
  const sky = skyDome(u); heavens.add(sky);
  const sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: Math.max(60, reach * 5) }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  const hemi = new THREE.HemisphereLight('#fff', '#776', 1); group.add(sun, sun.target, hemi);
  const fog = new THREE.Fog('#fff', 260, 1900);

  // moons, and a planet's own ring, in its sky
  moons.slice(0, 3).forEach((m, i) => { const r = 58 - i * 14, a = [-0.45, 0.62, 0.1][i], e = [0.42, 0.55, 0.72][i]; const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 24), new THREE.MeshLambertMaterial({ color: m.planet_color || '#d9d6cc', emissive: new THREE.Color(m.planet_color || '#d9d6cc').lerp(new THREE.Color('#fff'), 0.35), emissiveIntensity: 0.55, fog: false })); ball.position.set(Math.sin(a) * 2000, e * 1100, -Math.cos(a) * 2000); heavens.add(ball); });
  if (world?.has_ring) { const ring = new THREE.Mesh(new THREE.RingGeometry(1750, 2150, 160), new THREE.MeshBasicMaterial({ color: world.ring_color || '#C4B5A0', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, fog: false })); ring.position.set(500, -900, -2300); ring.rotation.set(-0.12, 0.1, 0.12); ring.renderOrder = -9; heavens.add(ring); }

  const seaMat = afloat ? waterMaterial(u, wake) : new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.2 }), glassMat = new THREE.MeshBasicMaterial({ vertexColors: true }), year = createYear(), wood = year.plants(plantMaterial(true)), brick = year.solid(plantMaterial(true)); // year: what the season does to it all
  const grain = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), rnd = seeded(5); x.fillStyle = '#e6e6e6'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 9000; i++) { const v = 150 + rnd() * 105; x.fillStyle = `rgba(${v},${v},${v},.5)`; x.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 4); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const clear = () => { scenery.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.userData.own) o.material.dispose(); }); scenery.clear(); };
  let design = null, way = [0, -1]; // way: the way −z is on the map
  // the planet's clock: what it says now, or null · seasonal: the trees have their bare branches with them · grown: the trees out there
  let moment = null, seasonal = false, grown = null, takes = null; const fall = createFall(group, { box: bare ? 34 : 56, hole: bare ? 0 : cleared });
  const grow = () => {
    if (!grown) return; for (const m of grown.meshes) { scenery.remove(m); m.geometry.dispose(); m.dispose(); } grown.meshes = [];
    for (const [kind, list] of Object.entries(grown.plants)) for (const near of [true, false]) { const some = list.filter((p) => (Math.hypot(p.x, p.z) < 70) === near); if (!some.length) continue; const g = PLANTS[kind](near), m = scatter(seasonal ? yearly(g, kind, near) : g, some, wood); grown.meshes.push(m); scenery.add(m); } // (finer ones nearby)
    if (seasonal) year.chart(takes, R * 2, R * 2);
  };
  const PATH = { dawn: [1, 0.24, 0.18], day: [0.3, 0.95, 0.72], sunset: [-1, 0.2, 0.12], night: [0.45, 0.8, 0.6] }; // east, up, south

  return {
    group, fog, far: 3200, fixed: true, counts: {},
    // at: [cell x, cell y] · heading: the way the windows face, on the map · up: metres above the ground
    show({ land, at = [0, 0], heading = [0, -1], up: high = 5, town = null, near = [] }) {
      clear(); grown = null; way = heading;
      const span = land.dream ? 130 : 135 * ((land.cols - 1) / (land.map.width || 800)), right = [-heading[1], heading[0]];
      const cellAt = (x, z) => { const r = Math.hypot(x, z), k = r ? (span * (r / R) ** BEND) / r : 0, a = x * k, b = -z * k; return [at[0] + heading[0] * b + right[0] * a, at[1] + heading[1] * b + right[1] * a]; };
      const tall = (h) => (h > 0 ? 1.5 + h ** 1.15 * 330 : Math.max(-14, h * 160 - 1));
      const base = afloat ? 0 : Math.max(2.5, tall(land.up(...at)));
      const yard = town ? 95 : round ? Math.max(34, cleared * 1.6) : 34;
      const ground = (x, z) => { const [cx, cy] = cellAt(x, z), r = Math.hypot(x, z); let y = tall(land.up(cx, cy)); if (y > 1) y += (soft(x * 0.012 + 9, z * 0.012) - 0.5) * Math.min(26, r * 0.05) + (soft(x * 0.05, z * 0.05) - 0.5) * Math.min(5, r * 0.02); if (afloat) return r < 120 ? Math.min(y, -3) : y; const k = Math.max(0, Math.min(1, (r - yard) / (yard * 1.6))); return base + (y - base) * k * k * (3 - 2 * k); };
      scenery.position.y = -(base + high);

      const N = afloat ? 200 : 170, M = afloat || round ? 420 : 280, arc = Math.PI * (afloat || round ? 2 : 1.25), first = afloat ? 45 : round ? 0.5 : 3, v = [], col = [], uv = [], ix = [], at3 = [];
      for (let i = 0; i <= N; i++) { const r = first * (R / first) ** (i / N); for (let j = 0; j <= M; j++) { const a = (j / M - 0.5) * arc, x = Math.sin(a) * r, z = -Math.cos(a) * r; v.push(x, ground(x, z), z); uv.push(x / 7, z / 7); if (i && j) { const q = i * (M + 1) + j; ix.push(q, q - 1, q - M - 2, q, q - M - 2, q - M - 1); } at3.push([x, z]); } }
      const c = new THREE.Color();
      at3.forEach(([x, z], k) => { const i = Math.floor(k / (M + 1)), q = Math.min(N, i + 1) * (M + 1) + (k % (M + 1)), [x2, z2] = at3[q], steep = Math.abs(v[q * 3 + 1] - v[k * 3 + 1]) / (Math.hypot(x2 - x, z2 - z) || 1), [r, g, b] = groundColour(land, ...cellAt(x, z), steep * 1.15); c.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace); col.push(c.r, c.g, c.b); });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); geo.computeVertexNormals();
      const earth = new THREE.Mesh(geo, year.ground(new THREE.MeshLambertMaterial({ vertexColors: true, map: grain }))); earth.userData.own = true; scenery.add(earth);
      const water = new THREE.Mesh(new THREE.CircleGeometry(2700, 64), seaMat); water.rotation.x = -Math.PI / 2; scenery.add(water);

      // buildings: the town around it, and the next towns along
      const homes = {}, kept = [], plants = {};
      const house = (kind, x, z, s, turn) => { const y = ground(x, z); if (y < 1.2) return; (homes[kind] ||= []).push({ x, y: y - 0.15, z, s, turn, tint: 0.84 + hash(x, z) * 0.28 }); kept.push([x, z, s * 0.8]); };
      const turnTo = (dx, dy) => [dx * right[0] + dy * right[1], -(dx * heading[0] + dy * heading[1])]; // map offset → outside the window
      const face = Math.atan2(heading[0], -heading[1]);
      const plant = (kind, x, z, s) => { (plants[kind] ||= []).push({ x, y: ground(x, z) - 0.1, z, s, turn: hash(x, z) * 6.28, tint: 0.75 + hash(z, x) * 0.45 }); };
      for (const s of town?.stamps || []) {
        const [x, z] = turnTo((s.x - town.x) * TOWN, (s.y - town.y) * TOWN), d = Math.hypot(x, z); if (d < 20 + (round ? cleared : 0) || (z > 25 && !round)) continue;
        if (s.tree) plant(s.tree, x, z, Math.max(3.5, s.size * TOWN * 0.62)); else if (s.house) house(houseFor(s.stampId), x, z, Math.max(6, s.size * TOWN * 0.72), (s.rot || 0) + face);
      }
      for (const p of near) {
        const dx = p.at[0] - at[0], dy = p.at[1] - at[1], m = Math.hypot(dx, dy); if (m > span * 0.8 || m < span * 0.004) continue;
        const [ox, oz] = turnTo(dx, dy), r = R * (m / span) ** (1 / BEND), x = (ox / m) * r, z = (oz / m) * r; if ((z > 0 && !afloat && !round) || r < 60 + (round ? cleared : 0)) continue;
        for (let i = 0; i < p.n; i++) { const a = i * 2.4, q = 9 + Math.sqrt(i) * 13; house(i === 0 && p.n > 20 ? 'castle' : i % 7 === 0 ? 'tower' : i % 5 === 0 ? 'hall' : 'cottage', x + Math.cos(a) * q, z + Math.sin(a) * q, i ? 8 + hash(i, x) * 4 : 15, a); }
      }
      for (const [kind, list] of Object.entries(homes)) { const [body, panes] = HOUSES[kind](); scenery.add(scatter(body, list, brick), scatter(panes, list.map((p) => ({ ...p, tint: 1 })), glassMat)); }

      // trees, by what grows there
      let trees = 0; const rnd = seeded(11);
      for (let i = 0; i < 15000 && trees < 4200; i++) {
        const r = 15 + (round ? cleared : 0) + (R * 0.72) * rnd() ** 1.7, a = (rnd() - 0.5) * Math.PI * (afloat || round ? 2 : 1.05), x = Math.sin(a) * r, z = -Math.cos(a) * r, [cx, cy] = cellAt(x, z), h = land.up(cx, cy); if (h < 0.012 || h > 0.62) continue;
        const cov = land.cover(cx, cy); if (!cov.tree || (town && r < 80)) continue;
        const clump = soft(x * 0.02 + 50, z * 0.02), want = cov.thick >= 0.5 ? cov.thick * (0.35 + clump * 0.8) : cov.thick * (clump > 0.5 ? 3 : 1.2);
        if (rnd() > want * (r < 150 ? 0.16 : 1) || (!round && Math.abs(x) < r * 0.32 && r < 110) || (round && r < 34 + cleared && rnd() < 0.7) || kept.some(([hx, hz, hr]) => Math.abs(hx - x) < hr + 3 && Math.abs(hz - z) < hr + 3)) continue;
        plant(cov.tree === 'oak' && h > 0.34 && !cov.painted ? 'pine' : cov.tree, x, z, 7 + rnd() * 6); trees++;
      }
      takes = (x, z) => landTakes(land.cover(...cellAt(x, z)).id); grown = { plants, meshes: [] }; if (moment?.look.on) seasonal = true; grow(); if (moment) this.setMoment(moment);
      this.counts = { trees, houses: kept.length };
    },
    setTime(time, bright = 1) {
      const h = moment?.sky || hourOf(time), dir = moment ? sunFrom(h.path, way, round || afloat) : new THREE.Vector3(...h.dir); if (round && !moment) { const [e, y, so] = PATH[Object.keys(HOURS).find((k) => HOURS[k] === h)]; dir.set(e * -way[1] + so * way[0], y, -(e * way[0] + so * way[1])); } dir.normalize();
      u.top.value.set(h.top); u.low.value.set(h.low); u.sun.value.set(h.sun); u.dir.value.copy(dir); u.stars.value = h.stars; u.cover.value = h.cover || 0;
      sun.color.set(h.sun); sun.intensity = h.light; sun.position.copy(dir).multiplyScalar(Math.max(26, reach * 2.2)); sun.target.position.set(0, 1, 0);
      hemi.color.set(h.low).lerp(new THREE.Color('#fff'), 0.35); hemi.groundColor.set('#6d6a58'); hemi.intensity = h.sky * (0.7 + bright * 0.3) * indoors;
      (afloat ? seaMat.uniforms.sea.value : seaMat.color).set(h.sea); glassMat.color.setScalar(h.glow); fog.color.set(h.low).lerp(new THREE.Color(h.top), 0.18);
    },
    setColours(d) { design = d; this.setTime(d.time, d.bright); if (afloat) seaMat.uniforms.swell.value = swell(d); },
    // what the sky and the land outside give, for rays that leave by a window (see lib/ray)
    air: () => airOf(moment?.sky || hourOf(design?.time), moment, design),
    // how the land here takes the seasons: [how green things follow them, how readily snow lies]
    get climate() { return takes ? takes(0, -40) : [1, 0.7]; },
    // r: what the planet's clock says (see `scene` in worldClock), or null for a time of day of the room's own
    setMoment(r) {
      moment = r; if (r?.look.on && !seasonal && takes) { seasonal = true; grow(); } year.set(r?.look.on ? r.look : null);
      fall.set(r?.look.on ? fallsWhen(r.look, this.climate, r.spell) : null, r ? 1 - r.sky.night : 1); if (design) this.setTime(design.time, design.bright);
    },
    update(dt, camera, high = 800) { u.t.value += dt; if (camera) fall.run(dt, camera, 1, high); if (!afloat) return; const [roll, pitch] = rolling(u.t.value, design); for (const g of [scenery, heavens]) g.rotation.set(pitch, 0, roll); },
    dispose() { clear(); fall.dispose(); year.dispose(); [seaMat, glassMat, wood, brick, grain].forEach((x) => x.dispose()); sun.shadow.map?.dispose(); },
  };
}
