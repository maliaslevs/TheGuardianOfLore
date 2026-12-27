import { useEffect, useRef } from 'react';

// Moving a flat map with W A S D (or the arrow keys) held down; Shift goes faster.
// setPan: a state setter for { x, y } in screen pixels · reserved(key): true where the key is wanted for something else just now
const DIRS = { w: [0, 1], arrowup: [0, 1], s: [0, -1], arrowdown: [0, -1], a: [1, 0], arrowleft: [1, 0], d: [-1, 0], arrowright: [-1, 0] };
const SPEED = 1200, RUN = 3; // pixels a second
const typing = (e) => e.target.closest?.('input, textarea, select, [contenteditable="true"]');

export default function useKeyPan(setPan, reserved) {
  const skip = useRef(reserved); skip.current = reserved;
  useEffect(() => {
    const held = new Set(); let fast = false, raf = 0, last = 0;
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      let x = 0, y = 0; held.forEach((k) => { x += DIRS[k][0]; y += DIRS[k][1]; });
      const v = SPEED * (fast ? RUN : 1) * dt;
      if (x || y) setPan((p) => ({ x: p.x + x * v, y: p.y + y * v }));
      raf = held.size ? requestAnimationFrame(frame) : 0;
    };
    const down = (e) => {
      fast = e.shiftKey; const k = e.key.toLowerCase();
      if (!DIRS[k] || e.ctrlKey || e.metaKey || e.altKey || typing(e) || skip.current?.(k)) return;
      e.preventDefault(); held.add(k);
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    };
    const up = (e) => { fast = e.shiftKey; held.delete(e.key.toLowerCase()); };
    const blur = () => held.clear();
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
  }, [setPan]);
}