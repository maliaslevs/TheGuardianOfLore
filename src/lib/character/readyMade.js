import { DEFAULT_APPEARANCE, parseAppearance } from './catalog';
import { DEFAULT_FACE } from './face/spec';

// People to begin with, as in a story game: choose the one who is closest to whom you have in mind, and change them from there.
const seedOf = (id) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 97, 7); // (what is uneven in a face, and where its freckles are)
const who = (id, label, skin, eyes, hair, hairColor, features, face, body = {}, wear = {}, more = {}) => ({ id, label, look: { skin, eyes, hair, hairColor, features, face: { ...DEFAULT_FACE, seed: seedOf(id), ...face }, body: { ...DEFAULT_APPEARANCE.body, ...body }, ...wear, ...more } });
const wear = (torso, legs, feet, primary, secondary) => ({ torso, legs, feet, primary, secondary });
export const READY_MADE = [
  who('blonde', 'Golden ponytail', '#e2ab8c', '#7363b8', 'swept', '#c9a477', 0.12, { mood: 'smile', shape: 'heart', nose: 'upturned' }, { curve: 0.8 }, wear('tunic', 'pants', 'boots', '#0e7490', '#3f3f46')),
  who('copper', 'Copper waves', '#f0c4a8', '#5a8f4e', 'wavy', '#a34a24', 0.16, { mood: 'calm', eye: 'round', lip: 'wide', shape: 'oval' }, { curve: 0.9, fat: 0.4 }, wear('tunic', 'skirt', 'boots', '#15803d', '#a16207'), { skinLook: { ...DEFAULT_APPEARANCE.skinLook, freckles: 0.7 } }),
  who('bun', 'Dark bun', '#7a4a2e', '#6b4423', 'bun', '#1c1412', 0.2, { mood: 'smile', nose: 'broad', lip: 'full', shape: 'oval', eye: 'upturned', cheekHigh: 0.6 }, { curve: 0.8 }, wear('tunic', 'pants', 'boots', '#c9a227', '#9d174d')),
  who('curls', 'Soft coils', '#8f5b38', '#6b4423', 'coily', '#241712', 0.25, { mood: 'confident', eye: 'cat', lip: 'full', shape: 'round', nose: 'round', chin: 0.3 }, { curve: 0.95, fat: 0.6 }, wear('robe', 'skirt', 'boots', '#9d174d', '#c9a227')),
  who('bob', 'Black bob', '#ecc3a2', '#4a3222', 'bob', '#14100f', 0.15, { mood: 'calm', eye: 'mono', lip: 'heart', brow: 'straight', shape: 'round', cheeks: 0.8, bridge: 0.5 }, { curve: 0.6, build: 0.94 }, wear('robe', 'pants', 'boots', '#1d4ed8', '#f5f5f4')),
  who('braids', 'Two braids', '#c68863', '#6b4423', 'braids', '#2a1a12', 0.25, { mood: 'smile', shape: 'diamond', nose: 'roman', eye: 'deep', lip: 'thin' }, { curve: 0.7, muscle: 0.5 }, wear('leather', 'pants', 'boots', '#a16207', '#3f3f46')),
  who('silver', 'Silver hair', '#dcae90', '#5f7f98', 'long', '#cfd0d6', 0.42, { mood: 'thoughtful', shape: 'long', nose: 'straight', eye: 'sleepy', cheeks: 0.6 }, { curve: 0.6 }, wear('robe', 'skirt', 'boots', '#5d4a8a', '#d4d4d8')),
  who('brown', 'Tousled brown', '#dcaa87', '#8a7a3c', 'short', '#4a2f1d', 0.78, { mood: 'confident', shape: 'square', nose: 'straight', eye: 'downturned' }, { curve: 0.1, muscle: 0.5 }, wear('tunic', 'pants', 'boots', '#1d4ed8', '#3f3f46')),
  who('strong', 'Strong and bald', '#553323', '#4a2c1a', 'bald', '#17100d', 0.9, { mood: 'calm', shape: 'square', nose: 'broad', lip: 'full' }, { curve: 0.05, muscle: 0.85, build: 1.12 }, wear('leather', 'pants', 'boots', '#7f1d1d', '#3f3f46'), { facialHair: 'goatee' }),
  who('redbeard', 'Red beard', '#e8b797', '#5a8f4e', 'short', '#93391c', 0.85, { mood: 'smile', shape: 'round', nose: 'round', brow: 'bushy' }, { curve: 0.1, fat: 0.6, build: 1.12 }, wear('tunic', 'pants', 'boots', '#a16207', '#3f3f46'), { facialHair: 'beard' }),
  who('raven', 'Raven black', '#e6bb98', '#4a3222', 'pixie', '#14100f', 0.6, { mood: 'smirk', shape: 'diamond', eye: 'mono', nose: 'small', brow: 'straight' }, { curve: 0.15, build: 0.94 }, wear('robe', 'pants', 'boots', '#0f172a', '#b91c1c')),
  who('grey', 'Grey moustache', '#c08a66', '#6f7f8a', 'short', '#a9a6a3', 0.88, { mood: 'thoughtful', shape: 'long', nose: 'roman', brow: 'bushy', cheeks: 0.6 }, { curve: 0.05, fat: 0.35 }, wear('robe', 'pants', 'boots', '#3f3f46', '#c9a227'), { facialHair: 'moustache' }),
];
// someone ready-made, in place of who was there: how they stand stays, and so do the models of your own they wear
export const startFrom = (a, { look }) => ({ ...parseAppearance(''), ...look, ...Object.fromEntries(['pose', 'own', 'joints', 'hands', 'aim', 'stand', 'free', 'customs'].filter((k) => a[k] !== undefined).map((k) => [k, a[k]])) });

// Kinds of body: how soft, how strong and how broad, beside what is usual for a species
const body = (id, label, fat, muscle, build) => ({ id, label, fat, muscle, build });
export const BODY_TYPES = [body('slim', 'Slim', 0.08, 0.2, 0.92), body('average', 'Average', 0.25, 0.35, 1), body('athletic', 'Athletic', 0.12, 0.62, 1.02), body('strong', 'Strong', 0.25, 0.9, 1.12), body('soft', 'Soft', 0.55, 0.25, 1.04), body('round', 'Round', 0.88, 0.25, 1.1)];
export const FIGURES = [{ id: 'curved', label: 'Curved', curve: 0.9 }, { id: 'between', label: 'In between', curve: 0.5 }, { id: 'straight', label: 'Straight', curve: 0.08 }];
