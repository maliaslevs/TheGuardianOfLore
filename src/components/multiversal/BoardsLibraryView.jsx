import LoadingTale from '@/components/LoadingTale';
import { fetchAll } from '@/lib/fetchAll';
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutDashboard, Search, Plus, Pencil, Trash2, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import PlanetSelect, { universeOfWorld } from '@/components/multiversal/PlanetSelect';
import { confirmDialog } from '@/lib/dialogs';
import { base44 } from '@/api/base44Client';
import { Input } from '@/components/ui/input';
import useMultiSelect from '@/hooks/useMultiSelect';
import SelectBox from '@/components/SelectBox';
import SelectionBar from '@/components/SelectionBar';
import { parseBoardTheme, resolveBoardTheme } from '@/lib/boardThemes';

// Every board on every planet (or one universe's), grouped by universe.
export default function BoardsLibraryView({ universes, worlds, universeId = '' }) {
  const [boards, setBoards] = useState(null);
  const [counts, setCounts] = useState({});
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newWorld, setNewWorld] = useState('');
  const [renaming, setRenaming] = useState(null); // { id, name }
  const sel = useMultiSelect();

  useEffect(() => {
    (async () => {
      const [b, cards] = await Promise.all([
        base44.entities.Board.list('-updated_date', 2000).catch(() => []),
        fetchAll(base44.entities.TimelineBoardCard, null, '-updated_date').catch(() => []),
      ]);
      const c = {};
      cards.forEach((card) => { if (card.board_id?.startsWith('board:')) c[card.board_id.slice(6)] = (c[card.board_id.slice(6)] || 0) + 1; });
      setCounts(c);
      setBoards(b);
    })();
  }, []);

  const worldOf = (id) => worlds.find((w) => w.id === id);
  const uniOf = (b) => b.universe_id || worldOf(b.world_id)?.universe_id || '';
  const groups = useMemo(() => {
    const list = (boards || [])
      .filter((b) => !universeId || uniOf(b) === universeId)
      .filter((b) => `${b.name} ${b.description || ''} ${worldOf(b.world_id)?.name || ''}`.toLowerCase().includes(q.trim().toLowerCase()))
      .sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base', numeric: true }));
    const map = new Map();
    for (const b of list) {
      const uid = uniOf(b);
      if (!map.has(uid)) map.set(uid, []);
      map.get(uid).push(b);
    }
    return [...map.entries()].map(([uid, items]) => ({ universe: universes.find((u) => u.id === uid), items }));
  }, [boards, q, universeId, universes, worlds]); // eslint-disable-line

  const create = async (e) => {
    e.preventDefault();
    if (!newName.trim() || !newWorld) return;
    const order = (boards || []).filter((b) => b.world_id === newWorld).length;
    const rec = await base44.entities.Board.create({ world_id: newWorld, universe_id: universeOfWorld(worlds, newWorld), name: newName.trim(), order }).catch((err) => { console.error(err); return null; });
    if (rec) setBoards((prev) => [rec, ...(prev || [])]);
    setAdding(false); setNewName('');
  };
  const rename = async () => {
    const { id, name } = renaming;
    setRenaming(null);
    if (!name.trim()) return;
    setBoards((prev) => prev.map((x) => (x.id === id ? { ...x, name: name.trim() } : x)));
    await base44.entities.Board.update(id, { name: name.trim() }).catch((err) => console.error(err));
  };
  const remove = async (b) => {
    if (!(await confirmDialog({ title: `Delete the board “${b.name}”?`, message: "Everything on the board is removed. This can't be undone. (Lore cards, pictures, documents and maps themselves aren't deleted.)", danger: true }))) return;
    setBoards((prev) => prev.filter((x) => x.id !== b.id));
    const bid = `board:${b.id}`;
    await Promise.all([
      base44.entities.Board.delete(b.id),
      base44.entities.TimelineBoardCard.deleteMany({ board_id: bid }).catch(() => {}),
      base44.entities.TimelineBoardLink.deleteMany({ board_id: bid }).catch(() => {}),
    ]).catch((err) => console.error(err));
  };

  const shownIds = groups.flatMap((g) => g.items.map((b) => b.id));
  const deleteSelected = async () => {
    const list = (boards || []).filter((b) => sel.has(b.id));
    if (!list.length || !(await confirmDialog({ title: `Delete ${list.length} board${list.length === 1 ? '' : 's'}?`, message: "Everything on them is removed. This can't be undone. (Lore cards, pictures, documents and maps themselves aren't deleted.)", danger: true }))) return;
    setBoards((prev) => prev.filter((b) => !sel.has(b.id)));
    sel.clear();
    await Promise.all(list.flatMap((b) => [
      base44.entities.Board.delete(b.id),
      base44.entities.TimelineBoardCard.deleteMany({ board_id: `board:${b.id}` }).catch(() => {}),
      base44.entities.TimelineBoardLink.deleteMany({ board_id: `board:${b.id}` }).catch(() => {}),
    ])).catch((err) => console.error(err));
  };

  const muted = { color: 'hsl(var(--muted-foreground))' };
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search boards…" className="pl-9" />
        </div>
        <Button className="ml-auto gap-2" onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> New Board</Button>
      </div>
      {adding && (
        <form onSubmit={create} className="mb-6 flex flex-wrap items-end gap-3 rounded-xl border p-4" style={{ borderColor: 'hsl(var(--primary))', background: 'hsl(var(--card))' }}>
          <label className="min-w-[12rem] flex-1 text-xs" style={muted}>Name
            <Input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. The war council" className="mt-1" />
          </label>
          <label className="min-w-[12rem] flex-1 text-xs" style={muted}>On the planet
            <PlanetSelect value={newWorld} onChange={setNewWorld} universes={universes} worlds={worlds} universeId={universeId} className="mt-1" />
          </label>
          <Button type="button" variant="outline" onClick={() => setAdding(false)}>Cancel</Button>
          <Button type="submit" disabled={!newName.trim() || !newWorld}>Create</Button>
        </form>
      )}
      <SelectionBar count={sel.count} total={shownIds.length} noun="board" onSelectAll={() => sel.selectAll(shownIds)} onClear={sel.clear}>
        <Button size="sm" variant="destructive" className="gap-1.5" onClick={deleteSelected}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
      </SelectionBar>
      {!boards ? (
        <div className="flex justify-center py-24"><LoadingTale /></div>
      ) : groups.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-24 text-center" style={{ borderColor: 'hsl(var(--border))' }}>
          <LayoutDashboard className="mb-3 h-14 w-14 opacity-20" />
          <p className="text-sm" style={muted}>{boards.length ? 'No boards match.' : 'No boards yet. Make one with New Board.'}</p>
        </div>
      ) : groups.map(({ universe, items }) => (
        <section key={universe?.id || 'unknown'} className="mb-8">
          <h2 className="mb-3 text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>{universe?.name || 'Unknown universe'} <span className="text-sm font-normal" style={muted}>· {items.length} board{items.length === 1 ? '' : 's'}</span></h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((b) => {
              const look = resolveBoardTheme(parseBoardTheme(b.theme));
              const n = counts[b.id] || 0;
              return (
                <div key={b.id} className="group relative rounded-xl" style={sel.has(b.id) ? { boxShadow: '0 0 0 2px hsl(var(--primary))' } : undefined}>
                {renaming?.id !== b.id && <SelectBox checked={sel.has(b.id)} show={sel.count > 0} onToggle={(e) => sel.toggle(b.id, e, shownIds)} className="left-4 top-1/2 -translate-y-1/2" />}
                {renaming?.id === b.id ? (
                  <form onSubmit={(e) => { e.preventDefault(); rename(); }} className="flex items-center gap-1 rounded-xl border p-2" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--primary))' }}>
                    <Input autoFocus value={renaming.name} onChange={(e) => setRenaming({ ...renaming, name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Escape') setRenaming(null); }} className="h-8" />
                    <button type="submit" className="rounded p-1.5 hover:bg-[hsl(var(--muted))]" title="Save"><Check className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} /></button>
                    <button type="button" onClick={() => setRenaming(null)} className="rounded p-1.5 hover:bg-[hsl(var(--muted))]" title="Cancel"><X className="h-4 w-4" style={muted} /></button>
                  </form>
                ) : (
                <Link to={`/world/${b.world_id}/boards/${b.id}`} onClick={(e) => { if (sel.count > 0 || e.shiftKey) { e.preventDefault(); sel.toggle(b.id, e, shownIds); } }}
                  className="flex items-stretch overflow-hidden rounded-xl border transition hover:-translate-y-0.5 hover:shadow-lg"
                  style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
                  <div className="w-2 shrink-0" style={{ background: look?.colors?.accent || b.color || 'hsl(var(--primary))' }} />
                  <div className="flex min-w-0 flex-1 items-center gap-3 p-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg" style={{ background: look?.colors?.canvas || 'hsl(var(--muted))' }}>
                      <LayoutDashboard className="h-5 w-5" style={{ color: look?.colors?.text || 'hsl(var(--primary))' }} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold" style={{ color: 'hsl(var(--card-foreground))' }}>{b.name}</p>
                      <p className="truncate text-[11px]" style={muted}>{worldOf(b.world_id)?.name || 'Planet'} · {n} element{n === 1 ? '' : 's'}</p>
                    </div>
                  </div>
                </Link>
                )}
                {renaming?.id !== b.id && (
                  <div className="absolute right-2 top-2 flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                    <button type="button" onClick={() => setRenaming({ id: b.id, name: b.name || '' })} className="rounded-md p-1.5 hover:bg-[hsl(var(--muted))]" style={{ background: 'hsl(var(--card))' }} title="Rename"><Pencil className="h-3.5 w-3.5" style={muted} /></button>
                    <button type="button" onClick={() => remove(b)} className="rounded-md p-1.5 hover:bg-[hsl(var(--muted))]" style={{ background: 'hsl(var(--card))' }} title="Delete this board"><Trash2 className="h-3.5 w-3.5" style={{ color: 'hsl(var(--destructive))' }} /></button>
                  </div>
                )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
