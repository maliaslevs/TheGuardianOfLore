import React from 'react';
import { CHARM_HOURS, CHARM_KINDS, charmName } from '@/lib/character/merfolk';
import OptionChips, { FieldLabel } from '../controls/OptionChips';
import ColorField from '../controls/ColorField';

const field = 'mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm text-foreground', GLOWS = ['#7fd6e8', '#a58bf0', '#f3a6c0', '#ffd98a', '#8fe0a6', '#ff8f7a'];

// What gives somebody with a tail legs on land: a potion, a spell or whatever you call it (see lib/character/merfolk.js)
export default function CharmFields({ charm: c, onChange }) {
  return (
    <section className="space-y-3 rounded-lg border border-border p-3" aria-label="Legs on land">
      <label className="flex cursor-pointer items-start gap-2 text-sm text-foreground"><input type="checkbox" className="mt-1" checked={c.on} onChange={(e) => onChange({ on: e.target.checked })} /><span><b>Legs on land</b><span className="block text-xs text-muted-foreground">{c.on ? `${charmName(c)} gives them legs when they leave the water. Choose what they wear on them under Outfits.` : 'Without this they swim, but can’t walk on land or go indoors.'}</span></span></label>
      {c.on && <>
        <OptionChips label="What gives them legs" options={CHARM_KINDS} value={c.kind} onChange={(kind) => onChange({ kind })} />
        <label className="block"><FieldLabel>Its name</FieldLabel><input className={field} maxLength={60} value={c.name} placeholder={charmName({ kind: c.kind })} onChange={(e) => onChange({ name: e.target.value })} /></label>
        <label className="block"><FieldLabel>How long it lasts on land</FieldLabel><select className={field} value={c.hours} onChange={(e) => onChange({ hours: Number(e.target.value) })}>{CHARM_HOURS.map(([h, label]) => <option key={h} value={h}>{label}</option>)}</select>{c.hours > 0 && <span className="mt-1 block text-xs text-muted-foreground">Counted by the planet’s clock when you walk as them on the 3D map. If the clock is off, it doesn’t run out.</span>}</label>
        <label className="flex cursor-pointer items-start gap-2 text-sm text-foreground"><input type="checkbox" className="mt-1" checked={c.water} onChange={(e) => onChange({ water: e.target.checked })} /><span>Their tail comes back when they swim</span></label>
        <ColorField label="Color of its light" value={c.glow} swatches={GLOWS} onChange={(glow) => onChange({ glow })} />
        <label className="block"><FieldLabel>What it costs them</FieldLabel><textarea className={field} rows={2} maxLength={400} value={c.price} placeholder="For example: their voice, until the next full moon" onChange={(e) => onChange({ price: e.target.value })} /></label>
      </>}
    </section>
  );
}
