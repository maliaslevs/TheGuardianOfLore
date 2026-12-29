import { DEFAULT_FACE } from './face/spec';
import { REGIONS } from './rig/bodyShape';
import { SKIN } from './skin';

// Species to begin with: one skeleton for all of them, so that whatever is worn or posed goes over from one to another.
// height, build, head size, arm and leg length, muscle and fat (0–1; usual 0.35 and 0.25), and places with a size of their own
const b = (height, build, head, arms, legs, muscle = 0.35, fat = 0.25, more = {}) => ({ height, build, head, arms, legs, muscle, fat, ...REGIONS, ...more });
const f = (o = {}) => ({ ...DEFAULT_FACE, ...o }), kind = (id, label, body, look, face, skin = {}, traits = {}) => ({ id, label, patch: { ears: 'round', horns: 'none', tusks: 'none', tail: 'none', ...look, body, face: f(face), skinLook: { ...SKIN, ...skin }, traits: { ears: 1, horns: 1, wings: 1, tail: 1, ...traits } } });

export const RACE_PRESETS = [
  kind('human', 'Human', b(1, 1, 1, 1, 1), { features: 0.35, skin: '#e0ac8a' }),
  kind('elf', 'Elf', b(1.06, 0.88, 0.95, 1.02, 1.1, 0.28, 0.1), { features: 0.15, skin: '#f6d7c3', ears: 'long', facialHair: 'none' }, { shape: 'diamond', eye: 'cat', nose: 'straight', brow: 'arched' }),
  kind('tiefling', 'Demon', b(1.03, 0.98, 1, 1, 1.05, 0.45, 0.15), { features: 0.45, skin: '#b04a4a', ears: 'long', horns: 'demon', hornColor: '#3a2a2e', tail: 'demon' }, { shape: 'diamond', eye: 'cat', pupil: 'slit', nose: 'straight', brow: 'arched', mood: 'smirk' }),
  kind('faefolk', 'Fairy', b(0.86, 0.78, 1.1, 0.96, 1.06, 0.2, 0.15), { features: 0.08, skin: '#f3c9b5', ears: 'pointed', back: 'wings_fairy' }, { shape: 'heart', eye: 'round', nose: 'upturned', brow: 'soft', eyeSize: 1.08, blush: 0.8 }, { freckles: 0.4, shine: 0.5 }, { ears: 1.15 }),
  kind('orc', 'Orc', b(1.12, 1.38, 1.04, 1.08, 1, 0.8, 0.25, { neck: 1.2, shoulders: 1.08 }), { features: 0.95, skin: '#6f8f4e', ears: 'pointed', tusks: 'large' }, { shape: 'square', nose: 'broad', brow: 'bushy', lip: 'full', jaw: 1.12, mood: 'confident' }, { shine: 0.5 }),
  kind('dwarf', 'Dwarf', b(0.74, 1.34, 1.12, 0.9, 0.75, 0.6, 0.42), { features: 0.92, skin: '#c68863', facialHair: 'long_beard' }, { shape: 'square', nose: 'round', brow: 'bushy' }, { shine: 0.45 }),
  kind('halfling', 'Halfling', b(0.66, 0.96, 1.14, 0.95, 0.88, 0.25, 0.42), { features: 0.35, skin: '#e0ac8a', ears: 'pointed' }, { shape: 'round', nose: 'round', mood: 'smile', blush: 0.75 }, { freckles: 0.45 }),
  kind('goblin', 'Goblin', b(0.64, 0.84, 1.3, 1.14, 0.86, 0.25, 0.1, { hands: 1.15, feet: 1.12 }), { features: 0.7, skin: '#8fae5b', ears: 'long', tusks: 'small' }, { shape: 'triangle', nose: 'hooked', eye: 'round', brow: 'tapered', mood: 'smirk', eyeSize: 1.1 }, { shine: 0.5 }, { ears: 1.35 }),
  kind('dragonkin', 'Dragonkin', b(1.12, 1.22, 1, 1.05, 1, 0.65, 0.2), { features: 0.8, skin: '#3f7f73', ears: 'pointed', horns: 'spikes', hornColor: '#e8e0cc', tail: 'lizard' }, { shape: 'diamond', nose: 'flat', pupil: 'slit', brow: 'none', eye: 'narrow' }, { shine: 0.6, pores: 0.45 }),
  kind('beastfolk', 'Beastfolk', b(0.97, 1, 1.04, 1, 1), { features: 0.45, skin: '#c58f4a', ears: 'beast', tail: 'fox' }, { shape: 'heart', nose: 'small', eye: 'cat', pupil: 'slit' }, { freckles: 0.4 }),
  kind('giant', 'Giant', b(1.36, 1.42, 0.9, 1.08, 1.05, 0.65, 0.4), { features: 0.95, skin: '#9a8fb8' }, { shape: 'square', nose: 'broad', brow: 'bushy' }),
  kind('merfolk', 'Merfolk', b(1.02, 0.94, 1, 1, 1.08, 0.36, 0.2), { features: 0.15, skin: '#e8b79c', ears: 'fin', facialHair: 'none', tail: 'fish', fluke: 'crescent', tailColor: '#1f9e97', finColor: '#7fd6e8', torso: 'none', legs: 'skirt', feet: 'bare', primary: '#7a5cc0', secondary: '#2f6f86' }, { shape: 'heart', eye: 'round', nose: 'upturned', brow: 'soft', blush: 0.8 }, { shine: 0.45 }),
  kind('undead', 'Undead', b(1, 0.78, 1, 1.05, 1, 0.1, 0), { features: 0.6, skin: '#b8c2b0' }, { shape: 'long', eye: 'sleepy', pupil: 'none', nose: 'narrow', lip: 'thin', cheeks: 0.4, blush: 0, eyeDepth: 0.8 }, { shine: 0.1 }),
];
// what changes when someone becomes another species: wings go again with the species they came with
export const becomes = (a, p) => ({ race: p.id, ...p.patch, back: p.patch.back || (a.back?.startsWith('wings_') ? 'none' : a.back), body: { ...a.body, ...p.patch.body } });
