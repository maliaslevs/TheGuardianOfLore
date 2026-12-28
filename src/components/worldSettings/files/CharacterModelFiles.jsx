import React from 'react';
import { PersonStanding, Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import useBusyAction from '@/hooks/useBusyAction';
import useCharacterAssets from '@/hooks/useCharacterAssets';
import { uploadCharacterModel, downloadCharacterModel, MODEL_ACCEPT } from '@/lib/character/characterModelFiles';
import FileGroup, { EmptyNote } from './FileGroup';

export default function CharacterModelFiles() {
  const [every, reload] = useCharacterAssets(), assets = every.filter((a) => a.file_uri);
  const { busy, run } = useBusyAction();

  return (
    <FileGroup icon={PersonStanding} title="Character models"
      desc="Your 3D model library used by the character creator. Upload GLB, GLTF, OBJ, FBX or STL files to make them available on any character."
      upload={{ label: 'Upload model', accept: MODEL_ACCEPT, busy: busy === 'upload',
        onFile: (f) => run('upload', async () => { const a = await uploadCharacterModel(f); await reload(); return a; }, (a) => `Added "${a.name}" to your model library`) }}>
      {assets.length === 0 ? <EmptyNote>No models uploaded yet.</EmptyNote> : (
        <div className="flex flex-wrap gap-2">
          {assets.map((a) => (
            <Button key={a.id} variant="outline" size="sm" className="gap-1.5" disabled={!!busy} onClick={() => run(a.id, () => downloadCharacterModel(a))}>
              {busy === a.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} {a.name}.{a.format}
            </Button>
          ))}
        </div>
      )}
    </FileGroup>
  );
}