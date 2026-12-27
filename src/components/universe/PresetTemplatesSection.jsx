import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { instantiateGalaxyTemplate } from '@/lib/galaxyTemplate';
import PresetTemplateList from '@/components/universe/PresetTemplateList';

// Inline preset picker for the Manage Universe popup: adds an arrangement and refreshes the view.
export default function PresetTemplatesSection({ universeId, galaxies, onChanged }) {
  const [applyingId, setApplyingId] = useState(null);
  const [error, setError] = useState('');
  const [added, setAdded] = useState('');

  const apply = async (key, data, galaxyId) => {
    setApplyingId(key);
    setError('');
    setAdded('');
    try {
      await instantiateGalaxyTemplate({ template_data: data }, universeId, { galaxyId });
      if (onChanged) await onChanged();
      setAdded(key);
    } catch (err) {
      setError(err.message || 'Failed to add preset');
    }
    setApplyingId(null);
  };

  return (
    <div className="space-y-3">
      {error && (
        <div className="flex items-center gap-2 rounded-lg border p-3 text-sm" style={{ borderColor: 'hsl(var(--destructive))', color: 'hsl(var(--destructive))' }}>
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}
      {added && <p className="text-sm" style={{ color: 'hsl(var(--primary))' }}>Added to your universe.</p>}
      <PresetTemplateList galaxies={galaxies} applyingId={applyingId} onApply={apply} />
    </div>
  );
}