import { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import steadySave from '@/lib/steadySave';
import { snap } from '@/lib/boardGeometry';

const Card = base44.entities.FamilyBoardCard;
const Link = base44.entities.FamilyBoardLink;

// Cards, extra connections and free text for one family board.
export default function useFamilyBoardData({ boardId, universeId, worldId }) {
  const [cards, setCards] = useState([]);
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!boardId) {
      setCards([]);
      setLinks([]);
      setLoading(false);
      return;
    }
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        const [c, l] = await Promise.all([
          Card.filter({ board_id: boardId }, 'created_date', 500),
          Link.filter({ board_id: boardId }, 'created_date', 500),
        ]);
        if (!alive) return;
        setCards(c);
        setLinks(l);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [boardId]);

  const base = { board_id: boardId, universe_id: universeId, world_id: worldId };

  // records: character entries; layout: { [entryId]: {x, y} }
  const addCharacterCards = async (records, layout) => {
    const payload = records.filter((r) => layout[r.id]).map((r) => ({
      ...base, kind: 'character', entry_id: r.id, x: snap(layout[r.id].x), y: snap(layout[r.id].y),
    }));
    if (!payload.length) return [];
    const created = await Card.bulkCreate(payload);
    setCards((prev) => [...prev, ...created]);
    return created;
  };

  const addNote = async (kind, x, y) => {
    const created = await Card.create({ ...base, kind, x: snap(x), y: snap(y), title: '', body: '' });
    setCards((prev) => [...prev, created]);
  };

  const lastPos = useRef({});
  const moveCard = (id, x, y) => {
    lastPos.current[id] = { x, y };
    setCards((prev) => prev.map((c) => (c.id === id ? { ...c, x, y } : c)));
  };

  const dropCard = (id) => {
    const p = lastPos.current[id];
    if (!p) return;
    const x = snap(p.x), y = snap(p.y);
    moveCard(id, x, y);
    steadySave('FamilyBoardCard', id, { x, y });
  };

  const updateCard = async (id, patch) => {
    setCards((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    await steadySave('FamilyBoardCard', id, patch);
  };

  const removeCard = async (id) => {
    setCards((prev) => prev.filter((c) => c.id !== id));
    setLinks((prev) => prev.filter((l) => l.from_card_id !== id && l.to_card_id !== id));
    await Card.delete(id);
    await Link.deleteMany({ board_id: boardId, $or: [{ from_card_id: id }, { to_card_id: id }] });
  };

  const arrange = async (layout) => {
    const updates = cards
      .filter((c) => c.kind === 'character' && layout[c.entry_id])
      .map((c) => ({ id: c.id, x: snap(layout[c.entry_id].x), y: snap(layout[c.entry_id].y) }));
    setCards((prev) => prev.map((c) => {
      const p = layout[c.entry_id];
      return c.kind === 'character' && p ? { ...c, x: snap(p.x), y: snap(p.y) } : c;
    }));
    if (updates.length) await Card.bulkUpdate(updates);
  };

  const addLink = async (from, to, kind = 'parent') => {
    if (from === to || links.some((l) => l.from_card_id === from && l.to_card_id === to)) return;
    const created = await Link.create({ ...base, from_card_id: from, to_card_id: to, kind });
    setLinks((prev) => [...prev, created]);
  };

  const removeLink = async (id) => {
    setLinks((prev) => prev.filter((l) => l.id !== id));
    await Link.delete(id);
  };

  const updateLink = async (id, patch) => {
    setLinks((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    await steadySave('FamilyBoardLink', id, patch);
  };

  return { cards, links, loading, addCharacterCards, addNote, moveCard, dropCard, updateCard, removeCard, arrange, addLink, removeLink, updateLink };
}