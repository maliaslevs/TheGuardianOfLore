import { base44 } from '@/api/base44Client';

// Folders for a planet's documents (one per story, say), which can hold
// other folders. Documents point to their folder with folder_id.
export const Folder = base44.entities.DocumentFolder;

export const FOLDER_COLORS = ['#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#3b82f6', '#06b6d4', '#10b981', '#84cc16', '#78716c'];

// A–Z by name, ignoring case and putting "Book 2" before "Book 10".
export const byName = (a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base', numeric: true });

export const childrenOf = (folders, parentId) => folders
  .filter((f) => (f.parent_id || '') === (parentId || ''))
  .sort(byName);

// The folders from the top down to this one.
export function folderPath(folders, id) {
  const path = [];
  const seen = new Set();
  let f = folders.find((x) => x.id === id);
  while (f && !seen.has(f.id)) { seen.add(f.id); path.unshift(f); f = folders.find((x) => x.id === f.parent_id); }
  return path;
}

// This folder and every folder inside it, at any depth.
export function withDescendants(folders, id) {
  const out = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const f of folders) if (f.parent_id && out.has(f.parent_id) && !out.has(f.id)) { out.add(f.id); grew = true; }
  }
  return out;
}

// Deleting a folder keeps what was in it: its documents and folders move up
// into the folder it was in (or to the top level).
export async function deleteFolder(folder, folders, docs) {
  const up = folder.parent_id || '';
  await Promise.all([
    ...docs.filter((d) => d.folder_id === folder.id).map((d) => base44.entities.Document.update(d.id, { folder_id: up })),
    ...folders.filter((f) => f.parent_id === folder.id).map((f) => Folder.update(f.id, { parent_id: up })),
  ]);
  await Folder.delete(folder.id);
}
