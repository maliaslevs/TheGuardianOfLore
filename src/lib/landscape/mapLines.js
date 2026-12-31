import { centroid, parsePoints } from '@/lib/territoryTexture';

const list = (s) => { try { const v = typeof s === 'string' ? JSON.parse(s || '[]') : s; return Array.isArray(v) ? v : []; } catch { return []; } };

// The roads each trade route runs along, in the route's colour: [{ points, width, color, nth }].
// nth: how many routes already run along that road, so several show side by side.
export function routeLines(routes, roads) {
  const byId = new Map(roads.map((r) => [r.id, r])), used = new Map(), out = [];
  for (const t of routes || []) for (const id of list(t.road_ids)) {
    const r = byId.get(id); if (!r || r.style === 'area') continue;
    const nth = used.get(id) || 0; used.set(id, nth + 1);
    out.push({ map_id: r.map_id, points: r.points, style: r.style, width: r.width || 1, color: t.color || '#f59e0b', nth });
  }
  return out.sort((a, b) => b.nth - a.nth); // the widest lie underneath
}

const title = (s) => s.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());

// The names of the kingdoms as map labels, looking the way they were set for this map.
export function realmLabels(territories, d) {
  return territories.flatMap((t) => {
    const pts = parsePoints(t.points); if (!t.name || pts.length < 3) return [];
    const [x, y] = centroid(pts), dark = { color: '#1f2937', halo_color: '#ffffff' }, pale = { color: '#ffffff', halo_color: '#111827' };
    const look = d.labelColor === 'light' ? pale : d.labelColor === 'border' ? { color: t.color || '#1f2937', halo_color: '#ffffff' } : dark;
    return [{ id: `realm-${t.id}`, x, y, text: d.labelCase === 'title' ? title(t.name) : t.name, text_case: d.labelCase === 'upper' ? 'upper' : '', size: 16 * (d.labelSize || 1), spacing: 0.12, font: d.labelFont || '', opacity: d.labelOpacity, halo: d.labelHalo, ...look }];
  });
}
