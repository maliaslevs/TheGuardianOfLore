import { buildHeadDetails } from './buildHead';
import { buildOutfit } from './buildOutfit';
import { buildHeadgear } from './headgear';
import { putOurs, regrip } from './heldThings';
import { buildBack, buildTail } from './buildBack';
import { buildRig } from './rig/buildRig';
import { trousered } from './body/clothes';
import { baseOf } from './rig/skeleton';
import { poseOf } from './rig/pose';
import { buildFins, legless } from './merfolk';

const LEG_COLOR = { none: 'skin', pants: 'secondary', shorts: 'secondary', skirt: 'skin', armored: 'metal' };
const TORSO_COLOR = { none: 'skin', tunic: 'primary', shirt: 'primary', jacket: 'primary', leather: 'secondary', chainmail: 'metal', plate: 'metal', robe: 'primary' };
const ARM_COLOR = { none: 'skin', tunic: 'primary', shirt: 'primary', jacket: 'primary', leather: 'skin', chainmail: 'metal', plate: 'metal', robe: 'primary' };
const FEET_COLOR = { bare: 'skin', boots: '#3b2a1f', shoes: '#6b4630', greaves: 'metal' };

// Each body part's colour from the outfit (sleeves, trousers, boots…);
// a part's own colour, set in the creator, wins over this.
function outfitColors(a) {
  const col = (key) => a[key] || key;
  const torso = col(TORSO_COLOR[a.torso] || 'skin');
  const legs = col(LEG_COLOR[a.legs] || 'skin');
  const of = (id) => {
    switch (baseOf(id)) {
      case 'chest': case 'stomach': return torso;
      case 'pelvis': return trousered(a) ? legs : torso;
      case 'upperArm': case 'lowerArm': return col(ARM_COLOR[a.torso] || 'skin');
      case 'upperLeg': case 'lowerLeg': return legs;
      case 'foot': return col(FEET_COLOR[a.feet] || 'skin');
      default: return a.skin;
    }
  };
  const none = (key) => key === 'skin';
  of.bare = (id) => ({ chest: none(TORSO_COLOR[a.torso]), stomach: none(TORSO_COLOR[a.torso]), pelvis: trousered(a) ? false : none(TORSO_COLOR[a.torso]), upperArm: none(ARM_COLOR[a.torso]), lowerArm: none(ARM_COLOR[a.torso]), upperLeg: none(LEG_COLOR[a.legs]), lowerLeg: none(LEG_COLOR[a.legs]), foot: none(FEET_COLOR[a.feet]) }[baseOf(id)] ?? true);
  return of;
}

// What they hold, in the hands of any body that can take a pose.
export function holdThings(rig, a, d) {
  for (const [s, id] of [['R', a.rightHand], ['L', a.leftHand]]) putOurs(rig, id, a, d, s); regrip(rig, a);
}

// Heads are a little larger than life, as in animated films
export const HEAD_UP = 1.1;

// Builds the whole figure (facing +z, feet at y = 0) on the jointed rig, dresses
// it and puts it in its pose. Returns the rig, for picking and posing.
// rough: a coarser body, quick to make (while a slider is being dragged) · a.quick: a coarser face too, that holds still
export function buildFigure(a, kits = {}, { rough = false } = {}) {
  a = legless(a);
  const rig = buildRig(a, outfitColors(a), kits, { rough });
  const { sockets, dims: d } = rig, big = rig.fromFile.head ? 1 : HEAD_UP; // (a head from a file stays the size it is)
  if (big > 1) { rig.parts.head.scale.multiplyScalar(big); sockets.head.scale.setScalar(big); sockets.head.position.y *= big; } rig.headUp = big;
  buildHeadDetails(sockets.head, a, d.headR, rig.partDims.head, { face: !rig.fromFile.head });
  buildHeadgear(sockets.head, a, d.headR, rig.partDims.head);
  buildOutfit(rig, a, d);
  buildBack(rig, a, d);
  if (rig.fish) buildFins(rig, a); else buildTail(sockets.tail, a, d);
  holdThings(rig, a, d);
  return rig.set(poseOf(a));
}
