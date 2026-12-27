import { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { snap } from '@/lib/boardGeometry';
import steadySave from '@/lib/steadySave';
import { peopleIn, readScene } from '@/lib/figures/scene';

const Card = base44.entities.TimelineBoardCard;
const Link = base44.entities.TimelineBoardLink;
const toMap = (list) => Object.fromEntries(list.map((r) => [r.id, r]));

// Cards, arrows, and the lore entries / events / maps they reference, for one
// board: a timeline board (world:<id> / universe:<id>) or a planet board (board:<id>).
export default function useBoardData({ universeId, worldId, boardId: givenId = null }) {
  const boardId = givenId || (worldId ? `world:${worldId}` : `universe:${universeId}`);
  const [cards, setCards] = useState([]);
  const [links, setLinks] = useState([]);
  const [lore, setLore] = useState({});
  const [events, setEvents] = useState({});
  const [maps, setMaps] = useState({});
  const [docs, setDocs] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!universeId) return;
    (async () => {
      setLoading(true);
      try {
        const [c, l] = await Promise.all([Card.filter({ board_id: boardId }), Link.filter({ board_id: boardId })]);
        const loreIds = [...new Set([...c.filter((x) => x.lore_entry_id).map((x) => x.lore_entry_id), ...c.filter((x) => x.kind === 'figure').flatMap((x) => peopleIn(readScene(x.scene_data)))])];
        const eventIds = c.filter((x) => x.event_id).map((x) => x.event_id);
        const mapIds = c.filter((x) => x.map_id).map((x) => x.map_id);
        const docIds = c.filter((x) => x.document_id).map((x) => x.document_id);
        const [le, ev, mp, dc] = await Promise.all([
          loreIds.length ? base44.entities.LoreEntry.filter({ id: { $in: loreIds } }) : [],
          eventIds.length ? base44.entities.TimelineEvent.filter({ id: { $in: eventIds } }) : [],
          mapIds.length ? base44.entities.WorldMap.filter({ id: { $in: mapIds } }) : [],
          docIds.length ? base44.entities.Document.filter({ id: { $in: docIds } }).catch(() => []) : [],
        ]);
        setCards(c); setLinks(l); setLore(toMap(le)); setEvents(toMap(ev)); setMaps(toMap(mp)); setDocs(toMap(dc));
      } finally {
        setLoading(false);
      }
    })();
  }, [boardId, universeId]);

  const base = { board_id: boardId, universe_id: universeId, world_id: worldId || '' };

  // items: [{kind, x, y, title?, body?, record?}] — record is the lore entry / event being placed
  const addCards = async (items) => {
    items.forEach(({ kind, record }) => {
      if (kind === 'lore') setLore((m) => ({ ...m, [record.id]: record }));
      if (kind === 'event') setEvents((m) => ({ ...m, [record.id]: record }));
      if (kind === 'map') setMaps((m) => ({ ...m, [record.id]: record }));
      if (kind === 'pdf') setDocs((m) => ({ ...m, [record.id]: record }));
    });
    const created = await Card.bulkCreate(items.map(({ record, ...it }) => ({
      ...base, ...it, x: snap(it.x), y: snap(it.y),
      lore_entry_id: it.kind === 'lore' ? record.id : '',
      event_id: it.kind === 'event' ? record.id : '',
      map_id: it.kind === 'map' ? record.id : (it.map_id || ''),
      document_id: it.kind === 'pdf' ? record.id : '',
    })));
    setCards((prev) => [...prev, ...created]);
    return created;
  };

  const lastPos = useRef({}); // latest drag position, so a drop never saves a stale one
  const moveCard = (id, x, y) => {
    lastPos.current[id] = { x, y };
    setCards((prev) => prev.map((c) => (c.id === id ? { ...c, x, y } : c)));
  };

  const dropCard = (id) => {
    const p = lastPos.current[id];
    if (!p) return;
    const x = snap(p.x), y = snap(p.y);
    moveCard(id, x, y);
    steadySave('TimelineBoardCard', id, { x, y }, 'The card’s new place');
  };

  const updateCard = async (id, patch) => {
    setCards((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    await steadySave('TimelineBoardCard', id, patch, 'Your change to the card');
  };

  const removeCard = async (id) => {
    setCards((prev) => prev.filter((c) => c.id !== id));
    setLinks((prev) => prev.filter((l) => l.from_card_id !== id && l.to_card_id !== id));
    await Card.delete(id);
    await Link.deleteMany({ board_id: boardId, $or: [{ from_card_id: id }, { to_card_id: id }] });
  };

  const addLink = async (from, to) => {
    if (from === to || links.some((l) => l.from_card_id === from && l.to_card_id === to)) return;
    const created = await Link.create({ board_id: boardId, universe_id: universeId, from_card_id: from, to_card_id: to });
    setLinks((prev) => [...prev, created]);
  };

  // Several labelled arrows at once (from "Auto-link family").
  const addLinks = async (list) => {
    if (!list.length) return [];
    const created = await Link.bulkCreate(list.map((l) => ({ board_id: boardId, universe_id: universeId, ...l })));
    setLinks((prev) => [...prev, ...created]);
    return created;
  };

  const removeLink = async (id) => {
    setLinks((prev) => prev.filter((l) => l.id !== id));
    await Link.delete(id);
  };

  const relabelLink = async (id, label) => {
    setLinks((prev) => prev.map((l) => (l.id === id ? { ...l, label } : l)));
    await steadySave('TimelineBoardLink', id, { label }, 'Your change to the arrow');
  };
  const setLinkArrow = async (id, no_arrow) => {
    setLinks((prev) => prev.map((l) => (l.id === id ? { ...l, no_arrow } : l)));
    await steadySave('TimelineBoardLink', id, { no_arrow }, 'Your change to the arrow');
  };
  const setLinkFont = async (id, label_font) => {
    setLinks((prev) => prev.map((l) => (l.id === id ? { ...l, label_font } : l)));
    await steadySave('TimelineBoardLink', id, { label_font }, 'Your change to the arrow');
  };

  // Moves several cards at once (a column carrying the cards inside it).
  const moveMany = (moves) => {
    moves.forEach(({ id, x, y }) => { lastPos.current[id] = { x, y }; });
    setCards((prev) => prev.map((c) => { const m = moves.find((x) => x.id === c.id); return m ? { ...c, x: m.x, y: m.y } : c; }));
  };
  const dropMany = (ids) => ids.forEach((id) => dropCard(id));

  // Lore cards that were just chosen for a scene.
  const know = (entries) => setLore((m) => ({ ...m, ...toMap(entries) }));

  // Changes cards on screen only (saved later, e.g. when a drag ends).
  const setLocal = (id, patch) => setCards((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  // Saves changes to several cards: [{ id, patch }].
  const updateMany = async (changes) => {
    if (!changes.length) return;
    changes.forEach(({ id, patch }) => { if ('x' in patch) lastPos.current[id] = { x: patch.x, y: patch.y }; });
    setCards((prev) => prev.map((c) => { const ch = changes.find((x) => x.id === c.id); return ch ? { ...c, ...ch.patch } : c; }));
    await Promise.all(changes.map(({ id, patch }) => steadySave('TimelineBoardCard', id, patch, 'A change to your cards')));
  };

  const recolorLink = async (id, color) => {
    setLinks((prev) => prev.map((l) => (l.id === id ? { ...l, color } : l)));
    await steadySave('TimelineBoardLink', id, { color }, 'Your change to the arrow');
  };

  return { boardId, cards, links, lore, events, maps, docs, loading, addCards, moveCard, dropCard, moveMany, dropMany, setLocal, updateMany, updateCard, removeCard, know, addLink, addLinks, removeLink, recolorLink, relabelLink, setLinkFont, setLinkArrow };
}