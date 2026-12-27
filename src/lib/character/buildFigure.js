import { buildHeadDetails } from './buildHead';
import { buildOutfit, buildHeadgear } from './buildOutfit';
import { buildHeld } from './buildHeld';
import { buildBack, buildTail } from './buildBack';
import { buildRig } from './rig/buildRig';
import { baseOf } from './rig/skeleton';

const LEG_COLOR = { none: 'skin', pants: 'secondary', skirt: 'skin', armored: 'metal' };
const TORSO_COLOR = { none: 'skin', tunic: 'primary', leather: 'secondary', chainmail: 'metal', plate: 'metal', robe: 'primary' };
const ARM_COLOR = { none: 'skin', tunic: 'primary', leather: 'skin', chainmail: 'metal', plate: 'metal', robe: 'primary' };
const FEET_COLOR = { bare: 'skin', boots: '#3b2a1f', greaves: 'metal' };

// Each body part's colour from the outfit (sleeves, trousers, boots…);
// a part's own colour, set in the creator, wins over this.
function outfitColors(a) {
  const col = (key) => a[key] || key;
  const torso = col(TORSO_COLOR[a.torso] || 'skin');
  const legs = col(LEG_COLOR[a.legs] || 'skin');
  return (id) => {
    switch (baseOf(id)) {
      case 'chest': case 'stomach': return torso;
      case 'pelvis': return ['pants', 'armored'].includes(a.legs) ? legs : torso;
      case 'upperArm': case 'lowerArm': return col(ARM_COLOR[a.torso] || 'skin');
      case 'upperLeg': case 'lowerLeg': return legs;
      case 'foot': return col(FEET_COLOR[a.feet] || 'skin');
      default: return a.skin;
    }
  };
}

// Builds the whole figure (facing +z, feet at y = 0) on the jointed rig, then
// dresses it. Returns the rig's joints and parts too, for picking and posing.
export function buildFigure(a, kits = {}) {
  const rig = buildRig(a, outfitColors(a), kits);
  const { sockets, dims: d } = rig;
  buildHeadDetails(sockets.head, a, d.headR, { face: !rig.fromFile.head });
  buildHeadgear(sockets.head, a, d.headR);
  buildOutfit(sockets.root, a, d);
  buildBack(sockets.back, a, d);
  buildTail(sockets.tail, a, d);
  buildHeld(sockets.rightHand, a.rightHand, a, d);
  buildHeld(sockets.leftHand, a.leftHand, a, d);
  return rig;
}
