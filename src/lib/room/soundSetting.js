import { useSyncExternalStore } from 'react';

// Whether this device plays the sounds of rooms, how loud, and which. All of it is off until it is switched on.
// Kept on the device, as it is about where you are sitting.
//   on: rooms have sounds of their own · vol: 0 to 1, for every sound · place: the room itself · sky: weather, birds and the sea · steps: your footsteps
const KEY = 'gol-sound', USUAL = { on: false, vol: 0.6, place: true, sky: true, steps: true }, hearing = new Set();
let now = null;
const read = () => { let k = null; try { k = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* storage unavailable */ } return { ...USUAL, ...Object.fromEntries(Object.entries(k || {}).filter(([n, v]) => n in USUAL && typeof v === typeof USUAL[n] && v === v)) }; };
export const getSound = () => (now ??= read());
const tell = () => hearing.forEach((f) => f(now));
export const setSoundSetting = (patch) => { now = { ...getSound(), ...patch }; try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* storage unavailable */ } tell(); };
export const hearSound = (f) => { hearing.add(f); return () => hearing.delete(f); };
export const useSound = () => useSyncExternalStore(hearSound, getSound);
if (typeof window !== 'undefined') window.addEventListener?.('storage', (e) => { if (e.key === KEY) { now = read(); tell(); } });
