// Where a planet's control room is (World.office_room): { map_id, floor_id, room_id } the room of a floorplan
// it is in, and with plan: 1 it is that very room, as drawn and furnished there (door: the one you come in by).
export const parseRef = (v) => { try { const r = typeof v === 'string' ? JSON.parse(v || 'null') : v; return r?.map_id ? r : null; } catch { return null; } };
export const isPlanRoom = (v) => !!parseRef(v)?.plan;
//   doors: 1: the ready-made control room and that room are one, joined to the rooms beside it by its doors
//   made: 1: the floorplan was made for the control room, which is size [wide, deep] in metres
// Where to stand when coming back into it (sessionStorage): { u: whose it is, at: the door on the plan }
export const WAY_IN = 'gol-office-way';
export const comeBack = (owner, at) => { try { for (const k of ['gol-office-station', 'gol-ship-station']) sessionStorage.removeItem(k); sessionStorage.setItem(WAY_IN, JSON.stringify({ u: owner, at })); } catch { /* storage unavailable */ } };
// Is this room of a floorplan the ready-made control room, joined to it by doors?
export const isMade = (r, mapId, roomId) => !!r?.doors && !r.plan && r.map_id === mapId && (!roomId || r.room_id === roomId);
// The rooms joined to a universe's control room belong to none of its planets: their floorplan's world_id is
// 'universe:<id>', and where a page needs a planet the universe stands in for it (see homeOf).
export const ownerOf = (universeId) => `universe:${universeId}`;
export const universeOf = (worldId) => /^universe:(.+)$/.exec(worldId || '')?.[1] || '';
export const homePath = (worldId) => (universeOf(worldId) ? `/universe/${universeOf(worldId)}` : `/world/${worldId}?view=office`);
export const roomPath = (worldId, r) => `/world/${worldId}/room/${r.map_id}?${new URLSearchParams({ floor: r.floor_id, room: r.room_id, ...(r.door ? { from: r.door } : {}) })}`;
