import React, { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';

// A name that other things point at: it changes when you leave the box or press
// Enter, not on every letter. Escape puts the old name back, and so does
// onRename returning false (an empty name, or one that is already taken).
export default function NameInput({ name, onRename, label = 'Name', className }) {
  const [text, setText] = useState(name);
  useEffect(() => { setText(name); }, [name]);
  return (
    <Input value={text} aria-label={label} className={className} onChange={(e) => setText(e.target.value)}
      onBlur={async () => { if (text !== name && (await onRename(text)) === false) setText(name); }}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } if (e.key === 'Escape') { e.stopPropagation(); setText(name); } }} />
  );
}
