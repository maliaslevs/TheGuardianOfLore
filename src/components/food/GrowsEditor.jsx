import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { fetchAll } from '@/lib/fetchAll';
import { EATS, HOWS, SEASONS, WHATS, growsOf, learn, ownKey, soundGrows, usualFor } from '@/lib/food/ownCrops';

const muted = { color: 'hsl(var(--muted-foreground))' }, box = { background: 'hsl(var(--background))', borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }, sel = 'mt-1 h-9 w-full rounded-md border px-2 text-sm';
const Field = ({ label, note, children }) => <label className="block text-sm">{label}{children}{note && <span className="mt-1 block text-xs" style={muted}>{note}</span>}</label>;

// What an uploaded model grows and gives: a tree that drops its fruit, a root to dig up, a crop to cut, or a fruit by itself.
//   onSave(text): keeps it on the model (CharacterAsset.grows; '' = it is no plant or food)
export default function GrowsEditor({ asset, onSave, onClose }) {
  const [g, setG] = useState(() => growsOf(asset)), [others, setOthers] = useState([]), [busy, setBusy] = useState(false), [error, setError] = useState('');
  useEffect(() => { let on = true; fetchAll(base44.entities.CharacterAsset, null, '-created_date').then((l) => { if (on) setOthers(l.filter((a) => a.id !== asset.id && a.file_uri && a.area !== 'character' && (!a.archived || a.id === g?.fruit))); }, (err) => console.warn('Your other models did not load', err)); return () => { on = false; }; }, [asset.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (patch) => setG((q) => ({ ...q, ...patch })), what = (k) => setG((q) => (k ? { ...usualFor(k, asset), ...(q ? { name: q.name, hue: q.hue, fruit: k === 'food' ? '' : q.fruit } : {}) } : null)), food = g?.what === 'food';
  const number = (key, label, more) => <Field label={label}><Input type="number" value={g[key]} onChange={(e) => set({ [key]: e.target.value })} className="mt-1" {...more} /></Field>;
  const save = async () => { setBusy(true); setError(''); try { const v = g && soundGrows(g, asset.name); await onSave(v ? JSON.stringify(v) : ''); if (v) learn(ownKey(asset.id), v, true); onClose(); } catch (err) { console.error(err); setError('It was not saved. Please check your connection and try again.'); setBusy(false); } };
  return (
    <Dialog open onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto" onKeyDown={(e) => e.stopPropagation()}>
        <DialogHeader><DialogTitle>What {asset.name || 'it'} grows</DialogTitle><DialogDescription>Set it up once. In a 3D room you can gather from it, in a town it can be sown in the fields, and you can cook with what it gives.</DialogDescription></DialogHeader>
        <div className="space-y-3">
          <Field label="What it is" note={g ? WHATS[g.what].about : 'It stays as it is: something to look at.'}><select value={g?.what || ''} onChange={(e) => what(e.target.value)} className={sel} style={box}><option value="">Neither a plant nor food</option>{Object.entries(WHATS).map(([k, w]) => <option key={k} value={k}>{w.name}</option>)}</select></Field>
          {g && <>
            <Field label={food ? 'What several of them are called' : 'What you get from it'} note="As in “3 baskets of starfruits”. Recipes find it by this name."><Input value={g.name} maxLength={40} onChange={(e) => set({ name: e.target.value })} className="mt-1" /></Field>
            {!food && <Field label="When it is ripe, it…"><select value={g.how} onChange={(e) => set({ how: e.target.value })} className={sel} style={box}>{Object.entries(HOWS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>}
            <Field label="Eaten as"><select value={g.eat} onChange={(e) => set({ eat: e.target.value })} className={sel} style={box}>{Object.entries(EATS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            {!food && <><div className="grid grid-cols-2 gap-3">{number('many', 'How many from one plant', { min: 1, max: 2000 })}{number('days', 'Days until it is ripe', { min: 1, max: 2000 })}{number('tall', 'Height of the plant (metres)', { min: 0.05, max: 40, step: 0.1 })}{number('size', 'Size of one fruit (cm)', { min: 0.5, max: 100, step: 0.5 })}</div>
              <fieldset className="text-sm"><legend>Sown or planted in</legend><div className="mt-1 flex flex-wrap gap-3">{SEASONS.map((s) => <label key={s} className="flex items-center gap-1.5"><input type="checkbox" checked={g.sow.includes(s)} onChange={(e) => { const l = e.target.checked ? [...g.sow, s] : g.sow.filter((x) => x !== s); if (l.length) set({ sow: l }); }} />{s[0].toUpperCase() + s.slice(1)}</label>)}</div></fieldset>
              <Field label="Water it needs"><select value={Math.round(g.thirst)} onChange={(e) => set({ thirst: +e.target.value })} className={sel} style={box}>{['Hardly any', 'Some', 'Much', 'It stands in water'].map((l, i) => <option key={l} value={i}>{l}</option>)}</select></Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={g.again} onChange={(e) => set({ again: e.target.checked })} /> It goes on giving after a harvest</label>
              <Field label="What its fruit looks like" note="Choose another of your models to see it fall, lie under the tree and come up out of the earth."><select value={g.fruit} onChange={(e) => set({ fruit: e.target.value })} className={sel} style={box}><option value="">A simple shape in this colour</option>{others.map((a) => <option key={a.id} value={a.id}>{a.name || 'Unnamed model'}</option>)}</select></Field>
              {!g.fruit && <label className="flex items-center gap-2 text-sm"><input type="color" value={g.hue} onChange={(e) => set({ hue: e.target.value })} className="h-8 w-12 cursor-pointer rounded border" style={box} /> Colour of the fruit</label>}
              <p className="text-xs" style={muted}>Plants in rooms and fields ripen about ten times as fast as this, unless a town’s Fields tab says otherwise. Models keep all their detail, so a field of a very detailed one shows fewer plants, further apart. The harvest is the same.</p></>}
            {food && number('size', 'Size of one (cm)', { min: 0.5, max: 100, step: 0.5 })}
          </>}
          {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={save} disabled={busy || (g && !g.name.trim())}>{busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}Save</Button></div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
