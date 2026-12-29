// The Akashic Records: the hall with a door for every universe, at /multiverse
export const RECORDS_NAME = 'Akashic Records';
/** The way back to it, among the sections of a room: a control room's door, and any furniture made to open it */
export const RECORDS_ROLE = 'way-records', recordsSection = { key: RECORDS_ROLE, act: 'records', title: RECORDS_NAME, stat: 'Back to the hall with a door for every universe' };
const LAST = 'gol-hall-door'; // the door you went through, so that you come back out of it
export const recallDoor = () => { try { const id = sessionStorage.getItem(LAST); sessionStorage.removeItem(LAST); return id; } catch { return null; } };
export const rememberDoor = (id) => { try { sessionStorage.setItem(LAST, id); } catch { /* storage unavailable */ } };
