import React, { useEffect, useRef, useState } from 'react';
import { Bookmark, BookmarkPlus, Trash2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import NameDialog from '@/components/NameDialog';
import HoverTip from '@/components/HoverTip';
import { confirmDelete } from '@/lib/dialogs';

const parseVisible = (raw) => {
  try {
    const parsed = JSON.parse(raw || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

// Saved timeline configurations: which view, which era, which planets are on —
// so a storyline that crosses several planets can be reopened in one click.
export default function SavedViewsMenu({ universeId, config, onApply }) {
  const [views, setViews] = useState([]);
  const [naming, setNaming] = useState(false);
  const saveNext = useRef(false); // the name is asked for once the menu has closed, so the box can be typed in at once

  useEffect(() => {
    if (universeId) load();
  }, [universeId]);

  const load = async () => {
    const list = await base44.entities.TimelineView.filter({ universe_id: universeId }, '-created_date', 100);
    setViews(list);
  };

  const save = async (name) => {
    setNaming(false);
    await base44.entities.TimelineView.create({
      universe_id: universeId,
      name,
      view_mode: config.viewMode,
      era_filter: config.filterEra,
      show_planetary_events: !!config.showPlanetaryEvents,
      show_universal_events: config.showUniversal !== false,
      visible_world_ids: JSON.stringify(config.visibleWorldIds || {}),
      board_id: `universe:${universeId}`,
    });
    load();
  };

  const remove = async (viewId) => {
    if (!(await confirmDelete(`the saved view “${views.find((v) => v.id === viewId)?.name || ''}”`, 'Events are not changed. This cannot be undone.'))) return;
    setViews((prev) => prev.filter((v) => v.id !== viewId));
    await base44.entities.TimelineView.delete(viewId);
  };

  const apply = (v) => onApply({
    view_mode: v.view_mode,
    era_filter: v.era_filter,
    show_planetary_events: !!v.show_planetary_events,
    show_universal_events: v.show_universal_events !== false,
    visible_world_ids: parseVisible(v.visible_world_ids),
  });

  return (
    <>
      <DropdownMenu>
        <HoverTip label="Save and reopen timeline views for storylines across planets">
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-medium"
              style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
              <Bookmark className="h-3.5 w-3.5" /> Views{views.length > 0 ? ` (${views.length})` : ''}
            </button>
          </DropdownMenuTrigger>
        </HoverTip>
        <DropdownMenuContent align="end" className="w-64" onCloseAutoFocus={(e) => { if (saveNext.current) { e.preventDefault(); saveNext.current = false; setNaming(true); } }}>
          <DropdownMenuLabel className="text-xs">Saved Views</DropdownMenuLabel>
          {views.length === 0 ? (
            <p className="px-2 pb-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
              No saved views yet. Set up the planets and era you want, then save.
            </p>
          ) : views.map((v) => (
            <div key={v.id} className="flex items-center gap-1">
              <DropdownMenuItem onClick={() => apply(v)} className="flex-1 gap-2 text-xs">
                <Bookmark className="h-3.5 w-3.5" /> <span className="truncate">{v.name}</span>
              </DropdownMenuItem>
              <button onClick={() => remove(v.id)} className="rounded p-1 hover:bg-[hsl(var(--muted))]" title="Delete this saved view"
                style={{ color: 'hsl(var(--destructive))' }}>
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => { saveNext.current = true; }} className="gap-2 text-xs">
            <BookmarkPlus className="h-3.5 w-3.5" /> Save Current View
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {naming && (
        <NameDialog
          label="Name this timeline view"
          submitLabel="Save View"
          onSubmit={save}
          onCancel={() => setNaming(false)}
        />
      )}
    </>
  );
}