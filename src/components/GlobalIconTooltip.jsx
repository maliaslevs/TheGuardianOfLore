import React, { useEffect, useState } from 'react';
import { labelForIcon } from '@/lib/iconLabels';

// Shows a small popup over any wordless button/link explaining what it does.
export default function GlobalIconTooltip() {
  const [tip, setTip] = useState(null);

  useEffect(() => {
    let current = null;
    let savedTitle = null;
    const clear = () => {
      if (current && savedTitle != null) current.setAttribute('title', savedTitle);
      current = null; savedTitle = null; setTip(null);
    };
    const onOver = (e) => {
      const el = e.target.closest?.('button, a, [role="button"]');
      if (el === current) return;
      clear();
      if (!el || el.innerText?.trim() || el.closest('[data-radix-popper-content-wrapper]') || el.closest('[data-hovertip]')) return;
      const label = el.getAttribute('aria-label') || el.dataset.tip || el.getAttribute('title') || labelForIcon(el.querySelector('svg'));
      if (!label) return;
      current = el;
      savedTitle = el.getAttribute('title');
      if (savedTitle != null) el.removeAttribute('title');
      const r = el.getBoundingClientRect();
      setTip({ label, x: r.left + r.width / 2, y: r.top });
    };
    const onOut = (e) => { if (current && !current.contains(e.relatedTarget)) clear(); };
    document.addEventListener('mouseover', onOver);
    document.addEventListener('mouseout', onOut);
    document.addEventListener('mousedown', clear);
    window.addEventListener('scroll', clear, true);
    return () => {
      document.removeEventListener('mouseover', onOver);
      document.removeEventListener('mouseout', onOut);
      document.removeEventListener('mousedown', clear);
      window.removeEventListener('scroll', clear, true);
    };
  }, []);

  if (!tip) return null;
  const below = tip.y < 40;
  return (
    <div className="pointer-events-none fixed z-[9999] -translate-x-1/2 whitespace-nowrap rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md"
      style={{ left: tip.x, top: below ? tip.y + 36 : tip.y - 6, transform: `translate(-50%, ${below ? '0' : '-100%'})` }}>
      {tip.label}
    </div>
  );
}