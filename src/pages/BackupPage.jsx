import React, { useEffect } from 'react';
import { Archive } from 'lucide-react';
import BackLink from '@/components/BackLink';
import DownloadCard from '@/components/backup/DownloadCard';
import ShareCard from '@/components/backup/ShareCard';
import UploadCard from '@/components/backup/UploadCard';
import { usePageLabel } from '@/lib/navHistory';
import { useTheme } from '@/lib/ThemeContext';
import { useBackupJob } from '@/lib/backup/job';

export default function BackupPage() {
  usePageLabel('Backup');
  const { setThemeName } = useTheme(), job = useBackupJob();
  useEffect(() => { setThemeName('cosmic'); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-gradient, hsl(var(--background)))' }}>
      <div className="mx-auto max-w-3xl px-6 py-12">
        <div className="mb-6"><BackLink fallback="/" fallbackLabel="The Guardian of Lore" className="text-sm hover:opacity-70" /></div>
        <header className="mb-8">
          <h1 className="flex items-center gap-3 text-4xl font-bold tracking-tight" style={{ color: 'hsl(var(--foreground))' }}><Archive className="h-9 w-9" style={{ color: 'hsl(var(--primary))' }} /> Multiverse Backup</h1>
          <p className="mt-2 text-lg" style={{ color: 'hsl(var(--muted-foreground))' }}>All your universes in one file that you keep yourself, or one universe to share.</p>
        </header>
        <div className="space-y-6"><DownloadCard job={job} /><ShareCard job={job} /><UploadCard job={job} /></div>
      </div>
    </div>
  );
}
