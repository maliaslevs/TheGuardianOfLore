// The Cliff brush is set by how tall the cliff is, not by how wide a circle is: its length is your stroke.
// A height is a share of the highest peak a map can hold (see climb), the same on the 2D and the 3D map.
const LEAST = 0.007, MOST = 0.5; // some 200 ft to half the highest peak
export const USUAL_CLIFF = 0.1, USUAL_STEP = 0.06; // (the steps of the Terrace brush are set the same way)
export const toCliffSlide = (v) => Math.log(Math.max(LEAST, v) / LEAST) / Math.log(MOST / LEAST);
export const fromCliffSlide = (k) => Number((LEAST * (MOST / LEAST) ** Math.max(0, Math.min(1, k))).toPrecision(3));
export const scaleCliff = (v, by) => Math.max(LEAST, Math.min(MOST, v * by));

// what was set last, kept with the 3D map's brushes
const KEY = 'gol-map3d-brush', read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const saved = (key, usual) => { const v = read().sculpt?.[key]; return v >= LEAST && v <= MOST ? v : usual; };
const save = (key, v) => { try { const was = read(); localStorage.setItem(KEY, JSON.stringify({ ...was, sculpt: { ...was.sculpt, [key]: v } })); } catch { /* storage is off or full */ } };
export const savedCliff = () => saved('drop', USUAL_CLIFF), saveCliff = (v) => save('drop', v);
export const savedStep = () => saved('step', USUAL_STEP), saveStep = (v) => save('step', v);
