import { bilinearSample } from '@/lib/noise';
import { formatDistance } from '@/lib/mapScale';

// How high the highest mountain a map can hold is, unless the planet says otherwise (World.peak_height_km): Everest
export const PEAK_KM = 8.85;
const FT = 3280.84;
export const heightValue = (km, units) => Math.round(km * (units === 'km' ? 1000 : FT));
export const heightKm = (v, units) => v / (units === 'km' ? 1000 : FT);
export const heightUnit = (units) => (units === 'km' ? 'm' : 'ft');
export const formatHeight = (km, units) => `${heightValue(km, units).toLocaleString()} ${heightUnit(units)}`;

// Going over the land from point to point (map units), up and down its slopes. All in km.
//   → { flat, over, up, down, high }  flat: as the crow flies · over: along the ground · up, down: all the climbs, and all the descents, together · high: the highest spot on the way
//   Water counts as level, at the height of the sea.
export function climbOf({ heightmap, cols, rows, seaLevel: sea }, W, H, pts, kmPerUnit, peakKm = PEAK_KM) {
  const height = (x, y) => Math.max(0, (bilinearSample(heightmap, cols, rows, (x / W) * (cols - 1), (y / H) * (rows - 1)) - sea) / (1 - sea)) * peakKm, cell = Math.min(W / (cols - 1), H / (rows - 1));
  const out = { flat: 0, over: 0, up: 0, down: 0, high: 0 }; let was = pts.length ? height(...pts[0]) : 0; out.high = was;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], far = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.min(3000, Math.ceil(far / cell))), run = (far / n) * kmPerUnit;
    for (let k = 1; k <= n; k++) { const h = height(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n), rise = h - was; out.flat += run; out.over += Math.hypot(run, rise); if (rise > 0) out.up += rise; else out.down -= rise; if (h > out.high) out.high = h; was = h; }
  }
  return out;
}
export const climbText = (c, units) => `${formatDistance(c.over, units)} · ↑ ${formatHeight(c.up, units)} · ↓ ${formatHeight(c.down, units)}`;
