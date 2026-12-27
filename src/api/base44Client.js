import { createClient } from '@base44/sdk';
import { appParams } from '@/lib/app-params';
import { wrapMaps } from '@/lib/mapStore';
import { wrapPins } from '@/lib/pinStore';
import { steady } from '@/lib/saveHub';
import { telling } from '@/lib/otherWindows';

const { appId, token, functionsVersion, appBaseUrl } = appParams;

//Create a client with authentication required
export const base44 = createClient({
  appId,
  token,
  functionsVersion,
  serverUrl: '',
  requiresAuth: false,
  appBaseUrl
});

// Maps too large for one field are kept in pieces (see lib/mapStore.js).
// Every change is sent with care: again when the server is busy, and in order (see lib/saveHub.js).
const rawEntities = steady(base44.entities);
const worldMaps = wrapMaps(() => rawEntities.WorldMap, () => rawEntities.MapPart);
const savedHouses = wrapMaps(() => rawEntities.SavedHouse, () => rawEntities.MapPart); // (floorplans too, so as large)
const mapPins = wrapPins(() => rawEntities.MapPin, (keys) => import('@/lib/savedHouses').then((m) => m.housesFor(keys)));
const wrapped = { WorldMap: worldMaps, SavedHouse: savedHouses, MapPin: mapPins };
base44.entities = telling(new Proxy(rawEntities, { get: (t, k) => wrapped[k] || t[k] })); // (other windows hear what is saved)
