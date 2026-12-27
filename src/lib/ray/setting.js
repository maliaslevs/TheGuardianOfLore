import { useSyncExternalStore } from 'react';

// Whether this device draws rooms with ray tracing: 0 off, 1 as fine as it can keep up with, 2 finer. Kept on the device, as it is
// about how fast that is. slow: it was turned off by itself, because it was too much here.
const KEY = 'gol-rays', hearing = new Set(), phone = () => typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || Math.min(window.screen?.width || 999, window.screen?.height || 999) < 600);
const read = () => { let kept = null; try { kept = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* storage unavailable */ } return kept && [0, 1, 2].includes(kept.level) ? { level: kept.level, slow: !!kept.slow } : { level: phone() ? 0 : 1, slow: false }; };
let now = null; const get = () => (now ||= read());
export const setRays = (level, slow = false) => { now = { level, slow }; try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* storage unavailable */ } hearing.forEach((f) => f()); };
export const useRays = () => useSyncExternalStore((f) => { hearing.add(f); return () => hearing.delete(f); }, get);
