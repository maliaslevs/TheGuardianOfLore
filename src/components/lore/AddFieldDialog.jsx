import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import LoreSourceSelect from '@/components/lore/LoreSourceSelect';

const muted = { color: 'hsl(var(--muted-foreground))' };
const fg = { color: 'hsl(var(--foreground))' };

// Add a field to a lore card: plain text, a dropdown of your lore cards from
// one category (it searches that category's cards as you type), or a
// dropdown of the universe's planets, languages, trade products or currencies.
export default function AddFieldDialog({ onSubmit, onCancel, entries = [] }) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState('text');
  const [from, setFrom] = useState('');
  const [multi, setMulti] = useState(false);
  const ok = name.trim() && (kind !== 'card' || from);
  const submit = (e) => {
    e.preventDefault();
    if (!ok) return;
    onSubmit(name.trim(), kind === 'card' ? { kind: 'card', from: [from], multi } : kind === 'planet' ? { kind: 'card', from: ['planet'], multi } : kind === 'language' ? { kind: 'card', from: ['language'], multi } : kind === 'trade' ? { kind: 'card', from: ['trade'], multi } : kind === 'currency' ? { kind: 'card', from: ['currency'], multi } : kind === 'career' ? { kind: 'card', from: ['career'], multi } : null);
  };
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onCancel} />
      <form onSubmit={submit} className="relative z-10 w-full max-w-md rounded-2xl border p-6 shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <h2 className="mb-4 text-xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>New Field</h2>
        <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Field name, e.g. Ship, Mentor, Homeland" style={fg} />
        <div className="mt-4 space-y-2 text-sm" style={fg}>
          <label className="flex cursor-pointer items-center gap-2">
            <input type="radio" name="field-kind" checked={kind === 'text'} onChange={() => setKind('text')} /> Text
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input type="radio" name="field-kind" checked={kind === 'card'} onChange={() => setKind('card')} /> Lore cards from a category
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input type="radio" name="field-kind" checked={kind === 'planet'} onChange={() => setKind('planet')} /> 🪐 Planets in this universe
          </label>
          {kind === 'planet' && (
            <div className="ml-6 space-y-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <input type="checkbox" checked={multi} onChange={(e) => setMulti(e.target.checked)} /> Several can be picked
              </label>
              <p className="text-xs" style={muted}>The field becomes a dropdown of this universe's planets, each opening its planet.</p>
            </div>
          )}
          <label className="flex cursor-pointer items-center gap-2">
            <input type="radio" name="field-kind" checked={kind === 'language'} onChange={() => setKind('language')} /> 🗣️ Languages
          </label>
          {kind === 'language' && (
            <div className="ml-6 space-y-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <input type="checkbox" checked={multi} onChange={(e) => setMulti(e.target.checked)} /> Several can be picked
              </label>
              <p className="text-xs" style={muted}>The field becomes a dropdown of this universe's languages (this planet's first), each opening its language page.</p>
            </div>
          )}
          <label className="flex cursor-pointer items-center gap-2">
            <input type="radio" name="field-kind" checked={kind === 'trade'} onChange={() => setKind('trade')} /> 📦 Trade products
          </label>
          {kind === 'trade' && (
            <div className="ml-6 space-y-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <input type="checkbox" checked={multi} onChange={(e) => setMulti(e.target.checked)} /> Several can be picked
              </label>
              <p className="text-xs" style={muted}>The field becomes a dropdown of the economy's trade products (this planet's Economic Bank first, then the rest of the universe), each opening its resource page.</p>
            </div>
          )}
          <label className="flex cursor-pointer items-center gap-2">
            <input type="radio" name="field-kind" checked={kind === 'currency'} onChange={() => setKind('currency')} /> 🪙 Currencies
          </label>
          {kind === 'currency' && (
            <div className="ml-6 space-y-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <input type="checkbox" checked={multi} onChange={(e) => setMulti(e.target.checked)} /> Several can be picked
              </label>
              <p className="text-xs" style={muted}>The field becomes a dropdown of the economy's currencies (this planet's first), each opening its resource page.</p>
            </div>
          )}
          <label className="flex cursor-pointer items-center gap-2">
            <input type="radio" name="field-kind" checked={kind === 'career'} onChange={() => setKind('career')} /> 💼 Careers
          </label>
          {kind === 'career' && (
            <div className="ml-6 space-y-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <input type="checkbox" checked={multi} onChange={(e) => setMulti(e.target.checked)} /> Several can be picked
              </label>
              <p className="text-xs" style={muted}>The field becomes a dropdown of the careers in the Resource Banks (this planet's first, by job group), each opening its career.</p>
            </div>
          )}
          {kind === 'card' && (
            <div className="ml-6 space-y-2">
              <LoreSourceSelect value={from} onChange={setFrom} entries={entries} className="w-full" />
              <label className="flex cursor-pointer items-center gap-2 text-xs">
                <input type="checkbox" checked={multi} onChange={(e) => setMulti(e.target.checked)} /> Several can be picked
              </label>
              <p className="text-xs" style={muted}>The field becomes a dropdown that searches your cards in that category. You can still type a name that has no card yet.</p>
            </div>
          )}
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
          <Button type="submit" disabled={!ok}>Add Field</Button>
        </div>
      </form>
    </div>
  );
}
