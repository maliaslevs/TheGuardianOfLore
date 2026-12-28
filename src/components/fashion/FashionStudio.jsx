import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Redo2, Scissors, Shirt, Undo2, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import OptionChips, { FieldLabel } from '@/components/character/controls/OptionChips';
import ColorField from '@/components/character/controls/ColorField';
import RangeField from '@/components/character/controls/RangeField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import useUndo from '@/hooks/useUndo';
import { confirmDialog } from '@/lib/dialogs';
import { parseAppearance } from '@/lib/character/catalog';
import { READY_MADE } from '@/lib/character/readyMade';
import { WEAR_KINDS } from '@/lib/character/wearKinds';
import { HEMS, KINDS, NECKS, SLEEVES, STARTS, SWATCHES, WAISTS, inColours, readDesign, slotOf } from '@/lib/fashion/design';
import { FABRICS, PATTERNS, TRIMS } from '@/lib/fashion/fabrics';
import StudioView from './StudioView';

const opts = (list) => list.map(([id, label]) => ({ id, label })), named = (o, none) => [...(none ? [{ id: '', label: none }] : []), ...Object.entries(o).map(([id, x]) => ({ id, label: x.label }))];
const DYES = ['#f1e9da', '#c9b48a', '#8a6a42', '#4b3a2a', '#1f1d22', '#7a7f86', '#7d2a38', '#8a4630', '#c0742c', '#c9a227', '#5f6b34', '#1d5546', '#2c6c74', '#2f4a78', '#4a3a78', '#8c4a7a', '#d08a94'], THREADS = ['#e2b75a', '#e8cf8f', '#d9dce2', '#f1e9da', '#b0653a', '#7d2a38', '#2f4a78', '#1f1d22'];
const STEPS = [['shape', 'Shape'], ['cut', 'Cut'], ['fabric', 'Fabric'], ['finish', 'Finish']];
const ends = (low, high) => (v) => (v < 0.18 ? low : v > 0.82 ? high : 'Between');
const Tick = ({ label, help, on, onChange }) => <label className="flex cursor-pointer items-start justify-between gap-3 text-sm text-foreground"><span>{label}{help && <span className="block text-xs text-muted-foreground">{help}</span>}</span><Switch checked={on} onCheckedChange={onChange} aria-label={label} /></label>;

// Where clothes are designed. What is made here is kept in the library and can be worn by every character, in every universe.
//   asset: a garment to change, or none for a new one · a: whose body it is tried on (or none: someone ready-made) · name: theirs
//   onSaved(asset): it was saved, as a new garment or as changes to this one
export default function FashionStudio({ asset = null, a = null, name = '', assets = [], onSaved, onClose }) {
  const { value: d, set: put, undo, redo, canUndo, canRedo } = useUndo(() => readDesign(asset?.design || STARTS[0].design)), [step, setStep] = useState(asset ? 'cut' : 'shape'), [title, setTitle] = useState(asset?.name || ''), [sewn, setSewn] = useState(false), [saving, setSaving] = useState(''), [error, setError] = useState('');
  const own = a && !a.customs.some((c) => c.slot === 'body') ? a : null, [on, setOn] = useState(own ? '' : READY_MADE[0].id), body = useMemo(() => (on === '' && own ? own : parseAppearance(JSON.stringify(READY_MADE.find((p) => p.id === on).look))), [on, own]);
  const first = useRef(JSON.stringify(d)), view = useRef(null), changed = JSON.stringify(d) !== first.current || (!!asset && title.trim() !== asset.name);
  const upper = d.kind === 'top' || d.kind === 'dress', skirt = d.kind === 'dress' || d.kind === 'skirt', tunic = d.kind === 'top' && d.hem === 'thigh', st = d.sleeve.style;
  const set = (patch, tag) => put((now) => ({ ...now, ...patch }), tag), part = (key) => (patch, tag) => put((now) => ({ ...now, [key]: { ...now[key], ...patch } }), tag), neck = part('neck'), sleeve = part('sleeve'), sk = part('skirt'), leg = part('leg'), cloth = part('cloth'), trim = part('trim'), cor = part('corsetCloth'), inner = part('underCloth');
  const slide = (label, value, change, key, low, high) => <RangeField label={label} value={value} min={0} max={1} step={0.05} format={ends(low, high)} onChange={(v) => change({ [key]: v }, `${label}`)} />;

  const leave = async () => { if (!changed || await confirmDialog({ title: 'Leave the studio without saving?', message: 'What you changed will be lost.', confirmLabel: 'Leave', danger: true })) onClose(); };
  // its own keys, and not those of the character creator behind it
  const keys = useRef(null); keys.current = (e) => {
    const k = e.key.toLowerCase(), typing = e.target?.tagName === 'INPUT' && e.target.type === 'text'; if (document.querySelector('[role="alertdialog"]')) return;
    if (k === 'escape') { e.preventDefault(); e.stopImmediatePropagation(); leave(); } else if ((e.metaKey || e.ctrlKey) && !e.altKey && (k === 'z' || k === 'y')) { e.stopImmediatePropagation(); if (typing) return; e.preventDefault(); if (k === 'y' || e.shiftKey) redo(); else undo(); }
  };
  useEffect(() => { const f = (e) => keys.current(e); window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true); }, []);
  const save = async (anew) => {
    setSaving(anew ? 'new' : 'same'); setError('');
    try {
      const picture = view.current?.snap() || '', kept = { name: title.trim() || STARTS.find((s) => JSON.stringify(s.design) === JSON.stringify(d))?.label || `My ${KINDS[d.kind].label.toLowerCase()}`, design: JSON.stringify(d), picture };
      const made = anew ? await base44.entities.CharacterAsset.create({ ...kept, area: 'character', category: WEAR_KINDS[slotOf(d)].category }) : await base44.entities.CharacterAsset.update(asset.id, kept);
      if (!made?.design) throw new Error('The design was not kept'); await onSaved({ ...(anew ? {} : asset), ...made }); onClose();
    } catch (err) { console.error('The garment could not be saved', err); setSaving(''); setError('That could not be saved just now. Your design is still here; try again in a moment.'); }
  };
  const fabricOf = (label, value, change, pattern = true) => <div className="space-y-4">
    <OptionChips label={label} options={named(FABRICS)} value={value.fabric} onChange={(fabric) => change({ fabric })} />
    <ColorField label="Color" value={value.color} swatches={DYES} onChange={(color) => change({ color }, `${label} color`)} />
    {pattern && <OptionChips label="Pattern" options={named(PATTERNS, 'Plain')} value={value.pattern} onChange={(p) => change({ pattern: p })} />}
    {pattern && value.pattern && <ColorField label="Pattern color" value={value.second} swatches={THREADS} onChange={(second) => change({ second }, `${label} second`)} />}
  </div>;

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Fashion studio" className="fixed inset-0 z-50 flex flex-col bg-background md:flex-row" style={{ pointerEvents: 'auto' }}>
      <div className="relative h-[45vh] shrink-0 bg-muted md:h-auto md:flex-1">
        <StudioView ref={view} a={body} assets={assets} design={d} onSewn={setSewn} />
        <div className="pointer-events-none absolute inset-x-4 top-4 flex items-start gap-3">
          <div className="min-w-0 flex-1"><p className="text-xs uppercase tracking-wider text-white/80 drop-shadow">Fashion Studio</p><h2 className="truncate text-xl font-bold text-white drop-shadow">{title.trim() || KINDS[d.kind].label}</h2></div>
          <div className="pointer-events-auto flex shrink-0 items-center gap-2">
            <select aria-label="Try it on" title="Who tries it on" value={on} onChange={(e) => setOn(e.target.value)} className="h-8 max-w-[9.5rem] rounded-md border border-input bg-background px-2 text-xs text-foreground">{own && <option value="">{name || 'This character'}</option>}{READY_MADE.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
            <Button variant="outline" size="icon" onClick={undo} disabled={!canUndo} className="h-8 w-8" title="Undo" aria-label="Undo"><Undo2 className="h-3.5 w-3.5" /></Button>
            <Button variant="outline" size="icon" onClick={redo} disabled={!canRedo} className="h-8 w-8" title="Redo" aria-label="Redo"><Redo2 className="h-3.5 w-3.5" /></Button>
            <Button variant="outline" size="icon" onClick={leave} className="h-8 w-8" title="Close" aria-label="Close"><X className="h-4 w-4" /></Button>
          </div>
        </div>
      </div>
      <aside className="flex min-h-0 flex-1 flex-col border-t border-border bg-card md:w-[380px] md:flex-none md:border-l md:border-t-0">
        <div className="grid grid-cols-4 gap-1 border-b border-border p-1.5" role="tablist" aria-label="Steps">
          {STEPS.map(([id, label], i) => <button key={id} type="button" role="tab" aria-selected={step === id} onClick={() => setStep(id)} className={`rounded-md px-1 py-2 text-xs font-medium ${step === id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}>{i + 1}. {label}</button>)}
        </div>
        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          {step === 'shape' && <>
            {asset ? <p className="text-sm text-muted-foreground">You are changing a {KINDS[d.kind].label.toLowerCase()} from your wardrobe. Everyone who wears it gets the new version.</p> : <div>
              <FieldLabel>What are you making?</FieldLabel>
              <div className="grid grid-cols-2 gap-2">{Object.entries(KINDS).map(([k, x]) => <button key={k} type="button" aria-pressed={d.kind === k} onClick={() => set({ kind: k })} className={`rounded-lg border p-2.5 text-left ${d.kind === k ? 'border-primary bg-primary/10' : 'border-border hover:bg-muted'}`}><span className="block text-sm font-medium text-foreground">{x.label}</span><span className="block text-xs text-muted-foreground">{x.help}</span></button>)}</div>
            </div>}
            <div><FieldLabel>{asset ? 'Or start over from' : 'Or begin with one of these'}</FieldLabel>
              <div className="space-y-1">{STARTS.filter((s) => !asset || slotOf(s.design) === slotOf(d)).map((s) => <button key={s.id} type="button" onClick={() => put(() => s.design)} className="flex w-full items-center gap-2.5 rounded-md border border-border px-2.5 py-2 text-left text-sm text-foreground hover:bg-muted"><span className="h-5 w-5 shrink-0 rounded-full border border-border" style={{ background: `linear-gradient(135deg, ${s.design.cloth.color} 55%, ${s.design.trim.style ? s.design.trim.color : s.design.cloth.color} 55%)` }} />{s.label}</button>)}</div></div>
            <p className="text-xs text-muted-foreground">Every garment is cut and sewn to fit whoever wears it.</p>
          </>}
          {step === 'cut' && <>
            {upper && <>
              <OptionChips label="Neckline" options={opts(NECKS)} value={d.neck.style} onChange={(style) => neck({ style })} />
              {slide('Neckline depth', d.neck.deep, neck, 'deep', 'High', 'Low')}{slide('Neckline width', d.neck.wide, neck, 'wide', 'Narrow', 'Wide')}
              {slide('Fit', d.fit, set, 'fit', 'Close', 'Roomy')}
              <OptionChips label="Sleeves" options={opts(SLEEVES)} value={st} onChange={(style) => sleeve({ style })} />
              {st !== 'none' && <>{slide('Sleeve length', d.sleeve.long, sleeve, 'long', 'Short', 'Long')}{slide('Sleeve fullness', d.sleeve.full, sleeve, 'full', 'Slim', 'Full')}</>}
            </>}
            {d.kind === 'top' && <OptionChips label="Where it ends" options={opts(HEMS)} value={d.hem} onChange={(hem) => set({ hem })} />}
            {d.kind === 'dress' && !d.corset && <OptionChips label="Waist" options={opts(WAISTS)} value={d.waist} onChange={(waist) => set({ waist })} />}
            {(skirt || tunic) && <>{slide(tunic ? 'Length below the belt' : 'Skirt length', d.skirt.long, sk, 'long', 'Short', tunic ? 'Long' : 'To the floor')}{slide('Skirt fullness', d.skirt.full, sk, 'full', 'Slim', 'Full')}</>}
            {skirt && <Tick label="Open in front" help="Shows a second skirt under it" on={d.skirt.split} onChange={(split) => sk({ split })} />}
            {d.kind === 'trousers' && <>{slide('Length', d.leg.long, leg, 'long', 'Shorts', 'Long')}{slide('Width', d.leg.wide, leg, 'wide', 'Slim', 'Wide')}<p className="text-xs text-muted-foreground">Long trousers go into boots, and hang free over bare feet.</p></>}
          </>}
          {step === 'fabric' && <>
            <div><FieldLabel>Quick colors</FieldLabel><div className="grid grid-cols-6 gap-1.5">{SWATCHES.map((s) => { const on = d.cloth.color === s[0] && d.cloth.second === s[1]; return <button key={s[0]} type="button" aria-pressed={on} aria-label={`Colors ${s[0]}`} title="Use these colors" onClick={() => put((now) => inColours(now, s))} className={`h-9 rounded-md border-2 ${on ? 'border-primary' : 'border-border hover:border-foreground/50'}`} style={{ background: d.cloth.pattern || d.trim.style ? `linear-gradient(135deg, ${s[0]} 58%, ${d.cloth.pattern ? s[1] : s[3]} 58%, ${d.cloth.pattern ? s[1] : s[3]} 80%, ${d.trim.style ? s[2] : s[0]} 80%)` : s[0] }} />; })}</div></div>
            {fabricOf('Fabric', d.cloth, cloth)}
            <p className="text-xs text-muted-foreground">Fabrics fall differently: silk clings and flows, wool and velvet hang heavily, leather is stiff.</p>
            {upper && d.corset && <div className="border-t border-border pt-4">{fabricOf('Bodice fabric', d.corsetCloth, cor)}</div>}
            {skirt && d.skirt.split && <div className="border-t border-border pt-4">{fabricOf('Underskirt fabric', d.underCloth, inner)}</div>}
          </>}
          {step === 'finish' && <>
            <OptionChips label="Trim along the edges" options={named(TRIMS, 'None')} value={d.trim.style} onChange={(style) => trim({ style })} />
            {d.trim.style && <><ColorField label="Thread" value={d.trim.color} swatches={THREADS} onChange={(color) => trim({ color }, 'thread')} /><ColorField label="Behind the thread" value={d.trim.ground} swatches={DYES} onChange={(ground) => trim({ ground }, 'ground')} /></>}
            {upper && <div className="space-y-3 border-t border-border pt-4">
              <Tick label="Laced bodice over it" on={d.corset} onChange={(corset) => set({ corset, ...(corset ? { belt: false } : {}) })} />
              {!d.corset && <Tick label="Shirt under it" help="Shows at the neckline and below short sleeves" on={d.shirt} onChange={(shirt) => set({ shirt })} />}
              {!d.corset && d.neck.style === 'v' && <Tick label="Laced neckline" on={d.lace} onChange={(lace) => set({ lace })} />}
              {!d.corset && (d.kind === 'dress' || d.hem !== 'waist') && <Tick label="Belt" on={d.belt} onChange={(belt) => set({ belt })} />}
              {(d.corset || (d.lace && d.neck.style === 'v')) && <ColorField label="Laces" value={d.cord} swatches={THREADS} onChange={(cord) => set({ cord }, 'cord')} />}
              {d.shirt && !d.corset && <ColorField label="Shirt" value={d.shirtColor} swatches={DYES} onChange={(shirtColor) => set({ shirtColor }, 'shirt')} />}
              {d.belt && !d.corset && (d.kind === 'dress' || d.hem !== 'waist') && <ColorField label="Belt leather" value={d.beltColor} swatches={DYES} onChange={(beltColor) => set({ beltColor }, 'belt')} />}
            </div>}
          </>}
        </div>
        <div className="space-y-2 border-t border-border p-3">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder={`Name this ${KINDS[d.kind].label.toLowerCase()}`} aria-label="Name" />
          {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            {asset && <Button variant="outline" disabled={!sewn || !!saving} onClick={() => save(true)}>{saving === 'new' ? 'Saving…' : 'Save as a new one'}</Button>}
            <Button disabled={!sewn || !!saving || (!!asset && !changed)} onClick={() => save(!asset)} className="gap-1.5" title={sewn ? undefined : 'It can be saved once it is sewn'}>{sewn ? <Shirt className="h-4 w-4" /> : <Scissors className="h-4 w-4" />}{saving && saving !== 'new' ? 'Saving…' : !sewn ? 'Sewing…' : asset ? 'Save changes' : saving ? 'Saving…' : 'Save to wardrobe'}</Button>
          </div>
        </div>
      </aside>
    </div>, document.body);
}
