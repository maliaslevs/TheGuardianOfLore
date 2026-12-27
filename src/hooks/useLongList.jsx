import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

const PAGE = 60;
const read = (key) => { try { return JSON.parse(sessionStorage.getItem(`longlist:${key}`)) || {}; } catch { return {}; } };

// A list that may hold thousands of items: only the first ones are drawn, and
// more as you scroll near the end. `key` names what is listed (the section, the
// filters): coming back to it returns to where you were. Put `scroll` on the
// element that scrolls and `more` after the items. `items` is null while loading.
export default function useLongList(items, key) {
  const ref = useRef(null);
  const end = useRef(null);
  const timer = useRef(null);
  const saved = useMemo(() => read(key), [key]);
  const [page, setPage] = useState({ key, n: saved.n || PAGE });
  const n = page.key === key ? page.n : saved.n || PAGE;
  const ready = !!items, rest = (items?.length || 0) - n;

  useLayoutEffect(() => { if (ready && ref.current) ref.current.scrollTop = saved.top || 0; }, [ready, key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (rest <= 0 || !end.current) return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setPage({ key, n: n + PAGE }); }, { root: ref.current, rootMargin: '900px' });
    io.observe(end.current);
    return () => io.disconnect();
  }, [rest, n, key]);

  const onScroll = () => {
    clearTimeout(timer.current);
    const top = ref.current?.scrollTop || 0;
    timer.current = setTimeout(() => { try { sessionStorage.setItem(`longlist:${key}`, JSON.stringify({ top, n })); } catch { /* storage unavailable */ } }, 120);
  };
  return {
    shown: useMemo(() => (items || []).slice(0, n), [items, n]),
    scroll: { ref, onScroll },
    more: rest > 0 ? <p ref={end} className="py-6 text-center text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{rest} more…</p> : null,
  };
}
