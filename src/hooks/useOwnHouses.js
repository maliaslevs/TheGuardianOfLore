import { useEffect, useSyncExternalStore } from 'react';
import { HOUSE_SHELLS, SHELL_GROUPS } from '@/lib/landscape/houseShells';
import { OWN_GROUP, onOwnHouses, ownHouses, ownVersion } from '@/lib/landscape/ownHouses';
import { readOwnHouses } from '@/lib/savedHouses';

// changes whenever one of your own ready-made houses does
export const useOwnVersion = () => useSyncExternalStore(onOwnHouses, ownVersion);
// Every ready-made house there is to choose from: yours first, then the app's. → [[group, houses]…]
export default function useOwnHouses() {
  useOwnVersion(); useEffect(() => { readOwnHouses(); }, []);
  const own = ownHouses(); return [...(own.length ? [[OWN_GROUP, own]] : []), ...SHELL_GROUPS.map((g) => [g, HOUSE_SHELLS.filter((s) => s.group === g)])];
}
