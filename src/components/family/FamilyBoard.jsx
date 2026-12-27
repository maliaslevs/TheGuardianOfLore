import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Users, UserPlus } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { fetchAll } from '@/lib/fetchAll';
import { Button } from '@/components/ui/button';
import useFamilyBoards from '@/hooks/useFamilyBoards';
import useFamilyBoardData from '@/hooks/useFamilyBoardData';
import useBoardViewport from '@/hooks/useBoardViewport';
import FamilyBoardBar from '@/components/family/FamilyBoardBar';
import FamilyBoardToolbar from '@/components/family/FamilyBoardToolbar';
import FamilyCard from '@/components/family/FamilyCard';
import FamilyEdges from '@/components/family/FamilyEdges';
import BoardLinks from '@/components/board/BoardLinks';
import BoardMemberPicker from '@/components/family/BoardMemberPicker';
import FamilyLegend from '@/components/family/FamilyLegend';
import RelationSummary from '@/components/family/RelationSummary';
import NameDialog from '@/components/NameDialog';
import AddRelativeDialog from '@/components/family/AddRelativeDialog';
import ConfirmDialog from '@/components/ConfirmDialog';
import { buildFamily, relationsOf } from '@/lib/familyTree';
import { addRelative, auntOptionsOf } from '@/lib/familyRelatives';
import { arrangeCharacters, BOARD_CARD_W, BOARD_CARD_H, BOARD_GAP_X, BOARD_GAP_Y, BOARD_PAD } from '@/lib/familyBoardLayout';

// Family trees as saveable boards: each board maps the family lines you put on it.
export default function FamilyBoard({ world, entries, onEntryClick, onEntriesChanged }) {
  const worldChars = useMemo(() => entries.filter((e) => e.category === 'character' && e.title), [entries]);
  const [universeChars, setUniverseChars] = useState([]);
  const [worldNames, setWorldNames] = useState({});

  // Every character in the universe, so a family line can reach across planets.
  useEffect(() => {
    if (!world?.universe_id) return;
    fetchAll(base44.entities.LoreEntry, { universe_id: world.universe_id, category: 'character' }, 'title')
      .then(setUniverseChars).catch(() => {});
    base44.entities.World.filter({ universe_id: world.universe_id })
      .then((ws) => setWorldNames(Object.fromEntries(ws.map((w) => [w.id, w.name])))).catch(() => {});
  }, [world?.universe_id]);

  const pool = universeChars.length ? universeChars : worldChars;
  const family = useMemo(() => buildFamily(pool), [pool]);

  // Relatives who live on another planet: shown as cards so their family lines stay whole.
  const crossKin = useMemo(() => {
    if (pool === worldChars) return [];
    const local = new Set(worldChars.map((c) => c.id));
    const found = new Set();
    let frontier = [...local];
    for (let depth = 0; depth < 2; depth += 1) {
      const next = [];
      frontier.forEach((id) => {
        [...(family.parents.get(id) || []), ...(family.children.get(id) || [])].forEach((kinId) => {
          if (!local.has(kinId) && !found.has(kinId)) { found.add(kinId); next.push(kinId); }
        });
      });
      frontier = next;
    }
    return pool.filter((c) => found.has(c.id) && c.world_id !== world?.id && c.title);
  }, [pool, worldChars, family, world?.id]);

  const characters = useMemo(() => {
    const seen = new Set(worldChars.map((c) => c.id));
    return [...worldChars, ...crossKin.filter((c) => !seen.has(c.id))];
  }, [worldChars, crossKin]);
  const charById = useMemo(() => Object.fromEntries(characters.map((c) => [c.id, c])), [characters]);
  // Blank for this planet, so only relatives from other worlds are labelled.
  const worldNameOf = (id) => (id && id !== world?.id ? worldNames[id] : '') || '';
  const containerRef = useRef(null);
  const boards = useFamilyBoards({ world });
  const data = useFamilyBoardData({ boardId: boards.board?.id, universeId: world?.universe_id, worldId: world?.id });
  const { view, setView, startPan, movePan, endPan, toWorld, zoomBy, reset } = useBoardViewport(containerRef);
  const [sizes, setSizes] = useState({});
  const [hoverId, setHoverId] = useState(null);
  const [picker, setPicker] = useState(false);
  const [selectedLink, setSelectedLink] = useState(null);
  const [draft, setDraft] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [relative, setRelative] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const seeded = useRef(false);

  const rel = useMemo(() => (hoverId ? relationsOf(hoverId, family) : null), [hoverId, family]);
  const kin = useMemo(() => (rel ? new Set([hoverId, ...rel.parents, ...rel.children, ...rel.full, ...rel.half]) : null), [rel, hoverId]);
  const nameOf = (id) => charById[id]?.title || '';
  const placed = useMemo(() => new Set(data.cards.map((c) => c.entry_id).filter(Boolean)), [data.cards]);

  // A brand-new board opens with the whole tree already on it.
  useEffect(() => { seeded.current = false; }, [boards.board?.id]);

  useEffect(() => {
    const b = boards.board;
    if (!b || b.seeded || seeded.current || data.loading || data.cards.length || !characters.length) return;
    seeded.current = true;
    (async () => {
      await data.addCharacterCards(characters, arrangeCharacters(characters));
      await boards.markSeeded(b.id);
    })();
  }, [boards.board, data.loading, data.cards.length, characters]);

  // Each board remembers where you left the camera.
  useEffect(() => {
    const b = boards.board;
    if (!b) return;
    setView({ x: b.view_x ?? 40, y: b.view_y ?? 40, zoom: b.view_zoom || 1 });
  }, [boards.board?.id]);

  useEffect(() => {
    const t = setTimeout(() => boards.saveView(view), 800);
    return () => clearTimeout(t);
  }, [view, boards.board?.id]);

  const center = () => {
    const r = containerRef.current.getBoundingClientRect();
    return toWorld(r.left + r.width / 2 - 100, r.top + r.height / 2 - 40);
  };

  const addPicked = (records) => {
    setPicker(false);
    const lowest = data.cards.reduce((m, c) => Math.max(m, c.y + (sizes[c.id]?.h || BOARD_CARD_H)), BOARD_PAD);
    const layout = Object.fromEntries(records.map((r, i) => [r.id, { x: BOARD_PAD + i * (BOARD_CARD_W + BOARD_GAP_X), y: lowest + BOARD_GAP_Y }]));
    data.addCharacterCards(records, layout);
  };

  const addNote = (kind) => {
    const c = center();
    data.addNote(kind, c.x, c.y);
  };

  // Creates the lore entry for the new relative, then drops its card beside the character it hangs off.
  const createRelative = async (payload) => {
    const { relation, anchor } = relative;
    setRelative(null);
    const result = await addRelative({ world, anchor, characters, relation, ...payload });
    await onEntriesChanged?.();
    const from = data.cards.find((c) => c.entry_id === anchor.id);
    const ax = from ? from.x : BOARD_PAD, ay = from ? from.y : BOARD_PAD;
    const stepX = BOARD_CARD_W + BOARD_GAP_X, stepY = BOARD_CARD_H + BOARD_GAP_Y;
    const layout = {};
    if (relation === 'parent') layout[result.relative.id] = ay - stepY < 0 ? { x: ax - stepX, y: ay } : { x: ax, y: ay - stepY };
    else if (relation === 'sibling') layout[result.relative.id] = { x: ax + stepX, y: ay };
    else {
      layout[result.relative.id] = { x: ax + stepX * 2, y: ay };
      if (result.extra) layout[result.extra.id] = { x: ax + stepX * 2, y: ay - stepY };
    }
    await data.addCharacterCards([result.relative, ...(result.extra ? [result.extra] : [])], layout);
  };

  const startLink = (fromId, e) => {
    const b = sizes[fromId] && data.cards.find((c) => c.id === fromId);
    const p = toWorld(e.clientX, e.clientY);
    setDraft({ fromId, x1: b ? b.x + sizes[fromId].w : p.x, y1: b ? b.y + sizes[fromId].h / 2 : p.y, x2: p.x, y2: p.y });
  };

  useEffect(() => {
    if (!draft) return;
    const mv = (e) => { const p = toWorld(e.clientX, e.clientY); setDraft((d) => d && { ...d, x2: p.x, y2: p.y }); };
    const up = (e) => {
      const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-card-id]');
      if (target && target.dataset.cardId !== draft.fromId) data.addLink(draft.fromId, target.dataset.cardId);
      setDraft(null);
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
  }, [draft?.fromId, view]);

  const boxes = Object.fromEntries(data.cards.map((c) => [c.id, {
    x: c.x, y: c.y,
    w: sizes[c.id]?.w || (c.kind === 'character' ? BOARD_CARD_W : 260),
    h: sizes[c.id]?.h || (c.kind === 'character' ? BOARD_CARD_H : 120),
  }]));
  const dot = 20 * view.zoom;
  const parentNames = rel
    ? rel.parents.map((pid) => { const kind = family.kindOf(pid, hoverId); return kind === 'biological' ? nameOf(pid) : `${nameOf(pid)} (${kind})`; })
    : [];

  if (boards.loading) {
    return (
      <div className="flex h-[420px] items-center justify-center rounded-2xl border" style={{ borderColor: 'hsl(var(--border))' }}>
        <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Loading family boards…</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border" style={{ borderColor: 'hsl(var(--border))' }}>
      <FamilyBoardBar
        boards={boards.boards}
        board={boards.board}
        onSwitch={boards.switchTo}
        onNew={() => setDialog({ mode: 'new' })}
        onRename={() => setDialog({ mode: 'rename' })}
        onDelete={() => setConfirmDelete(true)}
        onAddMembers={() => setPicker(true)}
        onArrange={() => data.arrange(arrangeCharacters(characters))}>
        {rel
          ? <RelationSummary name={nameOf(hoverId)} parents={parentNames} children={rel.children.map(nameOf)} full={rel.full.map(nameOf)} half={rel.half.map(nameOf)} />
          : <FamilyLegend />}
      </FamilyBoardBar>

      <div ref={containerRef} className="relative h-[calc(100vh-250px)] min-h-[480px] touch-none overflow-hidden"
        style={{
          background: 'hsl(var(--card) / 0.35)',
          backgroundImage: 'radial-gradient(hsl(var(--muted-foreground) / 0.3) 1px, transparent 1px)',
          backgroundSize: `${dot}px ${dot}px`,
          backgroundPosition: `${view.x}px ${view.y}px`,
        }}
        onPointerDown={(e) => { setSelectedLink(null); startPan(e); }} onPointerMove={movePan} onPointerUp={endPan}>
        <FamilyBoardToolbar onAddNote={addNote} zoom={view.zoom} onZoom={zoomBy} onReset={reset} />

        {!data.loading && data.cards.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <Users className="h-10 w-10 opacity-20" />
            <p className="max-w-sm text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {characters.length
                ? 'This board is empty. Put the characters of the family line you want to map on it.'
                : 'No characters yet — create characters in the lore library to map their family line.'}
            </p>
            {characters.length > 0 && (
              <div className="pointer-events-auto flex gap-2">
                <Button size="sm" variant="outline" className="gap-1" onClick={() => setPicker(true)}>
                  <UserPlus className="h-3.5 w-3.5" /> Pick members
                </Button>
                <Button size="sm" onClick={() => data.addCharacterCards(characters, arrangeCharacters(characters))}>
                  Add all {characters.length}
                </Button>
              </div>
            )}
          </div>
        )}

        <div className="absolute left-0 top-0 origin-top-left" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}>
          <FamilyEdges cards={data.cards} boxes={boxes} family={family} hoverId={hoverId} />
          <BoardLinks links={data.links} boxes={boxes} selectedId={selectedLink}
            onSelect={setSelectedLink}
            onRemove={(id) => { data.removeLink(id); setSelectedLink(null); }}
            onRecolor={(id, color) => data.updateLink(id, { color })}
            draft={draft} />
          {data.cards.map((c) => (
            <FamilyCard key={c.id} card={c} entry={charById[c.entry_id]} zoom={view.zoom}
              worldName={charById[c.entry_id] ? worldNameOf(charById[c.entry_id].world_id) : ''}
              dimmed={!!kin && !!c.entry_id && !kin.has(c.entry_id)}
              hovered={!!c.entry_id && hoverId === c.entry_id}
              onHover={() => c.entry_id && setHoverId(c.entry_id)}
              onLeave={() => setHoverId(null)}
              onMove={data.moveCard} onDrop={data.dropCard} onUpdate={data.updateCard} onRemove={data.removeCard}
              onStartLink={startLink} onOpen={onEntryClick}
              onAddRelative={(kind) => setRelative({ relation: kind, anchor: charById[c.entry_id] })}
              onSize={(id, w, h) => setSizes((s) => (s[id]?.w === w && s[id]?.h === h ? s : { ...s, [id]: { w, h } }))} />
          ))}
        </div>
      </div>

      {picker && <BoardMemberPicker characters={characters} excludeIds={placed} onAdd={addPicked} onClose={() => setPicker(false)} worldNameOf={worldNameOf} />}

      {relative && (
        <AddRelativeDialog
          anchorName={relative.anchor.title}
          relation={relative.relation}
          aunts={auntOptionsOf(relative.anchor.id, family, charById)}
          canAddCousin={(family.parents.get(relative.anchor.id) || new Set()).size > 0}
          onSubmit={createRelative}
          onCancel={() => setRelative(null)} />
      )}

      {dialog && (
        <NameDialog
          label={dialog.mode === 'new' ? 'Name this family board' : 'Rename this board'}
          submitLabel={dialog.mode === 'new' ? 'Create board' : 'Save name'}
          onSubmit={(name) => { const mode = dialog.mode; setDialog(null); if (mode === 'new') boards.create(name); else boards.rename(name); }}
          onCancel={() => setDialog(null)} />
      )}

      {confirmDelete && (
        <ConfirmDialog
          title="Delete this board"
          message="The cards, notes and connections on it go too. The characters themselves stay in the lore library."
          onConfirm={async () => { setConfirmDelete(false); await boards.remove(); }}
          onCancel={() => setConfirmDelete(false)} />
      )}
    </div>
  );
}