import React, { useState } from 'react';
import { X, Search, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

// Pick which characters go on the board — one family line at a time, or all of them.
export default function BoardMemberPicker({ characters, excludeIds, onAdd, onClose, worldNameOf }) {
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState([]);

  const available = characters.filter((c) => !excludeIds.has(c.id));
  const shown = available.filter((c) => c.title.toLowerCase().includes(q.toLowerCase()));
  const toggle = (c) => setPicked((p) => (p.some((x) => x.id === c.id) ? p.filter((x) => x.id !== c.id) : [...p, c]));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 flex max-h-[80vh] w-full max-w-md flex-col rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="font-bold text-card-foreground">Add characters to this board</h2>
          <button onClick={onClose} title="Close" className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
        </div>
        <div className="relative px-5 pt-4">
          <Search className="absolute left-8 top-1/2 mt-2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search characters…" className="pl-9" autoFocus />
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-3">
          {available.length === 0 && <p className="p-4 text-center text-sm text-muted-foreground">Every character is already on this board.</p>}
          {available.length > 0 && shown.length === 0 && <p className="p-4 text-center text-sm text-muted-foreground">Nothing found.</p>}
          {shown.map((c) => {
            const on = picked.some((x) => x.id === c.id);
            return (
              <button key={c.id} onClick={() => toggle(c)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted ${on ? 'bg-muted' : ''}`}>
                <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-border'}`}>{on && <Check className="h-3 w-3" />}</span>
                <span className="flex-1 truncate text-card-foreground">{c.title}</span>
                {worldNameOf?.(c.world_id) && (
                  <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">{worldNameOf(c.world_id)}</span>
                )}
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-border px-5 py-3">
          <button onClick={() => setPicked(shown)} className="text-xs text-muted-foreground hover:text-foreground" title="Select everyone in this list">
            Select {q ? 'matching' : 'all'}
          </button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button disabled={!picked.length} onClick={() => onAdd(picked)}>Add {picked.length || ''} character{picked.length === 1 ? '' : 's'}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}