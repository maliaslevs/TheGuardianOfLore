import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { toast } from '@/components/ui/use-toast';
import { aboardOf, boatLabel, wayIn } from '@/lib/boats';
import { besideIt, craftOf, meetsHull } from '@/lib/landscape/craft';

// Boats on the 3D map that can be gone aboard: which one is under the pointer or near somebody walking, and the way into it.
//   core: the map's own workings (see Map3D) · tag: the element that names the boat under the pointer · busy(): something else is being done with the pointer
//   pinOf(id) → the pin a boat stands on · houses: see usePlaceBorders · onEnter(map id, door)
const SEEN = 16; // how long a boat must look, in pixels, to be chosen by itself
export default function useBoarding({ core, ready, tag, busy, pinOf, maps, houses, onEnter, onOpenMap }) {
  const [boat, setBoat] = useState(null), now = useRef({}); Object.assign(now.current, { busy, maps });
  useEffect(() => {
    const s = core.current; if (!ready || !s?.built) return undefined; const caster = new THREE.Raycaster();
    const all = (more) => { const { near } = s.built, sail = s.folk?.folk?.boats?.() || []; return [...sail, ...[...near.buildings.all.values()].flatMap((b) => craftOf(b, near, more))]; };
    const seen = (q) => q.whole || (q.len * q.k) / (s.camera.position.distanceTo(new THREE.Vector3(q.x, q.y, q.z)) * 2 * Math.tan((s.camera.fov * Math.PI) / 360)) * s.renderer.domElement.clientHeight > SEEN;
    const hull = (r, list) => list.reduce((best, q) => { const t = meetsHull(q, r); return t !== null && (!best || t < best.t) ? { q, t } : best; }, null), shown = () => s.built?.layers.places.visible;
    s.boats = {
      all, find: (id, key) => { const l = all({ all: true }).filter((q) => q.b.id === id && q.key === key); return l[0] || null; },
      // the one that this floorplan is inside of
      holding: (mapId) => all({ all: true }).find((q) => q.b.look.aboard?.[q.key] === mapId) || null,
      under: (e) => (shown() ? hull(s.rayAt(e), all().filter(seen))?.q || null : null),
      // …and really in sight there: nothing stands before it
      hit(e) {
        if (!shown()) return null; const list = all().filter(seen); if (!list.length) return null; const r = s.rayAt(e), best = hull(r, list), id = s.hit(e), p = id && s.lastHit?.clone(), far = p ? p.distanceTo(r.origin) : Infinity;
        caster.ray.copy(r); caster.near = 0; caster.far = Infinity; for (const q of list) if (q.set) { const h = caster.intersectObject(q.set, true)[0]; if (h && h.distance < far) return q; }
        const on = p && list.find((q) => !q.set && (q.b.id === id || q.b.id.startsWith(`${id}/`)) && p.y > q.y - 0.6 * q.k && besideIt(q, p.x, p.z) < 0.1 * q.k); if (on) return on; if (!best) return null; // (its sails and masts too)
        const g = s.ground(e), { q, t } = best; return far < t - 0.4 * q.k || (g && g.distance < t - 0.6 * q.k) ? null : q;
      },
      // the nearest within reach of somebody who stands at x, z and looks that way
      near(x, z, reach, yaw) {
        let best = null; const { near } = s.built; for (const b of near.buildings.all.values()) if (Math.hypot(b.x - x, b.z - z) < b.model.extent * b.s + reach * 4) for (const q of craftOf(b, near)) take(q); (s.folk?.folk?.boats?.() || []).forEach(take); return best?.q || null;
        function take(q) { const d = besideIt(q, x, z); if (d > reach || (best && best.d <= d)) return; const [u, v] = q.to(x, z), [tx, tz] = q.out(Math.max(-q.len / 2, Math.min(q.len / 2, u)) * 0.96, Math.max(-q.beam / 2, Math.min(q.beam / 2, v)) * 0.6), l = Math.hypot(tx - x, tz - z); if (l > 0.2 * q.k && (-Math.sin(yaw) * (tx - x) - Math.cos(yaw) * (tz - z)) / l < 0.45) return; best = { q, d }; }
      },
    };
    // the one under the pointer says what it is
    const el = s.renderer.domElement; let last = 0, on = false; const hide = () => { if (!on) return; on = false; el.style.cursor = ''; if (tag.current) tag.current.style.display = 'none'; };
    const move = (e) => {
      if (e.pointerType === 'touch') return; if (s.walk || e.buttons || !s.built || now.current.busy()) { hide(); return; } const t = performance.now(); if (t - last < 50) return; last = t; const q = s.boats.under(e) && s.boats.hit(e), n = tag.current; if (!q) { hide(); return; } if (!n) return;
      const box = el.getBoundingClientRect(); on = true; el.style.cursor = 'pointer'; n.style.display = ''; n.textContent = `${q.whole || boatLabel(q.kind)} · click to go aboard`; n.style.transform = `translate(-50%, -170%) translate(${e.clientX - box.left}px, ${e.clientY - box.top}px)`;
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerleave', hide); el.addEventListener('pointerdown', hide);
    return () => { hide(); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', hide); el.removeEventListener('pointerdown', hide); s.boats = null; };
  }, [ready, core, tag]);

  const pin = boat && pinOf(boat.id), insideAt = (id, key) => { const p = pinOf(id), to = p && aboardOf(p.building_look, key); return (to && maps.find((m) => m.id === to)) || null; };
  const into = (map, door) => { const way = wayIn(map); if (!way) { toast({ title: `There is no room in ${map.name} yet`, description: 'Draw walls that close a loop, and they become one.' }); onOpenMap?.(map.id); return true; } return onEnter(map.id, { ...way, ...door }) !== false; };
  return {
    boat, pin, inside: boat && insideAt(boat.id, boat.key), insideAt, into, close: () => setBoat(null),
    show: (q) => setBoat({ id: q.b.id, key: q.key, kind: q.kind, whole: q.whole || '' }),
    // straight in where it has an inside, else the card to choose one → whether one is on the way in
    board(q) { const m = insideAt(q.b.id, q.key); if (m) return into(m, { pin: q.b.id, boat: q.key }); setBoat({ id: q.b.id, key: q.key, kind: q.kind, whole: q.whole || '' }); return false; },
    // choice: see Aboard · of: { id, key, kind, whole }, p: its pin, with the look it has now
    async go(choice, of, p) {
      const here = { pin: of.id, boat: of.key }; if (choice.inside) { const m = insideAt(of.id, of.key); return m && into(m, here); } if (!houses || !p) return false;
      if (choice.own) { const made = await houses.toPlan(p, undefined, false); return made && into(made, { pin: of.id }); }
      const m = await houses.inside(p, of.key, choice, maps, of.whole || boatLabel(of.kind)); return m && into(m, here);
    },
  };
}
