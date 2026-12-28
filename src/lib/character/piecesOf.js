// What was taken off an uploaded model as gear (see gear.js) → { seen, off: [] }
export function piecesOf(asset) { try { const p = JSON.parse(asset?.pieces || '{}'); return { seen: p?.seen ? 1 : 0, off: Array.isArray(p?.off) ? p.off.filter((o) => o?.tris) : [] }; } catch { return { seen: 0, off: [] }; } }
