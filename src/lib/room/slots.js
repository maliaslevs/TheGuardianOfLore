// Where each section of the library stands. A room has a fixed set of things
// to use; a section without one of its own there is only in the menu (null).
const SCREENS = { home: 'registry', map: 'languages', careers: 'images', images: null, room: null, settings: null }; // the spaceship, for a planet
const FURNITURE = { registry: 'home', table: 'map', settings: 'room' }; // every other room, for a universe
export const slotOf = (kind, scope, key) => { const map = kind === 'ship' ? (scope === 'world' ? SCREENS : { careers: null, settings: null }) : scope === 'universe' ? FURNITURE : {}; return key in map ? map[key] : key; };

// Furniture lent to another room is named after what it opens for a planet;
// this is the same thing for a universe.
const HERE = { home: 'registry', map: 'table', room: 'settings' };
const RECORDS = { timeline: 'time', documents: 'papers', careers: 'economy' }; // and in the Akashic Records
export const roleHere = (scope, opens) => (scope === 'universe' && HERE[opens]) || (scope === 'multiverse' && RECORDS[opens]) || opens;