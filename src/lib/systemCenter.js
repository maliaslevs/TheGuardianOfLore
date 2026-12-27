// The center of a system is its largest star-like body that doesn't orbit anything else in it.
export const CENTER_TYPES = ['sun', 'black_hole', 'pulsar', 'quasar'];

export const findSystemCenter = (sysWorlds = []) => {
  const ids = new Set(sysWorlds.map((w) => w.id));
  return sysWorlds
    .filter((w) => CENTER_TYPES.includes(w.planet_type) && !(w.parent_id && ids.has(w.parent_id)))
    .reduce((big, w) => (!big || (w.planet_size ?? 1) > (big.planet_size ?? 1) ? w : big), null);
};