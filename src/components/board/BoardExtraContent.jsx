import React, { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { ExternalLink, Map as MapIcon, Globe2, FileText } from 'lucide-react';
import { docLine } from '@/lib/docKinds';
import DocThumb from '@/components/documents/DocThumb';

const domainOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
const normalise = (u) => (/^https?:\/\//i.test(u) ? u : `https://${u}`);

function EditableText({ value, placeholder, onSave, className, multiline = false, startEditing = false, editTick = 0 }) {
  const [editing, setEditing] = useState(startEditing);
  useEffect(() => { if (editTick) setEditing(true); }, [editTick]);
  const [v, setV] = useState(value || '');
  useEffect(() => setV(value || ''), [value]);
  const done = () => { setEditing(false); if (v !== (value || '')) onSave(v); };
  if (editing) {
    const Tag = multiline ? 'textarea' : 'input';
    return <Tag autoFocus value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} onBlur={done}
      onKeyDown={(e) => { if (e.key === 'Enter' && !multiline) e.currentTarget.blur(); if (e.key === 'Escape') { setV(value || ''); setEditing(false); } }}
      className={`w-full rounded bg-transparent outline-none ring-1 ring-border ${className}`} rows={multiline ? 3 : undefined} />;
  }
  return <div onDoubleClick={() => setEditing(true)} className={className}>{value || <span className="text-muted-foreground">{placeholder}</span>}</div>;
}

const Caption = ({ card, onSave, editTick }) => <EditableText value={card.title} placeholder="Double-click to caption" onSave={(title) => onSave({ title })} editTick={editTick} className="board-title px-3 py-2 text-xs italic text-card-foreground" />;

// Picture, web link, map snapshot and column cards on a board.
export default function BoardExtraContent({ card, map, doc, worldId, onSave, editTick = 0 }) {
  if (card.kind === 'pdf') {
    const href = doc ? `/world/${doc.world_id || worldId}/documents/${doc.id}` : null;
    return (
      <div>
        <DocThumb doc={doc} className="rounded-t-lg" />
        <div className="flex items-start gap-2 px-3 py-2">
          <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <p className="board-title truncate text-sm font-semibold text-card-foreground">{doc?.title || 'Document (deleted)'}</p>
            {doc && <p className="text-[11px] text-muted-foreground">{doc.kind === 'written' ? 'Written document' : docLine(doc, { size: false })}</p>}
          </div>
          {href && (
            <RouterLink to={href} onPointerDown={(e) => e.stopPropagation()} className="shrink-0 text-xs font-medium text-primary hover:underline">Open</RouterLink>
          )}
        </div>
      </div>
    );
  }
  if (card.kind === 'image') {
    return (
      <div>
        {card.image_url
          ? <img src={card.image_url} alt={card.title || ''} draggable={false} className="block w-full rounded-t-lg object-cover" />
          : <div className="flex h-32 items-center justify-center text-xs text-muted-foreground">No picture</div>}
        <Caption card={card} onSave={onSave} editTick={editTick} />
        {card.map_id && card.url && (
          <RouterLink to={card.url} onPointerDown={(e) => e.stopPropagation()} className="block px-3 pb-2 text-xs font-medium text-primary hover:underline">Open in Map Studio</RouterLink>
        )}
      </div>
    );
  }
  if (card.kind === 'caption') return <Caption card={card} onSave={onSave} editTick={editTick} />;
  if (card.kind === 'link') {
    const url = card.url ? normalise(card.url) : '';
    return (
      <div className="p-3">
        <div className="flex items-start gap-2">
          <Globe2 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <EditableText value={card.title} placeholder="Double-click to name this link" onSave={(title) => onSave({ title })} editTick={editTick} className="board-title text-sm font-semibold text-card-foreground" />
            <EditableText value={card.url} placeholder="Double-click to add the web address" startEditing={!card.url}
              onSave={(u) => onSave({ url: u.trim() })} className="truncate text-[11px] text-muted-foreground" />
          </div>
        </div>
        {url && (
          <a href={url} target="_blank" rel="noopener noreferrer" onPointerDown={(e) => e.stopPropagation()}
            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
            Open {domainOf(url)} <ExternalLink className="h-3 w-3" />
          </a>
        )}
        <EditableText value={card.body} placeholder="Double-click to add a note" multiline onSave={(body) => onSave({ body })} className="mt-2 whitespace-pre-wrap text-xs text-muted-foreground" />
      </div>
    );
  }
  if (card.kind === 'map') {
    return (
      <div>
        {map?.preview_url
          ? <img src={map.preview_url} alt={map.name} draggable={false} className="block w-full rounded-t-lg object-cover" />
          : <div className="flex h-32 flex-col items-center justify-center gap-1 rounded-t-lg bg-muted text-xs text-muted-foreground">
              <MapIcon className="h-6 w-6 opacity-50" /> Open the map once to show its preview
            </div>}
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <span className="board-title truncate text-sm font-semibold text-card-foreground">{map?.name || 'Map'}</span>
          {map && (
            <RouterLink to={`/world/${worldId || map.world_id}/map?map=${map.id}`} onPointerDown={(e) => e.stopPropagation()}
              className="shrink-0 text-xs font-medium text-primary hover:underline">Open in Map Studio</RouterLink>
          )}
        </div>
      </div>
    );
  }
  if (card.kind === 'table-title') {
    return (
      <EditableText value={card.title} placeholder="Double-click to name this table" onSave={(title) => onSave({ title })} editTick={editTick}
        className="board-title cursor-grab border-b border-border px-3 py-1.5 text-sm font-bold text-card-foreground" />
    );
  }
  if (card.kind === 'column') {
    return (
      <div className="shrink-0">
        <EditableText value={card.title} placeholder="Double-click to name this column" onSave={(title) => onSave({ title })} editTick={editTick}
          className="board-title border-b border-border px-3 py-2 text-sm font-bold text-card-foreground" />
      </div>
    );
  }
  return null;
}