import React, { useState, useEffect } from 'react';
import { Clock, Plus, Trash2, Pencil, Check, X, ChevronUp, ChevronDown } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { getStarCalendar, getWorldCalendar } from '@/lib/calendars';
import { formatUniversalStardate } from '@/lib/universalStardate';
import { newEraSlot, insertEra, reflowEras } from '@/lib/eraStretch';
import useDragSort, { moveItem } from '@/hooks/useDragSort';
import DragHandle from '@/components/DragHandle';
import { confirmDelete } from '@/lib/dialogs';

const PRESET_COLORS = ['#7C3AED', '#06B6D4', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#3B82F6'];

/**
 * Reusable era management modal with full CRUD.
 * Works at universe level (worldId omitted) or world level.
 *
 * @param {string} universeId
 * @param {string} [worldId] - omit for universe-level eras
 * @param {Array} eras - current eras list (already filtered to this universe)
 * @param {Array} [worlds] - for scope selector (universe-level usage)
 * @param {Function} onClose
 * @param {Function} onUpdate - called after any mutation
 */
export default function EraManager({ universeId, worldId, eras, worlds, onClose, onUpdate }) {
  const [selectedScope, setSelectedScope] = useState(worldId || 'universe');
  const [eraList, setEraList] = useState([]);
  const [newName, setNewName] = useState('');
  const [newAbbrev, setNewAbbrev] = useState('');
  const [newColor, setNewColor] = useState('#7C3AED');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editAbbrev, setEditAbbrev] = useState('');
  const [editStart, setEditStart] = useState('');
  const [editColor, setEditColor] = useState('#7C3AED');
  const [calendar, setCalendar] = useState(null);
  const [events, setEvents] = useState([]);
  const [newPos, setNewPos] = useState('end'); // where a new era goes: 'end', 'start' or after an era's id
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [universe, setUniverse] = useState(null); // for its own name for the stardate
  useEffect(() => { if (universeId) base44.entities.Universe.get(universeId).then(setUniverse).catch(() => {}); }, [universeId]);

  const currentWorldId = worldId || (selectedScope === 'universe' ? undefined : selectedScope);

  useEffect(() => {
    const scopeVal = worldId || selectedScope;
    const filtered = eras.filter(e =>
      worldId
        ? e.world_id === worldId
        : (selectedScope === 'universe' ? !e.world_id : e.world_id === selectedScope)
    );
    setEraList([...filtered].sort((a, b) => (a.order_index || 0) - (b.order_index || 0)));
  }, [selectedScope, eras, worldId]);

  useEffect(() => {
    if (!universeId) return;
    let alive = true;
    (async () => {
      try {
        const [cal, evs] = await Promise.all([
          currentWorldId ? getWorldCalendar(currentWorldId) : getStarCalendar(universeId),
          base44.entities.TimelineEvent.filter({ universe_id: universeId }),
        ]);
        if (!alive) return;
        setCalendar(cal);
        setEvents(evs);
      } catch (err) { console.error(err); }
    })();
    return () => { alive = false; };
  }, [universeId, currentWorldId]);

  // A new era starts a year after the last event of the era before it.
  const slot = newEraSlot(eraList, events, calendar, newPos, currentWorldId || null);
  const suggestedStart = slot.start;
  // for the era being edited: a year after the last event of the era before it
  const editIdx = eraList.findIndex(e => e.id === editingId);
  const editSlot = editIdx >= 0 ? newEraSlot(eraList.filter(e => e.id !== editingId), events, calendar, editIdx > 0 ? eraList[editIdx - 1].id : 'start', currentWorldId || null) : null;

  // Fresh eras and events after a change that may have moved them.
  const refresh = async () => {
    const [all, evs] = await Promise.all([
      base44.entities.Era.filter({ universe_id: universeId }),
      base44.entities.TimelineEvent.filter({ universe_id: universeId }),
    ]);
    setEraList(all.filter(e => (e.world_id || '') === (currentWorldId || '')).sort((a, b) => (a.order_index || 0) - (b.order_index || 0)));
    setEvents(evs);
    if (onUpdate) onUpdate();
  };
  const moved = (n) => setNotice(n ? `${n} later era${n === 1 ? '' : 's'} (and ${n === 1 ? 'its' : 'their'} events) moved later to stay after the events before ${n === 1 ? 'it' : 'them'}.` : '');

  const handleAdd = async () => {
    if (!newName.trim() || busy) return;
    setBusy(true);
    try {
      const before = Object.fromEntries(eraList.map(e => [e.id, e.start_stardate]));
      await insertEra({
        universeId, worldId: currentWorldId || null, position: newPos,
        data: { name: newName.trim(), abbreviation: newAbbrev.trim().toUpperCase(), color: newColor },
      });
      const fresh = await base44.entities.Era.filter({ universe_id: universeId });
      moved(fresh.filter(e => e.id in before && Number(e.start_stardate) !== Number(before[e.id])).length);
      setNewName('');
      setNewAbbrev('');
      setNewPos('end');
      await refresh();
    } catch (err) { console.error(err); }
    setBusy(false);
  };

  const handleDelete = async (eraId) => {
    const inEra = await base44.entities.TimelineEvent.filter({ era_id: eraId }).catch(() => []);
    if (!(await confirmDelete(`the era “${eraList.find(e => e.id === eraId)?.name || ''}”`, `${inEra.length ? `${inEra.length} event${inEra.length === 1 ? '' : 's'} in it will stay on the timeline at the same date, with no era. ` : ''}Places, roads and maps set to begin or end in it lose that setting, and borders and painting made only for it stop showing. This cannot be undone.`))) return;
    try {
      for (let i = 0; i < inEra.length; i += 200) await base44.entities.TimelineEvent.bulkUpdate(inEra.slice(i, i + 200).map(e => ({ id: e.id, era_id: '' })));
      await base44.entities.Era.delete(eraId);
      setEraList(eraList.filter(e => e.id !== eraId));
      if (onUpdate) onUpdate();
    } catch (err) { console.error(err); }
  };

  // move the era at `from` to `to` (the arrows, or dragging it by its grip)
  const handleReorder = async (from, to) => {
    if (to < 0 || to >= eraList.length || to === from) return;
    const newList = moveItem(eraList, from, to);
    setEraList(newList);
    try {
      await base44.entities.Era.bulkUpdate(newList.map((e, i) => ({ id: e.id, order_index: i })));
      moved(await reflowEras({ universeId, worldId: currentWorldId || null }));
      await refresh();
    } catch (err) { console.error(err); }
  };

  const eraSort = useDragSort({ onDrop: handleReorder });
  const startEdit = (era) => {
    setEditingId(era.id);
    setEditName(era.name);
    setEditAbbrev(era.abbreviation || '');
    setEditStart(era.start_stardate != null ? String(era.start_stardate) : '');
    setEditColor(era.color || '#7C3AED');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName('');
    setEditAbbrev('');
    setEditStart('');
  };

  const saveEdit = async (eraId) => {
    if (!editName.trim()) return;
    try {
      const updated = await base44.entities.Era.update(eraId, {
        name: editName.trim(),
        abbreviation: editAbbrev.trim().toUpperCase(),
        // Left empty: the first era starts where the calendar does, a later one right after the era before it.
        start_stardate: editStart.trim() === '' ? (editSlot?.after ? editSlot.start : null) : Number(editStart) || 0,
        color: editColor,
      });
      setEraList(prev => prev.map(e => e.id === eraId ? updated : e));
      setEditingId(null);
      moved(await reflowEras({ universeId, worldId: currentWorldId || null }));
      await refresh();
    } catch (err) { console.error(err); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <h2 className="flex items-center gap-2 text-xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>
            <Clock className="h-5 w-5" /> Manage Eras
          </h2>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {!worldId && worlds && worlds.length > 0 && (
            <div className="mb-4">
              <Label>Scope</Label>
              <Select value={selectedScope} onValueChange={setSelectedScope}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="universe">Universe-wide</SelectItem>
                  {worlds.map(w => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="mb-2 text-xs uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>
            {worldId ? "This Planet's Eras" : selectedScope === 'universe' ? 'Universe-wide Eras' : "Planet's Eras"} ({eraList.length})
          </div>

          <div className="space-y-2">
            {eraList.length === 0 ? (
              <p className="py-6 text-center text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>No eras yet. Add one below.</p>
            ) : eraList.map((era, idx) => (
              <div key={era.id} {...eraSort.item(idx)} className="rounded-lg border p-2" style={{ borderColor: 'hsl(var(--border))', ...eraSort.style(idx) }}>
                {editingId === era.id ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <input type="color" value={editColor} onChange={e => setEditColor(e.target.value)} className="h-7 w-7 cursor-pointer rounded border-0 bg-transparent p-0" />
                      <Input value={editName} onChange={e => setEditName(e.target.value)} className="flex-1" autoFocus onKeyDown={e => { if (e.key === 'Enter') saveEdit(era.id); }} />
                      <Input value={editAbbrev} onChange={e => setEditAbbrev(e.target.value)} className="w-16 text-center" placeholder="Abbr." maxLength={6} />
                      <Button size="icon" variant="ghost" onClick={() => saveEdit(era.id)} className="h-7 w-7"><Check className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" onClick={cancelEdit} className="h-7 w-7"><X className="h-4 w-4" /></Button>
                    </div>
                    <div>
                      <Label className="text-xs">Era Start Stardate</Label>
                      <Input type="number" step="0.01" value={editStart} onChange={e => setEditStart(e.target.value)} className="mt-1 h-8 text-sm tabular-nums" placeholder={editSlot?.after ? String(editSlot.start) : 'Where the calendar starts'} />
                      <p className="mt-0.5 text-[11px]" style={{ color: 'hsl(var(--muted-foreground))' }}>
                        Universal Stardate at this era's Year 0.{editSlot?.after ? ` A year after the last event in ${editSlot.after.name}: ${formatUniversalStardate(editSlot.start, universe)}. An earlier start moves back to that, and later eras move along if this one runs into them. Leave it empty to follow straight on.` : ` Leave it empty to start where the calendar does (${formatUniversalStardate(calendar?.epoch_stardate || 0, universe)}).`}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      {PRESET_COLORS.map(c => (
                        <button key={c} onClick={() => setEditColor(c)} className="h-5 w-5 rounded-full border-2" style={{ background: c, borderColor: editColor === c ? 'hsl(var(--foreground))' : 'transparent' }} />
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <DragHandle {...eraSort.handle(idx)} />
                    <div className="h-4 w-4 rounded-full" style={{ background: era.color }} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-1.5">
                        <span className="truncate text-sm" style={{ color: 'hsl(var(--foreground))' }}>{era.name}</span>
                        {era.abbreviation && (
                          <span className="shrink-0 rounded px-1 text-[10px] font-semibold" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>{era.abbreviation}</span>
                        )}
                      </div>
                      {era.start_stardate != null && (
                        <p className="text-[10px] tabular-nums" style={{ color: 'hsl(var(--muted-foreground))' }}>
                          Starts {formatUniversalStardate(era.start_stardate, universe)}
                        </p>
                      )}
                    </div>
                    <button onClick={() => startEdit(era)} className="rounded p-1 hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--muted-foreground))' }}><Pencil className="h-3.5 w-3.5" /></button>
                    <div className="flex flex-col">
                      <button onClick={() => handleReorder(idx, idx - 1)} disabled={idx === 0} className="text-xs disabled:opacity-30" style={{ color: 'hsl(var(--muted-foreground))' }}><ChevronUp className="h-3 w-3" /></button>
                      <button onClick={() => handleReorder(idx, idx + 1)} disabled={idx === eraList.length - 1} className="text-xs disabled:opacity-30" style={{ color: 'hsl(var(--muted-foreground))' }}><ChevronDown className="h-3 w-3" /></button>
                    </div>
                    <button onClick={() => handleDelete(era.id)} className="rounded p-1 hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--destructive))' }}><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="mt-4 border-t pt-4" style={{ borderColor: 'hsl(var(--border))' }}>
            <Label className="mb-2 block">Add New Era</Label>
            {eraList.length > 0 && (
              <select value={newPos} onChange={e => setNewPos(e.target.value)}
                className="mb-2 h-9 w-full rounded-md border bg-transparent px-2 text-sm" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))', background: 'hsl(var(--card))' }}>
                <option value="end">At the end</option>
                <option value="start">At the beginning</option>
                {eraList.slice(0, -1).map(e => <option key={e.id} value={e.id}>Between {e.name} and {eraList[eraList.findIndex(x => x.id === e.id) + 1]?.name}</option>)}
              </select>
            )}
            <div className="flex gap-2">
              <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Era name..." className="flex-1" onKeyDown={e => { if (e.key === 'Enter') handleAdd(); }} />
              <Input value={newAbbrev} onChange={e => setNewAbbrev(e.target.value)} placeholder="Abbr." className="w-16 text-center" maxLength={6} onKeyDown={e => { if (e.key === 'Enter') handleAdd(); }} />
              <Button onClick={handleAdd} size="sm" disabled={busy} className="shrink-0 gap-1"><Plus className="h-4 w-4" /> Add</Button>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <div className="flex gap-1">
                {PRESET_COLORS.map(c => (
                  <button key={c} onClick={() => setNewColor(c)} className="h-6 w-6 rounded-full border-2" style={{ background: c, borderColor: newColor === c ? 'hsl(var(--foreground))' : 'transparent' }} />
                ))}
              </div>
              <span className="text-[11px] tabular-nums" style={{ color: 'hsl(var(--muted-foreground))' }}>
                Begins {formatUniversalStardate(suggestedStart, universe)}
              </span>
            </div>
            <p className="mt-1 text-[11px]" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {slot.after
                ? `Starts one year after the last event in ${slot.after.name}.${newPos !== 'end' ? ' The eras after it, and their events, move later if they need to make room.' : ''}`
                : eraList.length ? 'Starts one year before the first era.' : 'Starts one year after the latest event.'}
              {' '}Each era's own years restart at 0.
            </p>
            {notice && <p className="mt-2 rounded-md px-2 py-1 text-[11px]" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}>{notice}</p>}
          </div>
        </div>

        <div className="flex justify-end border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <Button variant="outline" onClick={() => { if (onUpdate) onUpdate(); onClose(); }}>Done</Button>
        </div>
      </div>
    </div>
  );
}