import React from 'react';
import { MAKES, usualMake } from '@/lib/stairTheme';

// What some stairs are made of: like the room they lead to, the room they stand in, the floor under them, or as their kind comes.
//   far: it is their other end, on the floor they lead to: 'above' or 'below' is where they stand
//   kind · fl, sm: what is chosen (see lib/stairTheme.js) · onChange({ fl, sm }): undefined is the usual way
export default function StairMakeFields({ kind, fl, sm, onChange, far = '', className = '', fieldClass = '' }) {
  const usual = usualMake(kind), now = fl ? 'floor' : sm || usual;
  return (
    <label className={`block ${className}`}>Made to match
      <select value={now} onChange={(e) => { const v = e.target.value; onChange({ fl: v === 'floor' ? 1 : undefined, sm: v === 'floor' || v === usual ? undefined : v }); }} className={`mt-1 w-full ${fieldClass}`}>
        {(far ? [['to', 'This room'], ['here', `The room ${far}`], ['own', 'Their own look']] : MAKES).map(([k, name]) => <option key={k} value={k}>{name}{k === usual ? ' (usual)' : ''}</option>)}
      </select>
    </label>
  );
}
