import { useEffect, useSyncExternalStore } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { inComputer } from '@/lib/room/computer';

// In-app page history, so a back arrow can return to (and name) the page you
// came from. Kept for the browser tab's session.
const KEY = 'guardian_nav_history';
let stack = (() => { if (inComputer) return []; try { return JSON.parse(sessionStorage.getItem(KEY) || '[]'); } catch { return []; } })();
const listeners = new Set();
const emit = () => {
  if (!inComputer) try { sessionStorage.setItem(KEY, JSON.stringify(stack.slice(-50))); } catch { /* storage unavailable */ }
  listeners.forEach((l) => l());
  // The window (or tab) goes by the name of its page, so that several can be told apart
  const label = stack[stack.length - 1]?.label, name = 'The Guardian of Lore'; if (typeof document !== 'undefined') document.title = label && label !== name ? `${label} · ${name}` : name;
};
const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
const snapshot = () => stack;

// The trail is a breadcrumb path, not a replay of every click: arriving at a
// page that's already on the trail cuts the trail back to it. So going
// Library -> card -> Library leaves just "Library" (whose back arrow then
// goes up to the planet), and back arrows can never bounce between two pages.
const pageOf = (path) => (path || '').split('?')[0];

// Mounted once inside the router: records each page visit.
export function NavHistoryTracker() {
  const location = useLocation();
  const type = useNavigationType();
  useEffect(() => {
    const path = location.pathname + location.search;
    const entry = { key: location.key, path, label: null };
    if (type === 'REPLACE' && stack.length) {
      stack = [...stack.slice(0, -1), { ...entry, label: stack[stack.length - 1].label }];
    } else {
      const at = stack.findIndex((e) => e.key === location.key || pageOf(e.path) === location.pathname);
      stack = at >= 0
        ? [...stack.slice(0, at), { ...entry, label: stack[at].label }]
        : [...stack, entry];
    }
    emit();
  }, [location.key]);
  return null;
}

// Names the current page for back arrows on the next page ("← Characters · Lore Library").
export function usePageLabel(label) {
  const location = useLocation();
  useEffect(() => {
    if (!label) return;
    const i = stack.findIndex((e) => e.key === location.key);
    if (i < 0 || stack[i].label === label) return;
    stack = stack.map((e, k) => (k === i ? { ...e, label } : e));
    emit();
  }, [label, location.key]);
}

// Where a back arrow goes: the previous page in this tab if there is one,
// otherwise the given parent page. `skipPrefix` passes over pages under that
// path (e.g. other sections of the same settings screen).
export function useBack(fallbackPath, fallbackLabel, skipPrefix = null) {
  const navigate = useNavigate();
  const location = useLocation();
  const list = useSyncExternalStore(subscribe, snapshot);
  const i = list.findIndex((e) => e.key === location.key);
  let j = i - 1;
  while (skipPrefix && j >= 0 && list[j].path.startsWith(skipPrefix)) j--;
  const prev = i > 0 && j >= 0 ? list[j] : null;
  return {
    label: prev ? (prev.label || 'Back') : fallbackLabel,
    // Go to that page (the trail then cuts back to it), or up to the parent.
    // (going up replaces this page, so the parent never points back down to it)
    go: () => (prev ? navigate(prev.path) : navigate(fallbackPath, { replace: true })),
  };
}
