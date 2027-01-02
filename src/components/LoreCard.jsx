import React, { useState } from 'react';
import { isDateField, formatLoreDate } from '@/lib/loreDates';
import { withoutTaxonomy } from '@/lib/loreTemplates';
import { parseSections } from '@/lib/longTextFields';
import { MapPin, Users, Sword, Gem, Scroll, ScrollText, Church, Leaf, Wand2, Copy, Check, Sun, Images, UtensilsCrossed, Sparkles, Thermometer, Skull } from 'lucide-react';
import { gallery } from '@/lib/imageLibrary';
import SelectBox from '@/components/SelectBox';
import { cardPicture, pictureStyle } from '@/lib/cardPicture';

const CATEGORY_ICONS = {
  character: Users,
  location: MapPin,
  faction: Sword,
  artifact: Gem,
  event: Scroll,
  history: ScrollText,
  religion: Church,
  deity: Sun,
  species: Leaf,
  magic_system: Wand2,
  recipe: UtensilsCrossed,
  spell: Sparkles,
  illness: Thermometer,
  curse: Skull,
  custom: Scroll,
};

const CATEGORY_COLORS = {
  character: '#3b82f6',
  location: '#10b981',
  faction: '#ef4444',
  artifact: '#f59e0b',
  event: '#8b5cf6',
  history: '#0891b2',
  religion: '#a855f7',
  deity: '#eab308',
  species: '#22c55e',
  magic_system: '#6366f1',
  recipe: '#ea580c',
  spell: '#9333ea',
  illness: '#65a30d',
  curse: '#be185d',
  custom: '#6b7280',
};

// A round-cornered button at a card's top right, shown while it's pointed at.
export const CardAction = ({ icon: Icon, title, onClick, danger = false }) => (
  <button type="button" title={title} onClick={(e) => { e.preventDefault(); e.stopPropagation(); onClick(e); }}
    className="flex h-8 w-8 items-center justify-center rounded-lg backdrop-blur-sm" style={{ background: 'hsl(var(--card) / 0.8)', border: '1px solid hsl(var(--border))' }}>
    <Icon className="h-3.5 w-3.5" style={{ color: danger ? 'hsl(var(--destructive))' : 'hsl(var(--card-foreground))' }} />
  </button>
);

// `selected` is only passed while in selection mode (true/false). `actions` are
// buttons shown in place of Duplicate, `note` is shown under the title.
export default function LoreCard({ entry, onClick, onDuplicate, selected, onSelect, calendar, eras, resolveDate, actions = null, note = null }) {
  const selecting = selected !== undefined;
  const Icon = CATEGORY_ICONS[entry.category] || Scroll;
  const color = CATEGORY_COLORS[entry.category] || '#6b7280';
  const [duplicating, setDuplicating] = useState(false);
  const fields = (() => { try { return entry.structured_fields ? JSON.parse(entry.structured_fields) : {}; } catch { return {}; } })();
  // Characters lead with their vital details; other categories show the first few fields that are filled in.
  const rows = entry.category === 'character'
    ? [['Species', 'Species'], ['Race', 'Race'], ['Sex', 'Sex'], ['Birth Date', 'DOB'], ['Death Date', 'DOD']]
      .filter(([key]) => fields[key])
      .map(([key, label]) => ({ key, label, val: fields[key] }))
    : Object.entries(withoutTaxonomy(entry.category, fields)).filter(([, v]) => v && !parseSections(v)).slice(0, 3).map(([key, val]) => ({ key, label: key, val }));

  const handleDuplicate = async (e) => {
    e.stopPropagation();
    if (!onDuplicate) return;
    setDuplicating(true);
    try { await onDuplicate(entry); } finally { setDuplicating(false); }
  };

  return (
    <div
      onClick={onClick}
      className="group relative cursor-pointer overflow-hidden rounded-xl border transition-all hover:scale-[1.02] hover:shadow-xl"
      style={{ background: 'hsl(var(--card))', borderColor: selected ? 'hsl(var(--primary))' : 'hsl(var(--border))', boxShadow: selected ? '0 0 0 2px hsl(var(--primary))' : undefined }}
    >
      {onSelect && !selecting && <SelectBox checked={false} onToggle={onSelect} />}
      {selecting && (
        <div className="absolute right-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-md border-2"
          style={{ borderColor: 'hsl(var(--primary))', background: selected ? 'hsl(var(--primary))' : 'hsl(var(--card) / 0.85)' }}>
          {selected && <Check className="h-4 w-4" style={{ color: 'hsl(var(--primary-foreground))' }} />}
        </div>
      )}
      {cardPicture(entry) && (
        <div className="relative h-32 overflow-hidden">
          <img src={cardPicture(entry)} alt={entry.title} style={pictureStyle(entry)} className="h-full w-full object-cover transition-transform group-hover:scale-105" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          {gallery(entry).length > 1 && (
            <span className="absolute bottom-1.5 right-1.5 flex items-center gap-1 rounded-full bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white"
              title={`${gallery(entry).length} pictures`}>
              <Images className="h-3 w-3" /> {gallery(entry).length}
            </span>
          )}
        </div>
      )}
      {actions && !selecting && (
        <div className="absolute right-2 top-2 z-10 flex gap-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">{actions}</div>
      )}
      {onDuplicate && !selecting && (
        <button
          onClick={handleDuplicate}
          disabled={duplicating}
          title="Duplicate entry"
          className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-lg backdrop-blur-sm transition-all opacity-0 group-hover:opacity-100 disabled:opacity-50"
          style={{ background: 'hsl(var(--card) / 0.8)', border: '1px solid hsl(var(--border))' }}
        >
          {duplicating ? (
            <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <Copy className="h-3.5 w-3.5" style={{ color: 'hsl(var(--card-foreground))' }} />
          )}
        </button>
      )}
      <div className="p-4">
        <div className="mb-2 flex items-center gap-2">
          <span className="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: `${color}22`, color }}>
            <Icon className="h-3 w-3" />
            {entry.custom_category || entry.category}
          </span>
        </div>
        <h3 className="mb-2 text-base font-bold leading-tight" style={{ color: 'hsl(var(--card-foreground))' }}>
          {entry.title}
        </h3>
        {note && <p className="-mt-1 mb-2 flex min-w-0 items-center gap-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{note}</p>}
        {rows.length > 0 && (
          <div className="space-y-1">
            {rows.map(({ key, label, val }) => (
              <div key={key} className="flex items-start gap-1 text-xs">
                <span className="font-medium opacity-60">{label}:</span>
                <span className="opacity-80">{isDateField(key, val) ? formatLoreDate(val, calendar, eras, resolveDate) : String(val).slice(0, 50)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export { CATEGORY_ICONS, CATEGORY_COLORS };