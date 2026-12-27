import React, { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import BackLink from '@/components/BackLink';
import { useTheme } from '@/lib/ThemeContext';
import { applyUniverseTheme } from '@/lib/applyWorldTheme';
import { usePageLabel } from '@/lib/navHistory';
import { HOLDS_LORE } from '@/lib/universeReligions';
import { SECTIONS } from '@/components/universe/sections';
import { FrameLoading } from '@/components/universe/UniverseFrame';
import UniverseLore from '@/components/universe/UniverseLore';
import UniverseResources from '@/components/universe/UniverseResources';
import LanguageLibrary from '@/components/LanguageLibrary';
import BoardsLibraryView from '@/components/multiversal/BoardsLibraryView';
import DocumentsLibraryView from '@/components/multiversal/DocumentsLibraryView';
import ImagesLibraryView from '@/components/gallery/ImagesLibraryView';

const VIEWS = { lore: UniverseLore, economy: UniverseResources, languages: LanguageLibrary, boards: BoardsLibraryView, documents: DocumentsLibraryView, images: ImagesLibraryView };

// A universe's own library (/universe/:id/library): the lore, resources,
// languages, boards, documents and pictures of all its planets, in the layout of
// a planet's own pages. ?view= is the section, ?planet= shows only one planet.
export default function UniverseLibrary() {
  const { id } = useParams();
  const themeApi = useTheme();
  const [data, setData] = useState(null); // { universes, all }
  const [params, setParams] = useSearchParams();
  const at = SECTIONS.find((s) => s.id === params.get('view')) || SECTIONS[0];
  const planet = params.get('planet') || '';
  const universe = data?.universes.find((u) => u.id === id);
  usePageLabel(`${universe?.name || 'Universe'} ${at.title}`);

  useEffect(() => {
    let live = true;
    setData(null);
    Promise.all([base44.entities.Universe.list('-created_date'), base44.entities.World.list()]).then(([universes, all]) => {
      if (!live) return;
      setData({ universes, all });
      const u = universes.find((x) => x.id === id);
      if (u) applyUniverseTheme(themeApi, u);
    }).catch((err) => { console.error(err); if (live) setData({ universes: [], all: [] }); });
    return () => { live = false; };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const lib = useMemo(() => {
    if (!universe) return null;
    const worlds = data.all.filter((w) => w.universe_id === id).sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { numeric: true }));
    const names = new Map(worlds.map((w) => [w.id, w.name || 'Unnamed planet']));
    const set = (changes) => setParams((prev) => {
      const n = new URLSearchParams(prev);
      Object.entries(changes).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k)));
      return n;
    }, { replace: true });
    return {
      universe, worlds, universes: data.universes, allWorlds: data.all, section: at.id, planet, params, set,
      habitable: worlds.filter(HOLDS_LORE), // planets and moons that can hold lore
      setPlanet: (p) => set({ planet: p }),
      planetName: (wid) => names.get(wid) || '',
      // what to call where something is, also when it isn't on a planet (any more)
      placeName: (wid) => names.get(wid) || (wid ? 'Planet deleted' : 'No planet'),
      // is something with this planet id among what's being looked at?
      here: (wid) => !planet || (planet === 'none' ? !names.has(wid) : wid === planet),
      // how many of `list` each planet has, for the planet chooser
      count: (list) => {
        const out = {};
        for (const x of list || []) { const k = names.has(x.world_id) ? x.world_id : 'none'; out[k] = (out[k] || 0) + 1; }
        return out;
      },
      to: (section) => `/universe/${id}/library?${new URLSearchParams({ ...(section === 'lore' ? {} : { view: section }), ...(planet ? { planet } : {}) })}`,
    };
  }, [universe, data, id, at.id, planet, params]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!data) return <FrameLoading />;
  if (!lib) {
    return (
      <div className="mx-auto max-w-xl p-8">
        <BackLink fallback="/" fallbackLabel="The Guardian of Lore" />
        <p className="mt-4" style={{ color: 'hsl(var(--foreground))' }}>This universe could not be opened. It may have been deleted, or the connection dropped: go back and try again.</p>
      </div>
    );
  }
  const View = VIEWS[at.id];
  return <View key={at.id} lib={lib} universes={lib.universes} worlds={lib.allWorlds} universeId={id} />;
}
