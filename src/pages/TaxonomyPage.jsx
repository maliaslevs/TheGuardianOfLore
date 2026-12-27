import LoadingTale from '@/components/LoadingTale';
import React, { useState, useEffect } from 'react';
import { useParams, Link, useLocation, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import SidebarRailToggle from '@/components/SidebarRailToggle';
import TaxonRankSection from '@/components/TaxonRankSection';
import { Globe2, Leaf, Copy, Check, Network, LayoutGrid } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/lib/ThemeContext';
import { applyWorldTheme, applyUniverseTheme } from '@/lib/applyWorldTheme';
import EvolutionGraph from '@/components/EvolutionGraph';
import BackLink from '@/components/BackLink';
import { usePageLabel } from '@/lib/navHistory';
import { toast } from '@/components/ui/use-toast';
import { confirmDelete } from '@/lib/dialogs';

const RANKS = [
  { rank: 'kingdom', label: 'Kingdom' },
  { rank: 'phylum', label: 'Phylum' },
  { rank: 'class', label: 'Class' },
  { rank: 'order', label: 'Order' },
  { rank: 'family', label: 'Family' },
  { rank: 'genus', label: 'Genus' },
];

const DEFAULT_TAXA = [
  // Kingdom
  { rank: 'kingdom', name: 'Animalia', description: 'Multicellular organisms that are motile and consume organic material for energy (e.g. animals).' },
  { rank: 'kingdom', name: 'Plantae', description: 'Multicellular organisms that produce energy via photosynthesis (e.g. plants).' },
  { rank: 'kingdom', name: 'Fungi', description: 'Decomposers that absorb nutrients from organic matter (e.g. mushrooms, molds).' },
  { rank: 'kingdom', name: 'Protista', description: 'Diverse group of mostly unicellular eukaryotes (e.g. amoebas, algae).' },
  { rank: 'kingdom', name: 'Monera', description: 'Prokaryotic organisms without a nucleus (e.g. bacteria, archaea).' },
  // Phylum
  { rank: 'phylum', name: 'Chordata', description: 'Animals with a notochord and nerve cord (e.g. vertebrates, including mammals, birds, reptiles, fish).' },
  { rank: 'phylum', name: 'Arthropoda', description: 'Animals with jointed legs and exoskeletons (e.g. insects, spiders, crustaceans).' },
  { rank: 'phylum', name: 'Mollusca', description: 'Soft-bodied animals, often with shells (e.g. snails, octopuses, clams).' },
  { rank: 'phylum', name: 'Annelida', description: 'Segmented worms (e.g. earthworms, leeches).' },
  { rank: 'phylum', name: 'Cnidaria', description: 'Aquatic animals with stinging cells (e.g. jellyfish, corals, sea anemones).' },
  { rank: 'phylum', name: 'Echinodermata', description: 'Marine animals with radial symmetry (e.g. starfish, sea urchins).' },
  { rank: 'phylum', name: 'Porifera', description: 'Aquatic filter-feeding animals with pores (e.g. sponges).' },
  { rank: 'phylum', name: 'Platyhelminthes', description: 'Flatworms; unsegmented, soft-bodied invertebrates (e.g. planarians, tapeworms).' },
  { rank: 'phylum', name: 'Nematoda', description: 'Roundworms; cylindrical unsegmented worms (e.g. C. elegans, ascaris).' },
  { rank: 'phylum', name: 'Bryophyta', description: 'Non-vascular land plants (e.g. mosses).' },
  { rank: 'phylum', name: 'Tracheophyta', description: 'Vascular plants with lignified tissue (e.g. ferns, trees, flowering plants).' },
  // Class
  { rank: 'class', name: 'Mammalia', description: 'Warm-blooded vertebrates with hair and milk-producing glands (e.g. humans, whales, dogs).' },
  { rank: 'class', name: 'Aves', description: 'Warm-blooded vertebrates with feathers and beaks (e.g. birds).' },
  { rank: 'class', name: 'Reptilia', description: 'Cold-blooded vertebrates with scales (e.g. snakes, lizards, turtles).' },
  { rank: 'class', name: 'Amphibia', description: 'Cold-blooded vertebrates with dual life stages (e.g. frogs, salamanders).' },
  { rank: 'class', name: 'Actinopterygii', description: 'Ray-finned fishes (e.g. trout, tuna, goldfish).' },
  { rank: 'class', name: 'Chondrichthyes', description: 'Cartilaginous fishes (e.g. sharks, rays, skates).' },
  { rank: 'class', name: 'Insecta', description: 'Six-legged arthropods with three body segments (e.g. beetles, bees, butterflies).' },
  { rank: 'class', name: 'Arachnida', description: 'Eight-legged arthropods (e.g. spiders, scorpions, ticks).' },
  { rank: 'class', name: 'Malacostraca', description: 'Crustaceans with segmented bodies (e.g. crabs, lobsters, shrimp).' },
  { rank: 'class', name: 'Cephalopoda', description: 'Highly intelligent mollusks with tentacles (e.g. octopuses, squid, cuttlefish).' },
  { rank: 'class', name: 'Gastropoda', description: 'Mollusks with a single shell or none (e.g. snails, slugs).' },
  { rank: 'class', name: 'Bivalvia', description: 'Mollusks with hinged two-part shells (e.g. clams, oysters, mussels).' },
  { rank: 'class', name: 'Magnoliopsida', description: 'Flowering plants with two seed leaves — dicots (e.g. roses, oaks, beans).' },
  { rank: 'class', name: 'Liliopsida', description: 'Flowering plants with one seed leaf — monocots (e.g. grasses, lilies, orchids).' },
  { rank: 'class', name: 'Filicopsida', description: 'Ferns; vascular spore-producing plants.' },
  // Order
  { rank: 'order', name: 'Primates', description: 'Mammals with grasping hands and large brains (e.g. apes, monkeys, lemurs).' },
  { rank: 'order', name: 'Carnivora', description: 'Toothed mammals adapted for meat-eating (e.g. wolves, cats, bears).' },
  { rank: 'order', name: 'Rodentia', description: 'Mammals with continuously growing incisors (e.g. mice, squirrels, beavers).' },
  { rank: 'order', name: 'Cetacea', description: 'Fully aquatic mammals (e.g. whales, dolphins, porpoises).' },
  { rank: 'order', name: 'Artiodactyla', description: 'Even-toed hoofed mammals (e.g. deer, cattle, pigs).' },
  { rank: 'order', name: 'Perissodactyla', description: 'Odd-toed hoofed mammals (e.g. horses, rhinos, tapirs).' },
  { rank: 'order', name: 'Chiroptera', description: 'Flying mammals — bats.' },
  { rank: 'order', name: 'Marsupialia', description: 'Pouched mammals (e.g. kangaroos, koalas, opossums).' },
  { rank: 'order', name: 'Passeriformes', description: 'Perching birds — songbirds (e.g. sparrows, crows, finches).' },
  { rank: 'order', name: 'Falconiformes', description: 'Diurnal birds of prey (e.g. falcons, hawks, eagles).' },
  { rank: 'order', name: 'Strigiformes', description: 'Nocturnal birds of prey — owls.' },
  { rank: 'order', name: 'Anseriformes', description: 'Waterfowl (e.g. ducks, geese, swans).' },
  { rank: 'order', name: 'Squamata', description: 'Scaled reptiles (e.g. snakes, lizards).' },
  { rank: 'order', name: 'Testudines', description: 'Reptiles with shells — turtles and tortoises.' },
  { rank: 'order', name: 'Coleoptera', description: 'Hardened-forewing insects — beetles.' },
  { rank: 'order', name: 'Lepidoptera', description: 'Scaled-wing insects (e.g. butterflies, moths).' },
  { rank: 'order', name: 'Hymenoptera', description: 'Membranous-wing insects (e.g. bees, wasps, ants).' },
  { rank: 'order', name: 'Diptera', description: 'Two-winged insects (e.g. flies, mosquitoes).' },
  { rank: 'order', name: 'Octopoda', description: 'Eight-armed cephalopods — octopuses.' },
  { rank: 'order', name: 'Decapoda', description: 'Ten-legged crustaceans (e.g. crabs, shrimp, lobsters).' },
  { rank: 'order', name: 'Rosales', description: 'Flowering plants including roses, apples, and almonds.' },
  { rank: 'order', name: 'Poales', description: 'Monocot plants including grasses, sedges, and bromeliads.' },
  { rank: 'order', name: 'Fabales', description: 'Legume plants (e.g. beans, peas, peanuts).' },
  { rank: 'order', name: 'Fagales', description: 'Wind-pollinated trees (e.g. oaks, beeches, birches).' },
  // Family
  { rank: 'family', name: 'Hominidae', description: 'Great apes including humans, chimpanzees, gorillas, and orangutans.' },
  { rank: 'family', name: 'Canidae', description: 'Dog-like carnivores (e.g. wolves, foxes, jackals).' },
  { rank: 'family', name: 'Felidae', description: 'Cat-like carnivores (e.g. lions, tigers, domestic cats).' },
  { rank: 'family', name: 'Ursidae', description: 'Bears.' },
  { rank: 'family', name: 'Bovidae', description: 'Horned ruminants (e.g. cattle, sheep, goats, antelopes).' },
  { rank: 'family', name: 'Cervidae', description: 'Deer and related species.' },
  { rank: 'family', name: 'Equidae', description: 'Horses and their relatives (e.g. zebras, donkeys).' },
  { rank: 'family', name: 'Delphinidae', description: 'Oceanic dolphins.' },
  { rank: 'family', name: 'Balaenopteridae', description: 'Rorqual whales — baleen whales (e.g. blue whale, humpback).' },
  { rank: 'family', name: 'Sciuridae', description: 'Squirrels and related rodents.' },
  { rank: 'family', name: 'Muridae', description: 'True mice and rats.' },
  { rank: 'family', name: 'Phasianidae', description: 'Ground-dwelling game birds (e.g. chickens, pheasants, turkeys).' },
  { rank: 'family', name: 'Corvidae', description: 'Highly intelligent birds (e.g. crows, ravens, jays).' },
  { rank: 'family', name: 'Strigidae', description: 'True owls.' },
  { rank: 'family', name: 'Colubridae', description: 'Common snakes — the largest snake family (e.g. rat snakes, racers).' },
  { rank: 'family', name: 'Viperidae', description: 'Venomous snakes with hinged fangs (e.g. vipers, rattlesnakes).' },
  { rank: 'family', name: 'Scarabaeidae', description: 'Scarab beetles (e.g. dung beetles, June bugs).' },
  { rank: 'family', name: 'Apidae', description: 'Bees including honeybees and bumblebees.' },
  { rank: 'family', name: 'Formicidae', description: 'Ants.' },
  { rank: 'family', name: 'Octopodidae', description: 'Common octopuses.' },
  { rank: 'family', name: 'Rosaceae', description: 'Rose family (e.g. roses, apples, cherries, strawberries).' },
  { rank: 'family', name: 'Poaceae', description: 'Grass family (e.g. wheat, rice, corn, bamboo).' },
  { rank: 'family', name: 'Fabaceae', description: 'Legume family (e.g. beans, peas, soybeans, acacia).' },
  { rank: 'family', name: 'Fagaceae', description: 'Beech family (e.g. oaks, beeches, chestnuts).' },
  { rank: 'family', name: 'Pinaceae', description: 'Pine family — conifers (e.g. pines, firs, spruces).' },
  { rank: 'family', name: 'Orchidaceae', description: 'Orchid family — one of the largest flowering plant families.' },
  // Genus
  { rank: 'genus', name: 'Homo', description: 'Humans and closely related extinct species (e.g. Homo sapiens, Homo neanderthalensis).' },
  { rank: 'genus', name: 'Pan', description: 'Chimpanzees and bonobos.' },
  { rank: 'genus', name: 'Gorilla', description: 'Gorillas — the largest living primates.' },
  { rank: 'genus', name: 'Canis', description: 'Wolves, coyotes, jackals, and domestic dogs.' },
  { rank: 'genus', name: 'Felis', description: 'Small cats including the domestic cat.' },
  { rank: 'genus', name: 'Panthera', description: 'Large roaring cats (e.g. lions, tigers, leopards, jaguars).' },
  { rank: 'genus', name: 'Ursus', description: 'True bears (e.g. brown bear, polar bear, black bear).' },
  { rank: 'genus', name: 'Bos', description: 'True cattle (e.g. domestic cow, wild oxen).' },
  { rank: 'genus', name: 'Cervus', description: 'True deer (e.g. red deer, wapiti).' },
  { rank: 'genus', name: 'Equus', description: 'Horses, zebras, and donkeys.' },
  { rank: 'genus', name: 'Tursiops', description: 'Bottlenose dolphins.' },
  { rank: 'genus', name: 'Balaenoptera', description: 'Rorqual whales (e.g. blue whale, fin whale).' },
  { rank: 'genus', name: 'Sciurus', description: 'Tree squirrels.' },
  { rank: 'genus', name: 'Rattus', description: 'True rats.' },
  { rank: 'genus', name: 'Mus', description: 'True mice.' },
  { rank: 'genus', name: 'Gallus', description: 'Junglefowl including the domestic chicken.' },
  { rank: 'genus', name: 'Corvus', description: 'Crows and ravens.' },
  { rank: 'genus', name: 'Strix', description: 'Earless owls.' },
  { rank: 'genus', name: 'Naja', description: 'Cobras.' },
  { rank: 'genus', name: 'Crotalus', description: 'Rattlesnakes.' },
  { rank: 'genus', name: 'Rhinella', description: 'True toads.' },
  { rank: 'genus', name: 'Danaus', description: 'Monarch butterflies.' },
  { rank: 'genus', name: 'Apis', description: 'Honeybees.' },
  { rank: 'genus', name: 'Solenopsis', description: 'Fire ants.' },
  { rank: 'genus', name: 'Octopus', description: 'Common octopuses.' },
  { rank: 'genus', name: 'Rosa', description: 'True roses.' },
  { rank: 'genus', name: 'Quercus', description: 'Oaks.' },
  { rank: 'genus', name: 'Pinus', description: 'Pines.' },
  { rank: 'genus', name: 'Oryza', description: 'Rice.' },
  { rank: 'genus', name: 'Triticum', description: 'Wheat.' },
  { rank: 'genus', name: 'Zea', description: 'Corn / maize.' },
  { rank: 'genus', name: 'Phaseolus', description: 'Common beans.' },
  { rank: 'genus', name: 'Saccharum', description: 'Sugarcane.' },
  { rank: 'genus', name: 'Ficus', description: 'Figs and banyans.' },
];

export default function TaxonomyPage() {
  const { id } = useParams();
  const location = useLocation();
  const isWorldMode = location.pathname.includes('/world/');
  const [universe, setUniverse] = useState(null);
  const [world, setWorld] = useState(null);
  const [taxa, setTaxa] = useState([]);
  const [speciesEntries, setSpeciesEntries] = useState([]);
  const [habitableWorlds, setHabitableWorlds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [duplicating, setDuplicating] = useState(false);
  const [viewMode, setViewMode] = useState('grid');
  // Universe page: '' shows the universe defaults; a planet id shows that planet's taxonomy.
  const [planetFilter, setPlanetFilter] = useState('');
  const { setThemeName, setCustomAccent, theme } = useTheme();
  const themeApi = useTheme();
  const navigate = useNavigate();
  usePageLabel('Taxonomy');

  const goBack = (fallback) => {
    navigate(fallback);
  };

  const universeId = isWorldMode ? world?.universe_id : id;
  const scopeId = isWorldMode ? id : id;

  useEffect(() => {
    loadData();
  }, [id, isWorldMode]);

  const loadData = async () => {
    try {
      if (isWorldMode) {
        const w = await base44.entities.World.get(id);
        setWorld(w);
        const u = await base44.entities.Universe.get(w.universe_id);
        setUniverse(u);
        applyWorldTheme(themeApi, w, u);
        const t = await base44.entities.Taxon.filter({ world_id: id });
        setTaxa(t);
        const species = await base44.entities.LoreEntry.filter({ world_id: id, category: 'species' });
        setSpeciesEntries(species);
      } else {
        const u = await base44.entities.Universe.get(id);
        setUniverse(u);
        applyUniverseTheme(themeApi, u);
        const [t, w] = await Promise.all([
          base44.entities.Taxon.filter({ universe_id: id }),
          base44.entities.World.filter({ universe_id: id }),
        ]);
        // The built-in ranks come once; a list the writer emptied stays empty.
        setTaxa(t.length === 0 && !u.taxa_seeded ? await addDefaults() : t);
        if (!u.taxa_seeded) await base44.entities.Universe.update(id, { taxa_seeded: true });
        setHabitableWorlds(w.filter(world => (world.planet_type || 'habitable_planet') === 'habitable_planet'));
        const species = await base44.entities.LoreEntry.filter({ universe_id: id, category: 'species' });
        setSpeciesEntries(species);
      }
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const addDefaults = () => base44.entities.Taxon.bulkCreate(DEFAULT_TAXA.map(d => ({ ...d, universe_id: id })));
  const handleAddDefaults = async () => {
    setDuplicating(true);
    try { const made = await addDefaults(); setTaxa(prev => [...prev, ...made]); }
    catch (err) { console.error(err); toast({ title: 'Not added', description: 'Please try again.', variant: 'destructive' }); }
    setDuplicating(false);
  };

  const handleDuplicate = async () => {
    if (!universeId) return;
    setDuplicating(true);
    try {
      const universeTaxa = await base44.entities.Taxon.filter({ universe_id: universeId });
      const key = (t) => `${t.rank}|${(t.name || '').trim().toLowerCase()}`;
      const here = new Set(taxa.map(key));
      const all = universeTaxa.filter(t => !t.world_id);
      const missing = all.filter(t => !here.has(key(t))); // what the planet already has isn't added twice
      if (missing.length === 0) {
        toast({ title: all.length ? 'Already here' : 'Nothing to copy', description: all.length ? `${world?.name || 'This planet'} already has all ${all.length} of the universe’s taxa.` : 'The universe has no taxa of its own yet.' });
        setDuplicating(false);
        return;
      }
      const created = await base44.entities.Taxon.bulkCreate(
        missing.map(t => ({
          universe_id: universeId,
          world_id: id,
          rank: t.rank,
          name: t.name,
          description: t.description,
        }))
      );
      setTaxa(prev => [...prev, ...created]);
      const had = all.length - missing.length;
      toast({ title: `Copied ${missing.length} ${missing.length === 1 ? 'taxon' : 'taxa'}`, description: had ? `${had} already here ${had === 1 ? 'was' : 'were'} left as ${had === 1 ? 'it is' : 'they are'}.` : undefined });
    } catch (err) {
      console.error(err);
      toast({ title: 'Not copied', description: 'Please try again.', variant: 'destructive' });
    }
    setDuplicating(false);
  };

  const planetHasOwn = !!planetFilter && taxa.some(t => t.world_id === planetFilter);
  const shownTaxa = isWorldMode ? taxa
    : planetHasOwn ? taxa.filter(t => t.world_id === planetFilter)
    : taxa.filter(t => !t.world_id);
  const shownSpecies = !isWorldMode && planetFilter ? speciesEntries.filter(e => e.world_id === planetFilter) : speciesEntries;
  const filterPlanetName = habitableWorlds.find(w => w.id === planetFilter)?.name;

  const handleAdd = async (rank, name, description) => {
    const data = { universe_id: universeId, rank, name, description };
    if (isWorldMode) data.world_id = id;
    else if (planetFilter && planetHasOwn) data.world_id = planetFilter;
    const t = await base44.entities.Taxon.create(data);
    setTaxa(prev => [...prev, t]);
  };

  const handleUpdate = async (taxonId, name, description) => {
    const updated = await base44.entities.Taxon.update(taxonId, { name, description });
    setTaxa(prev => prev.map(t => (t.id === taxonId ? updated : t)));
  };

  const handleDelete = async (taxonId) => {
    const t = taxa.find(x => x.id === taxonId);
    if (!(await confirmDelete(`“${t?.name || 'this taxon'}”`, 'Creature cards that name it keep the name as text. This cannot be undone.'))) return;
    await base44.entities.Taxon.delete(taxonId);
    setTaxa(prev => prev.filter(t => t.id !== taxonId));
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <LoadingTale />
      </div>
    );
  }

  return (
    <div className="flex h-screen" style={{ background: 'var(--bg-gradient, hsl(var(--background)))' }}>
      <aside className="app-rail fixed left-0 top-0 z-30 flex h-screen w-60 flex-col border-r transition-all duration-200"
        style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}>
        <Link to="/" className="flex items-center gap-2 border-b px-5 py-5" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--primary))' }}>
            <Globe2 className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
          </div>
          <span className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>The Guardian of Lore</span>
        </Link>
        <div className="flex-1 overflow-y-auto p-4">
          <BackLink fallback={isWorldMode ? `/world/${id}` : `/universe/${id}`} fallbackLabel={isWorldMode ? world?.name : universe?.name} />
          <h2 className="mt-1 mb-4 font-bold" style={{ color: 'hsl(var(--foreground))' }}>Taxonomy</h2>
          {isWorldMode && universe && (
            <Link to={`/universe/${universe.id}/taxonomy`} className="text-xs opacity-50 hover:opacity-100" style={{ color: 'hsl(var(--foreground))' }}>
              Universe defaults →
            </Link>
          )}

          {!isWorldMode && habitableWorlds.length > 0 && (
            <div className="mt-4">
              <h3 className="mb-2 text-xs uppercase tracking-wider opacity-50" style={{ color: 'hsl(var(--foreground))' }}>World Taxonomies</h3>
              <div className="space-y-0.5">
                {habitableWorlds.map(w => (
                  <Link
                    key={w.id}
                    to={`/world/${w.id}/taxonomy`}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-[hsl(var(--muted))]"
                    style={{ color: 'hsl(var(--sidebar-foreground))' }}
                  >
                    <Globe2 className="h-3 w-3 shrink-0 opacity-50" />
                    <span className="truncate">{w.name}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
        <SidebarRailToggle />
      </aside>

      <main className="flex-1 ml-60 overflow-y-auto">
        <div className="mx-auto max-w-4xl p-8">
          <header className="mb-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="flex items-center gap-2 text-3xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>
                  <Leaf className="h-7 w-7" /> {isWorldMode ? `${world?.name} Taxonomy` : 'Taxonomy Manager'}
                </h1>
                <p className="mt-2 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  {isWorldMode
                    ? `The biological classifications of ${world?.name}, from kingdom down to genus. A reference list of its own, used here instead of the universe's.`
                    : 'The biological classifications of this universe, from kingdom down to genus. A reference list to write from, included in backups and downloads.'}
                </p>
              </div>
              <div className="flex shrink-0 rounded-lg border p-1" style={{ borderColor: 'hsl(var(--border))' }}>
                <button
                  onClick={() => setViewMode('grid')}
                  className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
                  style={viewMode === 'grid' ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}
                >
                  <LayoutGrid className="h-3.5 w-3.5" /> List
                </button>
                <button
                  onClick={() => setViewMode('graph')}
                  className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
                  style={viewMode === 'graph' ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}
                >
                  <Network className="h-3.5 w-3.5" /> Graph
                </button>
              </div>
            </div>
            {!isWorldMode && habitableWorlds.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  Show
                  <select value={planetFilter} onChange={(e) => setPlanetFilter(e.target.value)} className="rounded-md border bg-transparent px-2 py-1 text-sm"
                    style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))', background: 'hsl(var(--background))' }}>
                    <option value="">Universe defaults (all planets)</option>
                    {habitableWorlds.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </select>
                </label>
                {planetFilter && !planetHasOwn && (
                  <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                    {filterPlanetName} uses the universe defaults. <Link to={`/world/${planetFilter}/taxonomy`} className="underline">Customise its taxonomy</Link>
                  </span>
                )}
              </div>
            )}
            {isWorldMode && (
              <div className="mt-4 flex items-center gap-3">
                <Button onClick={handleDuplicate} disabled={duplicating} variant="outline" className="gap-2">
                  {duplicating ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {duplicating ? 'Duplicating...' : 'Duplicate from Universe'}
                </Button>
                <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  Copies the universe’s taxa this planet doesn’t have yet, so you can rename and customize them.
                </span>
              </div>
            )}
          </header>

          {viewMode === 'graph' ? (
            <EvolutionGraph
              entries={shownSpecies}
              onEntryClick={(entry) => {
                if (entry?.world_id) {
                  window.location.href = `/world/${entry.world_id}/lore/${entry.id}`;
                }
              }}
            />
          ) : (
            <>
            {!isWorldMode && !planetHasOwn && shownTaxa.length === 0 && (
              <Button variant="outline" className="mb-4" onClick={handleAddDefaults} disabled={duplicating}>Add the {DEFAULT_TAXA.length} built-in taxa</Button>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {RANKS.map(r => (
                <TaxonRankSection
                  key={r.rank}
                  rank={r.rank}
                  label={r.label}
                  taxa={shownTaxa.filter(t => t.rank === r.rank)}
                  onAdd={handleAdd}
                  onUpdate={handleUpdate}
                  onDelete={handleDelete}
                />
              ))}
            </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}