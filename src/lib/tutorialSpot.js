import { useEffect, useSyncExternalStore } from 'react';

// What a page has open inside it, for the tutorial guide: several things share
// one address (the 2D map, the 3D map and floorplans; a planet's page and its
// control room), so each says so itself while it is on the page.
let spots = [];
const listeners = new Set(), tell = () => listeners.forEach((f) => f());

export function useMarkSpot(name) {
  useEffect(() => {
    if (!name) return undefined;
    const mine = { name };
    spots = [...spots, mine]; tell();
    return () => { spots = spots.filter((s) => s !== mine); tell(); };
  }, [name]);
}

const now = () => spots[spots.length - 1]?.name || '';
export const useTutorialSpot = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, now);
