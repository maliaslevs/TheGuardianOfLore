import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function NameDialog({ label, onSubmit, onCancel, submitLabel = 'Create', initialValue = '' }) {
  const [name, setName] = useState(initialValue);
  const submit = (e) => { e.preventDefault(); if (name.trim()) onSubmit(name.trim()); };
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onCancel} />
      <form onSubmit={submit} className="relative z-10 w-full max-w-md rounded-2xl border p-6 shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <h2 className="mb-4 text-xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{label}</h2>
        <Input autoFocus onFocus={(e) => e.target.select()} value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter a name" style={{ color: 'hsl(var(--foreground))' }} />
        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
          <Button type="submit" disabled={!name.trim()}>{submitLabel}</Button>
        </div>
      </form>
    </div>
  );
}