// The Akashic Records: the hall with a door for every universe, at /multiverse
export const RECORDS_NAME = 'Akashic Records';
const LAST = 'gol-hall-door'; // the door you went through, so that you come back out of it
export const recallDoor = () => { try { const id = sessionStorage.getItem(LAST); sessionStorage.removeItem(LAST); return id; } catch { return null; } };
export const rememberDoor = (id) => { try { sessionStorage.setItem(LAST, id); } catch { /* storage unavailable */ } };
