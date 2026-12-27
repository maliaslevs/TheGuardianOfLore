import { useCallback, useMemo } from 'react';
import useKept from '@/hooks/useKept';

// What was starred and what was used last in one of the lists to choose from, where in it you were and the style you were after,
// kept on the account. Furniture is one list, so a star given on the 2D plan is there in the 3D room too.
//   list: 'things' (furniture and decor) or 'openings' (doors and windows)
const EMPTY = {}, LAST = 12, STARS = 80;
export default function usePicks(list) {
  const [all, set] = useKept('picks', EMPTY), mine = all?.[list] || EMPTY;
  const change = useCallback((f) => set((a) => ({ ...a, [list]: { ...a?.[list], ...f(a?.[list] || EMPTY) } })), [list, set]);
  return useMemo(() => ({
    stars: Array.isArray(mine.stars) ? mine.stars : [], used: Array.isArray(mine.used) ? mine.used : [], at: typeof mine.at === 'string' ? mine.at : '', part: typeof mine.part === 'string' ? mine.part : '', style: typeof mine.style === 'string' ? mine.style : '',
    star: (id) => change(({ stars = [] }) => ({ stars: stars.includes(id) ? stars.filter((x) => x !== id) : [id, ...stars].slice(0, STARS) })),
    use: (id) => change(({ used = [] }) => (used[0] === id ? {} : { used: [id, ...used.filter((x) => x !== id)].slice(0, LAST) })),
    go: (at) => change((m) => (m.at === at && !m.part ? {} : { at, part: '' })),
    into: (at, part) => change(() => ({ at, part })), // one kind of what is in a section
    wear: (style) => change(() => ({ style })), // only what goes with a style ('' is any)
  }), [mine, change]);
}
