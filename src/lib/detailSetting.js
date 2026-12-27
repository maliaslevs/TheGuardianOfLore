import { useSyncExternalStore } from 'react';

// How finely this device draws everything in 3D: 'plain', 'balanced' or 'finest'. Kept on the device, as it is about how fast that is.
// It only ever changes when someone chooses. Until then a phone or a computer with little to spare begins at plain, any other at balanced.
//   fine: slowness was pointed out at this level, and they chose to stay
const KEY = 'gol-detail', LEVELS = ['plain', 'balanced', 'finest'], hearing = new Set(), fresh = new Set();
const suited = () => { try { const n = navigator, few = (v, k) => v > 0 && v <= k; return few(n.deviceMemory, 3) || few(n.hardwareConcurrency, 3) || (!!window.matchMedia?.('(pointer: coarse)').matches && Math.min(window.screen.width, window.screen.height) < 820) ? 'plain' : 'balanced'; } catch { return 'balanced'; } };
const read = () => { let kept = null; try { kept = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* storage unavailable */ } return LEVELS.includes(kept?.level) ? { level: kept.level, fine: !!kept.fine } : { level: suited(), fine: false }; };
let now = null; const get = () => (now ||= read());
export const getDetail = () => get().level;
export const isPlain = () => getDetail() === 'plain', isFinest = () => getDetail() === 'finest';
// one of three values, by how finely things are drawn
export const byDetail = (plain, balanced, finest) => (isPlain() ? plain : isFinest() ? finest : balanced);
// f: forgets shapes that were made for another level, before anyone hears of the change
export const atNewDetail = (f) => { fresh.add(f); };
const tell = (was) => { if (was !== getDetail()) fresh.forEach((f) => f()); hearing.forEach((f) => f()); };
export const setDetail = (level, fine = false) => { const was = getDetail(); now = { level, fine }; try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* it is only for this visit then */ } tell(was); };
// slow here: the level to suggest instead, or null where there is none, or they said it is fine
export const plainerThan = () => (get().fine ? null : { finest: 'balanced', balanced: 'plain' }[getDetail()] || null);
export const useDetail = () => useSyncExternalStore((f) => { hearing.add(f); return () => hearing.delete(f); }, getDetail);
if (typeof window !== 'undefined') window.addEventListener?.('storage', (e) => { if (e.key === KEY) { const was = getDetail(); now = null; tell(was); } }); // (another window of the app)
