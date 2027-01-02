import React, { useEffect, useMemo, useRef, useState } from 'react';
import { startSmoke } from '@/lib/ai/smoke';
import { useStill } from '@/lib/motion';
import { dressMist } from '@/lib/ai/mistColors';

const WISP = 84, THIN = 30; // how far its wisps reach, in points: around a cloud, and at the edge of the page

// A cloud of coloured smoke with dark words floating in it, in place of a window. Inside it the app's colours are those of ink (see .librarian-mist in index.css).
//   docked: it stands beside the page, with wisps only towards it · busy: it swirls · look: its colours (see mistColors.js) · onEscape(): the Escape key was pressed in it
export default function Mist({ docked = false, busy = false, label, look, onEscape, children }) {
  const sky = useRef(null), smoke = useRef(null), calm = useStill(), first = useRef(calm), { tints, vars } = useMemo(() => dressMist(look), [look]), dye = useRef(tints), [plain, setPlain] = useState(false);
  useEffect(() => {
    smoke.current = startSmoke(sky.current, { still: first.current, tints: dye.current, frame: (w, h) => (docked ? { pad: THIN, box: [THIN * 0.95, -300, w + 300, h + 300] } : { pad: WISP, box: [WISP, WISP, w - WISP, h - WISP] }) }); setPlain(!smoke.current);
    return () => { smoke.current?.stop(); smoke.current = null; };
  }, [docked]);
  useEffect(() => { smoke.current?.stir(busy); }, [busy]);
  useEffect(() => { dye.current = tints; smoke.current?.tint(tints); }, [tints]);
  useEffect(() => { smoke.current?.still(calm); }, [calm]);
  const key = (e) => { if (e.key !== 'Escape' || e.defaultPrevented || !onEscape) return; e.preventDefault(); e.stopPropagation(); onEscape(); };
  return (
    <div role="complementary" aria-label={label} onKeyDown={key} className={`librarian-mist flex flex-col ${docked ? 'librarian-dock' : 'librarian-cloud'}`} style={vars}>
      <div ref={sky} aria-hidden="true" className={`mist-sky ${plain ? 'mist-plain' : ''}`} style={{ inset: docked ? `0 0 0 -${THIN}px` : -WISP }} />
      <div className="mist-words relative flex min-h-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
