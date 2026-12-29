import React from 'react';
import { Dices } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import ColorField from '@/components/character/controls/ColorField';
import OptionChips, { FieldLabel } from '@/components/character/controls/OptionChips';
import PictureTiles from '@/components/character/controls/PictureTiles';
import RangeField from '@/components/character/controls/RangeField';
import { HAIR_STYLES, HELD, PALETTES, TORSO, parseAppearance } from '@/lib/character/catalog';
import { READY_MADE } from '@/lib/character/readyMade';
import { hasLook, readSpecies } from '@/lib/character/species';
import { beastPicture } from '@/lib/beasts/pictures';
import { READY } from '@/lib/beasts/ready';
import { BACKS, BODIES, COVERS, EARS, FEET, FOUR, HEADS, HORNS, PATTERNS, TIPS, WINGS, readBeast } from '@/lib/beasts/spec';
import { surprise } from '@/lib/beasts/chance';
import { lengthWords } from '@/lib/sea/facts';

// The creature maker: what can be changed about a creature on a species card, in the tabs of its window (see SpeciesLookEditor).
//   spec: as lib/beasts/spec.js has it · set(to, tag): the next one, or what makes it of the one now; changes with the same tag are undone together
const pct = (v) => `${Math.round(v * 100)}%`, degrees = (v) => (v ? `${v > 0 ? '+' : '−'}${Math.abs(v)}°` : 'Usual'), chips = (o) => Object.entries(o).map(([id, label]) => ({ id, label }));
const EARTH = ['#e6e3de', '#b9b0a4', '#85807a', '#3b3836', '#b98f58', '#a65f38', '#6b4029', '#4d5f50', '#35566a', '#54707c', '#6d5a86', '#7d3a36'], EYES = ['#3a2414', '#c08a35', '#e0b04a', '#4a8f6a', '#3d6f9e', '#6d5a86', '#a8322a', '#27384a'];
const row = (k, label, min, max, step = 0.01, format = pct) => [k, label, min, max, step, format];
const SIZES = {
  body: [row('deep', 'Depth', 0.6, 1.6), row('wide', 'Width', 0.6, 1.6), row('chest', 'Chest', 0.7, 1.5), row('belly', 'Belly', 0.7, 1.6), row('hips', 'Hips', 0.7, 1.5)],
  neck: [row('long', 'Neck length', 0.6, 2.2), row('thick', 'Neck thickness', 0.6, 1.7), row('lift', 'Neck raised', -30, 30, 1, degrees)],
  head: [row('size', 'Head size', 0.6, 1.7), row('snout', 'Muzzle or beak', 0.6, 1.5), row('wide', 'Width of the head', 0.7, 1.4), row('fangs', 'Fangs', 0, 1), row('nod', 'Head tipped', -30, 30, 1, degrees)],
  eyes: [row('size', 'Size of the eyes', 0.6, 1.7), row('open', 'How open they are', 0.5, 1.2), row('glow', 'Glow', 0, 1.5)],
  legs: [row('long', 'Leg length', 0.6, 1.7), row('thick', 'Leg thickness', 0.6, 1.8)],
  tail: [row('long', 'Tail length', 0.4, 2.5), row('thick', 'Tail thickness', 0.5, 2), row('lift', 'Tail raised', -40, 60, 1, degrees), row('curl', 'Tail curled', -60, 90, 1, degrees)],
};
const HUES = [['base', 'Main color'], ['belly', 'Underside'], ['mark', 'Markings'], ['hair', 'Mane, tufts and neck feathers'], ['nose', 'Nose'], ['horn', 'Horns, claws and hooves'], ['web', 'Wing skin and fins']];

function Tiles({ label, group, options, value, onChange, cols = 4 }) {
  return (
    <div role="group" aria-label={label}>{label && <FieldLabel>{label}</FieldLabel>}
      <div className={`grid gap-1.5 ${cols === 3 ? 'grid-cols-3' : 'grid-cols-4'}`}>{options.map(({ id, label: name }) => { const on = value === id; return (
        <button key={id} type="button" aria-pressed={on} title={name} onClick={() => onChange(id)} className={`flex min-w-0 flex-col overflow-hidden rounded-lg border text-center ${on ? 'border-primary bg-primary/10 ring-2 ring-primary' : 'border-border hover:bg-muted'}`}>
          <span className="flex aspect-square w-full items-center justify-center overflow-hidden bg-gradient-to-b from-sky-600 to-slate-600"><img src={beastPicture(`${group}-${id}`)} alt="" loading="lazy" className="h-full w-full object-contain" /></span>
          <span className={`w-full truncate px-1 py-0.5 text-[11px] ${on ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>{name}</span>
        </button>); })}</div>
    </div>);
}

export default function BeastPanels({ tab, spec, set, entry, real, metric }) {
  const s = spec && readBeast(spec), put = (part, k, v) => set((now) => (part ? { ...now, [part]: { ...now[part], [k]: v } } : { ...now, [k]: v }), `beast${part}${k}`);
  const sliders = (part, rows = SIZES[part]) => rows.map(([k, label, min, max, step, format]) => <RangeField key={k} label={label} value={s[part][k]} min={min} max={max} step={step} format={format} onChange={(v) => put(part, k, v)} />);
  const chance = <Button variant="outline" size="sm" className="w-full gap-1.5" onClick={() => set(surprise(), null)}><Dices className="h-3.5 w-3.5" />Surprise me</Button>;
  const start = <Tiles group="start" options={READY.map((r) => ({ id: r.id, label: r.name }))} onChange={(id) => set(structuredClone(READY.find((r) => r.id === id).spec), null)} />;
  if (tab === 'body') {
    if (!s) return <div className="space-y-3"><p className="text-sm text-muted-foreground">Start from one of these, then change anything about it: its body, head, legs, wings, tail, coat and colors.</p>{chance}{start}</div>;
    return <>
      {chance}
      <details className="rounded-lg border border-border p-2"><summary className="cursor-pointer text-sm text-foreground">Start again from another creature</summary><div className="mt-2">{start}</div></details>
      <Tiles label="Built like" group="frame" options={chips(BODIES)} value={s.frame} onChange={(v) => put('', 'frame', v)} />
      <RangeField label="Size" value={Math.log10(s.size)} min={Math.log10(0.05)} max={1} step={0.01} onChange={(v) => put('', 'size', Number((10 ** v).toPrecision(3)))} format={() => (real ? lengthWords((real.tall * s.size) / real.at, metric).replace(/ long$/, ' tall') : '')} />
      {s.rider && <p className="text-xs text-muted-foreground">The person stays as large as their own look says, so this sets how large the animal is beside them.</p>}
      {sliders('body')}{s.frame !== 'snake' && sliders('neck', s.rider ? [] : SIZES.neck)}
    </>;
  }
  if (!s) return <p className="text-sm text-muted-foreground">Choose a creature to start from first.</p>;
  if (tab === 'head') return <>
    {FOUR.includes(s.frame) && <label className="flex items-center justify-between gap-3 text-sm text-foreground"><span>Upper half of a person<span className="block text-xs text-muted-foreground">In place of its neck and head, like a centaur.</span></span><Switch checked={!!s.rider} onCheckedChange={(on) => set((now) => ({ ...now, rider: on ? { look: READY_MADE[1].id, wear: {} } : null }), null)} aria-label="Upper half of a person" /></label>}
    {s.rider ? <Rider rider={s.rider} entry={entry} set={(to, tag) => set((now) => ({ ...now, rider: typeof to === 'function' ? to(now.rider) : to }), tag)} /> : <>
      <Tiles label="Head" group="head" options={chips(HEADS)} value={s.head.as} onChange={(v) => put('head', 'as', v)} />{sliders('head')}
      <ColorField label="Eyes" value={s.eyes.iris} swatches={EYES} onChange={(v) => put('eyes', 'iris', v)} />
      {s.head.as !== 'insect' && <OptionChips label="Pupils" options={chips({ round: 'Round', slit: 'Slit', bar: 'Wide', none: 'None' })} value={s.eyes.pupil} onChange={(v) => put('eyes', 'pupil', v)} />}{sliders('eyes', SIZES.eyes.filter(([k]) => k !== 'open' || s.head.as !== 'insect'))}
      <Tiles label="Ears" group="ears" options={chips(EARS)} value={s.ears.as} onChange={(v) => put('ears', 'as', v)} />{s.ears.as !== 'none' && sliders('ears', [row('size', 'Size of the ears', 0.5, 2)])}
      <Tiles label="Horns" group="horns" options={chips(HORNS)} value={s.horns.as} onChange={(v) => put('horns', 'as', v)} />{s.horns.as !== 'none' && sliders('horns', [row('size', 'Size of the horns', 0.5, 2)])}
    </>}
  </>;
  if (tab === 'limbs') return <>
    {s.frame !== 'snake' && <>
      {sliders('legs')}
      {FOUR.includes(s.frame) && <OptionChips label="How many legs" options={[{ id: 2, label: 'Four' }, { id: 3, label: 'Six' }]} value={s.legs.pairs} onChange={(v) => put('legs', 'pairs', v)} />}
      {!['bug', 'runner'].includes(s.frame) && <>{FOUR.includes(s.frame) && <Tiles label="Front feet" group="foot" options={chips(FEET)} value={s.legs.fore} onChange={(v) => put('legs', 'fore', v)} />}<Tiles label={FOUR.includes(s.frame) ? 'Hind feet' : 'Feet'} group="foot" options={chips(FEET)} value={s.legs.hind} onChange={(v) => put('legs', 'hind', v)} /></>}
    </>}
    {s.frame !== 'snake' && <><Tiles label="Wings" group="wings" options={chips(WINGS)} value={s.wings.as} onChange={(v) => put('wings', 'as', v)} />{s.wings.as !== 'none' && sliders('wings', [row('size', 'Size of the wings', 0.5, 2)])}</>}
    <Tiles label="Along the neck and back" group="back" options={chips(BACKS)} value={s.back.as} onChange={(v) => put('back', 'as', v)} />{s.back.as !== 'none' && sliders('back', [row('size', 'Its size', 0.5, 1.7)])}
    {s.frame !== 'bug' && <>{sliders('tail', SIZES.tail.filter(([k]) => k !== 'curl' || s.frame !== 'snake'))}<Tiles label="End of the tail" group="tip" options={chips(TIPS)} value={s.tail.tip} onChange={(v) => put('tail', 'tip', v)} /></>}
  </>;
  return <>
    <Tiles label="Coat" group="cover" cols={3} options={chips(COVERS)} value={s.skin.cover} onChange={(v) => put('skin', 'cover', v)} />{s.skin.cover === 'fur' && sliders('skin', [row('long', 'Length of the fur', 0.5, 2)])}
    <Tiles label="Pattern" group="pattern" options={chips(PATTERNS)} value={s.skin.pattern} onChange={(v) => put('skin', 'pattern', v)} />{s.skin.pattern !== 'none' && sliders('skin', [row('much', 'How much of it', 0, 1)])}
    {sliders('skin', [row('points', 'Darker legs, muzzle and tail', 0, 1), row('shine', 'Shine', 0, 1)])}
    {HUES.filter(([k]) => (k === 'hair' ? s.back.as !== 'none' || s.tail.tip !== 'none' : k === 'web' ? s.wings.as === 'skin' || ['fin', 'spines'].includes(s.back.as) : k !== 'nose' || !s.rider)).map(([k, label]) => <ColorField key={k} label={label} value={s.skin[k]} swatches={EARTH} onChange={(v) => put('skin', k, v)} />)}
  </>;
}

// the person of a centaur: somebody ready-made, or the species as it was made in the character creator, and what they have on
function Rider({ rider, entry, set }) {
  const own = hasLook(entry) ? readSpecies(entry).looks : [], known = READY_MADE.find((r) => r.id === rider.look), a = parseAppearance(JSON.stringify({ ...(known ? known.look : parseAppearance(rider.look)), ...rider.wear })), wear = (k, v) => set((now) => ({ ...now, wear: { ...now.wear, [k]: v } }), `rider${k}`);
  const mine = own.map((l) => ({ id: JSON.stringify({ ...l.look, customs: [] }), label: l.name }));
  return <>
    {mine.length > 0 && <PictureTiles label="This species as a person" cols={3} near="bust" a={a} options={mine} value={rider.look} look={(o) => JSON.parse(o.id)} empty={null} onChange={(id) => set({ look: id, wear: {} }, null)} />}
    <PictureTiles label="The person" cols={3} near="bust" a={a} options={READY_MADE} value={known?.id || null} look={(o) => o.look} empty={null} onChange={(id) => set({ look: id, wear: {} }, null)} />
    <p className="text-xs text-muted-foreground">For a face and body of your own, make this species a typical model under Shaped like › A person, save it, and choose it here.</p>
    <ColorField label="Skin" value={a.skin} swatches={PALETTES.skin} onChange={(v) => wear('skin', v)} />
    <OptionChips label="Hair" options={HAIR_STYLES} value={a.hair} onChange={(v) => wear('hair', v)} /><ColorField label="Hair color" value={a.hairColor} swatches={PALETTES.hair} onChange={(v) => wear('hairColor', v)} />
    <OptionChips label="Clothes" options={TORSO.filter((o) => o.id !== 'none')} value={a.torso === 'none' ? 'tunic' : a.torso} onChange={(v) => wear('torso', v)} />
    <ColorField label="Clothes color" value={a.primary} swatches={PALETTES.cloth} onChange={(v) => wear('primary', v)} /><ColorField label="Second color" value={a.secondary} swatches={PALETTES.cloth} onChange={(v) => wear('secondary', v)} />
    <OptionChips label="In the right hand" options={HELD} value={a.rightHand} onChange={(v) => wear('rightHand', v)} />
  </>;
}
