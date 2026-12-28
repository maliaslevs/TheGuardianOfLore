import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import useModelPictures from './useModelPictures';

// One place that draws the small pictures of everything on a page that asks for them, so that only one drawing board is open.
const Desk = createContext(null), NONE = [];
export function PictureDesk({ children, assets = NONE }) {
  const [asked, setAsked] = useState({}), shown = useMemo(() => Object.values(asked).flat(), [asked]), more = useMemo(() => ({ assets }), [assets]), picture = useModelPictures(shown, more);
  const ask = useCallback((who, items) => setAsked((o) => { const { [who]: _, ...rest } = o; return items ? { ...o, [who]: items } : rest; }), []);
  return <Desk.Provider value={{ ask, picture }}>{children}</Desk.Provider>;
}
// items: see lib/models/bench.js · → picture(item): its address, '' or undefined as in useModelPictures
export default function usePictures(who, items) {
  const { ask, picture } = useContext(Desk), key = items.map((x) => x.id).join('\n');
  useEffect(() => { ask(who, items); }, [ask, who, key]); // (the same ids are the same things)
  useEffect(() => () => ask(who, null), [ask, who]); return picture;
}
// a value once it has rested for a moment, so that a slider or a colour being dragged asks for nothing
export function useRested(value, ms = 500) { const key = JSON.stringify(value), [kept, keep] = useState({ key, value }); useEffect(() => { if (key === kept.key) return undefined; const t = setTimeout(() => keep({ key, value }), ms); return () => clearTimeout(t); }, [key, kept.key]); return kept.value; }
