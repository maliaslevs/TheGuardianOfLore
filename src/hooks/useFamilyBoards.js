import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import steadySave from '@/lib/steadySave';

const Board = base44.entities.FamilyBoard;
const Card = base44.entities.FamilyBoardCard;
const Link = base44.entities.FamilyBoardLink;

// The saved family-line boards of one world: each keeps its own cards and camera.
export default function useFamilyBoards({ world }) {
  const worldId = world?.id;
  const universeId = world?.universe_id;
  const [boards, setBoards] = useState([]);
  const [boardId, setBoardId] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!worldId) return;
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        let list = await Board.filter({ world_id: worldId }, 'created_date', 100);
        if (!list.length) list = [await Board.create({ world_id: worldId, universe_id: universeId, name: 'All families' })];
        if (!alive) return;
        setBoards(list);
        setBoardId((prev) => (prev && list.some((b) => b.id === prev) ? prev : list[0].id));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [worldId]);

  const board = boards.find((b) => b.id === boardId) || null;

  const create = async (name) => {
    const created = await Board.create({ world_id: worldId, universe_id: universeId, name });
    setBoards((prev) => [...prev, created]);
    setBoardId(created.id);
    return created;
  };

  const rename = async (name) => {
    if (!boardId) return;
    setBoards((prev) => prev.map((b) => (b.id === boardId ? { ...b, name } : b)));
    await steadySave('FamilyBoard', boardId, { name });
  };

  const remove = async () => {
    const id = boardId;
    if (!id) return;
    const rest = boards.filter((b) => b.id !== id);
    setBoards(rest);
    setBoardId(rest[0]?.id || null);
    await Card.deleteMany({ board_id: id });
    await Link.deleteMany({ board_id: id });
    await Board.delete(id);
    if (!rest.length) await create('All families');
  };

  const saveView = ({ x, y, zoom }) => {
    if (boardId) steadySave('FamilyBoard', boardId, { view_x: x, view_y: y, view_zoom: zoom });
  };

  const markSeeded = async (id) => {
    setBoards((prev) => prev.map((b) => (b.id === id ? { ...b, seeded: true } : b)));
    await steadySave('FamilyBoard', id, { seeded: true });
  };

  return { boards, board, loading, switchTo: setBoardId, create, rename, remove, saveView, markSeeded };
}