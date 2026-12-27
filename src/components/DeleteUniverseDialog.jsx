import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { deleteUniverse } from '@/lib/deleteUniverse';

export default function DeleteUniverseDialog({ universe, onClose, onDeleted }) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const handleDelete = async () => {
    setDeleting(true);
    setError('');
    try {
      await deleteUniverse(universe.id);
      onDeleted();
    } catch (err) {
      console.error(err);
      setError(`Failed to delete universe: ${err?.message || 'please try again.'}`);
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={() => !deleting && onClose()} />
      <div className="relative z-10 w-full max-w-md rounded-2xl border p-6 shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <h2 className="mb-2 flex items-center gap-2 text-xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>
          <Trash2 className="h-5 w-5" style={{ color: 'hsl(var(--destructive))' }} /> Delete "{universe.name}"?
        </h2>
        <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
          This deletes the universe and ALL its contents (planets, lore, maps, documents, boards, media library entries, trade goods, timelines, languages and everything else in it). This cannot be undone.
        </p>
        {error && <p className="mt-3 text-sm" style={{ color: 'hsl(var(--destructive))' }}>{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={deleting}>Cancel</Button>
          <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
            {deleting ? 'Deleting...' : 'Delete Universe'}
          </Button>
        </div>
      </div>
    </div>
  );
}