// Small pictures of the creatures to begin with and of what can be chosen for them: public/beasts/<group>-<choice>.webp
//   groups: start, frame, head, horns, ears, wings, back, tip, foot, cover, pattern
export const beastPicture = (name) => `${import.meta.env?.BASE_URL || '/'}beasts/${name}.webp`;
