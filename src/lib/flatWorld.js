import * as THREE from 'three';
import { landformSprite } from './landformPicture';

// A flat (equirectangular) view of the globe scene: the same painted ocean and
// the same continent patches, unrolled so x = longitude and y = latitude.
// Longitude is negated so the map reads the same way round as the globe.

const toLatLng = (v) => {
  const r = v.length();
  return { lat: Math.asin(v.y / r) * 180 / Math.PI, lng: Math.atan2(v.z, v.x) * 180 / Math.PI };
};

function flattenPatch(src, centerLng) {
  const pos = src.getAttribute('position');
  const out = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const { lat, lng } = toLatLng(v);
    // Unwrap around the patch centre so a landmass crossing the date line stays whole
    const d = ((((lng - centerLng) % 360) + 540) % 360) - 180;
    out[i * 3] = -(centerLng + d);
    out[i * 3 + 1] = lat;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(out, 3));
  if (src.getAttribute('uv')) geo.setAttribute('uv', src.getAttribute('uv').clone());
  if (src.getAttribute('color')) geo.setAttribute('color', src.getAttribute('color').clone());
  if (src.getIndex()) geo.setIndex(src.getIndex().clone());
  geo.computeBoundingSphere();
  return geo;
}

const CLOSEST = 40; // how far in it zooms
const OFFSETS = [-360, 0, 360]; // copies either side so the map wraps east–west

// A pin marker with its label, drawn once into a sprite texture.
function makePinSprite(label, color) {
  const font = 'bold 26px ui-sans-serif, system-ui, sans-serif';
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = font;
  const w = Math.ceil(44 + (label ? probe.measureText(label).width + 12 : 0));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = 48;
  const ctx = canvas.getContext('2d');
  ctx.beginPath(); ctx.arc(22, 24, 11, 0, Math.PI * 2);
  ctx.fillStyle = color; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  if (label) {
    ctx.font = font; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(label, 40, 25);
    ctx.fillStyle = '#ffffff'; ctx.fillText(label, 40, 25);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
  const unit = 0.11; // world units per texture pixel
  return { mat, size: [w * unit, 48 * unit], center: 22 / w };
}

export function createFlatWorld(oceanTexture) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-180, 180, 90, -90, -10, 10);
  camera.position.z = 5;

  const oceanGeo = new THREE.PlaneGeometry(360, 180);
  const oceanMat = new THREE.MeshBasicMaterial({ map: oceanTexture, side: THREE.DoubleSide });
  const oceans = OFFSETS.map((ox) => {
    const m = new THREE.Mesh(oceanGeo, oceanMat);
    m.position.x = ox;
    m.renderOrder = 0;
    scene.add(m);
    return m;
  });

  // Pan and zoom: view = { zoom (1 = whole world), x, y (map point at the centre) }.
  // East–west wraps around (the map is drawn three times side by side);
  // north–south stops at the poles.
  const view = { zoom: 1, x: 0, y: 0 };
  const applyView = () => {
    const hh = (camera.top - camera.bottom) / 2 / view.zoom;
    const maxY = Math.max(0, 90 - hh);
    view.y = Math.max(-maxY, Math.min(maxY, view.y));
    view.x = ((((view.x + 180) % 360) + 360) % 360) - 180;
    camera.zoom = view.zoom;
    camera.position.x = view.x;
    camera.position.y = view.y;
    camera.updateProjectionMatrix();
    // pins keep their size on screen
    pinEntries.forEach((pe) => pe.sprites.forEach((sp) => {
      const b = sp.userData.base;
      if (b) sp.scale.set(b[0] / view.zoom, b[1] / view.zoom, 1);
    }));
  };
  const setView = (patch) => {
    Object.assign(view, patch);
    view.zoom = Math.max(1, Math.min(CLOSEST, view.zoom));
    applyView();
  };
  // Zoom by `factor` keeping the map point under (ndcX, ndcY) (-1..1) fixed.
  const zoomAt = (factor, ndcX = 0, ndcY = 0) => {
    const hw = (camera.right - camera.left) / 2, hh = (camera.top - camera.bottom) / 2;
    const wx = view.x + (ndcX * hw) / view.zoom, wy = view.y + (ndcY * hh) / view.zoom;
    const z = Math.max(1, Math.min(CLOSEST, view.zoom * factor));
    setView({ zoom: z, x: wx - (ndcX * hw) / z, y: wy - (ndcY * hh) / z });
  };
  // Map units per screen pixel (for dragging).
  const unitsPerPixel = (pxWidth) => (camera.right - camera.left) / view.zoom / Math.max(1, pxWidth);

  const fit = (w, h) => {
    const a = w / h;
    const hw = a >= 2 ? 90 * a : 180;
    const hh = a >= 2 ? 90 : 180 / a;
    Object.assign(camera, { left: -hw, right: hw, top: hh, bottom: -hh });
    applyView();
  };

  const entries = new Map();
  const drop = (cd, fe) => {
    fe.meshes.forEach((m) => scene.remove(m));
    fe.geo.dispose();
    entries.delete(cd);
  };

  // Mirror the globe's continent meshes; re-flatten only when a patch's geometry changes.
  const sync = (continentData) => {
    const live = new Set();
    continentData.forEach((cd) => {
      if (!cd.loaded) return;
      live.add(cd);
      let fe = entries.get(cd);
      if (!fe || fe.src !== cd.mesh.geometry) {
        if (fe) drop(cd, fe);
        const geo = flattenPatch(cd.mesh.geometry, cd.continent.globe_lng || 0);
        const meshes = OFFSETS.map((ox) => {
          const m = new THREE.Mesh(geo, cd.mesh.material);
          m.position.x = ox;
          m.userData.cd = cd;
          scene.add(m);
          return m;
        });
        fe = { src: cd.mesh.geometry, geo, meshes };
        entries.set(cd, fe);
      }
      fe.meshes.forEach((m) => {
        m.material = cd.mesh.material;
        m.renderOrder = cd.mesh.renderOrder;
        m.visible = cd.mesh.visible;
      });
    });
    entries.forEach((fe, cd) => { if (!live.has(cd)) drop(cd, fe); });
  };

  const continentMeshes = () => [...entries.values()].flatMap((fe) => fe.meshes);

  // Pins: [{ id, lat, lng, label, color, picture }]. Textures are kept while they stay the same.
  // picture: { type, state, themeId, name, size } for a landform, drawn as it is on its own map; scale: how large; hidden: no room for it now
  const pinEntries = new Map();
  const dropPin = (id, pe) => {
    pe.sprites.forEach((s) => scene.remove(s));
    pe.mat.map.dispose(); pe.mat.dispose();
    pinEntries.delete(id);
  };
  const setPins = (items) => {
    const live = new Set();
    items.forEach((p) => {
      live.add(p.id);
      const key = p.picture ? JSON.stringify(p.picture) : `${p.label}|${p.color}`;
      let pe = pinEntries.get(p.id);
      if (!pe || pe.key !== key) {
        if (pe) dropPin(p.id, pe);
        const pic = p.picture && landformSprite(p.picture), { mat, size, center } = pic ? { mat: pic.mat, size: pic.size.map((v) => v * 0.22), center: pic.center } : makePinSprite(p.label, p.color);
        const sprites = OFFSETS.map(() => {
          const s = new THREE.Sprite(mat);
          s.userData.base = size;
          s.scale.set(size[0] / view.zoom, size[1] / view.zoom, 1);
          if (pic) s.center.set(...center); else s.center.set(center, 0.5);
          s.renderOrder = pic ? 99990 : 100000;
          scene.add(s);
          return s;
        });
        pe = { key, mat, sprites };
        pinEntries.set(p.id, pe);
      }
      pe.sprites.forEach((s, i) => { s.position.set(-p.lng + OFFSETS[i], p.lat, 1); s.visible = !p.hidden; if (p.picture) { const k = (p.scale || 1) / view.zoom; s.scale.set(s.userData.base[0] * k, s.userData.base[1] * k, 1); } });
    });
    pinEntries.forEach((pe, id) => { if (!live.has(id)) dropPin(id, pe); });
  };

  // Text labels: the globe's label canvas laid over the flat map.
  let labelMat = null;
  const setLabelTexture = (tex) => {
    if (labelMat) return;
    labelMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    OFFSETS.forEach((ox) => {
      const m = new THREE.Mesh(oceanGeo, labelMat);
      m.position.set(ox, 0, 0.5);
      m.renderOrder = 99998;
      scene.add(m);
    });
  };

  const dispose = () => {
    labelMat?.dispose();
    entries.forEach((fe, cd) => drop(cd, fe));
    pinEntries.forEach((pe, id) => dropPin(id, pe));
    oceanGeo.dispose();
    oceanMat.dispose();
  };

  return { scene, camera, fit, sync, setPins, setLabelTexture, oceans, continentMeshes, dispose, view, setView, zoomAt, unitsPerPixel };
}