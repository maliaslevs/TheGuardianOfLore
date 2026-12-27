import React from 'react';

const line = (dashed, opacity = 0.6) => (
  <svg width="34" height="14" className="shrink-0">
    <path d="M2,7 H32" stroke="hsl(var(--primary))" strokeWidth="2" strokeOpacity={opacity}
      strokeDasharray={dashed ? '5 4' : undefined} fill="none" />
  </svg>
);

// Explains how the connectors on the board read, shown while no card is hovered.
export default function FamilyLegend() {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px]" style={{ color: 'hsl(var(--muted-foreground))' }}>
      <span className="flex items-center gap-1.5">{line(false)} biological parent</span>
      <span className="flex items-center gap-1.5" title="Mark a parent as non-biological by writing Name (adoptive) or Name (step) in the Parent(s) field">
        {line(true)} adoptive / step parent
      </span>
      <span title="Lines only appear between characters that are on this board">
        hover a card to light up one family line
      </span>
      <span title="The person-plus button on a character card adds a new parent, sibling or cousin">＋ on a card adds relatives</span>
    </div>
  );
}