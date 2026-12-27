import { useCallback, useEffect, useRef, useState } from 'react';
import { useSaver } from '@/lib/saveHub';
import useMapSettings, { saveMapSettings } from '@/hooks/useMapSettings';

const read = (k) => { try { const v = localStorage.getItem(k); return v == null ? undefined : JSON.parse(v); } catch { return undefined; } };

// A choice that is kept on the account, so it is the same in every browser.
//   key: its name there · local: the name it had (and has) in this browser, read until the account answers
//   → [value, set(value or fn)], saved shortly after it was last changed
export default function useKept(key, fallback, local = `gol-kept:${key}`) {
  const { kept } = useMapSettings(), [mine, setMine] = useState({ key, v: undefined }), wait = useRef(null);
  const changed = mine.key === key ? mine.v : undefined;
  const value = changed !== undefined ? changed : kept?.[key] ?? read(local) ?? fallback;
  const now = useRef(value); now.current = value;
  const send = useCallback(() => {
    const w = wait.current; if (!w) return; clearTimeout(w.t); wait.current = null;
    saveMapSettings((s) => ({ kept: { ...s.kept, [w.key]: w.v } })).catch((err) => console.error('This choice was only kept in this browser', err));
  }, []);
  useEffect(() => () => send(), [send, key]);
  useSaver({ busy: () => !!wait.current, flush: send });
  const set = useCallback((next) => {
    const v = typeof next === 'function' ? next(now.current) : next; now.current = v; setMine({ key, v });
    try { localStorage.setItem(local, JSON.stringify(v)); } catch { /* storage unavailable */ }
    clearTimeout(wait.current?.t); wait.current = { key, v, t: setTimeout(send, 700) };
  }, [key, local, send]);
  return [value, set];
}
