import React from 'react';
import { TEXTURES, getTile } from '@/lib/town/textures';

const muted = { color: 'hsl(var(--muted-foreground))' };

function Swatch({ tex, active, onClick }) {
  const ref = React.useRef(null);
  React.useEffect(() => {
    const c = ref.current;
    if (c) c.getContext('2d').drawImage(getTile(tex.id), 0, 0, 96, 96, 0, 0, c.width, c.height);
  }, [tex.id]);
  return (
    <button onClick={onClick} title={tex.label}
      className="flex flex-col items-center gap-1 rounded-md border p-1"
      style={{ borderColor: active ? 'hsl(var(--primary))' : 'hsl(var(--border))', borderWidth: active ? 2 : 1 }}>
      <canvas ref={ref} width={44} height={30} className="w-full rounded" />
      <span className="text-[10px] leading-none" style={muted}>{tex.label}</span>
    </button>
  );
}

export default function TownPaintPanel({ texture, onTexture, size, onSize, hardness, onHardness, base, onBase }) {
  return (
    <div className="space-y-3 p-3">
      <div>
        <p className="mb-1.5 text-xs font-medium" style={muted}>Brush texture</p>
        <div className="grid grid-cols-3 gap-1.5">
          {TEXTURES.map((t) => <Swatch key={t.id} tex={t} active={texture === t.id} onClick={() => onTexture(t.id)} />)}
        </div>
      </div>
      <div>
        <label className="text-xs" style={muted}>Brush size: {size}px</label>
        <input type="range" min="8" max="160" value={size} onChange={(e) => onSize(Number(e.target.value))} className="w-full" />
      </div>
      <div>
        <label className="text-xs" style={muted}>Edge: {hardness < 0.35 ? 'Soft' : hardness < 0.7 ? 'Medium' : 'Hard'}</label>
        <input type="range" min="0" max="0.9" step="0.05" value={hardness} onChange={(e) => onHardness(Number(e.target.value))} className="w-full" />
      </div>
      <div>
        <p className="mb-1 text-xs" style={muted}>Base ground</p>
        <select value={base} onChange={(e) => onBase(e.target.value)}
          className="w-full rounded-md border bg-transparent px-2 py-1.5 text-xs" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
          {TEXTURES.filter((t) => t.id !== 'water').map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
      </div>
      <p className="text-[11px] leading-snug" style={muted}>Paint roads, plazas, beaches and rivers. Water gets a shoreline automatically.</p>
    </div>
  );
}