import * as THREE from 'three';

// A person's own picture on a banner: it.src the picture, it.bf: 'whole' to show all of it in the middle of the cloth
// (otherwise it covers the cloth and what does not fit is cut off).
export const isBanner = (it) => !!it && (it.k === 'banner' || ((it.k === 'plan' || it.k === 'room') && it.q === 'banner'));

// fit 'middle' is for a flag, which has no point at its foot.
// the picture as it lies on a cloth `ar` times as wide as it is high; back: the colour behind it, if what is there should not show
export function clothOf(img, ar, fit, back = null) {
  const c = document.createElement('canvas'), H = ar < 1 ? 1024 : Math.round(1024 / ar), W = Math.round(H * ar), x = c.getContext('2d'); c.width = W; c.height = H; if (back) { x.fillStyle = back; x.fillRect(0, 0, W, H); }
  const mid = fit === 'middle', whole = fit === 'whole' || mid, k = whole ? Math.min((W * 0.86) / img.width, (H * (mid ? 0.84 : 0.7)) / img.height) : Math.max(W / img.width, H / img.height), w = img.width * k, h = img.height * k; x.drawImage(img, (W - w) / 2, whole && !mid ? H * 0.43 - h / 2 : (H - h) / 2, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export const printPaint = () => new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.95, transparent: true, visible: false });
export const shapeOf = (geo) => { geo.boundingBox || geo.computeBoundingBox(); const s = geo.boundingBox.getSize(new THREE.Vector3()); return s.x / Math.max(0.01, s.y); };
export const wear = (mat, tex) => { mat.map = tex; mat.visible = true; mat.needsUpdate = true; };
// where the woven picture is on a hanging lent by another room: { geo, matrix (in the hanging) }
export function sheetIn(group) {
  let best = null, most = 0; group.updateMatrixWorld(true); const back = group.matrixWorld.clone().invert();
  group.traverse((m) => { const g = m.geometry; if (!m.isMesh || g.type !== 'PlaneGeometry' || !m.material?.map) return; g.boundingBox || g.computeBoundingBox(); const s = g.boundingBox.getSize(new THREE.Vector3()), a = s.x * s.y; if (a > most) { most = a; best = { geo: g, matrix: back.clone().multiply(m.matrixWorld) }; } }); return best;
}
