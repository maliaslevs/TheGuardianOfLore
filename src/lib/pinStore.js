// Pins that stand for one of a person's own ready-made houses need that house to be drawn,
// so whoever reads pins gets them once those houses are here (see savedHouses.js).
const LOOK = /"shell":"(my-[0-9a-z-]+)"/i;
export function wrapPins(pins, housesFor) {
  const seen = async (res) => {
    const list = Array.isArray(res) ? res : res?.items, keys = new Set(); if (Array.isArray(list)) for (const p of list) { const k = typeof p?.building_look === 'string' && LOOK.exec(p.building_look)?.[1]; if (k) keys.add(k); }
    if (keys.size) await housesFor([...keys]).catch((err) => console.error(err)); return res;
  };
  const own = { filter: async (...a) => seen(await pins().filter(...a)), list: async (...a) => seen(await pins().list(...a)) };
  return new Proxy(own, { get: (t, k) => (k in t ? t[k] : pins()[k]) });
}
