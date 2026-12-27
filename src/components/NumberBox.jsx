import React, { useState } from 'react';
import { Input } from '@/components/ui/input';

// A number that counts on Enter or on leaving the box, so typing "12" is never
// read as "1" on the way. Anything that is not a number puts the old one back.
export default function NumberBox({ value, onChange, min = -Infinity, max = Infinity, ...rest }) {
  const [typed, setTyped] = useState(null); // null = not typing
  const apply = () => {
    if (typed === null) return;
    const n = Number(typed);
    if (typed.trim() !== '' && !Number.isNaN(n)) { const v = Math.min(max, Math.max(min, n)); if (v !== Number(value)) onChange(v); }
    setTyped(null);
  };
  return (
    <Input type="number" {...rest} min={Number.isFinite(min) ? min : undefined} max={Number.isFinite(max) ? max : undefined} value={typed ?? value}
      onChange={(e) => setTyped(e.target.value)} onBlur={apply} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } }} />
  );
}
