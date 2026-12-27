import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Loader2, PersonStanding } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import Catalogue from '@/components/map/Catalogue';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import useCharacterAssets, { onHand } from '@/hooks/useCharacterAssets';
import useModelPictures from '@/hooks/useModelPictures';
import useModelShelf from '@/hooks/useModelShelf';
import usePicks from '@/hooks/usePicks';
import { APP_SECTIONS, CHARACTER_SECTIONS } from '@/lib/models/list';
import { modelId, personId, shelve } from '@/lib/models/shelf';

// Who or what to put in a 3D scene on a board: the universe's characters, uploaded models, and everything else in the
// Multiversal Library's 3D Models (what was archived there is left out).
//   onPick(item, the lore card of a character)
const NONE = [];
export default function FigurePicker({ universeId, worldId, onPick, onClose }) {
  const [people, setPeople] = useState(null), [bare, setBare] = useState(0), [assets, , ready] = useCharacterAssets(), { shelf } = useModelShelf(), picks = usePicks('figures'), [show, setShow] = useState(NONE);
  useEffect(() => {
    let live = true; (async () => {
      const worlds = universeId ? await base44.entities.World.filter({ universe_id: universeId }, 'name') : [], ids = worlds.map((w) => w.id), only = { category: 'character' };
      const lists = await Promise.all([ids.length ? base44.entities.LoreEntry.filter({ ...only, world_id: { $in: ids } }, 'title', 5000) : [], universeId ? base44.entities.LoreEntry.filter({ ...only, universe_id: universeId }, 'title', 5000) : base44.entities.LoreEntry.filter({ ...only, world_id: worldId }, 'title', 5000)]);
      const all = [...new Map(lists.flat().map((e) => [e.id, e])).values()], ready3 = all.filter((e) => e.appearance), of = new Map(); for (const e of ready3) { const k = e.world_id || ''; if (!of.has(k)) of.set(k, []); of.get(k).push(e); }
      const name = (id) => worlds.find((w) => w.id === id)?.name || 'The universe', order = [...of.keys()].sort((a, b) => (b === worldId) - (a === worldId) || name(a).localeCompare(name(b)));
      if (live) { setBare(all.length - ready3.length); setPeople(order.map((k) => [order.length > 1 ? name(k) : '', of.get(k).map((e) => ({ id: personId(e.id), label: e.title || 'Character', words: 'character person', kind: 'person', appearance: e.appearance, entry: e })), k || 'all'])); }
    })().catch((err) => { console.error('Your characters did not load', err); if (live) setPeople([]); }); return () => { live = false; };
  }, [universeId, worldId]);
  const sections = useMemo(() => shelve([
    { key: 'people', label: 'Characters', icon: 'PersonStanding', team: 'Yours', all: true, parts: people || [], note: people ? 'None of your characters has a 3D look yet. Open one’s lore card and choose Customize to give them one, and they will be here.' : 'Getting your characters…' },
    { key: 'mine', label: 'Your uploads', icon: 'Box', team: 'Yours', all: true, parts: [['', onHand(assets).map((a) => ({ id: modelId(a.id), label: a.name || 'Model', words: `your model upload ${a.category || ''}`, kind: 'model', asset: a, picture: a.picture }))]], note: ready ? 'Models you add in the Multiversal Library, under 3D Models, are here.' : 'Getting your models…' },
    ...CHARACTER_SECTIONS.filter((s) => s.key === 'race').map((s) => ({ ...s, label: 'Peoples', team: 'Comes with the app' })), ...APP_SECTIONS,
  ], shelf), [people, assets, ready, shelf]);
  const all = useMemo(() => new Map(sections.flatMap((s) => s.parts.flatMap(([, l]) => l.map((x) => [x.id, x]))).reverse()), [sections]), shown = useMemo(() => (ready ? show.map((id) => all.get(id)).filter(Boolean) : NONE), [show, all, ready]), picture = useModelPictures(shown, { assets });
  const first = useRef(picks); useEffect(() => { if (!first.current.at) first.current.go('people'); }, []); // (the first time, your characters are open)
  const art = (x) => { const url = picture(x), I = ['person', 'race', 'look'].includes(x.kind) ? PersonStanding : Box; return <span className="flex h-20 w-full items-center justify-center">{url ? <img src={url} alt="" loading="lazy" className="h-full w-full object-contain" /> : url === '' ? <I className="h-8 w-8 opacity-40" /> : <Loader2 className="h-4 w-4 animate-spin opacity-40" />}</span>; };
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="flex h-[min(86vh,46rem)] max-w-4xl flex-col" onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
        <DialogHeader><DialogTitle>Add a 3D figure</DialogTitle><DialogDescription>A character, a model of yours, or anything else in 3D.{bare > 0 && ` ${bare} of your characters ${bare === 1 ? 'has' : 'have'} no 3D look yet: give them one on their lore card.`}</DialogDescription></DialogHeader>
        <div className="min-h-0 flex-1"><Catalogue side sections={sections} picks={picks} onPick={(x) => onPick(x, x.entry)} picture={art} onShown={setShow} placeholder="Search characters, creatures and things…" name="kinds" cols="grid-cols-3 sm:grid-cols-4 lg:grid-cols-5" onEscape={onClose} /></div>
      </DialogContent>
    </Dialog>
  );
}
