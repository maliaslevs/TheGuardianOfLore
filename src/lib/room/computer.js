// The computers in a room run the app itself, inside their screens. These
// tell a page that it is on such a screen, and let it speak to the room.
export const COMPUTER = 'gol-computer';
export const inComputer = (() => { try { return window.name === COMPUTER && window.parent !== window && window.parent.location.origin === window.location.origin; } catch { return false; } })();

// "The person has gone back to this universe / planet": the room decides what that means.
export const tellRoom = (place, id) => { if (inComputer) window.parent.postMessage({ gol: 'back-to', place, id }, window.location.origin); };
