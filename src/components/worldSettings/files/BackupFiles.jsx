import React from 'react';
import { Archive, Download, FileText, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import useBusyAction from '@/hooks/useBusyAction';
import { exportLore, exportTimeline, exportResources, exportTaxonomy } from '@/lib/worldExport';
import { downloadWorldBackup, restoreWorldBackup } from '@/lib/worldBackup';
import FileGroup from './FileGroup';

const TEXT_EXPORTS = [
  { key: 'lore', label: 'Lore Library', fn: exportLore },
  { key: 'timeline', label: 'Timeline', fn: exportTimeline },
  { key: 'resources', label: 'Resource Bank', fn: exportResources },
  { key: 'taxonomy', label: 'Creature Taxonomy', fn: exportTaxonomy },
];

export default function BackupFiles({ world, onRestored }) {
  const { busy, run } = useBusyAction();
  const icon = (key, Icon) => (busy === key ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />);

  return (
    <FileGroup icon={Archive} title="World backup"
      desc="A full backup (.json) holds this planet's lore, timeline, resources, recipes, taxonomy, maps and rivers. Uploading a backup adds its contents to this planet as new copies."
      upload={{ label: 'Upload backup', accept: '.json,application/json', busy: busy === 'restore',
        onFile: (f) => run('restore', async () => { const n = await restoreWorldBackup(world, f); onRestored?.(); return n; }, (n) => `Restored ${n} records into ${world.name}`) }}>
      <Button className="mb-4 gap-2" disabled={!!busy} onClick={() => run('backup', () => downloadWorldBackup(world))}>
        {icon('backup', Download)} Download full backup
      </Button>
      <p className="mb-4 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>For everything in all your universes, pictures included, use <Link to="/backup" className="underline">Multiverse Backup</Link>.</p>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>Readable text copies</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {TEXT_EXPORTS.map(({ key, label, fn }) => (
          <Button key={key} variant="outline" className="justify-start gap-2" disabled={!!busy} onClick={() => run(key, () => fn(world))}>
            {icon(key, FileText)} {label} (.txt)
          </Button>
        ))}
      </div>
    </FileGroup>
  );
}