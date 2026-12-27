import React, { useEffect, useState } from 'react';
import { LayoutTemplate, Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import useBusyAction from '@/hooks/useBusyAction';
import { listTemplates, downloadTemplate, uploadTemplate } from '@/lib/templateFiles';
import FileGroup, { EmptyNote } from './FileGroup';

export default function TemplateFiles({ world }) {
  const [templates, setTemplates] = useState(null);
  const { busy, run } = useBusyAction();
  const reload = () => listTemplates(world).then(setTemplates);
  useEffect(() => { reload(); }, [world.universe_id]);

  return (
    <FileGroup icon={LayoutTemplate} title="Templates"
      desc="Planet and map templates saved in this universe. Download them as files, or upload a template file to add it here."
      upload={{ label: 'Upload template', accept: '.json,application/json', busy: busy === 'upload',
        onFile: (f) => run('upload', async () => { const t = await uploadTemplate(world, f); await reload(); return t; }, (t) => `Added template "${t.name}"`) }}>
      {templates === null ? <Loader2 className="h-4 w-4 animate-spin opacity-50" /> : templates.length === 0 ? <EmptyNote>No templates in this universe yet.</EmptyNote> : (
        <div className="flex flex-wrap gap-2">
          {templates.map((t) => (
            <Button key={t.id} variant="outline" size="sm" className="gap-1.5" disabled={!!busy} onClick={() => run(t.id, () => downloadTemplate(t))}>
              <Download className="h-3.5 w-3.5" /> {t._label}
            </Button>
          ))}
        </div>
      )}
    </FileGroup>
  );
}