import React, { useState } from 'react';
import { ArrowDownUp } from 'lucide-react';
import SectionHeader from './SectionHeader';
import BackupFiles from './files/BackupFiles';
import MapFiles from './files/MapFiles';
import TemplateFiles from './files/TemplateFiles';
import CharacterModelFiles from './files/CharacterModelFiles';
import LoreImportFiles from './files/LoreImportFiles';

export default function FilesSection({ world, onWorldChange }) {
  const [refreshKey, setRefreshKey] = useState(0);
  return (
    <>
      <SectionHeader icon={ArrowDownUp} title="Downloads & Uploads"
        desc="Save copies of this planet's content to your computer, or bring files back in." />
      <div className="space-y-5">
        <LoreImportFiles world={world} />
        <BackupFiles world={world} onRestored={(changed) => { setRefreshKey((k) => k + 1); if (changed) onWorldChange?.({ ...world, ...changed }); }} />
        <MapFiles world={world} refreshKey={refreshKey} />
        <TemplateFiles world={world} />
        <CharacterModelFiles />
      </div>
    </>
  );
}