import { base44 } from '@/api/base44Client';
import { isLegacyJpegPaint, paintImageCanvas } from '@/lib/paintMask';

// A map's painting, ready to go in its record: a small one stays as it is, a
// larger one is stored as a file and its address kept instead, because the
// server refuses any field over 20,000 letters.
const SMALL = 12000;
const sent = new Map(); // the last few sent, so the same painting isn't sent twice

export async function storedPaint(data, name = 'map') {
  if (!data || !data.startsWith('data:') || data.length <= SMALL) return data || null;
  if (sent.has(data)) return sent.get(data);
  let blob = await (await fetch(data)).blob();
  if (isLegacyJpegPaint(data)) { const img = await createImageBitmap(blob), c = paintImageCanvas(img, data, img.width, img.height); blob = await new Promise((r) => { c.toBlob(r, 'image/png'); }); } // an old kind of save, tidied while its kind can still be told
  const { file_url } = await base44.integrations.Core.UploadFile({ file: new File([blob], `paint-${name.replace(/[^\w-]+/g, '_').slice(0, 40)}.png`, { type: blob.type }) });
  sent.set(data, file_url); if (sent.size > 6) sent.delete(sent.keys().next().value);
  return file_url;
}
