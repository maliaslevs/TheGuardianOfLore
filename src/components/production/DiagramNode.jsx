import React from 'react';
import { Link } from 'react-router-dom';

// One box in the production diagram. `side` decides which edge the links meet.
export default function DiagramNode({ node, top, height, side, accent, dim, active, onHover, to }) {
  const style = {
    top, height, [side]: 0,
    borderColor: active ? accent : 'hsl(var(--border))',
    background: 'hsl(var(--card))',
    opacity: dim ? 0.35 : 1,
    borderStyle: node.loose ? 'dashed' : 'solid',
  };
  const body = (
    <>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-lg" style={{ background: 'hsl(var(--muted))' }}>{node.icon}</span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium" style={{ color: 'hsl(var(--card-foreground))' }}>{node.name}</span>
        <span className="block truncate text-[10px]" style={{ color: accent }}>{node.sub}</span>
      </span>
    </>
  );
  const cls = 'absolute flex w-[220px] items-center gap-2 rounded-lg border px-2 transition-opacity';
  const events = { onMouseEnter: () => onHover(node.id), onMouseLeave: () => onHover(null) };
  return to
    ? <Link to={to} className={cls} style={style} {...events}>{body}</Link>
    : <div className={cls} style={style} {...events}>{body}</div>;
}