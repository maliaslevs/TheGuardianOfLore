import React, { useEffect, useState } from 'react';
import { PenLine, Trash2, ChevronDown, ChevronRight, Plus, Sparkles, MousePointerClick, PaintBucket, Route as RouteIcon } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import EraRangeFields from '@/components/map/EraRangeFields';
import { curveRoad, isArea, isRing, onlyWays, roadCurve, roadLine, ROAD_STYLES } from '@/lib/roadPath';
import RoadCurve from '@/components/map/RoadCurve';
import RoadSurface from '@/components/map/RoadSurface';
import { canPave } from '@/lib/roadSurface';
import { areaSize, pointsOf } from '@/lib/roadLinks';
import { parseList } from '@/hooks/useRoads';
import { formatDistance } from '@/lib/mapScale';
import TradeRoutesToggle from '@/components/map/TradeRoutesToggle';

const muted = { color: 'hsl(var(--muted-foreground))' };
const fg = { color: 'hsl(var(--sidebar-foreground))' };
const border = { borderColor: 'hsl(var(--sidebar-border))' };
export const ROUTE_COLORS = ['#f59e0b', '#ef4444', '#3b82f6', '#22c55e', '#a855f7', '#ec4899', '#14b8a6'];

const roadLength = (r, kmPerUnit) => {
  try {
    const p = roadLine(JSON.parse(r.points || '[]'), ROAD_STYLES[r.style]?.straight); // (as it curves)
    let d = 0;
    for (let i = 1; i < p.length; i++) d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    return d * (kmPerUnit || 0);
  } catch { return 0; }
};

function NameInput({ value, placeholder, onSave }) {
  return (
    <input key={value} defaultValue={value} placeholder={placeholder}
      onBlur={(e) => { const v = e.target.value.trim(); if (v !== (value || '')) onSave(v); }}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      className="min-w-0 flex-1 rounded bg-transparent px-1 py-0.5 text-sm outline-none focus:bg-[hsl(var(--background))]" style={fg} />
  );
}

// Sidebar for the Roads tab: draw and style roads, and build trade routes
// out of them. Everything has an era range, so networks change over history.
export default function RoadsPanel({
  worldId, eraName, eras, kmPerUnit, units, roads: laid, routes,
  drawStyle, onDrawStyle, drawing, onDraw,
  selectedRoadId, onSelectRoad, onUpdateRoad, onDeleteRoad,
  onAddRoute, onUpdateRoute, onDeleteRoute, pickingRouteId, onPickRoads,
  suggestionCount, suggesting, onSuggest, showRoutes = true, onShowRoutes, toolsOnTop = false,
}) {
  const roads = onlyWays(laid), squares = laid.filter(isArea);
  const [openRoad, setOpenRoad] = useState(null);
  const [openRoute, setOpenRoute] = useState(null);
  const [goods, setGoods] = useState([]);
  const [settlements, setSettlements] = useState({});

  useEffect(() => {
    if (!worldId) return;
    Promise.all([
      base44.entities.TradeGood.filter({ world_id: worldId }),
      base44.entities.LoreEntry.filter({ world_id: worldId, category: 'location' }),
    ]).then(([g, l]) => { setGoods(g); setSettlements(Object.fromEntries(l.map((x) => [x.id, x.title]))); }).catch(() => {});
  }, [worldId]);

  return (
    <>
      <div className="border-t p-3" style={border}>
        <div className="mb-1 flex items-center justify-between">
          <h3 className="text-xs font-medium uppercase tracking-wider" style={muted}>Roads</h3>
        </div>
        <p className="mb-2 text-[11px]" style={muted}>{eraName}</p>
        {!toolsOnTop && <div className="mb-2 flex items-center gap-1">
          <select value={drawStyle} onChange={(e) => onDrawStyle(e.target.value)}
            className="min-w-0 flex-1 rounded border bg-transparent px-1 py-1 text-xs" style={{ ...border, ...fg }}>
            {Object.entries(ROAD_STYLES).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
          </select>
          <button onClick={onDraw} className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium"
            style={drawing ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { background: 'hsl(var(--muted))', ...fg }}>
            <PenLine className="h-3 w-3" /> {drawing ? 'Drawing…' : 'Draw'}
          </button>
        </div>}
        {roads.length === 0 && <p className="px-1 py-1 text-xs" style={muted}>No roads in this era yet</p>}
        <div className="space-y-1">
          {roads.map((r) => {
            const open = openRoad === r.id;
            const len = roadLength(r, kmPerUnit), way = parseList(r.points);
            return (
              <div key={r.id} className="rounded" style={selectedRoadId === r.id ? { background: 'hsl(var(--muted))', boxShadow: 'inset 2px 0 0 hsl(var(--primary))' } : {}}>
                <div className="flex items-center gap-1">
                  <button onClick={() => setOpenRoad(open ? null : r.id)} className="rounded p-0.5" title="Details">
                    {open ? <ChevronDown className="h-3 w-3" style={muted} /> : <ChevronRight className="h-3 w-3" style={muted} />}
                  </button>
                  <div className="flex min-w-0 flex-1" onFocus={() => onSelectRoad(r.id)} onClick={() => onSelectRoad(r.id)}>
                    <NameInput value={r.name} placeholder={isRing(way) ? 'Ring road' : ROAD_STYLES[r.style]?.label || 'Road'} onSave={(name) => onUpdateRoad(r.id, { name })} />
                  </div>
                  {len > 0 && <span className="shrink-0 text-[10px] tabular-nums" style={muted}>{formatDistance(len, units)}</span>}
                  <button onClick={() => onDeleteRoad(r.id)} className="rounded p-1 hover:bg-[hsl(var(--background))]" title="Delete road">
                    <Trash2 className="h-3 w-3" style={muted} />
                  </button>
                </div>
                {open && (
                  <div className="space-y-2 px-1 pb-2 pt-1">
                    <select value={r.style || 'dirt'} onChange={(e) => onUpdateRoad(r.id, { style: e.target.value })}
                      className="w-full rounded border bg-transparent px-1 py-1 text-xs" style={{ ...border, ...fg }}>
                      {Object.entries(ROAD_STYLES).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
                    </select>
                    {canPave(r.style) && <div className="text-[11px]" style={fg}><RoadSurface label="Paved with" columns={3} value={{ surface: r.surface, color: r.color }} onChange={(patch, trying) => onUpdateRoad(r.id, patch, trying)} /></div>}
                    <label className="block text-[11px]" style={muted}>
                      <span className="flex justify-between"><span>Thickness</span><span>{Math.round((r.width || 1) * 100)}%</span></span>
                      <input type="range" min={0.5} max={3} step={0.1} value={r.width || 1}
                        onChange={(e) => onUpdateRoad(r.id, { width: Number(e.target.value) })} className="w-full accent-[hsl(var(--primary))]" />
                    </label>
                    <div className="text-[11px]" style={muted}>
                      <RoadCurve value={roadCurve(way, ROAD_STYLES[r.style]?.straight)} disabled={way.length < 3}
                        onChange={(c) => onUpdateRoad(r.id, { points: curveRoad(way, c) }, true)} onDone={(c) => onUpdateRoad(r.id, { points: curveRoad(way, c) })} />
                      {way.length < 3 && <p>Select it and drag the dot in its middle on the map to curve it.</p>}
                    </div>
                    {eras.length > 0 && (
                      <EraRangeFields eras={eras} fromId={r.founded_era_id} untilId={r.until_era_id} fromLabel="Built" untilLabel="Gone"
                        onChange={({ from, until }) => onUpdateRoad(r.id, { founded_era_id: from, until_era_id: until })} />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {squares.length > 0 && <h4 className="mb-1 mt-3 text-[11px] font-medium" style={muted}>Paved squares</h4>}
        <div className="space-y-1">
          {squares.map((r) => {
            const open = selectedRoadId === r.id, size = areaSize(pointsOf(r)) * (kmPerUnit || 0) ** 2 * 1e6, ft = units === 'mi'; // (square metres)
            return (
              <div key={r.id} className="rounded" style={open ? { background: 'hsl(var(--muted))', boxShadow: 'inset 2px 0 0 hsl(var(--primary))' } : {}}>
                <div className="flex items-center gap-1">
                  <button onClick={() => onSelectRoad(open ? null : r.id)} aria-expanded={open} className="rounded p-0.5" title="What it is paved with">{open ? <ChevronDown className="h-3 w-3" style={muted} /> : <ChevronRight className="h-3 w-3" style={muted} />}</button>
                  <PaintBucket className="h-3 w-3 shrink-0" style={muted} /><NameInput value={r.name} placeholder="Paved square" onSave={(name) => onUpdateRoad(r.id, { name })} />
                  <button onClick={() => onDeleteRoad(r.id)} className="rounded p-1 hover:bg-[hsl(var(--background))]" title="Delete square"><Trash2 className="h-3 w-3" style={muted} /></button>
                </div>
                {open && (
                  <div className="space-y-2 px-1 pb-2 pt-1 text-[11px]" style={fg}>
                    <RoadSurface label="Paved with" columns={3} value={{ surface: r.surface, color: r.color }} onChange={(patch, trying) => onUpdateRoad(r.id, patch, trying)} />
                    {size > 0 && <p style={muted}>{Math.round(ft ? size * 10.764 : size).toLocaleString()} square {ft ? 'feet' : 'metres'} · it keeps to the roads round it</p>}
                    {eras.length > 0 && <EraRangeFields eras={eras} fromId={r.founded_era_id} untilId={r.until_era_id} fromLabel="Built" untilLabel="Gone" onChange={({ from, until }) => onUpdateRoad(r.id, { founded_era_id: from, until_era_id: until })} />}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="border-t p-3" style={border}>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xs font-medium uppercase tracking-wider" style={muted}>Trade Routes</h3>
          {!toolsOnTop && <button onClick={() => onAddRoute({ name: `Trade route ${routes.length + 1}`, color: ROUTE_COLORS[routes.length % ROUTE_COLORS.length] })}
            className="rounded p-1 hover:bg-[hsl(var(--muted))]" title="New trade route">
            <Plus className="h-3 w-3" style={muted} />
          </button>}
        </div>
        {!toolsOnTop && onShowRoutes && (
          <div className="mb-2 [&>button]:w-full [&>button]:justify-center" title="Show trade routes on the maps and the globe">
            <TradeRoutesToggle on={showRoutes} onChange={onShowRoutes} />
          </div>
        )}
        {!toolsOnTop && <button onClick={onSuggest} className="mb-2 flex w-full items-center justify-center gap-1 rounded-md px-2 py-1 text-xs font-medium"
          style={suggesting ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { background: 'hsl(var(--muted))', ...fg }}
          title="Suggest routes between settlements that have trade goods. Accept or ignore each one on the map.">
          <Sparkles className="h-3 w-3" /> {suggesting ? `Hide suggestions (${suggestionCount})` : 'Suggest routes'}
        </button>}
        {routes.length === 0 && <p className="px-1 py-1 text-xs" style={muted}>No trade routes in this era yet. Add one, then pick the roads it uses.</p>}
        <div className="space-y-1">
          {routes.map((t) => {
            const open = openRoute === t.id;
            const ids = parseList(t.road_ids);
            const carried = parseList(t.goods);
            const picking = pickingRouteId === t.id;
            const km = ids.reduce((a, id) => { const r = roads.find((x) => x.id === id); return a + (r ? roadLength(r, kmPerUnit) : 0); }, 0);
            return (
              <div key={t.id} className="rounded" style={picking ? { background: 'hsl(var(--muted))' } : {}}>
                <div className="flex items-center gap-1">
                  <button onClick={() => setOpenRoute(open ? null : t.id)} className="rounded p-0.5" title="Details">
                    {open ? <ChevronDown className="h-3 w-3" style={muted} /> : <ChevronRight className="h-3 w-3" style={muted} />}
                  </button>
                  <input type="color" value={t.color || '#f59e0b'} onChange={(e) => onUpdateRoute(t.id, { color: e.target.value })}
                    className="h-5 w-5 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0" title="Route colour" />
                  <NameInput value={t.name} placeholder="Trade route" onSave={(name) => onUpdateRoute(t.id, { name })} />
                  <button onClick={() => onPickRoads(picking ? null : t.id)} className="rounded p-1 hover:bg-[hsl(var(--background))]"
                    title={picking ? 'Done picking roads' : 'Pick the roads this route uses (click them on the map)'}>
                    <MousePointerClick className="h-3 w-3" style={picking ? { color: 'hsl(var(--primary))' } : muted} />
                  </button>
                  <button onClick={() => onDeleteRoute(t.id)} className="rounded p-1 hover:bg-[hsl(var(--background))]" title="Delete trade route">
                    <Trash2 className="h-3 w-3" style={muted} />
                  </button>
                </div>
                <p className="pl-6 text-[10px]" style={muted}>
                  <RouteIcon className="mr-0.5 inline h-2.5 w-2.5" />
                  {ids.length} road{ids.length === 1 ? '' : 's'}{km > 0 ? ` · ${formatDistance(km, units)}` : ''}
                  {carried.length > 0 ? ` · ${carried.length} good${carried.length === 1 ? '' : 's'}` : ''}
                </p>
                {open && (
                  <div className="space-y-2 px-1 pb-2 pt-1">
                    <div>
                      <p className="mb-1 text-[11px] font-medium" style={muted}>Goods carried</p>
                      {goods.length === 0 ? (
                        <p className="text-[11px]" style={muted}>No trade goods in this world yet. Add them in the Lore Library.</p>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {goods.map((g) => {
                            const on = carried.includes(g.id);
                            return (
                              <button key={g.id} onClick={() => onUpdateRoute(t.id, { goods: on ? carried.filter((x) => x !== g.id) : [...carried, g.id] })}
                                title={settlements[g.settlement_id] ? `From ${settlements[g.settlement_id]}` : g.name}
                                className="rounded-full border px-2 py-0.5 text-[11px]"
                                style={on ? { background: t.color || '#f59e0b', borderColor: 'transparent', color: '#111827' } : { ...border, ...muted }}>
                                {g.name}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    {eras.length > 0 && (
                      <EraRangeFields eras={eras} fromId={t.founded_era_id} untilId={t.until_era_id} fromLabel="Opens" untilLabel="Closes"
                        onChange={({ from, until }) => onUpdateRoute(t.id, { founded_era_id: from, until_era_id: until })} />
                    )}
                    <textarea defaultValue={t.notes || ''} placeholder="Notes" rows={2}
                      onBlur={(e) => { if (e.target.value !== (t.notes || '')) onUpdateRoute(t.id, { notes: e.target.value }); }}
                      className="w-full rounded border bg-transparent px-1.5 py-1 text-xs" style={{ ...border, ...fg }} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
