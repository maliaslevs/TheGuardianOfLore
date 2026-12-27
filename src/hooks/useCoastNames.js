import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from '@/components/ui/use-toast';
import { alreadyNamed, coastLabel, coastName, findCoastShapes } from '@/lib/coastShapes';
import { loadMapTerrain } from '@/lib/loadMapTerrain';

// Suggesting names for the shapes of a map's coast (see coastShapes). Nothing is kept until they are added as labels.
//   landRef.current(): the land as it is being edited → { terrain, seaLevel }, or nothing while it isn't open
//   places: [{ name, x, y }] what a shape close by may be called after · labels: a useMapLabels · style: how new labels look
export default function useCoastNames({ map, landRef, places, labels, style }) {
  const [list, setList] = useState(null), [busy, setBusy] = useState(false), [focus, setFocus] = useState(null), [last, setLast] = useState(null);
  const id = map?.id, now = useRef(id), again = useRef(false); now.current = id; const W = map?.width || 800, H = map?.height || 600;
  useEffect(() => { setList(null); setFocus(null); setLast(null); }, [id]);

  const near = (s) => places.filter((p) => p.name && Math.hypot(p.x - s.x, p.y - s.y) < Math.max(W * 0.12, s.size * 0.7)).map((p) => p.name);
  const usedBy = (more) => new Set([...labels.labels.map((l) => l.text || ''), ...more.map((s) => s.name)].map((t) => t.toLowerCase()));
  const name = (shapes, was = []) => { const used = usedBy(was); return shapes.map((s) => { const n = coastName(s.kind, { near: near(s), used }); used.add(n.toLowerCase()); return { ...s, name: n, own: false }; }); };

  const find = async () => {
    if (!map || busy) return; setBusy(true);
    try {
      const land = landRef.current?.() || await loadMapTerrain(map).then((t) => ({ terrain: t, seaLevel: t.seaLevel })); await new Promise((r) => setTimeout(r, 30));
      if (now.current !== id) return; const all = findCoastShapes({ ...land, W, H }), fresh = all.filter((s) => !alreadyNamed(s, labels.eraLabels));
      if (!fresh.length) { toast(all.length ? { title: 'The coast is named already', description: 'Every bay, cape and strait found here has a label.' } : { title: 'Nothing to name yet', description: 'This coast has no clear bays, capes, straits or island groups. Shape some in Sculpt and try again.' }); return; }
      again.current = false; setList(name(fresh).map((s) => ({ ...s, on: true })));
    } catch (err) { console.error(err); toast({ title: 'Could not read the coast', description: 'Please try again.', variant: 'destructive' }); } finally { setBusy(false); }
  };
  const dice = (one) => setList((l) => { const turn = l.filter((s) => (one ? s.id === one : !s.own)), fresh = new Map(name(turn, l).map((s) => [s.id, s])); return l.map((s) => fresh.get(s.id) || s); });
  const add = async () => {
    const chosen = (list || []).filter((s) => s.on && s.name.trim()); if (!chosen.length || busy) return; setBusy(true); const made = again.current ? [...(last || [])] : [], gone = new Set(), left = new Set(); // (added in two goes after a hiccup, they are still taken off together)
    for (const s of chosen) { try { const rec = await labels.addLabel({ ...style, ...coastLabel(s, s.name.trim(), { W }), founded_era_id: '' }); made.push(rec.id); gone.add(s.id); } catch (err) { console.error(err); left.add(s.id); } } // (a coast is the same in every era)
    setBusy(false); if (now.current !== id) return; setLast(made.length ? made : null); setFocus(null); again.current = left.size > 0; setList(left.size ? list.filter((s) => !gone.has(s.id)) : null);
    if (left.size) toast({ title: 'Some names were not saved', description: `${left.size} could not be saved. They are still in the list: press Add again.`, variant: 'destructive' }); else toast({ title: `${gone.size} coast name${gone.size === 1 ? '' : 's'} added`, description: 'Click one on the map to change it, like any other label.' });
  };
  const undo = async () => { const ids = last || []; setBusy(true); const kept = []; for (const l of ids) { try { await labels.deleteLabel(l); } catch (err) { console.error(err); kept.push(l); } } setBusy(false); setLast(kept.length ? kept : null); };

  const previews = useMemo(() => (list || []).filter((s) => s.on || s.id === focus).map((s) => ({ ...style, ...coastLabel(s, s.name || '…', { W }), id: s.id, focus: s.id === focus })), [list, focus, W, style?.color]);
  return { list, busy, focus, setFocus, find, change: setList, dice, add, close: () => { setList(null); setFocus(null); }, undo: last?.some((l) => labels.labels.some((q) => q.id === l)) ? undo : null, previews };
}
