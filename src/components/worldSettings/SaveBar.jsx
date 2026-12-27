import React from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function SaveBar({ onSave, saving, saved }) {
  return (
    <div className="sticky bottom-0 mt-8 flex justify-end gap-2 border-t py-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))' }}>
      {saved && <span className="flex items-center gap-1 text-sm" style={{ color: 'hsl(var(--primary))' }}><Check className="h-4 w-4" /> Saved!</span>}
      <Button onClick={onSave} disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</Button>
    </div>
  );
}