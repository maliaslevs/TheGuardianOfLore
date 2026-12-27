import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Globe2, Plus, LayoutDashboard, MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import SidebarRailToggle from '@/components/SidebarRailToggle';
import BackLink from '@/components/BackLink';
import NameDialog from '@/components/NameDialog';
import BoardCanvas from '@/components/board/BoardCanvas';
import BoardThemePanel from '@/components/board/BoardThemePanel';
import { parseBoardTheme } from '@/lib/boardThemes';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useTheme } from '@/lib/ThemeContext';
import { applyWorldTheme } from '@/lib/applyWorldTheme';
import { usePageLabel } from '@/lib/navHistory';
import { useAIEnabled } from '@/lib/aiSettings';
import LoreLibrarian from '@/components/LoreLibrarian';
import { confirmDialog } from '@/lib/dialogs';

const ALL_KINDS = ['note', 'heading', 'lore', 'image', 'pdf', 'link', 'map', 'event', 'table', 'column'];

// A planet's Boards: freeform canvases for lore cards, pictures, notes, links,
// maps and events, grouped in columns and connected with labelled arrows.
export default function WorldBoards() {
  const { id, boardId } = useParams();
  const navigate = useNavigate();
  const themeApi = useTheme();
  const [world, setWorld] = useState(null);
  const [universe, setUniverse] = useState(null);
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [naming, setNaming] = useState(null);
  const aiEnabled = useAIEnabled(); // { board } to rename, or {} to create
  const board = boards.find((b) => b.id === boardId) || null;
  usePageLabel(board ? `${board.name} · Boards` : 'Boards');

  useEffect(() => {
    (async () => {
      try {
        const w = await base44.entities.World.get(id);
        setWorld(w);
        const u = await base44.entities.Universe.get(w.universe_id);
        setUniverse(u);
        applyWorldTheme(themeApi, w, u);
        const list = await base44.entities.Board.filter({ world_id: id }, 'order');
        setBoards(list);
      } catch (err) { console.error(err); }
      setLoading(false);
    })();
  }, [id]); // eslint-disable-line

  // Open the first board when none is chosen.
  useEffect(() => {
    if (!loading && !boardId && boards.length) navigate(`/world/${id}/boards/${boards[0].id}`, { replace: true });
  }, [loading, boardId, boards.length]); // eslint-disable-line

  const create = async (name) => {
    const rec = await base44.entities.Board.create({ world_id: id, universe_id: world?.universe_id || '', name, order: boards.length });
    setBoards((prev) => [...prev, rec]);
    navigate(`/world/${id}/boards/${rec.id}`, { replace: !!boardId });
  };
  const rename = async (b, name) => {
    setBoards((prev) => prev.map((x) => (x.id === b.id ? { ...x, name } : x)));
    await base44.entities.Board.update(b.id, { name });
  };
  const setTheme = async (b, theme) => {
    const value = theme ? JSON.stringify(theme) : '';
    setBoards((prev) => prev.map((x) => (x.id === b.id ? { ...x, theme: value } : x)));
    await base44.entities.Board.update(b.id, { theme: value }).catch((err) => console.error(err));
  };
  const remove = async (b) => {
    if (!(await confirmDialog({ title: `Delete the board “${b.name}”?`, message: "Everything on the board is removed. This can't be undone. (Lore cards, pictures, documents and maps themselves aren't deleted.)", danger: true }))) return;
    const rest = boards.filter((x) => x.id !== b.id);
    setBoards(rest);
    const bid = `board:${b.id}`;
    await Promise.all([
      base44.entities.Board.delete(b.id),
      base44.entities.TimelineBoardCard.deleteMany({ board_id: bid }).catch(() => {}),
      base44.entities.TimelineBoardLink.deleteMany({ board_id: bid }).catch(() => {}),
    ]);
    if (b.id === boardId) navigate(rest.length ? `/world/${id}/boards/${rest[0].id}` : `/world/${id}/boards`, { replace: true });
  };

  const fg = { color: 'hsl(var(--sidebar-foreground))' };
  return (
    <div className="flex h-screen" style={{ background: 'var(--bg-gradient, hsl(var(--background)))' }}>
      <aside className="app-rail fixed left-0 top-0 z-30 flex h-screen w-60 flex-col border-r transition-all duration-200"
        style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}>
        <Link to="/" className="flex items-center gap-2 border-b px-5 py-5" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--primary))' }}>
            <Globe2 className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
          </div>
          <span className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>The Guardian of Lore</span>
        </Link>
        <div className="flex-1 overflow-y-auto p-4">
          <BackLink fallback={`/world/${id}`} fallbackLabel={world?.name} />
          <div className="mb-3 mt-1 flex items-center justify-between">
            <h2 className="font-bold" style={{ color: 'hsl(var(--foreground))' }}>Boards</h2>
            <button onClick={() => setNaming({})} className="rounded p-1 hover:bg-[hsl(var(--muted))]" title="New board">
              <Plus className="h-4 w-4" style={{ color: 'hsl(var(--muted-foreground))' }} />
            </button>
          </div>
          <div className="space-y-1">
            {boards.map((b) => (
              <div key={b.id} className="flex items-center rounded-lg" style={b.id === boardId ? { background: 'hsl(var(--primary))' } : {}}>
                <Link to={`/world/${id}/boards/${b.id}`} replace
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm"
                  style={b.id === boardId ? { color: 'hsl(var(--primary-foreground))' } : fg}>
                  <LayoutDashboard className="h-4 w-4 shrink-0" /> <span className="truncate">{b.name}</span>
                </Link>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="shrink-0 rounded p-1.5" title="More options">
                      <MoreVertical className="h-3.5 w-3.5" style={{ color: b.id === boardId ? 'hsl(var(--primary-foreground))' : 'hsl(var(--muted-foreground))' }} />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-40">
                    <DropdownMenuItem onSelect={() => setNaming({ board: b })} className="gap-2"><Pencil /> Rename</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => remove(b)} className="gap-2" style={{ color: 'hsl(var(--destructive))' }}><Trash2 /> Delete board</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ))}
            {!loading && boards.length === 0 && <p className="px-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>No boards yet.</p>}
          </div>
        </div>
        <SidebarRailToggle />
      </aside>

      <main className="ml-60 flex-1 overflow-hidden p-4">
        {loading ? null : board ? (
          <div className="flex h-full flex-col">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h1 className="truncate text-2xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>{board.name}</h1>
              <div className="flex items-center gap-2">
                {aiEnabled && <LoreLibrarian worldId={id} universeId={world?.universe_id} worldName={world?.name} focusKeys={[`board:${board.id}`]} focusLabel={`the board “${board.name}”`} buttonLabel="Ask the Librarian" />}
                <BoardThemePanel theme={parseBoardTheme(board.theme)} onChange={(t) => setTheme(board, t)} />
              </div>
            </div>
            <BoardCanvas key={board.id} boardId={`board:${board.id}`} theme={parseBoardTheme(board.theme)} universeId={world?.universe_id} worldId={id} universe={universe}
              kinds={ALL_KINDS} className="min-h-[480px] flex-1"
              emptyHint="Use Add element, or double-click anywhere on the board, to add lore cards, pictures, documents, notes, links, maps, events and columns. Drag them anywhere, group them in columns, and pull the orange dot on a card onto another to connect them." />
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <LayoutDashboard className="mb-3 h-14 w-14 opacity-20" />
            <h1 className="text-2xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>Boards</h1>
            <p className="mb-4 mt-1 max-w-md text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Lay out lore cards, pictures, notes, links and maps on a canvas, group them and connect them — for a plot, a family, a war, a region, anything.
            </p>
            <div className="flex items-center gap-2">
              <Button onClick={() => setNaming({})} className="gap-2"><Plus className="h-4 w-4" /> New board</Button>
              {aiEnabled && <LoreLibrarian worldId={id} universeId={world?.universe_id} worldName={world?.name} buttonLabel="Ask the Librarian" />}
            </div>
          </div>
        )}
      </main>

      {naming && (
        <NameDialog label={naming.board ? 'Rename board' : 'New board name'} initialValue={naming.board?.name || ''}
          submitLabel={naming.board ? 'Rename' : 'Create'}
          onCancel={() => setNaming(null)}
          onSubmit={(name) => { const n = naming; setNaming(null); if (!name?.trim()) return; if (n.board) rename(n.board, name.trim()); else create(name.trim()); }} />
      )}
    </div>
  );
}