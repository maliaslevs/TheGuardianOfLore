import React, { useState } from 'react';
import { Plus, Trash2, Pencil, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

export default function TaxonRankSection({ rank, label, taxa, onAdd, onUpdate, onDelete }) {
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');

  const handleAdd = () => {
    if (!name.trim()) return;
    onAdd(rank, name, description);
    setName('');
    setDescription('');
    setShowAdd(false);
  };

  const startEdit = (t) => {
    setEditingId(t.id);
    setEditName(t.name);
    setEditDesc(t.description || '');
  };

  const saveEdit = () => {
    if (!editName.trim()) return;
    onUpdate(editingId, editName, editDesc);
    setEditingId(null);
  };

  return (
    <div className="rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>{label}</h3>
        <Button variant="outline" size="sm" onClick={() => setShowAdd(!showAdd)} className="gap-1">
          <Plus className="h-3 w-3" /> Add
        </Button>
      </div>

      {showAdd && (
        <div className="mb-3 space-y-2 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))' }}>
          <Input value={name} onChange={e => setName(e.target.value)} placeholder={`${label} name...`} />
          <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Definition / description (optional)..." rows={2} />
          <div className="flex gap-2">
            <Button size="sm" onClick={handleAdd}>Add</Button>
            <Button size="sm" variant="ghost" onClick={() => setShowAdd(false)}>Cancel</Button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {taxa.length === 0 ? (
          <p className="text-sm opacity-40" style={{ color: 'hsl(var(--muted-foreground))' }}>No {label.toLowerCase()} defined yet.</p>
        ) : taxa.map(t => (
          <div key={t.id} className="rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))' }}>
            {editingId === t.id ? (
              <div className="space-y-2">
                <Input value={editName} onChange={e => setEditName(e.target.value)} />
                <Textarea value={editDesc} onChange={e => setEditDesc(e.target.value)} rows={2} />
                <div className="flex gap-2">
                  <Button size="sm" onClick={saveEdit} className="gap-1"><Check className="h-3 w-3" /> Save</Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditingId(null)} className="gap-1"><X className="h-3 w-3" /> Cancel</Button>
                </div>
              </div>
            ) : (
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium" style={{ color: 'hsl(var(--foreground))' }}>{t.name}</p>
                  {t.description && <p className="text-sm opacity-60" style={{ color: 'hsl(var(--muted-foreground))' }}>{t.description}</p>}
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => startEdit(t)}><Pencil className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" onClick={() => onDelete(t.id)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}