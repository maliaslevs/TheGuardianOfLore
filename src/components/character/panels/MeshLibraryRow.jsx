import React, { useState } from 'react';
import { Plus, Trash2, Box } from 'lucide-react';
import { base44 } from '@/api/base44Client';

// One uploaded model in the library: attach it to the character or delete it.
export default function MeshLibraryRow({ asset, onAdd, onDeleted }) {
  const [confirming, setConfirming] = useState(false);
  const remove = async () => {
    await base44.entities.CharacterAsset.delete(asset.id);
    onDeleted(asset.id);
  };
  return (
    <div className="flex items-center gap-2 rounded-md border border-border bg-background px-2.5 py-1.5">
      {asset.picture ? <img src={asset.picture} alt="" className="h-7 w-7 shrink-0 object-contain" /> : <Box className="h-4 w-4 shrink-0 text-muted-foreground" />}
      <span className="flex-1 truncate text-sm text-foreground">{asset.name}</span>
      <span className="rounded bg-muted px-1.5 text-[10px] uppercase text-muted-foreground">{asset.format}</span>
      {confirming ? (
        <>
          <button type="button" onClick={remove} className="text-xs font-medium text-destructive">Delete</button>
          <button type="button" onClick={() => setConfirming(false)} className="text-xs text-muted-foreground">Cancel</button>
        </>
      ) : (
        <>
          <button type="button" onClick={onAdd} title="Add to character" className="text-primary hover:opacity-80"><Plus className="h-4 w-4" /></button>
          <button type="button" onClick={() => setConfirming(true)} title="Delete from library" className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
        </>
      )}
    </div>
  );
}