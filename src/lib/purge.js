import { base44 } from '@/api/base44Client';

// deleteMany removes up to 500 records per call — repeat until nothing remains.
export const purge = async (entity, query) => {
  let res;
  do { res = await base44.entities[entity].deleteMany(query); } while (res?.has_more);
};

// The same for records whose `key` is any of these ids.
export const purgeOf = async (entity, key, ids) => { for (let i = 0; i < ids.length; i += 100) await purge(entity, { [key]: { $in: ids.slice(i, i + 100) } }); };
