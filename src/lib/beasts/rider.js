import * as THREE from 'three';
import { parseAppearance } from '@/lib/character/catalog';
import { READY_MADE } from '@/lib/character/readyMade';
import { buildFigure } from '@/lib/character/buildFigure';
import { poseOf } from '@/lib/character/rig/pose';

// The upper half of a centaur is a person like any other in the app, with their own face, hair and clothes, from the waist up.
// look: an appearance, as a character's card keeps it, or the name of somebody ready-made · wear: what of it is different
export function riderOf(s, bone, kits) {
  const { look, wear = {} } = s.rider, known = READY_MADE.find((r) => r.id === look)?.look, a = parseAppearance(JSON.stringify({ ...parseAppearance(known ? '' : look), ...known, ...wear, customs: [] })), person = { ...a, legs: 'none', feet: 'bare', tail: 'none', rider: true, ...(a.torso === 'none' ? { torso: 'tunic' } : {}) };
  const rig = buildFigure(person, kits), pelvis = rig.joints.pelvis, holder = new THREE.Group(); for (const [id, p] of Object.entries(rig.parts)) if (/^(upperLeg|lowerLeg|foot)/.test(id)) { let worn = false; if (id[0] === 'u') p.traverse((m) => { if (!m.isMesh) return; if (m.userData.layer && m.userData.layer !== 'skin') worn = true; else m.visible = false; }); if (!worn) p.visible = false; } // (what hangs over the hips keeps its hem)
  holder.scale.setScalar(1 / s.size); bone.add(holder); holder.add(rig.group); rig.group.updateMatrixWorld(true); const base = pelvis.position.clone(); rig.group.position.set(-base.x, -base.y + 0.02, -base.z);
  const pose = poseOf(person), rest = structuredClone(pose.joints), at = (id) => rest[id] || [0, 0, 0], add = (id, x, y = 0, z = 0) => { const r = at(id); pose.joints[id] = [r[0] + x, r[1] + y, r[2] + z]; };
  return { rig, free() { rig.group.traverse((o) => { if (o.isMesh && !o.geometry.userData.kept) o.geometry.dispose(); }); }, move(t, { speed = 0, beat = t * 5, gaze = null } = {}) { const go = Math.min(1, speed / 0.25), b = Math.sin(t * 1.7), w = Math.sin(beat) * go; const at = gaze?.[2] || 0, gy = at * (gaze?.[0] || 0), gx = at * (gaze?.[1] || 0); add('chest', 0.012 * b + gx * 0.15, gy * 0.35); add('stomach', 0.02 * go, 0.03 * w); for (const [side, x] of [['L', 1], ['R', -1]]) { add(`upperArm_${side}`, 0.16 * w * x, 0, 0.01 * b * x); add(`lowerArm_${side}`, -0.25 * go); } add('head', gx * 0.8, 0.12 * Math.sin(t * 0.43) * (1 - at) + gy * 0.65); rig.turn(pose); } };
}
