import React, { useState } from 'react';
import { X, Plus, Trash2, ArrowUp, ArrowDown, Loader2, Eye, EyeOff } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { sortGroups } from '@/lib/careers';

const box = { borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' };
const muted = { color: 'hsl(var(--muted-foreground))' };

// Add, rename, describe, recolour, reorder, hide and delete job groups.
// Deleting a group asks where its careers go (another group, or ungrouped).
export default function CareerGroupManager({ world, groups, careers, onClose, onChanged }) {
  const [rows, setRows] = useState(() => sortGroups(groups).map((g) => ({ ...g })));
  const [removed, setRemoved] = useState([]); // [{ id, moveTo }]
  const [saving, setSaving] = useState(false);
  const edit = (i, k, v) => setRows((p) => p.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const move = (i, d) => setRows((p) => {
    const j = i + d;
    if (j < 0 || j >= p.length) return p;
    const n = [...p];
    [n[i], n[j]] = [n[j], n[i]];
    return n;
  });
  const count = (id) => careers.filter((c) => c.group_id === id).length;
  const remove = (i) => {
    const r = rows[i];
    if (r.id) setRemoved((p) => [...p, { id: r.id, name: r.name, moveTo: '' }]);
    setRows((p) => p.filter((_, j) => j !== i));
  };

  const save = async () => {
    setSaving(true);
    try {
      const meta = { universe_id: world.universe_id || '', world_id: world.id };
      const idMap = {};
      for (const [i, r] of rows.entries()) {
        const data = { name: (r.name || '').trim() || 'Untitled group', description: (r.description || '').trim(), icon: (r.icon || '').trim(), color: r.color || '', hidden: !!r.hidden, sort_order: i };
        if (r.id) await base44.entities.CareerGroup.update(r.id, data);
        else { const made = await base44.entities.CareerGroup.create({ ...meta, ...data }); idMap[r._tmp] = made.id; }
      }
      for (const x of removed) {
        const target = idMap[x.moveTo] || x.moveTo || '';
        const moving = careers.filter((c) => c.group_id === x.id);
        if (moving.length) await base44.entities.Career.bulkUpdate(moving.map((c) => ({ id: c.id, group_id: target })));
        await base44.entities.CareerGroup.delete(x.id);
      }
      onChanged?.();
      onClose();
    } catch (err) { console.error(err); }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border p-6 shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>Job groups</h2>
          <button onClick={onClose} className="rounded-md p-1 hover:bg-[hsl(var(--muted))]"><X className="h-5 w-5" style={muted} /></button>
        </div>

        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={r.id || r._tmp} className="rounded-xl border p-3" style={{ borderColor: 'hsl(var(--border))', opacity: r.hidden ? 0.6 : 1 }}>
              <div className="flex items-center gap-2">
                <input value={r.icon || ''} onChange={(e) => edit(i, 'icon', e.target.value)} maxLength={4} title="Icon (emoji)" className="w-12 rounded-lg border px-1 py-1.5 text-center text-lg" style={box} />
                <input value={r.name || ''} onChange={(e) => edit(i, 'name', e.target.value)} placeholder="Group name" className="min-w-0 flex-1 rounded-lg border px-3 py-1.5 text-sm font-medium" style={box} />
                <input type="color" value={r.color || '#888888'} onChange={(e) => edit(i, 'color', e.target.value)} title="Colour" className="h-8 w-8 shrink-0 cursor-pointer rounded border-0 bg-transparent" />
                {r.color && <button onClick={() => edit(i, 'color', '')} className="text-[10px]" style={muted} title="Use the theme colour">reset</button>}
                <button onClick={() => edit(i, 'hidden', !r.hidden)} title={r.hidden ? 'Show group' : 'Hide group'} className="rounded p-1 hover:bg-[hsl(var(--muted))]" style={muted}>
                  {r.hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
                <button onClick={() => move(i, -1)} disabled={i === 0} title="Move up" className="rounded p-1 disabled:opacity-30 hover:bg-[hsl(var(--muted))]" style={muted}><ArrowUp className="h-4 w-4" /></button>
                <button onClick={() => move(i, 1)} disabled={i === rows.length - 1} title="Move down" className="rounded p-1 disabled:opacity-30 hover:bg-[hsl(var(--muted))]" style={muted}><ArrowDown className="h-4 w-4" /></button>
                <button onClick={() => remove(i)} title="Delete group" className="rounded p-1 hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--destructive))' }}><Trash2 className="h-4 w-4" /></button>
              </div>
              <input value={r.description || ''} onChange={(e) => edit(i, 'description', e.target.value)} placeholder="What these careers have in common"
                className="mt-2 w-full rounded-lg border px-3 py-1.5 text-xs" style={box} />
              {r.id && <p className="mt-1 text-[11px]" style={muted}>{count(r.id)} {count(r.id) === 1 ? 'career' : 'careers'}</p>}
            </div>
          ))}
          <button onClick={() => setRows((p) => [...p, { _tmp: `new${Date.now()}`, name: '', description: '', icon: '', color: '', hidden: false }])}
            className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed px-2 py-2 text-xs font-medium hover:bg-[hsl(var(--muted))]"
            style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
            <Plus className="h-3 w-3" /> Add group
          </button>
        </div>

        {removed.filter((x) => count(x.id)).length > 0 && (
          <div className="mt-4 space-y-2 rounded-xl p-3" style={{ background: 'hsl(var(--muted))' }}>
            <p className="text-xs font-medium" style={{ color: 'hsl(var(--foreground))' }}>Careers in deleted groups</p>
            {removed.filter((x) => count(x.id)).map((x) => (
              <div key={x.id} className="flex flex-wrap items-center gap-2 text-xs" style={muted}>
                <span>{count(x.id)} from “{x.name}” go to</span>
                <select value={x.moveTo} onChange={(e) => setRemoved((p) => p.map((y) => (y.id === x.id ? { ...y, moveTo: e.target.value } : y)))}
                  className="rounded-lg border px-2 py-1 text-xs" style={box}>
                  <option value="">Ungrouped</option>
                  {rows.map((r) => <option key={r.id || r._tmp} value={r.id || r._tmp}>{r.name || 'Untitled group'}</option>)}
                </select>
              </div>
            ))}
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onClose} className="rounded-lg px-4 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={muted}>Cancel</button>
          <button onClick={save} disabled={saving} className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50"
            style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save groups
          </button>
        </div>
      </div>
    </div>
  );
}
