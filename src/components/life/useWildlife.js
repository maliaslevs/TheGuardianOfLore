import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { base44 } from '@/api/base44Client';
import { fetchAll } from '@/lib/fetchAll';
import { createWildlife } from '@/lib/landscape/wildlife';
import { followWaters } from '@/lib/sea/ours';
import { wildFrom } from '@/lib/sea/cards';
import { fleesAt } from '@/lib/creature/wild';

// The planet's own creatures on the land of the 3D map: they live around the spot being looked at (see lib/landscape/wildlife.js).
//   core: the map's own workings (see Map3D) · worldId · shown: whether they are to be seen · tag: the element the name of a chosen one is written in
//   → { kinds: all that roam here, chosen: { kind, together } or null, close(), find(id): the view goes to the nearest herd of that kind and one of them is chosen, so its name shows where they are, under trees too → whether there is one,
//       approach(): the view stands a little way from the chosen one, ready for walking }
export default function useWildlife({ core, ready, worldId, shown, tag }) {
  const [kinds, setKinds] = useState([]), [chosen, setChosen] = useState(null), now = useRef({}); now.current = { kinds, shown }; const assets = useRef(new Map());
  useEffect(() => followWaters(worldId, (_sea, _kinds, cards) => {
    const l = wildFrom(cards), missing = l.some((k) => k.asset && !assets.current.has(k.asset)); if (!l.length) { setKinds((k) => (k.length ? [] : k)); return; }
    (missing ? fetchAll(base44.entities.CharacterAsset, null, '-created_date') : Promise.resolve(null)).then((all) => { if (all) assets.current = new Map(all.map((a) => [a.id, a])); setKinds(l.filter((k) => k.beast || assets.current.has(k.asset))); }).catch((err) => console.warn('The creatures that roam this planet did not load', err));
  }), [worldId]);
  useEffect(() => {
    const s = core.current; if (!ready || !s?.built) return undefined; const { near, layers } = s.built, wild = createWildlife({ near, layer: layers.places.parent, assetOf: (id) => assets.current.get(id) || null }), v = new THREE.Vector3(); let named = null, sought = null;
    wild.set(now.current.kinds); wild.group.visible = now.current.shown;
    const name = () => { const el = tag.current, q = wild.chosen; if (named && !q) setChosen(null); named = q; if (!el) return; if (!q || !q.seen || !wild.group.visible) { el.style.display = 'none'; return; } const c = s.renderer.domElement; wild.head(q, v).project(s.camera); el.style.display = v.z < 1 ? '' : 'none'; el.style.transform = `translate(-50%, -130%) translate(${((v.x + 1) / 2) * c.clientWidth}px, ${((1 - v.y) / 2) * c.clientHeight}px)`; el.textContent = q.kind.name; };
    s.wild = {
      frame(t) {
        if (!now.current.shown || !wild.kinds.length) return false; const p = s.walk ? s.walk.me : s.controls.target, off = s.walk ? 0 : s.camera.position.distanceTo(p) / near.metre, on = wild.frame(t, { x: p.x, z: p.z, off, walks: !!s.walk }, s.camera, s.still());
        if (sought && !s.trip) { const q = wild.all().filter((c) => c.herd.id === sought.herd.id && c.seen).sort((a, b) => a.far - b.far)[0]; if (q) { wild.choose(q); setChosen({ kind: q.kind, together: q.herd.n }); } if (q || t > (sought.till ||= t + 8000)) sought = null; }
        name(); return on;
      },
      // a click → whether it was for one of them
      click(e) {
        if (!now.current.shown || !wild.count) return false; const el = s.renderer.domElement, hit = wild.pick(s.rayAt(e), (2 * Math.tan((s.camera.fov * Math.PI) / 360)) / el.clientHeight); if (!hit) { if (wild.chosen) { wild.choose(null); setChosen(null); s.wake(); } return false; } const wall = s.hit(e) && s.lastHit; if (wall && s.camera.position.distanceTo(wall) < hit.d * 0.96) return false;
        wild.choose(hit.q); setChosen({ kind: hit.q.kind, together: hit.q.herd.n }); s.wake(); return true;
      }, seek(herd) { sought = { herd }; wild.seek(herd); }, wild,
    };
    s.dirty = 4; return () => { s.wild = null; wild.dispose(); setChosen(null); s.dirty = 4; };
  }, [ready, core, tag]);
  useEffect(() => { const s = core.current; if (!s?.wild) return; s.wild.wild.set(kinds); s.wild.wild.group.visible = shown; if (!shown) { s.wild.wild.choose(null); setChosen(null); if (tag.current) tag.current.style.display = 'none'; } s.wake?.(); }, [kinds, shown, ready, core, tag]);
  const close = useCallback(() => { core.current?.wild?.wild.choose(null); setChosen(null); core.current?.wake?.(); }, [core]);
  const find = useCallback((id) => {
    const s = core.current, near = s?.built?.near, W = s?.wild?.wild; if (!W || s.walk) return false; const t = s.controls.target, got = W.find(id, t.x, t.z); if (!got) return false; const away = Math.max(near.closest, (got.herd.kind.long * 9 + 6) * near.metre), y = near.heightHere(got.x, got.z) * near.flatAt(away), from = s.camera.position.clone().sub(t).setY(0); if (from.lengthSq() < 1e-12) from.set(0, 0, 1); from.normalize();
    W.choose(null); setChosen(null); s.wild.seek(got.herd);
    s.go(new THREE.Vector3(got.x + from.x * away, y + away * 0.42, got.z + from.z * away), new THREE.Vector3(got.x, y, got.z)); return true;
  }, [core]);
  const approach = useCallback(() => {
    const s = core.current, near = s?.built?.near, q = s?.wild?.wild.chosen; if (!q) return false; const m = near.metre, x = q.walker.x * m, z = q.walker.z * m, off = Math.max(10 + q.kind.long * 3, fleesAt(q.kind) * 1.25 + 2) * m, a0 = Math.atan2(s.camera.position.x - x, s.camera.position.z - z);
    for (let i = 0; i < 12; i++) { const a = a0 + Math.ceil(i / 2) * (i % 2 ? 0.52 : -0.52), px = x + Math.sin(a) * off, pz = z + Math.cos(a) * off, h = near.heightHere(px, pz); if (near.waterAt(px, pz) > h) continue; const y = h * near.flat; s.trip = null; s.controls.target.set(px, y, pz); s.camera.position.set(px + Math.sin(a) * off * 2, y + off, pz + Math.cos(a) * off * 2); return true; } return false;
  }, [core]);
  return { kinds, chosen, close, find, approach };
}
