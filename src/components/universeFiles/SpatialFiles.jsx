import React from 'react';
import { Orbit, Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import useBusyAction from '@/hooks/useBusyAction';
import { downloadSpatialArrangement, uploadSpatialArrangement } from '@/lib/spatialFiles';
import FileGroup from '@/components/worldSettings/files/FileGroup';

export default function SpatialFiles({ universe, onChanged }) {
  const { busy, run } = useBusyAction();
  return (
    <FileGroup icon={Orbit} title="Spatial arrangement"
      desc="Where every galaxy, solar system and celestial body sits, and what it orbits. Uploading moves bodies with matching names into place and adds any that are missing."
      upload={{ label: 'Upload arrangement', accept: '.json,application/json', busy: busy === 'upload',
        onFile: (f) => run('upload', async () => { const r = await uploadSpatialArrangement(universe, f); onChanged?.(); return r; },
          (r) => `Arranged ${r.moved} items${r.created ? `, ${r.created} added` : ''}`) }}>
      <Button className="gap-2" disabled={!!busy} onClick={() => run('download', () => downloadSpatialArrangement(universe))}>
        {busy === 'download' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Download arrangement
      </Button>
    </FileGroup>
  );
}