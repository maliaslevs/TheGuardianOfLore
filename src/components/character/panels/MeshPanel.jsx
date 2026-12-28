import React, { useState } from 'react';
import { Upload, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { onHand } from '@/hooks/useCharacterAssets';
import { PLACES } from '@/lib/character/catalog';
import { uploadCharacterModel, MODEL_ACCEPT } from '@/lib/character/characterModelFiles';
import { fresh } from '@/lib/character/gear';
import { WEAR_KINDS, pieceNamed, putOn, takeOff } from '@/lib/character/wearKinds';
import { FieldLabel } from '../controls/OptionChips';
import CustomMeshRow from './CustomMeshRow';
import MeshLibraryRow from './MeshLibraryRow';

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export default function MeshPanel({ a, set, assets, reloadAssets, body }) {
  const [slot, setSlot] = useState('body');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  // (a whole new body has its own hair and clothes: what was fitted to the last one comes off)
  const add = (asset, at = slot) => set(WEAR_KINDS[at] ? putOn(a, asset, at) : { customs: [...(at === 'body' ? a.customs.filter((c) => !WEAR_KINDS[c.slot]) : a.customs), { id: uid(), asset_id: asset.id, slot: at, scale: 1, rotX: 0, rotY: 0, offsetY: at === 'head' ? 0.12 : 0, color: null }] });
  // body part files become the body's part models; others are attached
  const place = (asset) => (slot === 'parts' ? set({ shape: { ...a.shape, kit: `asset:${asset.id}` } }) : add(asset));
  const update = (id, patch) => { const c = a.customs.find((x) => x.id === id); if (patch.slot && c && (WEAR_KINDS[patch.slot] || WEAR_KINDS[c.slot])) { const now = { ...a, ...takeOff(a, c) }, { was, ...same } = c; set({ ...now, ...(WEAR_KINDS[patch.slot] ? putOn(now, { id: c.asset_id }, patch.slot, { scale: 1, color: c.color }) : { customs: [...now.customs, { ...same, ...patch }] }) }); return; } set({ customs: a.customs.map((c) => (c.id === id ? { ...c, ...patch } : c)) }); };

  const library = onHand(assets).sort((x, y) => (x.area === 'decor') - (y.area === 'decor')); // (those for rooms come last)

  const upload = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const worn = slot === 'body' ? pieceNamed(file.name) : WEAR_KINDS[slot] ? slot : '', asset = await uploadCharacterModel(file, 'character', WEAR_KINDS[worn]?.category || ''); if (slot === 'body' && !worn) fresh.add(asset.id); // (its gear is saved by itself, see GearFinder)
      await reloadAssets();
      if (worn) add(asset, worn); else place(asset); // (a dress isn’t a body)
    } catch (err) {
      setError(err.message || 'Upload failed.');
    }
    setUploading(false);
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <FieldLabel>Attach new models to</FieldLabel>
        <select value={slot} onChange={(e) => setSlot(e.target.value)} className="h-9 w-full rounded-md border border-input bg-card px-2 text-sm text-foreground">
          <option value="parts">Body parts (arms, legs, hands, feet…)</option>
          {PLACES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
        {slot === 'parts' && (
          <p className="text-xs text-muted-foreground">A file of body parts modelled on the reference body (Body tab), each part named after it (upperArm_L, foot_R…). It becomes this character's body; choose it for other characters in Body › Body part models.</p>
        )}
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border px-4 py-4 text-sm text-muted-foreground hover:bg-muted">
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          {uploading ? 'Uploading…' : 'Upload 3D model'}
          <input type="file" accept={MODEL_ACCEPT} className="hidden" disabled={uploading} onChange={upload} />
        </label>
        <p className="text-xs text-muted-foreground">GLB, GLTF (single file), VRM, OBJ, FBX or STL. GLB keeps textures best. A full body with bones inside (a “rig”), such as one from Mixamo, Blender, Unreal or VRoid, takes every pose in the Pose tab and holds this character’s gear. A person without bones gets some from the app, so it can walk and be posed too. Pieces that are separate from the body, such as a sword beside it, are saved as gear. Hair, clothes and gear can also be uploaded in their own tabs.</p>
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>
      {a.customs.some((c) => !c.sewn) && (
        <div className="space-y-2">
          <FieldLabel>On this character</FieldLabel>
          {a.customs.filter((c) => !c.sewn).map((c) => (
            <CustomMeshRow key={c.id} item={c} found={body?.found?.item === c.id ? body.found : null} asset={assets.find((x) => x.id === c.asset_id)}
              onChange={(p) => update(c.id, p)} onJoints={async (joints) => { await base44.entities.CharacterAsset.update(c.asset_id, { joints }); await reloadAssets(); }} onRemove={() => set(takeOff(a, c))} />
          ))}
        </div>
      )}
      <div className="space-y-1.5">
        <FieldLabel>Your model library</FieldLabel>
        {library.length === 0 && <p className="text-xs text-muted-foreground">Uploaded models appear here and can be reused on any character.</p>}
        {library.length > 0 && <p className="text-xs text-muted-foreground">Sort, archive or delete them under 3D Models in the Multiversal Library.</p>}
        {library.map((asset) => (
          <MeshLibraryRow key={asset.id} asset={asset} onAdd={() => place(asset)}
            onDeleted={(id) => { set({ customs: a.customs.filter((x) => x.asset_id !== id) }); reloadAssets(); }} />
        ))}
      </div>
    </div>
  );
}