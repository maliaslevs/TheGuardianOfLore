// Asks the community function (base44/functions/community). Only the online app has it: the desktop version has no
// account to share from, so there cards go from one person to another as files (see file.js).
import { base44 } from '@/api/base44Client';

export const isOnline = () => typeof base44.functions?.invoke === 'function';

// → what the function answers. Errors have words of their own; `off`: the function isn't there (yet).
export async function ask(action, args = {}) {
  try { const r = await base44.functions.invoke('community', { action, ...args }); return r?.data ?? {}; }
  catch (err) {
    const status = err?.status || err?.response?.status || 0, said = err?.response?.data?.error || err?.data?.error, own = typeof said === 'string' && said;
    throw Object.assign(new Error(own || (status === 404 ? 'The community page isn’t switched on yet.' : status === 401 || status === 403 ? 'Sign in to see the community page.' : 'The community page didn’t answer. Check your connection and try again.')), { status, off: status === 404 && !own });
  }
}

const NAME = 'gol-share-name'; // (the same name as for sharing a universe: components/backup/ShareCard.jsx)
export const penName = () => { try { return localStorage.getItem(NAME) || ''; } catch { return ''; } };
export const keepPenName = (n) => { try { localStorage.setItem(NAME, n.trim()); } catch { /* storage unavailable */ } };
