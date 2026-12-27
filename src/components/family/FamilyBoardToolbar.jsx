import React from 'react';
import { StickyNote, Heading, ZoomIn, ZoomOut, Maximize } from 'lucide-react';

const Btn = ({ icon: Icon, label, onClick }) => (
  <button onClick={onClick} title={label}
    className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-card-foreground transition-colors hover:bg-muted">
    <Icon className="h-4 w-4" /> {label}
  </button>
);

// Floating controls on the family canvas: free-text cards and the camera.
export default function FamilyBoardToolbar({ onAddNote, zoom, onZoom, onReset }) {
  return (
    <div onPointerDown={(e) => e.stopPropagation()} className="absolute left-3 top-3 z-10 flex flex-wrap items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-md">
      <Btn icon={StickyNote} label="Note" onClick={() => onAddNote('note')} />
      <Btn icon={Heading} label="Heading" onClick={() => onAddNote('heading')} />
      <div className="mx-1 h-5 w-px bg-border" />
      <button onClick={() => onZoom(0.85)} className="rounded p-1.5 text-muted-foreground hover:bg-muted" title="Zoom out"><ZoomOut className="h-4 w-4" /></button>
      <span className="w-10 text-center text-xs tabular-nums text-muted-foreground">{Math.round(zoom * 100)}%</span>
      <button onClick={() => onZoom(1.15)} className="rounded p-1.5 text-muted-foreground hover:bg-muted" title="Zoom in"><ZoomIn className="h-4 w-4" /></button>
      <button onClick={onReset} className="rounded p-1.5 text-muted-foreground hover:bg-muted" title="Reset view"><Maximize className="h-4 w-4" /></button>
    </div>
  );
}