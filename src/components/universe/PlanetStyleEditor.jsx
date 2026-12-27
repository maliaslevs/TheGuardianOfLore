import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, X, Dice5, ArrowLeft, ArrowRight, Palette } from 'lucide-react';
import { Label } from '@/components/ui/label';
import SliderInput from '@/components/SliderInput';
import {
  PATTERNS, STYLE_PRESETS, normalizeStyle, styleFromColor, renderPlanetSurface, renderCloudLayer, hexToRgb,
} from '@/lib/planetStyle';

const MAX_COLORS = 8;

// Spinning 2D preview: samples the equirectangular texture onto a disc with
// the same shading/glow ideas as the 3D layers.
function PlanetPreview({ style, size = 168 }) {
  const ref = useRef(null);
  const [tex, setTex] = useState(null);

  useEffect(() => {
    const id = setTimeout(() => {
      const surf = renderPlanetSurface(style, 320);
      const sd = surf.getContext('2d').getImageData(0, 0, surf.width, surf.height);
      let cd = null;
      if (style.clouds > 0) {
        const cl = renderCloudLayer(style, 256);
        cd = cl.getContext('2d').getImageData(0, 0, cl.width, cl.height);
      }
      setTex({ sd, cd });
    }, 120);
    return () => clearTimeout(id);
  }, [JSON.stringify(style)]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!tex || !ref.current) return undefined;
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const S = size, R = S * 0.38, C = S / 2;
    const out = ctx.createImageData(S, S);
    const glow = hexToRgb(style.glow_color);
    const L = [-0.55, 0.35, 0.75];
    const Ll = Math.hypot(...L);
    let raf, spin = 0, last = 0;
    const draw = (now) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 40) return;
      last = now; spin += 0.012;
      const o = out.data;
      const { sd, cd } = tex;
      for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
          const i = (y * S + x) * 4;
          const dx = (x - C) / R, dy = (y - C) / R;
          const r2 = dx * dx + dy * dy;
          if (r2 > 1) {
            const dist = Math.sqrt(r2) - 1;
            const a = style.glow > 0 ? Math.max(0, 1 - dist / 0.22) ** 2.2 * style.glow : 0;
            o[i] = glow[0]; o[i + 1] = glow[1]; o[i + 2] = glow[2]; o[i + 3] = a * 255;
            continue;
          }
          const nz = Math.sqrt(1 - r2), ny = -dy, nx = dx;
          const lat = Math.asin(ny);
          const lon = Math.atan2(nx, nz) + spin;
          const u = ((lon / (Math.PI * 2)) % 1 + 1) % 1;
          const v = 0.5 - lat / Math.PI;
          const sx = Math.min(sd.width - 1, (u * sd.width) | 0), sy = Math.min(sd.height - 1, (v * sd.height) | 0);
          const si = (sy * sd.width + sx) * 4;
          let r = sd.data[si], g = sd.data[si + 1], b = sd.data[si + 2];
          if (cd) {
            const cu = ((u + spin * 0.02) % 1 + 1) % 1;
            const ci = (Math.min(cd.height - 1, (v * cd.height) | 0) * cd.width + Math.min(cd.width - 1, (cu * cd.width) | 0)) * 4;
            const ca = cd.data[ci + 3] / 255;
            r += (cd.data[ci] - r) * ca; g += (cd.data[ci + 1] - g) * ca; b += (cd.data[ci + 2] - b) * ca;
          }
          const rim = 1 - nz;
          const ndl = (nx * L[0] + ny * L[1] + nz * L[2]) / Ll;
          const t = Math.min(1, Math.max(0, (ndl + 0.25) / 0.9));
          const night = 1 - t * t * (3 - 2 * t);
          const dark = Math.min(0.92, Math.max(night * 0.85, rim ** 2.2) * style.shading);
          const atm = rim ** 3 * style.glow * 1.4 * (1 - night * 0.6);
          r = r * (1 - dark) + glow[0] * atm; g = g * (1 - dark) + glow[1] * atm; b = b * (1 - dark) + glow[2] * atm;
          o[i] = r; o[i + 1] = g; o[i + 2] = b; o[i + 3] = 255;
        }
      }
      ctx.putImageData(out, 0, 0);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [tex, size, style.glow, style.glow_color, style.shading]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <canvas ref={ref} width={size} height={size} className="rounded-xl"
      style={{ background: 'radial-gradient(circle, #0b0b1a 0%, #000 75%)', width: size, height: size }} />
  );
}

function Swatch({ color, onChange, onRemove, onLeft, onRight, canRemove }) {
  return (
    <div className="group relative flex flex-col items-center gap-0.5">
      <label className="block h-9 w-9 cursor-pointer rounded-full border-2" style={{ background: color, borderColor: 'hsl(var(--border))' }}>
        <input type="color" value={color} onChange={(e) => onChange(e.target.value)} className="sr-only" />
      </label>
      <div className="flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
        {onLeft && <button type="button" onClick={onLeft} title="Move left" className="rounded p-0.5 hover:bg-[hsl(var(--muted))]"><ArrowLeft className="h-3 w-3" /></button>}
        {canRemove && <button type="button" onClick={onRemove} title="Remove colour" className="rounded p-0.5 hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--destructive))' }}><X className="h-3 w-3" /></button>}
        {onRight && <button type="button" onClick={onRight} title="Move right" className="rounded p-0.5 hover:bg-[hsl(var(--muted))]"><ArrowRight className="h-3 w-3" /></button>}
      </div>
    </div>
  );
}

/**
 * Surface designer for planets and moons. `value` is World.planet_style
 * (or null); `onChange` receives the new style object.
 */
export default function PlanetStyleEditor({ value, onChange, planetType, baseColor }) {
  const style = useMemo(() => (value ? normalizeStyle(value) : null), [value]);
  const enabled = !!style?.enabled;
  const bare = planetType === 'asteroid'; // a rock: no air, clouds or shine around it
  const set = (patch) => onChange({ ...style, ...patch });

  const turnOn = () => onChange(style ? { ...style, enabled: true } : styleFromColor(planetType, baseColor));

  const toggle = (
    <button type="button" onClick={() => (enabled ? set({ enabled: false }) : turnOn())}
      className="flex w-full items-center gap-3 text-left">
      <Palette className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} />
      <div className="flex-1">
        <div className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>Surface designer</div>
        <div className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          {enabled ? (bare ? 'Many colours and patterns' : 'Many colours, patterns, clouds and glow') : 'Turn on to paint this body with many colours'}
        </div>
      </div>
      <div className="h-5 w-9 rounded-full p-0.5 transition-colors" style={{ background: enabled ? 'hsl(var(--primary))' : 'hsl(var(--muted))' }}>
        <div className="h-4 w-4 rounded-full bg-white transition-transform" style={{ transform: enabled ? 'translateX(16px)' : 'none' }} />
      </div>
    </button>
  );

  if (!enabled) {
    return <div className="rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))' }}>{toggle}</div>;
  }

  const colors = style.colors;
  const setColor = (i, c) => set({ colors: colors.map((x, j) => (j === i ? c : x)) });
  const move = (i, dir) => {
    const next = [...colors];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    set({ colors: next });
  };
  const addColor = () => {
    const last = colors[colors.length - 1];
    set({ colors: [...colors, last] });
  };

  return (
    <div className="space-y-4 rounded-lg border p-4" style={{ borderColor: 'hsl(var(--border))' }}>
      {toggle}

      <div className="flex flex-wrap items-start gap-4">
        <PlanetPreview style={bare ? { ...style, clouds: 0, glow: 0, shimmer: 0, shading: 0 } : style} />
        <div className="min-w-[180px] flex-1">
          <Label>Looks</Label>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {STYLE_PRESETS.map((p) => (
              <button key={p.key} type="button"
                onClick={() => set({ ...p.style, ice: p.style.ice || 0, shimmer: p.style.shimmer || 0, clouds: p.style.clouds || 0, enabled: true })}
                className="flex items-center gap-2 rounded-md border px-2 py-1.5 text-left text-xs hover:bg-[hsl(var(--muted))]"
                style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
                <span className="h-4 w-4 shrink-0 rounded-full" style={{ background: `conic-gradient(${p.style.colors.join(',')}, ${p.style.colors[0]})` }} />
                {p.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <Label>Pattern</Label>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {PATTERNS.map((p) => (
            <button key={p.value} type="button" title={p.desc} onClick={() => set({ pattern: p.value })}
              className="rounded-md border px-2.5 py-1 text-xs"
              style={{
                borderColor: style.pattern === p.value ? 'hsl(var(--primary))' : 'hsl(var(--border))',
                background: style.pattern === p.value ? 'hsl(var(--muted))' : 'transparent',
                color: 'hsl(var(--foreground))',
              }}>
              {p.label}
            </button>
          ))}
        </div>
        <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          {PATTERNS.find((p) => p.value === style.pattern)?.desc}
        </p>
      </div>

      <div>
        <Label>Colours <span className="font-normal opacity-60">({colors.length}/{MAX_COLORS} · click to change, hover to move or remove)</span></Label>
        <div className="mt-2 flex flex-wrap items-start gap-2">
          {colors.map((c, i) => (
            <Swatch key={i} color={c}
              onChange={(v) => setColor(i, v)}
              onRemove={() => set({ colors: colors.filter((_, j) => j !== i) })}
              canRemove={colors.length > 2}
              onLeft={i > 0 ? () => move(i, -1) : null}
              onRight={i < colors.length - 1 ? () => move(i, 1) : null} />
          ))}
          {colors.length < MAX_COLORS && (
            <button type="button" onClick={addColor} title="Add a colour"
              className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-dashed"
              style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
              <Plus className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-3">
        <SliderInput label="Feature size" value={style.scale} min={0.4} max={4} step={0.1} decimals={1} onChange={(v) => set({ scale: v })} />
        <SliderInput label="Swirl" value={style.warp} min={0} max={1} step={0.05} decimals={2} onChange={(v) => set({ warp: v })} />
        <SliderInput label="Contrast" value={style.contrast} min={0.4} max={2.5} step={0.05} decimals={2} onChange={(v) => set({ contrast: v })} />
        {style.pattern === 'continents' && (
          <SliderInput label="Land" value={style.land} min={0} max={1} step={0.05} decimals={2} onChange={(v) => set({ land: v })} />
        )}
        {style.pattern === 'bands' && (
          <SliderInput label="Bands" value={style.bands} min={2} max={30} step={1} onChange={(v) => set({ bands: v })} />
        )}
        <SliderInput label="Polar ice" value={style.ice} min={0} max={1} step={0.05} decimals={2} onChange={(v) => set({ ice: v })} />
        {!bare && <SliderInput label="Shimmer" value={style.shimmer} min={0} max={1} step={0.05} decimals={2} onChange={(v) => set({ shimmer: v })} />}
        {!bare && <SliderInput label="Shadow side" value={style.shading} min={0} max={1} step={0.05} decimals={2} onChange={(v) => set({ shading: v })} />}
      </div>

      {!bare && <div className="grid grid-cols-2 gap-x-4 gap-y-3">
        <div className="flex items-end gap-2">
          <div className="flex-1"><SliderInput label="Clouds" value={style.clouds} min={0} max={1} step={0.05} decimals={2} onChange={(v) => set({ clouds: v })} /></div>
          <input type="color" value={style.cloud_color} onChange={(e) => set({ cloud_color: e.target.value })} title="Cloud colour"
            className="h-7 w-7 shrink-0 cursor-pointer rounded-full border-0 bg-transparent" />
        </div>
        <div className="flex items-end gap-2">
          <div className="flex-1"><SliderInput label="Atmosphere glow" value={style.glow} min={0} max={1} step={0.05} decimals={2} onChange={(v) => set({ glow: v })} /></div>
          <input type="color" value={style.glow_color} onChange={(e) => set({ glow_color: e.target.value })} title="Glow colour"
            className="h-7 w-7 shrink-0 cursor-pointer rounded-full border-0 bg-transparent" />
        </div>
      </div>}

      <button type="button" onClick={() => set({ seed: Math.floor(Math.random() * 9999) + 1 })}
        className="flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs hover:bg-[hsl(var(--muted))]"
        style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
        <Dice5 className="h-3.5 w-3.5" /> New shapes (same colours)
      </button>
      {planetType === 'habitable_planet' && (
        <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Continents you draw in the map maker are laid on top of this surface.
        </p>
      )}
    </div>
  );
}
