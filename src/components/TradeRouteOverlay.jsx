import React, { useState, useEffect, useRef } from 'react';
import { VEHICLE_ICONS, VEHICLE_SPEEDS } from '@/lib/tradeRoutes';

/**
 * SVG overlay for animated trade routes on the 2D world map.
 * Rendered inside WorldMapCanvas's transformed div so it syncs with pan/zoom.
 * Routes use map pixel coordinates (0..W, 0..H).
 */
export default function TradeRouteOverlay({ routes, width, height }) {
  const [tick, setTick] = useState(0);
  const rafRef = useRef();
  const lastTimeRef = useRef(0);
  const pathRefs = useRef([]);

  useEffect(() => {
    pathRefs.current = pathRefs.current.slice(0, routes.length);
  }, [routes]);

  useEffect(() => {
    const animate = (time) => {
      if (lastTimeRef.current) {
        const dt = (time - lastTimeRef.current) / 1000;
        setTick((t) => t + dt);
      }
      lastTimeRef.current = time;
      rafRef.current = requestAnimationFrame(animate);
    };
    rafRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  if (!routes || routes.length === 0) return null;

  return (
    <svg
      className="pointer-events-none absolute inset-0"
      width={width}
      height={height}
      style={{ width, height }}
    >
      {/* Draw all route paths */}
      {routes.map((route, i) => (
        <path
          key={`route-${i}`}
          ref={(el) => (pathRefs.current[i] = el)}
          d={route.pathD}
          fill="none"
          stroke="rgba(250, 200, 80, 0.5)"
          strokeWidth={2}
          strokeDasharray="6 4"
        />
      ))}
      {/* Draw settlement markers */}
      {routes.map((route, i) => [
        <circle key={`from-${i}`} cx={route.fromX} cy={route.fromY} r={5} fill="#fbbf24" stroke="#78350f" strokeWidth={1.5} />,
        <circle key={`to-${i}`} cx={route.toX} cy={route.toY} r={5} fill="#fbbf24" stroke="#78350f" strokeWidth={1.5} />,
      ])}
      {/* Draw animated vehicles */}
      {routes.map((route, i) => {
        const speed = VEHICLE_SPEEDS[route.vehicle] || 0.3;
        const phase = (tick * speed * 0.1 + i * 0.137) % 1;
        const icon = VEHICLE_ICONS[route.vehicle] || '🐎';
        const pathEl = pathRefs.current[i];
        let x = route.fromX;
        let y = route.fromY;
        if (pathEl && pathEl.getTotalLength) {
          const len = pathEl.getTotalLength();
          const point = pathEl.getPointAtLength(len * phase);
          x = point.x;
          y = point.y;
        }
        return (
          <text
            key={`vehicle-${i}`}
            x={x}
            y={y}
            textAnchor="middle"
            dominantBaseline="middle"
            style={{ fontSize: '20px' }}
          >
            {icon}
          </text>
        );
      })}
    </svg>
  );
}