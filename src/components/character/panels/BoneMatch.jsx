import React, { useState } from 'react';
import JointFitter from '@/components/models/JointFitter';
import { NEEDED } from '@/lib/character/rig/modelRig';
import { PART_LABEL, baseOf, sideOf } from '@/lib/character/rig/skeleton';

const label = (id) => { const s = sideOf(id), n = { pelvis: 'Hips', toe: 'Toes' }[baseOf(id)] || PART_LABEL[baseOf(id)] || id; return s ? `${s === 'L' ? 'Left' : 'Right'} ${n.toLowerCase()}` : n; };
const LIST = ['pelvis', 'head', 'neck', ...['upperArm', 'lowerArm', 'hand', 'upperLeg', 'lowerLeg', 'foot', 'toe'].flatMap((b) => [`${b}_L`, `${b}_R`])];

// Whether an uploaded body can be posed, and which of its bones is which where that was not found.
//   asset, onJoints(text): the model, and what keeps where its joints are when it came without bones
export default function BoneMatch({ found, value, onChange, asset, onJoints }) {
  const [open, setOpen] = useState(false), [fitting, setFitting] = useState(false), ok = !found.missing.length, nameOf = (id) => found.bones[id]?.userData?.name || found.bones[id]?.name || '';
  if (found.given) return (
    <div className="space-y-2 border-t border-border pt-2 text-xs"><p className="text-muted-foreground">{found.any ? 'This model came without bones, so the app gave it some: it walks and takes poses.' : 'This model has no bones and stays in one piece.'}</p>
      {asset && onJoints && <button type="button" onClick={() => setFitting(true)} className="rounded-md border border-border px-2 py-1 text-foreground hover:bg-muted">Adjust its joints…</button>}
      {fitting && <JointFitter asset={asset} onSave={onJoints} onClose={() => setFitting(false)} />}</div>
  );
  if (!found.any) return null;
  return (
    <div className="space-y-2 border-t border-border pt-2 text-xs">
      <p className={ok ? 'text-foreground' : 'text-destructive'}>{ok ? 'Its bones were found: pose it in the Pose tab.' : `Not found yet: ${found.missing.map((id) => label(id).toLowerCase()).join(', ')}. Choose ${found.missing.length > 1 ? 'them' : 'it'} below and it can be posed.`}</p>
      <button type="button" aria-expanded={open || !ok} onClick={() => setOpen(!open)} className="text-muted-foreground underline-offset-2 hover:underline">{open || !ok ? 'Which bone is which' : 'Something bends wrong? Match the bones yourself'}</button>
      {(open || !ok) && (
        <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
          {LIST.map((id) => (
            <label key={id} className="flex items-center gap-2"><span className={`w-28 shrink-0 ${found.missing.includes(id) ? 'text-destructive' : 'text-muted-foreground'}`}>{label(id)}{NEEDED.includes(id) ? '' : ' (optional)'}</span>
              <select value={value[id] || nameOf(id)} onChange={(e) => { const { [id]: _was, ...rest } = value; onChange(e.target.value ? { ...rest, [id]: e.target.value } : rest); }} className="h-7 min-w-0 flex-1 rounded border border-input bg-card px-1 text-foreground"><option value="">{value[id] ? 'Find it by its name' : 'Not found'}</option>{found.names.map((n, i) => <option key={`${n}${i}`} value={n}>{n}</option>)}</select>
            </label>
          ))}
          {Object.keys(value).length > 0 && <button type="button" onClick={() => onChange({})} className="text-muted-foreground underline-offset-2 hover:underline">Find them all by name again</button>}
        </div>
      )}
    </div>
  );
}
