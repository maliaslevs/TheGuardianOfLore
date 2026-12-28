import React, { Suspense, lazy, useMemo, useState } from 'react';
import { Check, PencilLine, Scissors, Shirt } from 'lucide-react';
import { FieldLabel } from '@/components/character/controls/OptionChips';
import { Input } from '@/components/ui/input';
import { wardrobeOf } from '@/hooks/useCharacterAssets';
import useModelPictures from '@/hooks/useModelPictures';
import { putOn, takeOff } from '@/lib/character/wearKinds';
import { readDesign, slotOf } from '@/lib/fashion/design';
import { modelId } from '@/lib/models/shelf';

const FashionStudio = lazy(() => import('./FashionStudio'));

// Clothes designed in the fashion studio, to put on and take off. The same wardrobe is there for every character.
export default function Wardrobe({ a, set, assets, reloadAssets, name = '' }) {
  const [studio, setStudio] = useState(null), [search, setSearch] = useState(''), word = search.trim().toLowerCase(), uploaded = a.customs.some((c) => c.slot === 'body');
  const all = useMemo(() => { const on = new Set(a.customs.map((c) => c.asset_id)); return wardrobeOf(assets, true).filter((x) => !x.archived || on.has(x.id)); }, [assets, a.customs]);
  const list = useMemo(() => all.filter((x) => !word || `${x.name} ${x.category}`.toLowerCase().includes(word)).map((x) => ({ id: modelId(x.id), label: x.name, kind: 'model', asset: x, picture: x.picture || '' })), [all, word]), picture = useModelPictures(list, { assets });
  const wear = (asset) => set((was) => ({ ...was, ...putOn(was, asset, slotOf(readDesign(asset.design))) })), off = (item) => set((was) => ({ ...was, ...takeOff(was, item) }));
  return (
    <div className="space-y-2">
      <FieldLabel>Your wardrobe</FieldLabel>
      {all.length > 8 && <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search your wardrobe…" aria-label="Search your wardrobe" className="h-8 text-xs" />}
      {list.length > 0 && <div className="grid grid-cols-3 gap-2">{list.map((x) => { const on = a.customs.find((c) => c.asset_id === x.asset.id), url = picture(x); return (
        <div key={x.id} className="relative">
          <button type="button" aria-pressed={!!on} onClick={() => (on ? off(on) : wear(x.asset))} title={on ? `Take off “${x.label}”` : `Wear “${x.label}”`} className="block w-full overflow-hidden rounded-lg border bg-background text-left hover:bg-muted" style={{ borderColor: on ? 'hsl(var(--primary))' : 'hsl(var(--border))' }}>
            <span className="flex aspect-square items-center justify-center bg-muted">{url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <Shirt className="h-5 w-5 text-muted-foreground" />}</span>
            <span className="block truncate px-1.5 py-1 text-xs text-foreground">{x.label}</span>
          </button>
          {on && <span className="pointer-events-none absolute left-1 top-1 rounded-full bg-primary p-0.5 text-primary-foreground"><Check className="h-3 w-3" /></span>}
          <button type="button" onClick={() => setStudio({ asset: x.asset })} aria-label={`Change ${x.label}`} title="Open in the fashion studio" className="absolute right-1 top-1 rounded-md bg-background/85 p-1 text-foreground hover:bg-background"><PencilLine className="h-3 w-3" /></button>
        </div>); })}</div>}
      <button type="button" onClick={() => setStudio({})} className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"><Scissors className="h-4 w-4" /> Design clothes</button>
      <p className="text-xs text-muted-foreground">{uploaded ? 'This character’s body is an uploaded model. What you design fits the app’s own bodies only, for now.' : list.length ? 'Click to put on or take off. Every character in every universe can wear these.' : 'Cut and sew tops, dresses, skirts and trousers of your own. They fit every character in every universe.'}</p>
      {studio && <Suspense fallback={null}><FashionStudio asset={studio.asset} a={a} name={name} assets={assets} onClose={() => setStudio(null)}
        onSaved={async (made) => { await reloadAssets(); const on = a.customs.some((c) => c.asset_id === made.id); if (!uploaded && !on && (!studio.asset || made.id !== studio.asset.id)) wear(made); }} /></Suspense>}
    </div>
  );
}
