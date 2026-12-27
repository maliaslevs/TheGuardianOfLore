import { deflateSync, inflateSync, strFromU8, strToU8 } from 'three/examples/jsm/libs/fflate.module.js';

// The shelf (see shelf.js) as it is kept on the account: a long one is zipped, as { z: base64 }, since the server refuses a field over 20,000 letters.
const PLAIN = 3000, MOST = 19000;
export function unpackShelf(kept) {
  if (!kept?.z) return kept || {};
  try { return JSON.parse(strFromU8(inflateSync(Uint8Array.from(atob(kept.z), (c) => c.charCodeAt(0))))); } catch (err) { console.error('What was archived could not be read', err); return {}; }
}
// → null when it is more than can be kept
export function packShelf(shelf) {
  const text = JSON.stringify(shelf); if (text.length < PLAIN) return shelf;
  const bytes = deflateSync(strToU8(text), { level: 9 }); let s = ''; for (const b of bytes) s += String.fromCharCode(b);
  const z = btoa(s); return z.length > MOST ? null : { z };
}
