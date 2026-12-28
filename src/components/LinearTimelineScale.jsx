import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatStarDate, formatPlanetaryDate, stardateToDate, computeSnapshotFromEvent } from '@/lib/planetaryCalendar';
import { formatNumber, formatDecimal } from '@/lib/formatNumber';
import { yearLengthStardate } from '@/lib/eraStardate';

const LANE_MIN = 48, LANE_MAX = 120; // a lane per era, sharing out the height there is
const AXIS_HEIGHT = 40;
const TOP_PAD = 16;
const SIDE_PAD = 24;
const DOT_R = 5;

function niceStep(rough) {
  if (rough <= 0) return 1;
  const exp = Math.pow(10, Math.floor(Math.log10(rough)));
  const f = rough / exp;
  let nice;
  if (f < 1.5) nice = 1;
  else if (f < 3) nice = 2;
  else if (f < 7) nice = 5;
  else nice = 10;
  return nice * exp;
}

// Place events by their universal stardate (in star-calendar years), since each era
// restarts its own year count at 0 and planet years can't be compared directly.
let yearLen = 365.25 * 86400, told = null; // told(event): its star date in the universe's time
function eventToYearValue(ev) {
  if (ev.universal_stardate != null) return Number(told ? told(ev) : ev.universal_stardate) / yearLen;
  return (Number(ev.year) || 0) + ((ev.month || 1) - 1) / 12 + ((ev.day || 1) - 1) / 365;
}

export default function LinearTimelineScale({ events, eras, worlds, starCalendar, worldCalendars, onEventClick, stardateOf = null }) {
  const containerRef = useRef(null);
  const [width, setWidth] = useState(800);
  const [height, setHeight] = useState(0);
  const [viewStart, setViewStart] = useState(null);
  const [viewEnd, setViewEnd] = useState(null);
  const [hovered, setHovered] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const panRef = useRef({ active: false, lastX: 0, moved: 0 });
  const viewRef = useRef({ start: null, end: null, width: 800 });

  viewRef.current = { start: viewStart, end: viewEnd, width };
  yearLen = yearLengthStardate(starCalendar) || 365.25 * 86400; told = stardateOf;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => { setWidth(el.clientWidth || 800); setHeight(el.clientHeight || 0); };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewStart == null]);

  const { lanes, yearMin, yearMax } = useMemo(() => {
    if (!events || events.length === 0) return { lanes: [], yearMin: 0, yearMax: 1 };
    const eraMap = new Map();
    eras.forEach((e) => eraMap.set(e.id, e));
    const byEra = new Map();
    events.forEach((ev) => {
      const key = ev.era_id || '__none__';
      if (!byEra.has(key)) byEra.set(key, []);
      byEra.get(key).push(ev);
    });
    const lanesArr = [...byEra.keys()].map((key) => {
      const evs = byEra.get(key);
      const vals = evs.map((ev) => eventToYearValue(ev));
      const era = key === '__none__' ? null : eraMap.get(key);
      return { key, era, events: evs, min: Math.min(...vals), max: Math.max(...vals) };
    }).sort((a, b) => a.min - b.min); // lanes top-to-bottom in order of their earliest event
    const allVals = events.map((ev) => eventToYearValue(ev));
    return { lanes: lanesArr, yearMin: Math.min(...allVals), yearMax: Math.max(...allVals) };
  }, [events, eras, starCalendar]);

  useEffect(() => {
    if (!lanes.length) return;
    const pad = Math.max(1, (yearMax - yearMin) * 0.08);
    setViewStart(yearMin - pad);
    setViewEnd(yearMax + pad);
  }, [yearMin, yearMax, lanes.length]);

  const range = viewEnd != null && viewStart != null ? viewEnd - viewStart : 1;
  const plotW = Math.max(10, width - SIDE_PAD * 2);

  const yearToX = (yv) => {
    if (viewStart == null) return 0;
    return ((yv - viewStart) / (range || 1)) * plotW + SIDE_PAD;
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handler = (e) => {
      e.preventDefault();
      const { start, end, width: w } = viewRef.current;
      if (start == null || end == null) return;
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const pw = Math.max(10, w - SIDE_PAD * 2);
      const r = end - start || 1;
      const mouseYv = start + ((mx - SIDE_PAD) / pw) * r;
      const factor = e.deltaY > 0 ? 1.15 : 0.87;
      const newRange = Math.min(1e18, Math.max(0.5, r * factor));
      const ns = mouseYv - (mouseYv - start) * factor;
      setViewStart(ns);
      setViewEnd(ns + newRange);
    };
    el.addEventListener('wheel', handler, { passive: false });
    return () => el.removeEventListener('wheel', handler);
  }, [viewStart == null]); // nothing to listen to until it is drawn

  const onPointerDown = (e) => {
    panRef.current = { active: true, lastX: e.clientX, moved: 0 };
  };
  const onPointerMove = (e) => {
    if (!panRef.current.active) return;
    const dx = e.clientX - panRef.current.lastX;
    panRef.current.lastX = e.clientX;
    panRef.current.moved += Math.abs(dx);
    const { start, end, width: w } = viewRef.current;
    if (start == null || end == null) return;
    const r = end - start || 1;
    const pw = Math.max(10, w - SIDE_PAD * 2);
    const dYears = -(dx / pw) * r;
    setViewStart(start + dYears);
    setViewEnd(end + dYears);
  };
  const onPointerUp = () => { panRef.current.active = false; };

  const zoomBy = (factor) => {
    if (viewStart == null || viewEnd == null) return;
    const center = (viewStart + viewEnd) / 2;
    const newRange = Math.min(1e18, Math.max(0.5, range * factor));
    setViewStart(center - newRange / 2);
    setViewEnd(center + newRange / 2);
  };
  const fitView = () => {
    if (!lanes.length) return;
    const pad = Math.max(1, (yearMax - yearMin) * 0.08);
    setViewStart(yearMin - pad);
    setViewEnd(yearMax + pad);
  };

  const step = niceStep(range / 10);
  const firstTick = Math.ceil(viewStart / step) * step;
  const ticks = [];
  for (let t = firstTick; t <= (viewEnd ?? 0); t += step) ticks.push(t);

  const tickLabel = (t) => (step >= 1 ? formatNumber(Math.round(t)) : formatDecimal(t, 1));

  const LANE_HEIGHT = lanes.length ? Math.min(LANE_MAX, Math.max(LANE_MIN, Math.floor((height - AXIS_HEIGHT - TOP_PAD - 16) / lanes.length))) : LANE_MIN;
  const totalHeight = lanes.length * LANE_HEIGHT + AXIS_HEIGHT + TOP_PAD + 16;
  const axisY = TOP_PAD + lanes.length * LANE_HEIGHT + 8;

  const handleDotEnter = (ev, e) => {
    setHovered(ev);
    const rect = containerRef.current.getBoundingClientRect();
    setTooltipPos({ x: e.clientX - rect.left, y: e.clientY - rect.top + containerRef.current.scrollTop });
  };

  if (viewStart == null || !lanes.length) {
    return (
      <div className="flex h-48 items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-current border-t-transparent opacity-30" />
      </div>
    );
  }

  return (
    <div className="relative flex min-h-0 w-full flex-1 flex-col select-none">
    <div ref={containerRef} className="relative min-h-0 w-full flex-1 overflow-y-auto overflow-x-hidden">
      <svg
        width={width}
        height={totalHeight}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
        className="block cursor-grab active:cursor-grabbing touch-none"
      >
        {/* Vertical gridlines */}
        {ticks.map((t) => {
          const x = yearToX(t);
          return (
            <line key={`gl-${t}`} x1={x} y1={TOP_PAD} x2={x} y2={axisY}
              stroke="hsl(var(--border))" strokeWidth={1} strokeOpacity={0.5} />
          );
        })}

        {/* Era lanes */}
        {lanes.map((lane, i) => {
          const y = TOP_PAD + i * LANE_HEIGHT;
          const laneColor = lane.era?.color || 'hsl(var(--primary))';
          const barX1 = yearToX(lane.min);
          const barX2 = yearToX(lane.max);
          const barW = Math.max(6, barX2 - barX1);
          const barY = y + 22;
          const barH = LANE_HEIGHT - 30;
          return (
            <g key={lane.key}>
              <rect x={0} y={y} width={width} height={LANE_HEIGHT}
                fill="hsl(var(--muted))" fillOpacity={i % 2 === 0 ? 0.35 : 0.1} />
              <text x={10} y={y + 15} fontSize={11} fontWeight={600}
                fill="hsl(var(--foreground))" className="pointer-events-none">
                {lane.era?.name || 'Uncategorized'}
                <tspan fillOpacity={0.5} fontWeight={400}>  ({lane.events.length})</tspan>
              </text>
              <rect x={barX1} y={barY} width={barW} height={barH} rx={4}
                fill={laneColor} fillOpacity={0.22} stroke={laneColor} strokeWidth={1} strokeOpacity={0.6} />
              {lane.events.map((ev) => {
                const cx = yearToX(eventToYearValue(ev));
                const cy = barY + barH / 2;
                return (
                  <circle key={ev.id} cx={cx} cy={cy} r={DOT_R}
                    fill={laneColor} stroke="hsl(var(--card))" strokeWidth={1.5}
                    className="cursor-pointer transition-opacity hover:opacity-100"
                    opacity={hovered && hovered.id !== ev.id ? 0.5 : 1}
                    onMouseEnter={(e) => handleDotEnter(ev, e)}
                    onMouseMove={(e) => handleDotEnter(ev, e)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => { if (panRef.current.moved < 5 && onEventClick) onEventClick(ev); }}
                  />
                );
              })}
            </g>
          );
        })}

        {/* Axis */}
        <line x1={SIDE_PAD} y1={axisY} x2={width - SIDE_PAD} y2={axisY}
          stroke="hsl(var(--muted-foreground))" strokeWidth={1} />
        {ticks.map((t) => {
          const x = yearToX(t);
          return (
            <g key={`tk-${t}`}>
              <line x1={x} y1={axisY} x2={x} y2={axisY + 5}
                stroke="hsl(var(--muted-foreground))" strokeWidth={1} />
              <text x={x} y={axisY + 18} fontSize={10} textAnchor="middle"
                fill="hsl(var(--muted-foreground))" className="pointer-events-none">
                {tickLabel(t)}
              </text>
            </g>
          );
        })}

        {/* Hover guide */}
        {hovered && (
          <line
            x1={yearToX(eventToYearValue(hovered))} y1={TOP_PAD}
            x2={yearToX(eventToYearValue(hovered))} y2={axisY}
            stroke="hsl(var(--primary))" strokeWidth={1} strokeOpacity={0.35} strokeDasharray="3 3"
          />
        )}
      </svg>

      {/* Tooltip */}
      {hovered && (
        <div className="pointer-events-none absolute z-20 max-w-[220px] rounded-lg border p-2.5 text-xs shadow-lg"
          style={{
            left: Math.min(tooltipPos.x + 14, width - 230),
            top: Math.max(8, tooltipPos.y - 60),
            background: 'hsl(var(--card))',
            borderColor: 'hsl(var(--border))',
          }}>
          <div className="font-bold leading-tight" style={{ color: 'hsl(var(--foreground))' }}>{hovered.title}</div>
          {starCalendar ? (
            <div className="mt-0.5 font-medium" style={{ color: 'hsl(var(--primary))' }}>
              {formatStarDate(hovered.year, hovered.month, hovered.day, starCalendar)}
            </div>
          ) : (
            <div className="mt-0.5" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Year {hovered.year}{hovered.month ? ` · M${hovered.month}` : ''}
            </div>
          )}
          {hovered.world_id && worldCalendars?.[hovered.world_id] && starCalendar && (() => {
            const pCal = worldCalendars[hovered.world_id];
            const evStardate = hovered.universal_stardate != null ? hovered.universal_stardate : computeSnapshotFromEvent(hovered.year, hovered.month, hovered.day, starCalendar).timestamp;
            const pDate = stardateToDate(evStardate, pCal);
            const wName = worlds?.find(w => w.id === hovered.world_id)?.name;
            return <div style={{ color: 'hsl(var(--muted-foreground))' }}>{formatPlanetaryDate(pDate.year, pDate.month, pDate.day, pCal, wName)}</div>;
          })()}
          {hovered.world_id && (
            <div style={{ color: 'hsl(var(--muted-foreground))' }}>
              {worlds?.find((w) => w.id === hovered.world_id)?.name || ''}
            </div>
          )}
          {hovered.description && (
            <div className="mt-1 line-clamp-3" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {hovered.description}
            </div>
          )}
        </div>
      )}

    </div>

      {/* Controls */}
      <div className="absolute right-2 top-2 flex gap-1">
        <Button variant="outline" size="icon" onClick={() => zoomBy(0.8)} title="Zoom in">
          <ZoomIn className="h-4 w-4" />
        </Button>
        <Button variant="outline" size="icon" onClick={() => zoomBy(1.25)} title="Zoom out">
          <ZoomOut className="h-4 w-4" />
        </Button>
        <Button variant="outline" size="icon" onClick={fitView} title="Fit all">
          <Maximize2 className="h-4 w-4" />
        </Button>
      </div>

      <p className="mt-1 text-center text-[11px]" style={{ color: 'hsl(var(--muted-foreground))' }}>
        Scroll to zoom · Drag to pan · Click a point to edit
      </p>
    </div>
  );
}