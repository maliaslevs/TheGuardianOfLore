import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ExternalLink, Ban, Sparkles, Link2 } from 'lucide-react';
import { injectAutoLinks } from '@/lib/autoLink';
import { sanitizeHtml } from '@/lib/sanitizeHtml';
import MentionPreview from '@/components/mentions/MentionPreview';

export default function AutoLinkedBody({ entry, allEntries, onToggleAutoLink, onExcludeEntry, onNavigateEntry }) {
  const [menu, setMenu] = useState(null);
  const menuRef = useRef(null);

  const autoLinkEnabled = entry?.auto_link !== false;
  const linkExclusionsStr = entry?.link_exclusions || '[]';

  const { html: finalHtml, detected } = useMemo(() => {
    if (!autoLinkEnabled) return { html: entry?.body || '', detected: [] };
    let exclusions = [];
    try { exclusions = JSON.parse(linkExclusionsStr) || []; } catch {}
    return injectAutoLinks(entry?.body || '', allEntries, { exclusions, selfId: entry?.id, preferWorldId: entry?.world_id });
  }, [entry?.body, entry?.id, allEntries, linkExclusionsStr, autoLinkEnabled]);

  const detectedEntries = detected
    .map((id) => allEntries.find((e) => e.id === id))
    .filter(Boolean);

  const handleClick = (e) => {
    const linkEl = e.target.closest('[data-auto-link]');
    if (linkEl) {
      e.preventDefault();
      onNavigateEntry?.(linkEl.getAttribute('data-auto-link'), linkEl.getAttribute('data-world-id'));
    }
  };

  // Hovering a link previews the card it points to.
  const [preview, setPreview] = useState(null); // { entry, x, y }
  const hoverTimer = useRef(null);
  const handleOver = (e) => {
    const linkEl = e.target.closest('[data-auto-link]');
    clearTimeout(hoverTimer.current);
    if (!linkEl) { hoverTimer.current = setTimeout(() => setPreview(null), 120); return; }
    const linked = allEntries.find((en) => en.id === linkEl.getAttribute('data-auto-link'));
    if (!linked) return;
    const r = linkEl.getBoundingClientRect();
    hoverTimer.current = setTimeout(() => setPreview({ entry: linked, x: r.left, top: r.top, bottom: r.bottom }), 250);
  };

  const handleContextMenu = (e) => {
    e.preventDefault();
    const linkEl = e.target.closest('[data-auto-link]');
    const linkEntry = linkEl ? allEntries.find((en) => en.id === linkEl.getAttribute('data-auto-link')) : null;
    setMenu({ x: e.clientX, y: e.clientY, linkEntry });
  };

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenu(null);
    };
    const handleEsc = (e) => { if (e.key === 'Escape') setMenu(null); };
    const timer = setTimeout(() => {
      document.addEventListener('click', handleClickOutside);
      document.addEventListener('contextmenu', close, true);
      document.addEventListener('keydown', handleEsc);
    }, 0);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('click', handleClickOutside);
      document.removeEventListener('contextmenu', close, true);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menu]);

  return (
    <>
      <div
        onClick={handleClick}
        onContextMenu={handleContextMenu}
        onMouseOver={handleOver}
        onMouseLeave={() => { clearTimeout(hoverTimer.current); hoverTimer.current = setTimeout(() => setPreview(null), 120); }}
        className="prose prose-lg max-w-none"
        dangerouslySetInnerHTML={{ __html: sanitizeHtml(finalHtml) }}
      />

      {preview && (
        <div className="fixed z-50 cursor-pointer rounded-md border p-3 shadow-md"
          // below the link, or above it when there isn't room — never covering it
          style={{
            left: Math.min(preview.x, window.innerWidth - 290),
            ...(window.innerHeight - preview.bottom > 330 ? { top: preview.bottom + 6 } : { bottom: window.innerHeight - preview.top + 6 }),
            background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))',
          }}
          onClick={() => { setPreview(null); onNavigateEntry?.(preview.entry.id, preview.entry.world_id); }}
          onMouseEnter={() => clearTimeout(hoverTimer.current)} onMouseLeave={() => setPreview(null)}>
          <MentionPreview entry={preview.entry} />
        </div>
      )}

      {autoLinkEnabled && detectedEntries.length > 0 && (
        <div className="mt-4 flex items-center gap-1.5 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          <Sparkles className="h-3 w-3" />
          {detectedEntries.length} reference{detectedEntries.length !== 1 ? 's' : ''} auto-linked · Right-click to manage
        </div>
      )}

      {!autoLinkEnabled && (
        <div className="mt-4 flex items-center gap-1.5 text-xs opacity-50" style={{ color: 'hsl(var(--muted-foreground))' }}>
          <Link2 className="h-3 w-3" />
          Auto-linking is off · Right-click to enable
        </div>
      )}

      {menu && (
        <div
          ref={menuRef}
          className="fixed z-50 min-w-[220px] overflow-hidden rounded-lg border shadow-xl"
          style={{
            left: Math.min(menu.x, window.innerWidth - 240),
            top: Math.min(menu.y, window.innerHeight - 220),
            background: 'hsl(var(--popover))',
            borderColor: 'hsl(var(--border))',
          }}
        >
          <button
            onClick={() => { onToggleAutoLink?.(!autoLinkEnabled); setMenu(null); }}
            className="flex w-full items-center gap-2 px-3 py-2.5 text-sm hover:bg-[hsl(var(--muted))]"
            style={{ color: 'hsl(var(--popover-foreground))' }}
          >
            <span
              className="flex h-4 w-4 items-center justify-center rounded border text-[10px] font-bold"
              style={{
                borderColor: 'hsl(var(--border))',
                background: autoLinkEnabled ? 'hsl(var(--primary))' : 'transparent',
                color: 'hsl(var(--primary-foreground))',
              }}
            >
              {autoLinkEnabled ? '✓' : ''}
            </span>
            Auto-link references
          </button>

          {detectedEntries.length > 0 && (
            <>
              <div className="border-t" style={{ borderColor: 'hsl(var(--border))' }} />
              <div className="px-3 py-1.5 text-xs font-medium uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>
                Detected ({detectedEntries.length})
              </div>
              <div className="max-h-40 overflow-y-auto">
                {detectedEntries.map((de) => (
                  <button
                    key={de.id}
                    onClick={() => { onNavigateEntry?.(de.id, de.world_id); setMenu(null); }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-sm hover:bg-[hsl(var(--muted))]"
                    style={{ color: 'hsl(var(--popover-foreground))' }}
                  >
                    <ExternalLink className="h-3 w-3 shrink-0 opacity-50" />
                    <span className="truncate">{de.title}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          {menu.linkEntry && (
            <>
              <div className="border-t" style={{ borderColor: 'hsl(var(--border))' }} />
              <button
                onClick={() => { onExcludeEntry?.(menu.linkEntry.id); setMenu(null); }}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-sm hover:bg-[hsl(var(--muted))]"
                style={{ color: 'hsl(var(--destructive))' }}
              >
                <Ban className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Exclude "{menu.linkEntry.title}"</span>
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}