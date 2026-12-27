import { useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { DEFAULT_BINDS, eventToCombo } from '@/lib/mapKeybinds';

// Shortcuts live on the user's account, so they follow them to every world.
let cache = null;
const subs = new Set();
const emit = () => subs.forEach(fn => fn(cache));

async function load() {
  const me = await base44.auth.me();
  cache = { ...DEFAULT_BINDS, ...(me?.map_keybinds || {}) };
  emit();
}

export async function saveMapKeybinds(binds) {
  cache = binds;
  emit();
  await base44.auth.updateMe({ map_keybinds: binds });
}

export default function useMapKeybinds() {
  const [binds, setBinds] = useState(cache || DEFAULT_BINDS);
  useEffect(() => {
    subs.add(setBinds);
    if (!cache) { cache = DEFAULT_BINDS; load(); }
    return () => { subs.delete(setBinds); };
  }, []);
  return binds;
}

// Runs the handler for whichever action the pressed key is bound to.
// Handlers left undefined are ignored, so the key stays free for others.
export function useMapHotkeys(handlers) {
  const binds = useMapKeybinds();
  const ref = useRef(handlers);
  ref.current = handlers;
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      const combo = eventToCombo(e);
      if (!combo) return;
      const action = Object.keys(binds).find(id => binds[id] === combo && ref.current[id]);
      if (!action) return;
      e.preventDefault();
      ref.current[action]();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [binds]);
}