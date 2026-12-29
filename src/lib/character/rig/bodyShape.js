import { BONES, BONE, baseOf, mirrorId, isPaired } from './skeleton';

// How big each body part is, from three layers that multiply together:
//   whole body   a.body: height, build, torso, head, arms, legs, muscle, fat
//   whole limb   a.shape.limbs.arm / .leg: thickness
//   each part    a.shape.parts[boneId]: len, width, depth, muscle, fat
// A part's own muscle and fat replace the whole body's when set.
// With a.shape.link on, both sides of a pair are edited together.

// Places of the body with a size of their own, on top of all that: a.body.shoulders and so on, 1 being usual.
export const REGIONS = { neck: 1, shoulders: 1, bust: 1, waist: 1, hips: 1, glutes: 1, arm: 1, hands: 1, thighs: 1, calves: 1, feet: 1 };

export const PART_KEYS = ['len', 'width', 'depth', 'muscle', 'fat'];
export const DEFAULT_SHAPE = { link: true, kit: 'builtin', limbs: { arm: { thick: 1 }, leg: { thick: 1 } }, parts: {} };

export function parseShape(s) {
  const v = s && typeof s === 'object' ? s : {};
  return {
    ...DEFAULT_SHAPE, ...v,
    limbs: { arm: { ...DEFAULT_SHAPE.limbs.arm, ...(v.limbs?.arm || {}) }, leg: { ...DEFAULT_SHAPE.limbs.leg, ...(v.limbs?.leg || {}) } },
    parts: v.parts && typeof v.parts === 'object' ? v.parts : {},
  };
}

// The group length each bone takes from the whole-body sliders.
function groupLength(bone, body) {
  if (bone.limb === 'arm') return body.arms ?? 1;
  if (bone.limb === 'leg') return body.legs ?? 1;
  if (['pelvis', 'stomach', 'chest'].includes(bone.id)) return body.torso ?? 1;
  return 1;
}

// A part's current size, muscle and fat.
export function partDims(bone, body, shape) {
  const H = body.height ?? 1, W = body.build ?? 1;
  const p = shape.parts[bone.id] || {};
  const head = bone.id === 'head' ? (body.head ?? 1) : 1;
  const thick = bone.limb ? (shape.limbs[bone.limb]?.thick ?? 1) : 1;
  const across = bone.id === 'head' ? head * Math.sqrt(H) : W * Math.sqrt(H) * thick;
  return {
    len: bone.len * (bone.id === 'head' ? head * Math.sqrt(H) : H * groupLength(bone, body)) * (p.len ?? 1),
    width: bone.width * across * (p.width ?? 1),
    depth: bone.depth * across * (p.depth ?? 1),
    muscle: p.muscle ?? body.muscle ?? 0.35,
    fat: p.fat ?? body.fat ?? 0.25,
  };
}

const LEGGY = 1.03, SHORT = 0.93, HEAD = 1.19;
// The built-in figure is drawn with story-game proportions: a soft face goes with narrower shoulders, a strong one with broad ones.
export function allPartDims(a) {
  const k = 0.76 + 0.24 * (a.features ?? 0.5), d = Object.fromEntries(BONES.map((b) => [b.id, partDims(b, a.body, a.shape)]));
  const q = { ...REGIONS, ...a.body }, wider = (id, w, deep = w, long = 1) => { d[id].width *= w; d[id].depth *= deep; d[id].len *= long; };
  if ((a.shape.kit || 'builtin') === 'builtin') { d.chest.width *= k; d.neck.len *= 0.7; for (const k of ['len', 'width', 'depth']) d.head[k] *= HEAD; for (const b of BONES) if (b.limb === 'leg' && b.axis === 'y-') d[b.id].len *= LEGGY; else if (['pelvis', 'stomach', 'chest'].includes(b.id)) d[b.id].len *= SHORT; } // (long legs under a short trunk, as tall together as they were)
  wider('chest', q.shoulders, 1); wider('stomach', q.waist); wider('pelvis', q.hips, 0.5 + 0.5 * q.hips); wider('neck', q.neck);
  for (const s of ['L', 'R']) { wider(`upperArm_${s}`, q.arm); wider(`lowerArm_${s}`, q.arm); wider(`hand_${s}`, q.hands, q.hands, q.hands); wider(`upperLeg_${s}`, q.thighs); wider(`lowerLeg_${s}`, q.calves); wider(`foot_${s}`, q.feet, 1, q.feet); }
  Object.assign(d.chest, { ribs: q.shoulders ** -0.55, bust: q.bust }); d.pelvis.seat = q.glutes; // (the ribs widen less than the shoulders do)
  return d;
}

// The bones an edit to `boneId` reaches: its pair too when sides are linked.
export function editTargets(boneId, shape) {
  return shape.link && mirrorId(boneId) !== boneId ? [boneId, mirrorId(boneId)] : [boneId];
}

// Set (or with value undefined, clear) one value on a part, honouring the link.
export function setPartValue(shape, boneId, key, value) {
  const parts = { ...shape.parts };
  for (const id of editTargets(boneId, shape)) {
    const next = { ...(parts[id] || {}) };
    if (value === undefined) delete next[key]; else next[key] = value;
    if (Object.keys(next).length) parts[id] = next; else delete parts[id];
  }
  return { ...shape, parts };
}

export function resetPart(shape, boneId) {
  const parts = { ...shape.parts };
  for (const id of editTargets(boneId, shape)) delete parts[id];
  return { ...shape, parts };
}

// Copy one side onto the other (every paired part, or just one part).
export function copySide(shape, from, onlyBase = null) {
  const to = from === 'L' ? 'R' : 'L';
  const parts = { ...shape.parts };
  for (const b of BONES) {
    if (!b.id.endsWith(`_${from}`) || (onlyBase && baseOf(b.id) !== onlyBase)) continue;
    const target = `${baseOf(b.id)}_${to}`;
    if (parts[b.id]) parts[target] = { ...parts[b.id] }; else delete parts[target];
  }
  return { ...shape, parts };
}

// Do the two sides of any pair differ?
export function sidesDiffer(shape) {
  return BONES.some((b) => b.id.endsWith('_L') && JSON.stringify(shape.parts[b.id] || {}) !== JSON.stringify(shape.parts[mirrorId(b.id)] || {}));
}

export { BONE, isPaired };
