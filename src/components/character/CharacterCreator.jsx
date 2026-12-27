import React, { useRef, useState } from 'react';
import { Download, RotateCcw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { base44 } from '@/api/base44Client';
import { parseAppearance } from '@/lib/character/catalog';
import useCharacterAssets from '@/hooks/useCharacterAssets';
import CharacterViewport from './CharacterViewport';
import BodyPanel from './panels/BodyPanel';
import HeadPanel from './panels/HeadPanel';
import OutfitPanel from './panels/OutfitPanel';
import GearPanel from './panels/GearPanel';
import MeshPanel from './panels/MeshPanel';
import { editTargets } from '@/lib/character/rig/bodyShape';
import { downloadFigure } from '@/lib/character/rig/exportRig';

const TABS = [
  { id: 'body', label: 'Body', Panel: BodyPanel },
  { id: 'head', label: 'Head', Panel: HeadPanel },
  { id: 'outfit', label: 'Outfit', Panel: OutfitPanel },
  { id: 'gear', label: 'Gear', Panel: GearPanel },
  { id: 'models', label: '3D Models', Panel: MeshPanel },
];

export default function CharacterCreator({ entry, onClose, onSaved }) {
  const [a, setA] = useState(() => parseAppearance(entry.appearance));
  const [tab, setTab] = useState('body');
  const [saving, setSaving] = useState(false);
  const [part, setPart] = useState(null); // the body part being edited (a bone id)
  const figureRef = useRef(null);
  const [assets, reloadAssets] = useCharacterAssets();
  const set = (patch) => setA((prev) => ({ ...prev, ...patch }));
  const { Panel } = TABS.find((t) => t.id === tab);

  const save = async () => {
    setSaving(true);
    const updated = await base44.entities.LoreEntry.update(entry.id, { appearance: JSON.stringify(a) });
    setSaving(false);
    onSaved(updated);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background md:flex-row">
      <div className="relative h-[45vh] shrink-0 bg-gradient-to-b from-muted to-background md:h-auto md:flex-1">
        <CharacterViewport appearance={a} assets={assets} className="absolute inset-0" figureRef={figureRef}
          selected={tab === 'body' && part ? editTargets(part, a.shape) : []}
          onPickPart={(id) => { setPart(id); if (id) setTab('body'); }} />
        <div className="pointer-events-none absolute left-4 top-4">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Character Creator</p>
          <h2 className="text-xl font-bold text-foreground">{entry.title}</h2>
        </div>
        <div className="absolute right-4 top-4 flex gap-2">
          <Button variant="outline" size="sm" onClick={() => downloadFigure(figureRef.current, entry.title)} className="gap-1" title="Download this character as a 3D file (.glb) for Blender or 3D printing"><Download className="h-3.5 w-3.5" />.glb</Button>
          <Button variant="outline" size="sm" onClick={() => setA(parseAppearance(''))} className="gap-1"><RotateCcw className="h-3.5 w-3.5" />Reset</Button>
          <Button variant="outline" size="icon" onClick={onClose} className="h-8 w-8 md:hidden"><X className="h-4 w-4" /></Button>
        </div>
      </div>
      <aside className="flex min-h-0 flex-1 flex-col border-t border-border bg-card md:w-[380px] md:flex-none md:border-l md:border-t-0">
        <div className="flex gap-1 overflow-x-auto border-b border-border p-2">
          {TABS.map((t) => (
            <button key={t.id} type="button" onClick={() => setTab(t.id)}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium ${tab === t.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          <Panel a={a} set={set} assets={assets} reloadAssets={reloadAssets} part={part} setPart={setPart} />
        </div>
        <div className="flex justify-end gap-2 border-t border-border p-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save appearance'}</Button>
        </div>
      </aside>
    </div>
  );
}