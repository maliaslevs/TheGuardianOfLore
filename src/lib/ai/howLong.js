// About how long an answer will take, going only by how long the last ones took on this device with the same AI.
// An AI never asked before gets no estimate: a guess would be made up.
const KEY = 'gol-librarian-times', KEEP = 16, NEAR = 8;
const read = () => { try { const l = JSON.parse(localStorage.getItem(KEY) || '{}'); return l && typeof l === 'object' ? l : {}; } catch { return {}; } };
const good = (r) => r && r.ms > 0 && Number.isFinite(r.ms) && r.chars > 0;

/** who: the AI (see aiRoom) · chars: how much it was given to read · ms: from the question to the answer */
export function noteAnswer(who, chars, ms) {
  if (!who || !good({ chars, ms })) return;
  const l = read(); l[who] = [...(Array.isArray(l[who]) ? l[who] : []).filter(good), { chars: Math.round(chars), ms: Math.round(ms) }].slice(-KEEP);
  try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* storage unavailable */ }
}
/** → { ms, n: how many answers it goes by } or null. With chars, it goes by the questions that gave it about as much to read. */
export function expectAnswer(who, chars = 0) {
  const had = read()[who], l = (Array.isArray(had) ? had : []).filter(good); if (!l.length) return null;
  const off = (r) => Math.abs(Math.log(r.chars / chars)), like = chars > 0 ? l.filter((r) => off(r) < Math.LN2) : l, use = (like.length ? like : l).slice(-NEAR).map((r) => r.ms).sort((a, b) => a - b), mid = use.length >> 1;
  return { ms: use.length % 2 ? use[mid] : (use[mid - 1] + use[mid]) / 2, n: use.length };
}

/** A time in round words, for an estimate */
export function aboutTime(ms) {
  const s = ms / 1000; if (s < 8) return 'a few seconds'; if (s < 57) return `about ${Math.max(10, Math.round(s / 5) * 5)} seconds`; if (s < 80) return 'about a minute';
  const half = Math.round(s / 30) / 2, whole = Math.floor(half); return half >= 10 ? `about ${Math.round(s / 60)} minutes` : `about ${whole}${half > whole ? '½' : ''} minutes`;
}
/** A time as it is, for how long it has been */
export const exactTime = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), m = Math.floor(s / 60); return m ? `${m} min ${s % 60} s` : `${s} s`; };
