import React, { useEffect, useRef, useState } from 'react';
import FencePicker from '@/components/map/FencePicker';

// The fence round a room, chosen while standing in it. A slider or colour is shown at once here, and built when let go.
//   at: where it stands · value: a fence's style · onChange(patch)
//   only: it is for one stretch, picked with Paint
export default function FenceSettings({ value, at, onChange, only = false }) {
  const [draft, setDraft] = useState(null), now = useRef(null);
  useEffect(() => { now.current = null; setDraft(null); }, [value]);
  const live = (patch) => { now.current = { ...now.current, ...patch }; setDraft(now.current); };
  return (
    <div>
      <h3 className="mb-1 font-bold">Fence or courtyard wall</h3>
      <FencePicker dark colour at={at} value={{ ...value, ...draft }} onLive={live} onCommit={() => { const p = now.current; if (!p) return; now.current = null; onChange(p); }} />
      <p className="mt-1 opacity-70">{only ? 'Only this stretch changes.' : 'This is every fence and low wall round this room. For one stretch only, open Paint and click it.'}</p>
    </div>
  );
}
