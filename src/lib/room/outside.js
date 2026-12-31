import * as THREE from 'three';
import { coverById, groundColour, hash, soft } from '@/lib/landscape/land';
import { PLANTS, plantMaterial, scatter } from '@/lib/landscape/plants';
import { seeded } from './builder';
import { rolling, swell, waterMaterial } from './sail';
import { dug } from './digs';
import { HOURS, airOf } from '@/lib/sky';
import { skyColours, skyDome } from '@/lib/skyDome';
import { createFall } from '@/lib/landscape/falling';
import { createBolt } from './bolt';
import { createWeather, throughMist } from './weather';
import { createYear, landTakes, yearly } from '@/lib/landscape/yearLook';
import { byDistance, crags, crisp, grassMaterial, grassTufts, ringsOut } from './fineLand';
import { houses, lightPanes, paneMaterial, wallMaterial } from './farHouses';
import { byDetail, isPlain } from '@/lib/detailSetting';
import { boxOf } from '@/lib/landscape/lakes';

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

const LAKE = [78, 124, 152];

// indoors: how much soft daylight finds its way in · afloat: out on the water, with the coast all round · wake: under way
// round: windows on every side, so there is land all round and the sun goes from east to west · bare: the room itself is out in the open
export function createOutside({ world, moons = [], indoors = 1, reach = 9, afloat = false, wake = false, round = false, clear: cleared = reach, bare = false, digs = null } = {}) {
  const group = new THREE.Group(), scenery = new THREE.Group(), heavens = new THREE.Group(); group.add(scenery, heavens);
  const u = skyColours();
  const sky = skyDome(u); heavens.add(sky);
  const sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: Math.max(60, reach * 5) }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  const hemi = new THREE.HemisphereLight('#fff', '#776', 1); group.add(sun, sun.target, hemi);
  const fog = new THREE.Fog('#fff', 260, 1900);

  // moons, and a planet's own ring, in its sky, behind any clouds
  const aloft = []; // [paint, how much of it shows in a clear sky]
  moons.slice(0, 3).forEach((m, i) => { const r = 58 - i * 14, a = [-0.45, 0.62, 0.1][i], e = [0.42, 0.55, 0.72][i]; const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 72, 44), new THREE.MeshLambertMaterial({ color: m.planet_color || '#d9d6cc', emissive: new THREE.Color(m.planet_color || '#d9d6cc').lerp(new THREE.Color('#fff'), 0.35), emissiveIntensity: 0.55, fog: false, transparent: true })); ball.renderOrder = -9; aloft.push([ball.material, 1]); ball.position.set(Math.sin(a) * 2000, e * 1100, -Math.cos(a) * 2000); heavens.add(ball); });
  if (world?.has_ring) { const ring = new THREE.Mesh(new THREE.RingGeometry(1750, 2150, 160), new THREE.MeshBasicMaterial({ color: world.ring_color || '#C4B5A0', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, fog: false })); ring.position.set(500, -900, -2300); ring.rotation.set(-0.12, 0.1, 0.12); ring.renderOrder = -9; aloft.push([ring.material, 0.3]); heavens.add(ring); }

  const seaMat = dug(waterMaterial(u, wake), digs), glassMat = paneMaterial(), year = createYear(), wood = year.plants(plantMaterial(true)), brick = year.solid(wallMaterial()), blades = dug(year.blades(grassMaterial()), digs); // year: what the season does to it all
  const grain = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), rnd = seeded(5); x.fillStyle = '#e6e6e6'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 9000; i++) { const v = 150 + rnd() * 105; x.fillStyle = `rgba(${v},${v},${v},.5)`; x.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 4); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const clear = () => { scenery.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.userData.own) o.material.dispose(); }); scenery.clear(); };
  let design = null, soft0 = 1, way = [0, -1]; // way: the way −z is on the map · soft0: the light of the sky, without any lightning
  // the planet's clock: what it says now, or null · seasonal: the trees have their bare branches with them · grown: the trees out there
  let afloatFor = 0, moment = null, seasonal = false, grown = null, takes = null, struck = 0; const weather = createWeather(afloat ? 'sea' : 'land'), bolt = createBolt({ low: afloat ? -4 : 0 }); group.add(bolt.mesh); const fall = createFall(group, { box: bare ? 34 : 56, hole: bare ? 1.1 : cleared, thick: bare ? 1.6 : 4.5 });
  const grow = () => {
    if (!grown) return; for (const m of grown.meshes) { scenery.remove(m); m.geometry.dispose(); m.dispose(); } grown.meshes = [];
    for (const [kind, list] of Object.entries(grown.plants)) for (const [fine, some] of byDistance(list, (p) => Math.hypot(p.x, p.z), { mid: (afloat ? 620 : 260) * byDetail(1, 1, 1.8) })) { const g = PLANTS[kind](fine), m = scatter(seasonal ? yearly(g, kind, !!fine) : g, some, wood); grown.meshes.push(m); scenery.add(m); } // (finer ones nearby)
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
      const tall = (h) => (h > 0 ? 1.5 + h ** 1.15 * 330 : Math.max(-14, h * 160 - 1, 1.5 + h * 577)), plain = isPlain(); // (the shore slopes into the water)
      const base = afloat ? 0 : Math.max(2.5, tall(land.up(...at)));
      const yard = town ? 95 : round ? Math.max(34, cleared * 1.6) : 34;
      const lakeAt = (cx, cy) => (land.lakeDepth?.(cx, cy) > 0 ? land.lake(cx, cy) : null); // a lake above the sea lies flat
      const rims = new Map(), rimOf = (l) => { let y = rims.get(l); if (y === undefined) { const ups = []; for (let i = 0; i < l.line.length; i += 2) ups.push(land.up(...land.cell(l.line[i], l.line[i + 1]))); ups.sort((a, b) => a - b); rims.set(l, y = Math.max(0.001, ups[Math.floor(ups.length * 0.3)])); } return y; }; // its water, as high as its shore is here (the view leaves out the roughness of the ground)
      // the hillocks this view adds die down towards a lake: 0 at its shore, 1 further off
      const shores = (land.trees?.lakes || []).map((l) => { const b = boxOf(l), m = Math.min(4, Math.max(b.x1 - b.x0, b.y1 - b.y0) * 0.3); return { l, b, m }; }), ux = (land.map.width || 800) / Math.max(1, (land.cols || 2) - 1), uy = (land.map.height || 600) / Math.max(1, (land.rows || 2) - 1);
      const fromShore = (cx, cy) => { let f = 1; const px = cx * ux, py = cy * uy; for (const { l, b, m } of shores) { if (px < b.x0 - m || px > b.x1 + m || py < b.y0 - m || py > b.y1 + m) continue; let d = m; for (let i = 0; i < l.line.length; i += 2) d = Math.min(d, Math.hypot(l.line[i] - px, l.line[i + 1] - py)); f = Math.min(f, d / m); } return f; };
      const ground = (x, z) => { const [cx, cy] = cellAt(x, z), r = Math.hypot(x, z), lake = lakeAt(cx, cy); let y = tall(lake ? rimOf(lake) : land.up(cx, cy)); if (y > 1 && !lake) y += (shores.length ? fromShore(cx, cy) : 1) * ((soft(x * 0.012 + 9, z * 0.012) - 0.5) * Math.min(26, r * 0.05) + (soft(x * 0.05, z * 0.05) - 0.5) * Math.min(5, r * 0.02)) * Math.min(1, (y - 1) / 9) + (plain ? 0 : crags(x, z, y) * (shores.length ? fromShore(cx, cy) : 1)); if (afloat) return r < 120 ? Math.min(y, -3) : y; const k = Math.max(0, Math.min(1, (r - yard) / (yard * 1.6))); return base + (y - base) * k * k * (3 - 2 * k); };
      scenery.position.y = -(base + high);

      const all = afloat || round, N = byDetail(afloat ? 200 : 170, 260, 330), M = byDetail(all ? 420 : 280, all ? 760 : 420, all ? 960 : 540), arc = Math.PI * (afloat || round ? 2 : 1.25), first = afloat ? 45 : round ? 0.5 : 3, out = ringsOut(first, R, N), v = [], col = [], uv = [], ix = [], at3 = [];
      for (let i = 0; i <= N; i++) { const r = plain ? first * (R / first) ** (i / N) : out[i]; for (let j = 0; j <= M; j++) { const a = (j / M - 0.5) * arc, x = Math.sin(a) * r, z = -Math.cos(a) * r; v.push(x, ground(x, z), z); uv.push(x / 7, z / 7); if (i && j) { const q = i * (M + 1) + j; ix.push(q, q - 1, q - M - 2, q, q - M - 2, q - M - 1); } at3.push([x, z]); } }
      const c = new THREE.Color();
      at3.forEach(([x, z], k) => { const i = Math.floor(k / (M + 1)), q = Math.min(N, i + 1) * (M + 1) + (k % (M + 1)), [x2, z2] = at3[q], steep = Math.abs(v[q * 3 + 1] - v[k * 3 + 1]) / (Math.hypot(x2 - x, z2 - z) || 1), lake = Math.hypot(x, z) > yard * 1.5 && lakeAt(...cellAt(x, z)), [r, g, b] = lake ? LAKE : groundColour(land, ...cellAt(x, z), steep * 1.15); c.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace); col.push(c.r, c.g, c.b); });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); geo.computeVertexNormals();
      const earth = new THREE.Mesh(geo, dug(crisp(year.ground(new THREE.MeshLambertMaterial({ vertexColors: true, map: grain }))), digs)); earth.userData.own = true; scenery.add(earth);
      const water = new THREE.Mesh(new THREE.CircleGeometry(2700, 64), seaMat); water.rotation.x = -Math.PI / 2; scenery.add(water);

      // buildings: the town around it, and the next towns along
      const homes = [], kept = [], plants = {};
      const house = (id, x, z, s, turn, more) => { const y = ground(x, z); if (y < 1.2) return; homes.push({ id, x, y: y - 0.05, z, s, turn, tint: 0.88 + hash(x, z) * 0.2, fine: Math.hypot(x, z) < byDetail(0, 170, 420), ...more }); kept.push([x, z, s * 0.6]); }; // s: how much room it takes up
      const turnTo = (dx, dy) => [dx * right[0] + dy * right[1], -(dx * heading[0] + dy * heading[1])]; // map offset → outside the window
      const face = Math.atan2(heading[0], -heading[1]);
      const plant = (kind, x, z, s) => { (plants[kind] ||= []).push({ x, y: ground(x, z) - 0.1, z, s, turn: hash(x, z) * 6.28, tint: 0.75 + hash(z, x) * 0.45 }); };
      for (const s of town?.stamps || []) {
        const [x, z] = turnTo((s.x - town.x) * TOWN, (s.y - town.y) * TOWN), d = Math.hypot(x, z); if (d < 20 + (round ? cleared : 0) || (z > 25 && !round)) continue;
        if (s.tree) plant(s.tree, x, z, Math.max(3.5, s.size * TOWN * 0.62)); else if (s.house) house(s.stampId, x, z, Math.max(6, s.size * TOWN), face - (s.rot || 0), { variant: (s.variant || 0) % 4, dye: s.tint, dyed: s.tintAmt });
      }
      for (const p of near) {
        const dx = p.at[0] - at[0], dy = p.at[1] - at[1], m = Math.hypot(dx, dy); if (m > span * 0.8 || m < span * 0.004) continue;
        const [ox, oz] = turnTo(dx, dy), r = R * (m / span) ** (1 / BEND), x = (ox / m) * r, z = (oz / m) * r; if ((z > 0 && !afloat && !round) || r < 60 + (round ? cleared : 0)) continue;
        for (let i = 0; i < p.n; i++) { const a = i * 2.4, q = 9 + Math.sqrt(i) * 13; const id = i === 0 && p.n > 20 ? 'castle' : i % 7 === 0 ? 'tower' : i % 5 === 0 ? 'longhouse' : 'house'; house(id, x + Math.cos(a) * q, z + Math.sin(a) * q, id === 'castle' ? 26 : id === 'tower' ? 8 : 10 + hash(i, x) * 4, a, { variant: i % 3 }); }
      }
      if (homes.length) scenery.add(...houses(homes, brick, glassMat));

      // trees, by what grows there
      let trees = 0; const rnd = seeded(11);
      for (let i = 0; i < 15000 && trees < 4200; i++) {
        const r = 15 + (round ? cleared : 0) + (R * 0.72) * rnd() ** 1.7, a = (rnd() - 0.5) * Math.PI * (afloat || round ? 2 : 1.05), x = Math.sin(a) * r, z = -Math.cos(a) * r, [cx, cy] = cellAt(x, z), h = land.up(cx, cy); if (h < 0.012 || h > 0.62 || lakeAt(cx, cy)) continue;
        const cov = land.cover(cx, cy); if (!cov.tree || (town && r < 80)) continue;
        const clump = soft(x * 0.02 + 50, z * 0.02), want = cov.thick >= 0.5 ? cov.thick * (0.35 + clump * 0.8) : cov.thick * (clump > 0.5 ? 3 : 1.2);
        if (rnd() > want * (r < 150 ? 0.16 : 1) || (!round && Math.abs(x) < r * 0.32 && r < 110) || (round && r < 34 + cleared && rnd() < 0.7) || kept.some(([hx, hz, hr]) => Math.abs(hx - x) < hr + 3 && Math.abs(hz - z) < hr + 3)) continue;
        plant(cov.tree === 'oak' && h > 0.34 && !cov.painted ? 'pine' : cov.tree, x, z, 7 + rnd() * 6); trees++;
      }
      // and grass, near enough to be seen as grass
      if (!afloat && !plain) {
        const tufts = [], hue = new THREE.Color(); for (let i = 0, n = byDetail(0, 9000, 16000), wide = byDetail(0, 46, 62); i < n; i++) {
          const r = cleared + 2 + wide * rnd() ** 1.3, a = (rnd() - 0.5) * arc, x = Math.sin(a) * r, z = -Math.cos(a) * r, [cr, cg, cb] = groundColour(land, ...cellAt(x, z), 0); if (cg < cr * 0.98 || cg < cb * 1.25 || soft(x * 0.16 + 7, z * 0.16) < 0.3 || kept.some(([hx, hz, hr]) => Math.abs(hx - x) < hr && Math.abs(hz - z) < hr)) continue; const y = ground(x, z); if (y < 1.7) continue;
          hue.setRGB(cr / 255, cg / 255, cb / 255, THREE.SRGBColorSpace); tufts.push({ x, y: y - 0.02, z, s: 0.16 + rnd() * 0.24, turn: rnd() * 6.28, hue: hue.clone().multiplyScalar(0.78 + rnd() * 0.42) });
        }
        if (tufts.length) scenery.add(grassTufts(tufts, blades));
      }
      takes = (x, z) => landTakes(land.cover(...cellAt(x, z)).id); grown = { plants, meshes: [] }; if (weather.land(moment)) seasonal = true; grow(); this.settle();
      this.counts = { trees, houses: kept.length };
    },
    setTime(time, bright = 1) {
      const hour = hourOf(time), h = weather.sky(moment, hour), dir = moment ? sunFrom(h.path, way, round || afloat) : new THREE.Vector3(...h.dir); if (round && !moment) { const [e, y, so] = PATH[Object.keys(HOURS).find((k) => HOURS[k] === hour)]; dir.set(e * -way[1] + so * way[0], y, -(e * way[0] + so * way[1])); } dir.normalize();
      u.top.value.set(h.top); u.low.value.set(h.low); u.sun.value.set(h.sun); u.dir.value.copy(dir); u.stars.value = h.stars; u.cover.value = h.cover || 0; for (const [m, k] of aloft) m.opacity = k * (1 - Math.min(1, (h.cover || 0) * 0.8 + weather.now.mist * 0.5) * 0.96);
      sun.color.set(h.sun); sun.intensity = h.light; sun.position.copy(dir).multiplyScalar(Math.max(26, reach * 2.2)); sun.target.position.set(0, 1, 0);
      hemi.color.set(h.low).lerp(new THREE.Color('#fff'), 0.35); hemi.groundColor.set('#6d6a58'); hemi.intensity = soft0 = h.sky * (0.7 + bright * 0.3) * indoors;
      seaMat.uniforms.sea.value.set(h.sea); seaMat.uniforms.haze.value.set(...throughMist(weather.now.mist, [420, 2500], [bare ? 10 : reach + 5, 130])); lightPanes(glassMat, h.glow, h); fog.color.set(h.low).lerp(new THREE.Color(h.top), 0.18); [fog.near, fog.far] = throughMist(weather.now.mist, [260, 1900], [bare ? 10 : reach + 5, 130]); seaMat.uniforms.hazeHue.value.set(h.low).lerp(fog.color, afloat ? weather.now.mist : 1);
    },
    // what falls and what lies on the land, as the season or the weather that was chosen would have it
    settle() { if (design) seaMat.uniforms.swell.value = (afloat ? swell(design) : 0.32) * (1 + weather.now.wind * 0.45); const l = weather.land(moment); if (l && !seasonal && takes) { seasonal = true; grow(); } year.set(l); fall.set(weather.falls(moment, this.climate), moment ? 1 - moment.sky.night : hourOf(design?.time).stars > 0.5 ? 0.25 : 1, 1 + weather.now.wind * 2.6); },
    weather, falling() { return weather.heard(moment, this.climate); }, wintry: () => (weather.land(moment)?.snow || 0) > 0.35, calm(v) { weather.calm(v); if (design) { this.setColours(design); this.settle(); } },
    setColours(d) { design = d; weather.set(d, this.climate); this.settle(); this.setTime(d.time, d.bright); },
    // what the sky and the land outside give, for rays that leave by a window (see lib/ray)
    air: () => airOf(weather.sky(moment, hourOf(design?.time)), moment, design),
    // how the land here takes the seasons: [how green things follow them, how readily snow lies]
    get climate() { return takes ? takes(0, -40) : [1, 0.7]; },
    // r: what the planet's clock says (see `scene` in worldClock), or null for a time of day of the room's own
    setMoment(r) {
      moment = r; this.settle(); if (design) this.setTime(design.time, design.bright);
    },
    // → true when the light has changed
    update(dt, camera, high = 800) {
      u.t.value += dt * (1 + weather.now.wind * 7); if (camera) fall.run(dt, camera, 1, high); let lit = false; if (weather.step(dt) && design) { this.settle(); this.setTime(design.time, design.bright); lit = true; }
      const was = weather.lit, f = weather.flash(dt); if (f || was) { if (weather.count !== struck) { struck = weather.count; bolt.strike(round || afloat ? Math.random() * Math.PI * 2 : (Math.random() - 0.5) * 1.1, 1 - weather.far); } hemi.intensity = soft0 * (1 + f * 3.2) + f * 0.7 * indoors; u.flash.value = f; bolt.glow(f); lit = true; }
      if (afloat) this.rock(dt); return lit;
    },
    rock(dt) { const [roll, pitch] = rolling((afloatFor += dt), design); for (const g of [scenery, heavens]) g.rotation.set(pitch, 0, roll); },
    dispose() { clear(); fall.dispose(); bolt.dispose(); year.dispose(); [seaMat, glassMat, wood, brick, blades, grain].forEach((x) => x.dispose()); sun.shadow.map?.dispose(); },
  };
}
