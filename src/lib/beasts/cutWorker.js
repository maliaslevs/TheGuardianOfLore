import { workOn } from './thin';

// Works out creatures' bodies away from the page, so that it keeps moving (see workshop.js).
const own = (c) => [...Object.values(c.at).map((a) => a.buffer), c.idx.buffer];
self.onmessage = ({ data: { id, ...job } }) => {
  try { const cut = workOn(job); self.postMessage({ id, cut }, cut.levels ? cut.levels.flatMap(own) : own(cut)); } catch (err) { self.postMessage({ id, error: String(err?.message || err) }); }
};
