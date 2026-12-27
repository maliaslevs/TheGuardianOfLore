import { BEACH_KM, beachDot, fieldAt, seaShore, shoreField } from '@/lib/beach';
import { themePaintPixel } from '@/lib/mapThemes';

const known = new WeakMap();
const shoreFor = (t, sea) => { const hit = known.get(t.heightmap); if (hit?.sea === sea) return hit.field; const field = seaShore(t.heightmap, t.cols, t.rows, sea); known.set(t.heightmap, { sea, field }); return field; };

// The beaches on the flat map, over its colours and painted biomes.
//   rect: the part of the map shown, in map units · detail: the heights a close-up was drawn from (see renderDetail)
export function drawBeach(ctx, t, { beach, kmPerUnit, rect, W, H, pxW, pxH, seaLevel, theme, detail = null }) {
  if (!beach || !(kmPerUnit > 0)) return;
  const field = shoreFor(t, seaLevel), { cols, rows } = t, wide = BEACH_KM / ((W * kmPerUnit) / (cols - 1)), kx = (cols - 1) / W, ky = (rows - 1) / H, ux = (rect.x1 - rect.x0) / pxW, uy = (rect.y1 - rect.y0) / pxH, grain = ux * kx, reach = Math.max(wide, grain * 1.5) * 1.3;
  // close up, measured from the finer shoreline drawn there (in dots of `st` pixels), and from the land's own grid for what lies off the screen
  const st = detail ? Math.max(1, Math.ceil(Math.sqrt((pxW * pxH) / 5e5))) : 1, fw = Math.floor((pxW - 1) / st) + 1, fh = Math.floor((pxH - 1) / st) + 1;
  const fine = detail && fw > 2 && fh > 2 ? shoreField(fw, fh, (q) => detail.heights[(((q / fw) | 0) * st + 1) * detail.w + (q % fw) * st + 1] - seaLevel, (x, y) => fieldAt(field, (rect.x0 + x * st * ux) * kx, (rect.y0 + y * st * uy) * ky) < 1.6) : null;
  const img = new ImageData(pxW, pxH), o = img.data; let any = false;
  for (let j = 0; j < pxH; j++) for (let i = 0; i < pxW; i++) {
    const mx = rect.x0 + i * ux, my = rect.y0 + j * uy, far = fieldAt(field, mx * kx, my * ky); if (far > reach + 2 || far < -2) continue; let d = far, cover = 1;
    if (fine) {
      const h = detail.heights[(j + 1) * detail.w + i + 1] - seaLevel; if (h <= 0) continue; const x = i / st, y = j / st, near = fieldAt(fine, x, y), in1 = Math.min(x, y, fw - 1 - x, fh - 1 - y); d = Math.max(0, near) * st * grain; if (near > in1) d = Math.min(d, Math.max(0, far)); cover = Math.min(1, d / grain + 0.35);
    } else { cover = Math.max(0, Math.min(1, 0.5 + d / grain)); if (!cover) continue; }
    const c = beachDot(beach, d, wide, grain, mx, my); if (!c) continue; let [r, g, b, a] = c; a *= 255 * cover; if (theme && theme.paint !== 'normal') [r, g, b, a] = themePaintPixel(theme, r, g, b, a);
    const q = (j * pxW + i) * 4; o[q] = r; o[q + 1] = g; o[q + 2] = b; o[q + 3] = a; any = true;
  }
  if (!any) return; const c = document.createElement('canvas'); c.width = pxW; c.height = pxH; c.getContext('2d').putImageData(img, 0, 0); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(c, 0, 0); ctx.restore();
}
