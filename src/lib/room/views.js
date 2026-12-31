import * as THREE from 'three';
import { createOutside, hourOf } from './outside';
import { createClouds, createDeep, createRolling } from './scenery';
import { createSpace } from './space';
import { createWeather } from './weather';
import { mixList, phaseOf } from '@/lib/sky';
import { followWaters } from '@/lib/sea/ours';

// What a room's windows look onto: the land, or space with its planets.
const SUN = { day: [-0.72, 0.42, -0.12], dawn: [0.75, 0.22, -0.5], sunset: [-0.85, 0.12, -0.45], night: [-0.32, 0.24, -0.92] }; // at night the planet is a crescent
const LIGHT = { day: ['#fff3dd', 3, 0.85], dawn: ['#ffcfa6', 2.4, 0.7], sunset: ['#ffb27a', 2.4, 0.65], night: ['#8fa4ff', 0.4, 0.2] };
const FROM = { day: [-0.45, 0.55, -0.85], dawn: [0.5, 0.3, -0.85], sunset: [-0.6, 0.3, -0.85], night: [-0.2, 0.34, -0.95] }; // where it falls into the room from
const nameOf = (time) => { const h = hourOf(time); return ['day', 'dawn', 'sunset', 'night'].find((k) => hourOf(k) === h) || 'day'; };

// lit: the room has no lights of its own for the day (everything but the spaceship)
function createSpaceView({ lit, indoors = 1, reach = 9 }) {
  const space = createSpace(), group = new THREE.Group(); group.add(space.group);
  const sun = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight('#c9d4ff', '#5a5368', 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: Math.max(60, reach * 5) }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  group.add(sun, sun.target); if (lit) group.add(hemi); let last = null, moment = null, usual = 1, struck = 0; const weather = createWeather('space'), SELDOM = 1.6; // moment: what the planet's clock says, or null · SELDOM: how many stars fall in a minute when it is quiet
  return {
    group, fixed: lit, far: 900, setBodies: space.setBodies,
    setColours(d) {
      last = d; weather.set(d, null); const [a, b, m] = moment ? phaseOf(moment) : [nameOf(d.time), nameOf(d.time), 0], at = (L) => mixList(L[a], L[b], m), [colour, k, sky] = at(LIGHT); space.setColours(d); space.setSun(new THREE.Vector3(...at(SUN)));
      sun.color.set(colour); sun.intensity = k * (lit ? 1 : 0.7); sun.position.set(...at(FROM)).normalize().multiplyScalar(26); sun.target.position.set(0, 1, 0); hemi.intensity = usual = sky * (0.7 + (Number(d.bright) || 1) * 0.3) * indoors;
    },
    setMoment(r) { moment = r; if (last) this.setColours(last); },
    air: () => ({ top: last?.sky1 || '#060714', low: last?.sky2 || '#0b0d22', ground: last?.sky1 || '#060714', k: 0.6, gain: 1.6, direct: 1.3, glow: 0, wide: 0.012 }), // (see lib/ray)
    weather, calm(v) { weather.calm(v); if (v) { space.falling.hide(); space.flash(0); } if (last) this.setColours(last); },
    update(dt) {
      weather.step(dt); space.update(dt, weather.now.stars || SELDOM); const was = weather.lit, f = weather.flash(dt); if (!f && !was) return false;
      space.flash(f, weather.count !== struck); struck = weather.count; if (lit) hemi.intensity = usual * (1 + f * 0.9) + f * 0.12; return lit;
    },
    dispose() { space.dispose(); sun.shadow.map?.dispose(); },
  };
}

// reach: how far the sun's shadows go, metres · round: windows on every side · clear: how far the building itself goes
// bare: the room is out in the open itself · out: 'land' | 'sea' | 'space', or one that needs no map: 'deep' (the bottom of the sea) | 'clouds' | 'rolling' (country going by) · kind: which room · the rest as for createOutside
export function createView({ out, kind, world, moons, indoors, reach = kind === 'ship' ? 13 : 9, round = false, clear = reach, bare = false, digs = null }) {
  const made = { deep: createDeep, clouds: createClouds, rolling: createRolling }[out]; if (made) { const v = made({ indoors, reach, clear, digs }); if (v.live) { const off = followWaters(world?.id, v.live), end = v.dispose; v.dispose = () => { off(); end.call(v); }; } return v; } // (the sea shows what lives in the planet's own)
  return out === 'space' ? createSpaceView({ lit: kind !== 'ship', indoors, reach }) : createOutside({ world, moons, indoors, reach, round, clear, bare, digs, afloat: out === 'sea', wake: kind === 'sea' });
}
