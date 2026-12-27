import React from 'react';

const COL = 'hsl(var(--primary))';
const GAP = 24;

// Builds the classic family-tree branches: parents joined by a bar, one stem down to a
// sibling bar, then a short drop into each child — all right angles, no crossing curves.
function buildBranches(boxOf, family) {
  const groups = new Map();
  family.parents.forEach((set, childId) => {
    if (!boxOf.has(childId)) return;
    const present = [...set].filter((id) => boxOf.has(id)).sort();
    if (!present.length) return;
    const key = present.join('|');
    const group = groups.get(key) || { parentIds: present, childIds: [] };
    if (!group.childIds.includes(childId)) group.childIds.push(childId);
    groups.set(key, group);
  });
  return [...groups.values()];
}

const centerX = (b) => b.x + b.w / 2;

function treePath(group, boxOf) {
  const parents = group.parentIds.map((id) => boxOf.get(id));
  const children = group.childIds.map((id) => boxOf.get(id));
  const bottoms = parents.map((b) => b.y + b.h);
  const tops = children.map((b) => b.y);

  // A child that sits above its parents (dragged out of order) gets a plain elbow.
  if (Math.min(...tops) < Math.max(...bottoms)) return null;

  const parentCenter = parents.reduce((s, b) => s + centerX(b), 0) / parents.length;
  const childCenter = children.length ? children.reduce((s, b) => s + centerX(b), 0) / children.length : parentCenter;
  const stemX = parents.length > 1 ? (Math.min(...parents.map(centerX)) + Math.max(...parents.map(centerX))) / 2 : parentCenter;

  let parentBarY = Math.max(...bottoms) + GAP;
  let childBarY = Math.min(...tops) - GAP;
  if (childBarY - parentBarY < 20) parentBarY = childBarY = (Math.max(...bottoms) + Math.min(...tops)) / 2;
  const stemTop = parents.length > 1 ? parentBarY : Math.max(...bottoms);

  const parts = [];
  // Parents down to their joining bar (a single parent simply drops from its own base).
  if (parents.length > 1) {
    const xs = parents.map(centerX);
    parents.forEach((b, i) => parts.push(`M ${xs[i]} ${bottoms[i]} V ${parentBarY}`));
    parts.push(`M ${Math.min(...xs)} ${parentBarY} H ${Math.max(...xs)}`);
  }
  // Stem down into the sibling bar, which spreads out over the children.
  const spanX = [childCenter, stemX];
  children.forEach((b) => spanX.push(centerX(b)));
  parts.push(`M ${stemX} ${stemTop} V ${childBarY}`);
  if (children.length > 1 || Math.min(...spanX) !== Math.max(...spanX)) {
    parts.push(`M ${Math.min(...spanX)} ${childBarY} H ${Math.max(...spanX)}`);
  }
  children.forEach((b) => {
    const x = centerX(b);
    if (childBarY !== b.y) parts.push(`M ${x} ${childBarY} V ${b.y}`);
  });
  return parts.join(' ');
}

function elbowPath(pb, cb) {
  const down = cb.y >= pb.y + pb.h;
  const y1 = down ? pb.y + pb.h : pb.y;
  const y2 = down ? cb.y : cb.y + cb.h;
  const midY = (y1 + y2) / 2;
  return `M ${centerX(pb)} ${y1} V ${midY} H ${centerX(cb)} V ${y2}`;
}

// Parent → child connectors, drawn only between cards that are on this board.
export default function FamilyEdges({ cards, boxes, family, hoverId }) {
  const boxOf = new Map(cards.filter((c) => c.kind === 'character' && c.entry_id && boxes[c.id]).map((c) => [c.entry_id, boxes[c.id]]));
  const groups = buildBranches(boxOf, family);
  const paths = [];

  groups.forEach((group) => {
    const biological = group.childIds.every((childId) => group.parentIds.every((parentId) => family.kindOf(parentId, childId) === 'biological'));
    const related = hoverId ? group.parentIds.includes(hoverId) || group.childIds.includes(hoverId) : false;
    const opacity = hoverId ? (related ? 0.95 : 0.08) : 0.55;
    const common = {
      fill: 'none',
      stroke: COL,
      strokeOpacity: opacity,
      strokeWidth: related ? 2.5 : 2,
      strokeLinejoin: 'miter',
      strokeLinecap: 'square',
      strokeDasharray: biological ? undefined : '5 4',
    };
    const d = treePath(group, boxOf);
    if (d) {
      paths.push(<path key={`tree-${group.parentIds.join('-')}-${group.childIds.join('-')}`} d={d} {...common} />);
      return;
    }
    // Mixed placement: connect each pair with its own right-angled elbow.
    group.childIds.forEach((childId) => {
      const cb = boxOf.get(childId);
      group.parentIds.forEach((parentId) => {
        const pb = boxOf.get(parentId);
        paths.push(<path key={`elbow-${parentId}-${childId}`} d={elbowPath(pb, cb)} {...common} />);
      });
    });
  });

  return <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width="1" height="1">{paths}</svg>;
}