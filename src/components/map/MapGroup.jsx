import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Plus, MoreVertical, Pencil, Hourglass, Globe2, Trash2, Shapes, GripVertical, MapPin } from 'lucide-react';
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator,
  DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent,
} from '@/components/ui/dropdown-menu';
import { KIND_INFO, SUB_GROUPS, isSettlement, mapKind, switchableKinds } from '@/lib/mapKinds';

const muted = { color: 'hsl(var(--muted-foreground))' };
const DRAG_TYPE = 'application/x-gol-map';

// A map's row: its name (click to open) and its options menu.
function MapRow({ m, active, depth = 0, icon: Icon, present = true, caret = null, dragProps = {}, dropLine = null,
  onSelect, onRename, onSetKind, onEraRange, onToggleGlobe, onDelete, isLoose = null, onPutOnMap = null }) {
  const loose = !!isLoose?.(m), kinds = switchableKinds(m);
  return (
    <div className="relative" {...dragProps}>
      {dropLine === 'before' && <div className="absolute inset-x-1 -top-0.5 h-0.5 rounded" style={{ background: 'hsl(var(--primary))' }} />}
      <div className="group/row flex items-center gap-0.5 rounded-lg" style={{ ...(active ? { background: 'hsl(var(--primary))' } : {}), marginLeft: depth * 14 }}>
        {caret}
        <button onClick={() => onSelect(m)} className={`flex min-w-0 flex-1 items-center gap-2 rounded-lg py-2 text-sm ${caret ? 'pl-1 pr-2' : 'px-3'}`}
          style={{ color: active ? 'hsl(var(--primary-foreground))' : 'hsl(var(--sidebar-foreground))' }}>
          <Icon className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate" style={present ? {} : { opacity: 0.45, textDecoration: 'line-through' }}
            title={present ? undefined : 'Does not exist in this era'}>{m.name}{loose && <span className="block truncate text-left text-[10px] leading-tight opacity-70">Not on a map</span>}</span>
        </button>
        {dragProps.draggable && (
          <GripVertical className="h-3.5 w-3.5 shrink-0 cursor-grab opacity-0 transition-opacity group-hover/row:opacity-60"
            style={{ color: active ? 'hsl(var(--primary-foreground))' : 'hsl(var(--muted-foreground))' }} aria-label="Drag to reorder" />
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="shrink-0 rounded p-1.5 hover:bg-[hsl(var(--muted))]" title="More options">
              <MoreVertical className="h-3.5 w-3.5" style={{ color: active ? 'hsl(var(--primary-foreground))' : 'hsl(var(--muted-foreground))' }} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onSelect={() => onRename(m)} className="gap-2"><Pencil /> Rename</DropdownMenuItem>
            {onPutOnMap && isLoose && KIND_INFO[mapKind(m)] && !dragProps.draggable && <DropdownMenuItem onSelect={() => onPutOnMap(m)} className="gap-2"><MapPin /> {loose ? 'Put it on the map' : 'Put another on the map'}</DropdownMenuItem>}
            {kinds.length > 1 && onSetKind && (
              <DropdownMenuSub>
                <DropdownMenuSubTrigger className="gap-2"><Shapes className="h-4 w-4" /> Type</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {kinds.map((k) => {
                    const KI = KIND_INFO[k].icon;
                    const current = mapKind(m) === k;
                    return <DropdownMenuItem key={k} onSelect={() => onSetKind(m, k)} className="gap-2" disabled={current}><KI /> {KIND_INFO[k].label}{current ? ' ✓' : ''}</DropdownMenuItem>;
                  })}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            )}
            {onEraRange && <DropdownMenuItem onSelect={() => onEraRange(m)} className="gap-2"><Hourglass /> Eras it exists in…</DropdownMenuItem>}
            {onToggleGlobe && <DropdownMenuItem onSelect={() => onToggleGlobe(m)} className="gap-2"><Globe2 /> {m.on_globe === false ? 'Show on globe' : 'Hide from globe'}</DropdownMenuItem>}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => onDelete(m)} className="gap-2" style={{ color: 'hsl(var(--destructive))' }}><Trash2 /> Delete map</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {dropLine === 'after' && <div className="absolute inset-x-1 -bottom-0.5 h-0.5 rounded" style={{ background: 'hsl(var(--primary))' }} />}
    </div>
  );
}

// The rows of one kind of place. The floorplans of a city or town fold away beneath it; the arrow remembers how it was left.
function SubRows({ list, inside, activeId, closed, onToggleClosed, icon, rowCommon }) {
  return list.map((x) => {
    const own = inside.filter((f) => f.parent_map_id === x.id), key = `in:${x.id}`, open = !closed[key], active = activeId === x.id;
    const caret = own.length > 0 && (
      <button onClick={() => onToggleClosed?.(key)} aria-expanded={open} className="shrink-0 rounded p-1" title={open ? 'Hide its floorplans' : `Show its floorplans (${own.length})`} aria-label={open ? `Hide the floorplans of ${x.name}` : `Show the floorplans of ${x.name}`}
        style={{ color: active ? 'hsl(var(--primary-foreground))' : 'hsl(var(--muted-foreground))' }}>{open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}</button>);
    return (
      <div key={x.id}>
        <MapRow m={x} active={active} icon={KIND_INFO[mapKind(x)]?.icon || icon} caret={caret || null} {...rowCommon} />
        {caret && open && (
          <div className="ml-4 space-y-0.5 border-l pl-1" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
            {own.map((f) => <MapRow key={f.id} m={f} active={activeId === f.id} icon={KIND_INFO.floorplan.icon} {...rowCommon} />)}
          </div>
        )}
        {caret && !open && own.some((f) => f.id === activeId) && <p className="ml-6 truncate text-[10px]" style={muted}>{own.find((f) => f.id === activeId).name} is open</p>}
      </div>
    );
  });
}

// One folding group in the Map Studio's list of maps (Landmasses, Islands): a
// header with a count and a "new" button, then each map. Maps can be dragged
// to reorder them or onto another group; each map's sub-maps (kingdoms,
// cities, towns) fold out underneath it.
export default function MapGroup({
  group, maps, open, onToggle, activeId, onSelect, onNew,
  onRename, onSetKind, onEraRange, onToggleGlobe, onDelete, isPresent = () => true,
  subMapsOf = () => [], expanded = {}, onToggleExpand, closed = {}, onToggleClosed, onDropMap, isLoose, onPutOnMap,
}) {
  const [drop, setDrop] = useState(null); // { id, where } | { header: true }
  const rowCommon = { onSelect, onRename, onSetKind, onDelete, isLoose, onPutOnMap };

  const dragProps = (m) => ({
    draggable: true,
    onDragStart: (e) => { e.dataTransfer.setData(DRAG_TYPE, m.id); e.dataTransfer.effectAllowed = 'move'; },
    onDragOver: (e) => {
      if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
      e.preventDefault();
      const r = e.currentTarget.getBoundingClientRect();
      const where = e.clientY < r.top + Math.min(r.height, 36) / 2 ? 'before' : 'after';
      if (drop?.id !== m.id || drop?.where !== where) setDrop({ id: m.id, where });
    },
    onDragLeave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDrop(null); },
    onDrop: (e) => {
      const id = e.dataTransfer.getData(DRAG_TYPE);
      e.preventDefault();
      const where = drop?.where || 'before';
      setDrop(null);
      if (!id || id === m.id) return;
      // Insert before this map, or before the next one.
      const i = maps.findIndex((x) => x.id === m.id);
      const beforeId = where === 'before' ? m.id : maps.slice(i + 1).find((x) => x.id !== id)?.id || null;
      onDropMap?.(id, group.key, beforeId);
    },
  });

  return (
    <div className="mb-2">
      <div className={`${open && maps.length ? 'mb-1' : ''} flex items-center justify-between rounded`}
        style={drop?.header ? { outline: '2px solid hsl(var(--primary))' } : {}}
        onDragOver={(e) => { if (e.dataTransfer.types.includes(DRAG_TYPE)) { e.preventDefault(); if (!drop?.header) setDrop({ header: true }); } }}
        onDragLeave={() => setDrop(null)}
        onDrop={(e) => { e.preventDefault(); setDrop(null); const id = e.dataTransfer.getData(DRAG_TYPE); if (id) onDropMap?.(id, group.key, null); }}>
        <button onClick={onToggle} className="flex min-w-0 items-center gap-1 text-xs font-medium uppercase tracking-wider" style={muted}
          aria-expanded={open} title={open ? `Collapse ${group.label.toLowerCase()}` : `Expand ${group.label.toLowerCase()}`}>
          {open ? <ChevronDown className="h-3 w-3 shrink-0" /> : <ChevronRight className="h-3 w-3 shrink-0" />}
          <span className="truncate">{group.label}</span>
          {maps.length > 0 && <span className="normal-case tracking-normal opacity-70">({maps.length})</span>}
        </button>
        {onNew && (
          <button onClick={onNew} className="rounded p-1 hover:bg-[hsl(var(--muted))]" title={group.newLabel}>
            <Plus className="h-3 w-3" style={muted} />
          </button>
        )}
      </div>
      {open && (
        <div className="space-y-1">
          {maps.length === 0 && <p className="px-2 py-1.5 text-xs" style={muted}>None yet{onDropMap ? ' (drag one here)' : ''}</p>}
          {maps.map((m) => {
            const subs = subMapsOf(m), inside = subs.filter((x) => mapKind(x) === 'floorplan' && subs.some((t) => t.id === x.parent_map_id && isSettlement(t))); // (those of a town are listed beneath it)
            const isOpen = !!expanded[m.id];
            const active = activeId === m.id;
            const caret = subs.length ? (
              <button onClick={() => onToggleExpand?.(m.id)} className="shrink-0 rounded p-1 pl-1.5" title={isOpen ? 'Hide sub-maps' : `Show sub-maps (${subs.length})`}
                style={{ color: active ? 'hsl(var(--primary-foreground))' : 'hsl(var(--muted-foreground))' }}>
                {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              </button>
            ) : <span className="w-[22px] shrink-0" />;
            return (
              <div key={m.id}>
                <MapRow m={m} active={active} icon={KIND_INFO[mapKind(m)]?.icon || group.icon} present={isPresent(m)} caret={caret}
                  dragProps={onDropMap ? dragProps(m) : {}} dropLine={drop?.id === m.id ? drop.where : null}
                  {...rowCommon} onEraRange={onEraRange} onToggleGlobe={onToggleGlobe} />
                {isOpen && subs.length > 0 && (
                  <div className="ml-4 mt-1 space-y-1 border-l pl-1.5" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
                    {SUB_GROUPS.map((g) => {
                      const list = subs.filter((x) => g.kinds.includes(mapKind(x)) && !inside.includes(x));
                      if (!list.length) return null;
                      const key = `${m.id}:${g.key}`;
                      return (
                        <div key={g.key}>
                          <button onClick={() => onToggleClosed?.(key)} className="flex items-center gap-1 px-1 py-0.5 text-[10px] font-semibold uppercase tracking-wider" style={muted}>
                            {closed[key] ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />} {g.label} ({list.length})
                          </button>
                          {!closed[key] && <SubRows list={list} inside={inside} activeId={activeId} closed={closed} onToggleClosed={onToggleClosed} icon={g.icon} rowCommon={rowCommon} />}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
