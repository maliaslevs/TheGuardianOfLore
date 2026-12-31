import { useState } from 'react';

const load = (k, or) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? or; } catch { return or; } }, store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* only for now, then */ } };
// How roads are drawn next, remembered on this device: what paved ones and squares are laid with, and whether joined roads move together.
export default function useRoadHabits() {
  const [skin, setSkinRaw] = useState(() => load('gol-road-surface', {})), [together, setTogetherRaw] = useState(() => load('gol-roads-together', true) !== false);
  const setSkin = (patch) => setSkinRaw((s) => { const n = { ...s, ...patch }; store('gol-road-surface', n); return n; }), setTogether = (on) => { setTogetherRaw(on); store('gol-roads-together', on); };
  return { skin, setSkin, together, setTogether };
}
