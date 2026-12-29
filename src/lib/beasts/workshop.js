import { buildBeast } from './build';
import { workOn } from './thin';

// Creatures made without holding up the page: the slow part is done in the background, one after another.
//   makeBeast(spec, { fine, shells, kits, wanted: () => whether it is still waited for }) → as buildBeast, or null when nobody wants it any more
const row = []; let hand = null, never = typeof Worker === 'undefined', rest = 0, count = 0;
const here = (job) => new Promise((done) => { setTimeout(done, 20); }).then(() => workOn(job)).then(job.done, job.fail);
const stop = () => { clearTimeout(rest); hand?.w.terminate(); hand = null; };
function begin() {
  const h = { w: new Worker(new URL('./cutWorker.js', import.meta.url), { type: 'module' }), job: null, any: false };
  h.w.onmessage = ({ data }) => { h.any = true; if (h.job?.id !== data.id) return; const { job } = h; h.job = null; if (data.error) job.fail(new Error(data.error)); else job.done(data.cut); next(); };
  h.w.onerror = h.w.onmessageerror = (e) => { e.preventDefault?.(); const { job, any } = h; stop(); if (!any) never = true; if (job) { if (any) job.fail(new Error('It could not be made.')); else here(job); } next(); };
  return h;
}
function next() {
  clearTimeout(rest); if (hand?.job && !hand.job.wanted()) { const { job } = hand; if (row.length && job.fine > 0.6) { stop(); job.done(null); } } // (at work on something that was changed meanwhile)
  while (row.length && !hand?.job) {
    const job = row.shift(); if (!job.wanted()) { job.done(null); continue; } if (never) { here(job); continue; }
    try { hand ||= begin(); } catch { never = true; here(job); continue; } hand.job = job; hand.w.postMessage({ id: job.id, spec: job.spec, fine: job.fine, body: job.body, counts: job.counts });
  }
  if (hand && !hand.job) rest = setTimeout(stop, 60000);
}
// only the numbers of its body, to build several like it from
export const cutOf = (spec, { fine = 1, wanted = () => true } = {}) => new Promise((done, fail) => { row.push({ id: ++count, spec, fine, wanted, done, fail }); next(); });
export async function makeBeast(spec, { fine = 1, shells = 14, kits = {}, wanted = () => true } = {}) {
  const cut = await cutOf(spec, { fine, wanted }); return cut && wanted() ? buildBeast(spec, { shells, kits, cut }) : null;
}
// Bodies with ever fewer triangles, for a creature far off (see light.js): of a spec, or of the numbers there already are
export const thinner = ({ spec = null, body = null, fine = 0.5, counts }) => new Promise((done, fail) => { row.push({ id: ++count, spec, body, fine, counts, wanted: () => true, done, fail }); next(); });
