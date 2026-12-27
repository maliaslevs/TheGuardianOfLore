import { useMemo } from 'react';
import { toast } from '@/components/ui/use-toast';
import useKept from '@/hooks/useKept';
import { EMPTY_SHELF, readShelf, withArchived, withCategory, withOwn, withoutOwn } from '@/lib/models/shelf';
import { packShelf, unpackShelf } from '@/lib/models/shelfPack';

// What was archived in the Multiversal Library's 3D Models, and the categories things were given (see lib/models/shelf.js).
export default function useModelShelf() {
  const [kept, set] = useKept('model_shelf', EMPTY_SHELF), shelf = useMemo(() => readShelf(unpackShelf(kept)), [kept]);
  return useMemo(() => {
    const change = (how) => set((k) => { const next = packShelf(how(unpackShelf(k))); if (next) return next; toast({ title: 'That is more than can be kept', description: 'So many models are archived or have a category of their own that there is no room for more. Put some back first.', variant: 'destructive' }); return k; });
    return {
      shelf,
      archive: (ids, on = true) => change((k) => withArchived(k, ids, on)),
      place: (ids, category) => change((k) => withCategory(k, ids, category)),
      addCategory: (area, name) => change((k) => withOwn(k, area, name)),
      renameCategory: (area, name, to) => change((k) => withoutOwn(k, area, name, to)),
      dropCategory: (area, name) => change((k) => withoutOwn(k, area, name)),
    };
  }, [shelf, set]);
}
