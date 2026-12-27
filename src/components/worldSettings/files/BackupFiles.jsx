import React from 'react';
import { Archive, Download, FileText, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import useBusyAction from '@/hooks/useBusyAction';
import { exportLore, exportTimeline, exportResources, exportTaxonomy } from '@/lib/worldExport';
import { confirmDialog } from '@/lib/dialogs';
import { downloadWorldBackup, lookBeforeRestore, readWorldBackup, restoreWorldBackup } from '@/lib/worldBackup';
import FileGroup from './FileGroup';

const TEXT_EXPORTS = [
  { key: 'lore', label: 'Lore Library', fn: exportLore },
  { key: 'timeline', label: 'Timeline', fn: exportTimeline },
  { key: 'resources', label: 'Resource Bank', fn: exportResources },
  { key: 'taxonomy', label: 'Creature Taxonomy', fn: exportTaxonomy },
];

export default function BackupFiles({ world, onRestored }) {
  const { busy, run } = useBusyAction();
  // Says what is in the file and asks how to add it; null when cancelled.
  const restore = async (file) => {
    const data = await readWorldBackup(file), look = await lookBeforeRestore(world, data);
    const n = (t) => data.records[t]?.length || 0;
    const parts = [[n('LoreEntry'), 'lore card'], [n('WorldMap') + n('Continent'), 'map'], [n('TimelineEvent'), 'event'], [n('TradeGood'), 'resource'], [n('Language'), 'language'], [n('Document'), 'document']].filter(([k]) => k).map(([k, w]) => `${k} ${w}${k === 1 ? '' : 's'}`);
    const day = data.exported_at ? new Date(data.exported_at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    const answer = await confirmDialog({
      title: `Add this backup to ${world.name}?`, confirmLabel: 'Restore',
      message: `A backup of ${data.world.name || 'a planet'}${day ? ` from ${day}` : ''}: ${look.total} records${parts.length ? `, with ${parts.join(', ')}` : ''}.\n\nNothing on ${world.name} is deleted.`,
      ticks: [
        ...(look.still ? [{ key: 'missing', on: true, label: 'Only bring back what’s missing', hint: `${look.still} of these are still here and are left as they are now. Unticked, everything is added as new copies.` }] : []),
        ...(Object.keys(data.world).length ? [{ key: 'settings', on: look.empty, label: 'Use the backup’s planet settings too', hint: 'Its look, theme, level, calendar, features and control room replace the ones here. The name and place in space stay.' }] : []),
      ],
    });
    if (!answer) return null;
    const done = await restoreWorldBackup(world, data, { here: look.here, missing: !!answer.ticked.missing, settings: !!answer.ticked.settings });
    onRestored?.(done.world);
    return done;
  };
  const icon = (key, Icon) => (busy === key ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />);

  return (
    <FileGroup icon={Archive} title="World backup"
      desc="A full backup (.json) holds everything on this planet and its settings: lore, timeline, eras and calendar, maps with their pins, borders, roads, rivers and labels, trade, resources, recipes, careers, taxonomy, languages, documents and boards. Not in it: the universe’s own settings, other planets and pocket universes, and the picture files themselves (it links to the ones kept in the app)."
      upload={{ label: 'Upload backup', accept: '.json,application/json', busy: busy === 'restore',
        onFile: (f) => run('restore', () => restore(f), (r) => r && ({ title: r.added ? `Restored ${r.added} record${r.added === 1 ? '' : 's'} into ${world.name}` : `${world.name} already had everything in this backup`, description: r.added && r.kept ? `${r.kept} already here ${r.kept === 1 ? 'was' : 'were'} left as ${r.kept === 1 ? 'it is' : 'they are'}.` : undefined })) }}>
      <Button className="mb-4 gap-2" disabled={!!busy} onClick={() => run('backup', () => downloadWorldBackup(world), (gaps) => (gaps.length ? { title: 'Backup downloaded, but not all of it could be read', description: `${gaps.join(' ')} Check your connection and try again.`, variant: 'destructive' } : null))}>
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