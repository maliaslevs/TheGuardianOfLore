import { buffersOf, sew } from './garment';

// Sews away from the page, which stays quick meanwhile (see sewn.js).
self.onmessage = ({ data: { id, cut, measures } }) => {
  try { const g = sew(cut, measures); self.postMessage({ id, g }, buffersOf(g)); } catch (e) { self.postMessage({ id, error: String(e?.message || e) }); }
};
