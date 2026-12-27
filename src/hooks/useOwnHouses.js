import { useEffect, useSyncExternalStore } from 'react';
import useModelShelf from '@/hooks/useModelShelf';
import { houseId, shelveGroups } from '@/lib/models/shelf';
import { HOUSE_SHELLS, SHELL_GROUPS } from '@/lib/landscape/houseShells';
import { OWN_GROUP, onOwnHouses, ownHouses, ownVersion } from '@/lib/landscape/ownHouses';
import { readOwnHouses } from '@/lib/savedHouses';

// changes whenever one of your own ready-made houses does
export const useOwnVersion = () => useSyncExternalStore(onOwnHouses, ownVersion);
// Every ready-made house there is to choose from: yours first, then the app's, without those that were archived. → [[group, houses]…]
export default function useOwnHouses() {
  const { shelf } = useModelShelf(); useOwnVersion(); useEffect(() => { readOwnHouses(); }, []);
  const own = ownHouses(); return shelveGroups([...(own.length ? [[OWN_GROUP, own, true]] : []), ...SHELL_GROUPS.map((g) => [g, HOUSE_SHELLS.filter((s) => s.group === g)])], shelf, (s) => houseId(s.key), (g) => `${g} (buildings)`);
}
