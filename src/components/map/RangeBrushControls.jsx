import React from 'react';

const label = { color: 'hsl(var(--muted-foreground))' };

// Height and density sliders for the Adjust Ranges brush.
export default function RangeBrushControls({ height, density, onHeightChange, onDensityChange }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium" style={label}>Peak Height</span>
        <input type="range" min="-1" max="1" step="0.05" value={height}
          onChange={e => onHeightChange(Number(e.target.value))} className="w-24" />
        <span className="w-12 text-xs tabular-nums" style={label}>
          {height > 0 ? '+' : ''}{Math.round(height * 100)}%
        </span>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium" style={label}>Density</span>
        <input type="range" min="0" max="1" step="0.05" value={density}
          onChange={e => onDensityChange(Number(e.target.value))} className="w-24" />
        <span className="w-14 text-xs" style={label}>
          {density < 0.4 ? 'Sparse' : density > 0.6 ? 'Dense' : 'Even'}
        </span>
      </div>
    </div>
  );
}