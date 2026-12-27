// One-click ancestry starting points; each patch overrides body shape and a few features.
// height, build, head size, arm and leg length, muscle and fat (0–1; usual 0.35 and 0.25)
const b = (height, build, head, arms, legs, muscle = 0.35, fat = 0.25) => ({ height, build, head, arms, legs, muscle, fat });

export const RACE_PRESETS = [
  { id: 'human', label: 'Human', patch: { body: b(1, 1, 1, 1, 1), skin: '#e0ac8a', ears: 'round', horns: 'none', tail: 'none' } },
  { id: 'elf', label: 'Elf', patch: { body: b(1.06, 0.85, 0.95, 1.02, 1.1, 0.25, 0.1), skin: '#f6d7c3', ears: 'long', horns: 'none', tail: 'none', facialHair: 'none' } },
  { id: 'dwarf', label: 'Dwarf', patch: { body: b(0.72, 1.4, 1.15, 0.9, 0.72, 0.55, 0.4), skin: '#c68863', ears: 'round', horns: 'none', tail: 'none', facialHair: 'long_beard' } },
  { id: 'halfling', label: 'Halfling', patch: { body: b(0.62, 0.95, 1.2, 0.95, 0.85, 0.25, 0.45), skin: '#e0ac8a', ears: 'pointed', horns: 'none', tail: 'none' } },
  { id: 'orc', label: 'Orc', patch: { body: b(1.12, 1.45, 1.05, 1.1, 1, 0.75, 0.3), skin: '#6f8f4e', ears: 'pointed', horns: 'none', tail: 'none' } },
  { id: 'goblin', label: 'Goblin', patch: { body: b(0.6, 0.8, 1.4, 1.15, 0.85, 0.2, 0.1), skin: '#8fae5b', ears: 'long', horns: 'none', tail: 'none' } },
  { id: 'tiefling', label: 'Tiefling', patch: { body: b(1, 0.95, 1, 1, 1.05), skin: '#b04a4a', ears: 'pointed', horns: 'demon', tail: 'demon' } },
  { id: 'dragonkin', label: 'Dragonkin', patch: { body: b(1.12, 1.25, 1, 1.05, 1, 0.6, 0.2), skin: '#3f7f73', ears: 'round', horns: 'spikes', tail: 'lizard' } },
  { id: 'beastfolk', label: 'Beastfolk', patch: { body: b(0.95, 1, 1.05, 1, 1), skin: '#c58f4a', ears: 'beast', horns: 'none', tail: 'fox' } },
  { id: 'giant', label: 'Giant', patch: { body: b(1.38, 1.5, 0.9, 1.1, 1.05, 0.6, 0.45), skin: '#9a8fb8', ears: 'round', horns: 'none', tail: 'none' } },
  { id: 'undead', label: 'Undead', patch: { body: b(1, 0.75, 1, 1.05, 1, 0.1, 0), skin: '#b8c2b0', ears: 'round', horns: 'none', tail: 'none' } },
  { id: 'faefolk', label: 'Fae', patch: { body: b(0.8, 0.75, 1.15, 0.95, 1.05, 0.2, 0.15), skin: '#5b7fb5', ears: 'long', horns: 'none', tail: 'none', back: 'wings_feather' } },
];