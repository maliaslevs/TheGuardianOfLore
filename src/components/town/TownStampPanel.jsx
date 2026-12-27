import React from 'react';
import { ASSETS, CULTURE_BUILDINGS, CULTURE_NAMES, drawStampOnMap } from '@/lib/town/assets';
import StampRotation from '@/components/town/StampRotation';

const muted = { color: 'hsl(var(--muted-foreground))' };

// (what grows on the sea bed is shown on sand)
const SEA_CULTURES = ['Merfolk', 'Atlantis'];

function AssetThumb({ asset, sand, active, onClick }) {
  const ref = React.useRef(null);
  React.useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.save(); ctx.scale(2, 2);
    drawStampOnMap(ctx, { stampId: asset.id, x: 22, y: 22, size: 30, seed: `thumb-${asset.id}`, variant: 0, rot: 0 });
    ctx.restore();
  }, [asset.id]);
  return (
    <button onClick={onClick} title={asset.title || asset.label}
      className="flex flex-col items-center gap-0.5 rounded-md border p-1 hover:bg-[hsl(var(--muted))]"
      style={{ borderColor: active ? 'hsl(var(--primary))' : 'hsl(var(--border))', borderWidth: active ? 2 : 1, background: sand ? '#b9a873' : '#6f9447' }}>
      <canvas ref={ref} width={88} height={88} className="h-11 w-11" />
      <span className="text-[10px] leading-none text-white" style={{ textShadow: '0 1px 2px #000' }}>{asset.label}</span>
    </button>
  );
}

export default function TownStampPanel({ category, onCategory, assetId, onAsset, size, onSize, scatter, onScatter, rotation }) {
  const [culture, setCulture] = React.useState('Common');
  const list = category !== 'Buildings' ? ASSETS[category]
    : culture === 'Common' ? ASSETS.Buildings
    : CULTURE_BUILDINGS.filter((a) => culture === 'All cultures' || a.culture === culture);
  return (
    <div className="space-y-3 p-3">
      <div className="flex gap-0.5">
        {Object.keys(ASSETS).map((cat) => (
          <button key={cat} onClick={() => onCategory(cat)} className="flex-1 rounded-md px-0.5 py-1 text-[11px] font-medium"
            style={category === cat ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : muted}>
            {cat}
          </button>
        ))}
      </div>
      {category === 'Buildings' && (
        <select value={culture} onChange={(e) => setCulture(e.target.value)}
          className="w-full rounded-md border bg-transparent px-2 py-1.5 text-xs"
          style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
          <option value="Common">Common (medieval)</option>
          {CULTURE_NAMES.map((c) => <option key={c} value={c}>{c}</option>)}
          <option value="All cultures">All cultures</option>
        </select>
      )}
      <div className="grid grid-cols-3 gap-1.5">
        {list.map((a) => <AssetThumb key={a.id} asset={a} sand={category === 'Undersea' || SEA_CULTURES.includes(a.culture)} active={assetId === a.id} onClick={() => onAsset(a.id)} />)}
      </div>
      <StampRotation {...rotation} />
      <div>
        <label className="text-xs" style={muted}>Element size: {size}px</label>
        <input type="range" min="12" max="200" value={size} onChange={(e) => onSize(Number(e.target.value))} className="w-full" />
      </div>
      <label className="flex items-center gap-2 text-xs" style={muted}>
        <input type="checkbox" checked={scatter} onChange={(e) => onScatter(e.target.checked)} />
        Scatter while dragging
      </label>
      <p className="text-[11px] leading-snug" style={muted}>The faded preview shows where the element will land. Press Q / E to turn it. Use Select to move, turn or resize placed elements.</p>
    </div>
  );
}