import { RECORDS_NAME } from './records';

// What furniture in the Akashic Records can open: the parts of the Multiversal Library, as DecorPanel and decor.tell() take the sections of a room.
const PARTS = [
  ['lore', 'Lore cards of every universe', '/multiversal', 'radar'], ['papers', 'Documents of every universe', '/multiversal?view=documents', 'wave'], ['boards', 'Boards of every universe', '/multiversal?view=boards', 'grid'],
  ['languages', 'Languages of every universe', '/multiversal?view=languages', 'wave'], ['economy', 'Trade and careers', '/multiversal?view=economy', 'bars'], ['images', 'Your pictures', '/multiversal?view=images', 'grid'], ['models', 'Your 3D models', '/multiversal?view=models', 'grid'], ['time', 'Time across worlds', '/multiverse/time', 'line'],
];
export const hallTools = (librarian) => [...PARTS.map(([role, title, to, kind]) => ({ id: role, role, title, to, kind, stat: RECORDS_NAME, lines: [] })), ...(librarian ? [{ id: 'librarian', role: 'librarian', act: 'librarian', title: 'Lore Librarian', kind: 'grid', stat: RECORDS_NAME, lines: [] }] : [])];
