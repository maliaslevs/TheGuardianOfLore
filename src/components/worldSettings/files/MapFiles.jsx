import React, { useEffect, useState } from 'react';
import { Map as MapIcon, Image as ImageIcon, FileJson, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import useBusyAction from '@/hooks/useBusyAction';
import { listMaps, exportMapPng } from '@/lib/worldExport';
import { downloadMapFile, uploadMapFile } from '@/lib/mapFiles';
import FileGroup, { EmptyNote } from './FileGroup';

export default function MapFiles({ world, refreshKey }) {
  const [maps, setMaps] = useState(null);
  const { busy, run } = useBusyAction();
  const reload = () => listMaps(world).then(setMaps);
  useEffect(() => { reload(); }, [world.id, refreshKey]);
  const icon = (key, Icon) => (busy === key ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Icon className="h-3.5 w-3.5" />);

  return (
    <FileGroup icon={MapIcon} title="Maps"
      desc="Download any map, town or floorplan as a picture (PNG, with its rivers, roads, borders and names) or as a map file (.json) with everything on it, which you can upload again here or on another planet. A grayscale heightmap image (lighter = higher) makes a new landmass."
      upload={{ label: 'Upload map', accept: '.json,application/json,image/png,image/jpeg,image/webp', busy: busy === 'upload',
        onFile: (f) => run('upload', async () => { const c = await uploadMapFile(world, f); await reload(); return c; }, (c) => `Added "${c.name}"`) }}>
      {maps === null ? <Loader2 className="h-4 w-4 animate-spin opacity-50" /> : maps.length === 0 ? <EmptyNote>No maps on this planet yet.</EmptyNote> : (
        <div className="divide-y" style={{ borderColor: 'hsl(var(--border))' }}>
          {maps.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="text-sm" style={{ color: 'hsl(var(--card-foreground))' }}>{m._label}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="gap-1.5" disabled={!!busy} onClick={() => run(`png-${m.id}`, () => exportMapPng(m))}>{icon(`png-${m.id}`, ImageIcon)} PNG</Button>
                <Button variant="outline" size="sm" className="gap-1.5" disabled={!!busy} onClick={() => run(`file-${m.id}`, () => downloadMapFile(m))}>{icon(`file-${m.id}`, FileJson)} Map file</Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </FileGroup>
  );
}