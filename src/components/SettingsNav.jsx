import React, { useEffect, useRef, useState } from 'react';

// Builds its links from every element marked data-settings-section="Label"
// inside the scroll container, so new settings sections show up automatically.
export default function SettingsNav({ containerRef }) {
  const [sections, setSections] = useState([]);
  const [active, setActive] = useState(null);
  const lockUntil = useRef(0);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const scan = () => {
      const els = [...root.querySelectorAll('[data-settings-section]')];
      els.forEach((el, i) => { if (!el.id) el.id = `settings-${i}`; });
      setSections(prev => {
        const next = els.map(el => ({ id: el.id, label: el.dataset.settingsSection }));
        return JSON.stringify(prev) === JSON.stringify(next) ? prev : next;
      });
    };
    const onScroll = () => {
      const els = [...root.querySelectorAll('[data-settings-section]')];
      if (Date.now() < lockUntil.current) return;
      const top = root.getBoundingClientRect().top + 40;
      const current = els.find(el => el.getBoundingClientRect().bottom > top) || els[els.length - 1];
      setActive(current?.id);
    };
    scan(); onScroll();
    const mo = new MutationObserver(scan);
    mo.observe(root, { childList: true, subtree: true });
    root.addEventListener('scroll', onScroll);
    return () => { mo.disconnect(); root.removeEventListener('scroll', onScroll); };
  }, [containerRef]);

  const go = (sid) => {
    lockUntil.current = Date.now() + 1000;
    setActive(sid);
    containerRef.current?.querySelector(`#${sid}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <nav className="space-y-1 px-3">
      {sections.map(s => (
        <button key={s.id} onClick={() => go(s.id)}
          className="block w-full rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-[hsl(var(--muted))]"
          style={active === s.id
            ? { background: 'hsl(var(--sidebar-accent))', color: 'hsl(var(--sidebar-accent-foreground))', fontWeight: 500 }
            : { color: 'hsl(var(--sidebar-foreground))' }}>
          {s.label}
        </button>
      ))}
    </nav>
  );
}