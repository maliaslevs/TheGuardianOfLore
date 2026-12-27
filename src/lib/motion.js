import { useSyncExternalStore } from 'react';

// How much moves by itself: '' as this device is set, 'less' or 'full'. Kept on the device.
// Style sheets can ask for html[data-still]; everything else asks still().
const KEY = 'gol-motion', hearing = new Set(), wants = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : null;
let now = null;
const read = () => { try { const v = localStorage.getItem(KEY); return v === 'less' || v === 'full' ? v : ''; } catch { return ''; } }, get = () => (now ??= read());
export const still = () => (get() ? get() === 'less' : !!wants?.matches);
const mark = () => { if (typeof document === 'undefined' || !document.documentElement?.toggleAttribute) return; document.documentElement.toggleAttribute('data-still', still()); hearing.forEach((f) => f()); };
export const setMotion = (v) => { now = v === 'less' || v === 'full' ? v : ''; try { if (now) localStorage.setItem(KEY, now); else localStorage.removeItem(KEY); } catch { /* storage unavailable */ } mark(); };
const hear = (f) => { hearing.add(f); return () => hearing.delete(f); };
export const useStill = () => useSyncExternalStore(hear, still);
export const useMotion = () => useSyncExternalStore(hear, get);
wants?.addEventListener?.('change', mark);
if (typeof window !== 'undefined') window.addEventListener?.('storage', (e) => { if (e.key === KEY) { now = null; mark(); } }); // (another window of the app)
mark();
