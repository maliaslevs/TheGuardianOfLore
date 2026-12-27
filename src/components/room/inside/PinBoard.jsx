import React from 'react';
import BoardCanvas from '@/components/board/BoardCanvas';
import { parseBoardTheme } from '@/lib/boardThemes';

const KINDS = ['note', 'heading', 'lore', 'image', 'figure', 'pdf', 'link', 'map', 'event', 'table', 'column'], BARE = { leather: 'cork', cloth: 'cork', stone: 'parchment', light: 'midnight' };

// A planet's boards on the wall: cards held by pins, string between them. It
// can be rearranged as it hangs.
export default function PinBoard({ boards, board, base, skin, onPick }) {
  const own = parseBoardTheme(board.theme) || { preset: BARE[skin.material] }, cork = own.preset === 'cork', slip = (kind) => (own.cards?.[kind]?.bg ? own.cards[kind] : { ...own.cards?.[kind], bg: '#f7ecd4', text: own.cards?.[kind]?.text || '#2b1d0e' });
  const theme = cork ? { ...own, cards: { ...own.cards, lore: slip('lore'), event: slip('event') } } : own; // (cards the colour of cork can't be seen on it)
  const world = base.worlds.find((w) => w.id === board.world_id);
  return (
    <div className={`pb pb-${skin.material}`}>
      {boards.length > 1 && <nav className="pb-names" aria-label="Boards">{boards.map((b) => <button key={b.id} type="button" aria-current={b.id === board.id || undefined} onClick={() => onPick(b)}>{b.name || 'A board'}{!base.world && <small> · {base.nameOf(b.world_id)}</small>}</button>)}</nav>}
      <div className={`pb-frame ${cork ? 'pb-cork' : ''}`}><BoardCanvas key={board.id} pinned universeId={base.universeId} worldId={board.world_id} universe={base.universe} boardId={`board:${board.id}`} kinds={KINDS} className="h-full" theme={theme} emptyHint={`Nothing is pinned to ${board.name || 'this board'}${world && !base.world ? ` of ${world.name}` : ''} yet. Double-click anywhere on it to pin something.`} /></div>
    </div>
  );
}
