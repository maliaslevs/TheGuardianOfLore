import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const TITLES = { parent: 'Add a parent', sibling: 'Add a sibling', cousin: 'Add a cousin' };
const PLACEHOLDERS = { parent: "Parent's name", sibling: "Sibling's name", cousin: "Cousin's name" };

// Names a new relative of a character and, for a cousin, which aunt or uncle they descend from.
export default function AddRelativeDialog({ anchorName, relation, aunts = [], canAddCousin, onSubmit, onCancel }) {
  const [name, setName] = useState('');
  const [auntId, setAuntId] = useState(aunts[0]?.id || 'new');
  const [newAunt, setNewAunt] = useState('');
  const cousin = relation === 'cousin';
  const ready = !!name.trim() && (!cousin || (canAddCousin && (auntId !== 'new' || !!newAunt.trim())));

  const submit = (e) => {
    e.preventDefault();
    if (!ready) return;
    onSubmit({
      name: name.trim(),
      auntUncle: cousin && auntId !== 'new' ? aunts.find((a) => a.id === auntId) || null : null,
      newAuntUncleName: cousin && auntId === 'new' ? newAunt.trim() : '',
    });
  };

  const hint = relation === 'parent'
    ? `“${anchorName}” gets the new name in their Parent(s) field.`
    : relation === 'sibling'
      ? `The new character is given ${anchorName}'s parents, so the two read as siblings.`
      : `The cousin is placed under an aunt or uncle — a sibling of ${anchorName}'s parent.`;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onCancel} />
      <form onSubmit={submit} className="relative z-10 w-full max-w-md rounded-2xl border p-6 shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <h2 className="text-xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{TITLES[relation]} of {anchorName}</h2>
        <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>The lore entry is created and linked for you.</p>

        <div className="mt-5 space-y-2">
          <Label htmlFor="relative-name">Name</Label>
          <Input id="relative-name" autoFocus value={name} onChange={(e) => setName(e.target.value)}
            placeholder={PLACEHOLDERS[relation]} style={{ color: 'hsl(var(--foreground))' }} />
        </div>

        {cousin && (
          <div className="mt-4 space-y-2">
            <Label htmlFor="relative-aunt">Aunt or uncle</Label>
            {!canAddCousin ? (
              <p className="rounded-lg border border-dashed px-3 py-2 text-xs" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
                A cousin is only related through a parent, and {anchorName} has none yet. Add a parent first.
              </p>
            ) : (
              <>
                <select id="relative-aunt" value={auntId} onChange={(e) => setAuntId(e.target.value)}
                  className="h-9 w-full rounded-md border bg-transparent px-3 text-sm" style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
                  {aunts.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
                  <option value="new">New aunt or uncle…</option>
                </select>
                {auntId === 'new' && (
                  <Input value={newAunt} onChange={(e) => setNewAunt(e.target.value)} placeholder="Aunt or uncle's name"
                    style={{ color: 'hsl(var(--foreground))' }} />
                )}
              </>
            )}
          </div>
        )}

        <p className="mt-4 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{hint}</p>

        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
          <Button type="submit" disabled={!ready}>Create</Button>
        </div>
      </form>
    </div>
  );
}