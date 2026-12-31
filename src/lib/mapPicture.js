// A whole map as one picture, as large as asked for: the ground is drawn afresh at that size by the map itself, and
// everything lying on it (roads, borders, names, pins) is laid over it from the page, where it is all lines and letters
// and so stays sharp at any size.
import { safeName, triggerDownload } from '@/lib/worldExport';

export const PICTURE_SIZES = [['screen', 'For the screen', 2400], ['print', 'For print', 4800], ['large', 'Very large', 8000]]; // dots along the longer side
const AREA = 100e6, SIDE = 16000; // more than this no browser draws in one piece
// How many dots to a map unit for a map of W by H
export const pictureScale = (W, H, dots) => Math.min(dots / Math.max(W, H), Math.sqrt(AREA / (W * H)), SIDE / Math.max(W, H));
export const sheetFor = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
export const breathe = () => new Promise((r) => { setTimeout(r, 0); });
const NS = 'http://www.w3.org/1999/xhtml';

const dataUrl = async (url) => { const res = await fetch(url); if (!res.ok) throw new Error(url); const b = await res.blob(); return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); }); };
// The app's own rules, and the addresses of sheets from elsewhere (they hold the fonts)
function sheets() {
  let css = ''; const away = new Set();
  for (const s of document.styleSheets) { let rules = null; try { rules = s.cssRules; } catch { /* from another place */ } if (!rules) { if (s.href) away.add(s.href); continue; } if (s.href && new URL(s.href).origin !== location.origin) { away.add(s.href); continue; } for (const r of rules) { if (r.type === CSSRule.IMPORT_RULE) away.add(new URL(r.href, s.href || location.href).href); else css += `${r.cssText}\n`; } }
  return { css, away };
}
// The fonts in use, packed into the picture: an outside file would not be loaded for it
async function fontsFor(names, letters, away, own) {
  const used = (block) => { const n = /font-family:\s*["']?([^;"']+)/i.exec(block)?.[1]?.trim().toLowerCase(); if (!n || !names.has(n)) return false; const range = /unicode-range:\s*([^;}]+)/i.exec(block)?.[1]; if (!range) return true; return range.split(',').some((part) => { const m = /U\+([0-9a-f?]+)(?:-([0-9a-f]+))?/i.exec(part); if (!m) return false; const lo = parseInt(m[1].replace(/\?/g, '0'), 16), hi = parseInt(m[2] || m[1].replace(/\?/g, 'f'), 16); return letters.some((c) => c >= lo && c <= hi); }); };
  const texts = await Promise.all([...away].map((u) => fetch(u).then((r) => (r.ok ? r.text() : '')).then((t) => t.replace(/url\(\s*["']?([^"')]+)["']?\s*\)/g, (_, v) => `url(${new URL(v, u).href})`)).catch(() => ''))), out = [];
  for (const block of [...texts, own].join('\n').match(/@font-face\s*\{[^}]*\}/g) || []) { if (!used(block)) continue; const url = /url\(\s*["']?([^"')]+)["']?\s*\)/.exec(block)?.[1]; if (!url) continue; try { out.push(block.replace(/src:[^;}]+/, `src: url(${url.startsWith('data:') ? url : await dataUrl(new URL(url, location.href).href)})`)); } catch { /* the next best font, then */ } }
  return out.join('\n');
}
// Lays what is on the page in `el` (W by H units large) over the picture. Canvases marked data-ground are the ground itself, and data-off is left out.
export async function layOver(ctx, el, W, H, k) {
  const copy = el.cloneNode(true), mine = [...el.querySelectorAll('canvas')], theirs = [...copy.querySelectorAll('canvas')];
  theirs.forEach((c, i) => { if (c.dataset.ground !== undefined || !mine[i].width || !mine[i].height) { c.remove(); return; } try { const img = document.createElementNS(NS, 'img'); img.setAttribute('src', mine[i].toDataURL()); img.setAttribute('style', c.getAttribute('style') || ''); img.setAttribute('class', c.getAttribute('class') || ''); c.replaceWith(img); } catch { c.remove(); } });
  copy.querySelectorAll('[data-off], button, input, select, script, iframe').forEach((n) => n.remove());
  copy.querySelectorAll('[class*="animate-"]').forEach((n) => { n.style.animation = 'none'; });
  await Promise.all([...copy.querySelectorAll('img, image')].map(async (n) => { const at = n.localName === 'image' ? (n.hasAttribute('href') ? 'href' : 'xlink:href') : 'src', url = n.getAttribute(at); n.removeAttribute('loading'); if (!url || url.startsWith('data:')) return; try { n.setAttribute(at, await dataUrl(new URL(url, location.href).href)); } catch { n.remove(); } }));
  const names = new Set(), letters = new Set(); for (const n of [el, ...el.querySelectorAll('*')]) { if (![...n.childNodes].some((t) => t.nodeType === 3 && t.data.trim())) continue; for (const f of getComputedStyle(n).fontFamily.split(',')) names.add(f.trim().replace(/^["']|["']$/g, '').toLowerCase()); for (const c of n.textContent) letters.add(c.codePointAt(0)); }
  const { css, away } = sheets(), fonts = await fontsFor(names, [...letters], away, css), root = document.documentElement, near = getComputedStyle(el.parentElement || el);
  Object.assign(copy.style, { transform: 'none', left: '0', top: '0', margin: '0', position: 'relative', width: `${W}px`, height: `${H}px` });
  const doc = document.implementation.createDocument('http://www.w3.org/2000/svg', 'svg'), svg = doc.documentElement;
  for (const [a, v] of Object.entries({ width: W * k, height: H * k, viewBox: `0 0 ${W} ${H}`, class: root.getAttribute('class') || '', style: root.getAttribute('style') || '' })) svg.setAttribute(a, v);
  for (const a of root.attributes) if (a.name.startsWith('data-')) svg.setAttribute(a.name, a.value);
  const style = doc.createElementNS('http://www.w3.org/2000/svg', 'style'); style.textContent = `${css.replace(/@font-face\s*\{[^}]*\}/g, '')}\n${fonts}\n*, *::before, *::after { animation: none !important; transition: none !important; }`; svg.append(style);
  const box = doc.createElementNS('http://www.w3.org/2000/svg', 'foreignObject'); for (const [a, v] of Object.entries({ x: 0, y: 0, width: W, height: H })) box.setAttribute(a, v);
  const wrap = doc.createElementNS(NS, 'div'); wrap.setAttribute('style', `width:${W}px;height:${H}px;overflow:hidden;font:${near.font.replace(/"/g, "'")};color:${near.color};line-height:${near.lineHeight}`); wrap.append(doc.importNode(copy, true)); box.append(wrap); svg.append(box);
  const text = new XMLSerializer().serializeToString(svg).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''); // eslint-disable-line no-control-regex
  const img = new Image(); img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`; await img.decode(); await new Promise((r) => { setTimeout(r, fonts ? 250 : 30); }); // (letters get their font a moment later)
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(img, 0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore();
}
// Several floors under one another, each with its name
export function stack(list, paper = '#ffffff') {
  if (list.length === 1) return list[0].canvas; const gap = Math.max(...list.map((q) => q.canvas.width)) * 0.045, W = Math.max(...list.map((q) => q.canvas.width)), H = list.reduce((n, q) => n + q.canvas.height + gap, 0), f = Math.min(1, SIDE / Math.max(W, H), Math.sqrt(AREA / (W * H))), out = sheetFor(W * f, H * f), x = out.getContext('2d');
  x.fillStyle = paper; x.fillRect(0, 0, out.width, out.height); x.scale(f, f); x.fillStyle = '#1f2937'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `600 ${gap * 0.5}px Georgia, serif`; let y = 0;
  for (const q of list) { x.fillText(q.name, W / 2, y + gap / 2); y += gap; x.drawImage(q.canvas, (W - q.canvas.width) / 2, y); y += q.canvas.height; } return out;
}
export async function savePicture(canvas, name, format = 'png') {
  let c = canvas; if (format === 'jpeg') { c = sheetFor(canvas.width, canvas.height); const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(canvas, 0, 0); } // (a JPEG has no see-through parts)
  const blob = await new Promise((r) => { c.toBlob(r, `image/${format}`, 0.93); }); if (!blob) throw new Error('This picture is too large for your browser. Choose a smaller size.');
  triggerDownload(blob, `${safeName(name)}.${format === 'jpeg' ? 'jpg' : 'png'}`); return blob;
}
