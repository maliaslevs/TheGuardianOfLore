import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutDashboard, BookOpen, Clock, Map as MapIcon, Plus, X, Folder as FolderIcon } from 'lucide-react';
import { Folder } from '@/lib/docFolders';
import { FolderSelect } from '@/components/documents/FolderPicker';
import { base44 } from '@/api/base44Client';
import BoardItemPicker from '@/components/board/BoardItemPicker';
import { toast } from '@/components/ui/use-toast';
import { DocLink, linkDocument, TARGET_LABEL } from '@/lib/pdfDocs';

// Side-panel pieces shared by the PDF viewer and the document writer.

export function SideButton({ icon: Icon, children, onClick, disabled, danger }) {
  return (
    <button onClick={onClick} disabled={disabled} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-[hsl(var(--muted))] disabled:opacity-40"
      style={{ color: danger ? 'hsl(var(--destructive))' : 'hsl(var(--sidebar-foreground))' }}>
      <Icon className="h-3.5 w-3.5 shrink-0" /> {children}
    </button>
  );
}

const ICONS = { lore: BookOpen, event: Clock, map: MapIcon, board: LayoutDashboard };

// What this PDF is linked to: lore cards, events, maps and boards.
export function Connections({ doc, worldId, universeId }) {
  const [items, setItems] = useState(null);
  const [picking, setPicking] = useState(null); // 'lore' | 'event' | 'map' | 'board'

  const load = useCallback(async () => {
    const [links, cards] = await Promise.all([
      DocLink.filter({ document_id: doc.id }),
      base44.entities.TimelineBoardCard.filter({ document_id: doc.id }),
    ]);
    const ids = (t) => links.filter((l) => l.target_type === t).map((l) => l.target_id);
    const get = (entity, list) => (list.length ? entity.filter({ id: { $in: list } }).catch(() => []) : []);
    const boardIds = [...new Set(cards.map((c) => c.board_id).filter((b) => b.startsWith('board:')).map((b) => b.slice(6)))];
    const [lore, events, maps, boards] = await Promise.all([
      get(base44.entities.LoreEntry, ids('lore')), get(base44.entities.TimelineEvent, ids('event')),
      get(base44.entities.WorldMap, ids('map')), get(base44.entities.Board, boardIds),
    ]);
    const linkOf = (tid) => links.find((l) => l.target_id === tid);
    setItems([
      ...lore.map((r) => ({ type: 'lore', id: r.id, name: r.title, to: `/world/${r.world_id || worldId}/lore/${r.id}`, link: linkOf(r.id) })),
      ...events.map((r) => ({ type: 'event', id: r.id, name: r.title, to: `/world/${r.world_id || worldId}/timeline`, link: linkOf(r.id) })),
      ...maps.map((r) => ({ type: 'map', id: r.id, name: r.name, to: `/world/${r.world_id || worldId}/map?map=${r.id}`, link: linkOf(r.id) })),
      ...boards.map((r) => ({ type: 'board', id: r.id, name: r.name, to: `/world/${r.world_id}/boards/${r.id}`, cards: cards.filter((c) => c.board_id === `board:${r.id}`) })),
    ]);
  }, [doc.id, worldId]);
  useEffect(() => { load(); }, [load]);

  const unlink = async (it) => {
    if (it.type === 'board') await Promise.all(it.cards.map((c) => base44.entities.TimelineBoardCard.delete(c.id)));
    else if (it.link) await DocLink.delete(it.link.id);
    load();
  };
  const linkMany = async (type, records) => {
    setPicking(null);
    await Promise.all(records.map((r) => linkDocument(doc, type, r.id)));
    load();
  };
  const addToBoard = async (board) => {
    setPicking(null);
    const bid = `board:${board.id}`;
    const cards = await base44.entities.TimelineBoardCard.filter({ board_id: bid });
    const right = cards.length ? Math.max(...cards.map((c) => (c.x || 0) + (c.width || 300))) + 40 : 40;
    const top = cards.length ? Math.min(...cards.map((c) => c.y || 0)) : 40;
    await base44.entities.TimelineBoardCard.create({
      board_id: bid, universe_id: board.universe_id || universeId || '', world_id: board.world_id || worldId,
      kind: 'pdf', document_id: doc.id, title: '', x: Math.round(right / 20) * 20, y: Math.round(top / 20) * 20,
    });
    toast({ title: `Added to ${board.name}` });
    load();
  };

  const muted = { color: 'hsl(var(--muted-foreground))' };
  return (
    <div>
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider" style={muted}>Linked to</p>
      {!items ? <p className="text-xs" style={muted}>Loading…</p> : items.length === 0 ? (
        <p className="mb-2 text-xs" style={muted}>Nothing yet. Link this to lore cards, events, maps or boards so it shows up there.</p>
      ) : (
        <div className="mb-2 space-y-0.5">
          {items.map((it) => {
            const Icon = ICONS[it.type];
            return (
              <div key={`${it.type}:${it.id}`} className="group flex items-center gap-2 rounded-md px-2 py-1 text-xs hover:bg-[hsl(var(--muted))]">
                <Icon className="h-3.5 w-3.5 shrink-0" style={muted} />
                <Link to={it.to} className="min-w-0 flex-1 truncate hover:underline" style={{ color: 'hsl(var(--sidebar-foreground))' }} title={TARGET_LABEL[it.type] || 'Board'}>{it.name || 'Untitled'}</Link>
                <button onClick={() => unlink(it)} title={it.type === 'board' ? 'Take it off this board' : 'Unlink'} className="hidden group-hover:block" style={muted}><X className="h-3.5 w-3.5" /></button>
              </div>
            );
          })}
        </div>
      )}
      <div className="grid grid-cols-2 gap-1">
        {[['lore', 'Lore card'], ['event', 'Event'], ['map', 'Map'], ['board', 'Board']].map(([k, label]) => {
          const Icon = ICONS[k];
          return (
            <button key={k} onClick={() => setPicking(k)} className="flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] hover:bg-[hsl(var(--muted))]"
              style={{ borderColor: 'hsl(var(--sidebar-border))', color: 'hsl(var(--sidebar-foreground))' }}>
              <Plus className="h-3 w-3" /><Icon className="h-3 w-3" /> {label}
            </button>
          );
        })}
      </div>
      {picking && picking !== 'board' && (
        <BoardItemPicker kind={picking} worldId={worldId} universeId={universeId} actionLabel="Link" onClose={() => setPicking(null)} onAdd={(recs) => linkMany(picking, recs)} />
      )}
      {picking === 'board' && <BoardChooser worldId={worldId} onPick={addToBoard} onClose={() => setPicking(null)} />}
    </div>
  );
}

function BoardChooser({ worldId, onPick, onClose }) {
  const [boards, setBoards] = useState(null);
  useEffect(() => { base44.entities.Board.filter({ world_id: worldId }, 'order').then(setBoards).catch(() => setBoards([])); }, [worldId]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-bold text-card-foreground">Add to a board</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
        </div>
        {!boards ? <p className="text-sm text-muted-foreground">Loading…</p> : boards.length === 0 ? (
          <p className="text-sm text-muted-foreground">This planet has no boards yet. Make one from the Boards tile first.</p>
        ) : (
          <div className="max-h-80 space-y-1 overflow-y-auto">
            {boards.map((b) => (
              <button key={b.id} onClick={() => onPick(b)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-card-foreground hover:bg-muted">
                <LayoutDashboard className="h-4 w-4 text-muted-foreground" /> {b.name}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// The folder a document is in, with a dropdown to move it.
export function DocumentFolderField({ doc, worldId, onMoved }) {
  const [folders, setFolders] = useState(null);
  useEffect(() => { Folder.filter({ world_id: worldId }, 'order', 1000).then(setFolders).catch(() => setFolders([])); }, [worldId]);
  if (!folders) return null;
  return (
    <label className="block text-[11px]" style={{ color: 'hsl(var(--muted-foreground))' }}>
      <span className="flex items-center gap-1 font-semibold uppercase tracking-wider"><FolderIcon className="h-3 w-3" /> Folder</span>
      <FolderSelect folders={folders} value={doc.folder_id || ''}
        onChange={async (v) => { await base44.entities.Document.update(doc.id, { folder_id: v }); onMoved?.(v); toast({ title: v ? `Moved to ${folders.find((f) => f.id === v)?.name}` : 'Moved out of its folder' }); }}
        className="mt-1 w-full rounded-md border bg-transparent px-2 py-1 text-xs outline-none"
        style={{ color: 'hsl(var(--foreground))', borderColor: 'hsl(var(--sidebar-border))', background: 'hsl(var(--sidebar-background))' }} />
    </label>
  );
}
