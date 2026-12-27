import React, { useState } from 'react';
import { TrendingUp, LayoutTemplate } from 'lucide-react';
import { Button } from '@/components/ui/button';
import CivilizationLevelSection from '@/components/CivilizationLevelSection';
import SaveTemplateModal from '@/components/SaveTemplateModal';
import SectionHeader from './SectionHeader';
import { canHaveLevel } from '@/lib/bodyRules';

export function CivilizationSection({ world }) {
  return (
    <>
      <SectionHeader icon={TrendingUp} title="Civilization Level"
        desc="Set this planet's stage on the universe's evolution scale. Changes here also update the Planetary Registry." />
      {canHaveLevel(world) ? <CivilizationLevelSection world={world} /> : (
        <p className="rounded-xl border p-4 text-sm" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>A {(world.planet_type || '').replace(/_/g, ' ')} has nowhere to live, so it has no civilization level.</p>
      )}
    </>
  );
}

export function TemplatesSection({ world }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <SectionHeader icon={LayoutTemplate} title="Templates"
        desc="Save this world's feature toggles, theme, and custom eras as a template to reuse when creating new planets." />
      <Button variant="outline" className="gap-2" onClick={() => setOpen(true)}><LayoutTemplate className="h-4 w-4" /> Save as Template</Button>
      {open && <SaveTemplateModal worldId={world.id} universeId={world.universe_id} onClose={() => setOpen(false)} onSaved={() => setOpen(false)} />}
    </>
  );
}