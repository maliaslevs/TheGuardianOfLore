import React, { useState, useEffect } from 'react';
import { syncSpeciesResources } from '@/lib/speciesResources';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import SidebarRailToggle from '@/components/SidebarRailToggle';
import { Globe2, BookOpen, Clock, Map as MapIcon, Network, Settings as SettingsIcon, Coins, Plus, Search, Trash2, Briefcase, Loader2, Download, MapPin } from 'lucide-react';
import { useTheme } from '@/lib/ThemeContext';
import { applyWorldTheme } from '@/lib/applyWorldTheme';
import TradeGoodEditor from '@/components/TradeGoodEditor';
import ImportTradeModal from '@/components/ImportTradeModal';
import SettlementTradeDashboard from '@/components/SettlementTradeDashboard';
import RecipePanel from '@/components/recipes/RecipePanel';
import { isIngredientCategory, isMaterialCategory, migratedCategory, resourceIsIngredient, resourceIsMaterial, parseTags, matchesResourceCategory } from '@/lib/resourceCategories';
import ResourceCategoryChips from '@/components/ResourceCategoryChips';
import ProductionDiagram from '@/components/production/ProductionDiagram';
import ResourceTabs from '@/components/ResourceTabs';
import CareersPanel from '@/components/careers/CareersPanel';
import RemoveResourceDialog from '@/components/RemoveResourceDialog';
import BackLink from '@/components/BackLink';
import { usePageLabel } from '@/lib/navHistory';
import GoodIcon from '@/components/GoodIcon';

const RARITY_STYLES = {
  common: { bg: 'rgba(156,163,175,0.15)', text: '#9ca3af', label: 'Common' },
  uncommon: { bg: 'rgba(74,222,128,0.15)', text: '#4ade80', label: 'Uncommon' },
  rare: { bg: 'rgba(96,165,250,0.15)', text: '#60a5fa', label: 'Rare' },
  very_rare: { bg: 'rgba(167,139,250,0.15)', text: '#a78bfa', label: 'Very Rare' },
  legendary: { bg: 'rgba(251,191,36,0.15)', text: '#fbbf24', label: 'Legendary' },
};

// Comprehensive default trade goods seeded once per world
const DEFAULT_GOODS = [
  // Grains
  { name: 'Wheat', category: 'grain', subcategory: 'Common Wheat', icon: '🌾', base_value: 2, unit: 'bushel', rarity: 'common', description: 'Staple food grain, backbone of any civilization.' },
  { name: 'Barley', category: 'grain', subcategory: 'Hardy Barley', icon: '🌾', base_value: 1.5, unit: 'bushel', rarity: 'common', description: 'Hardy grain used for bread and ale.' },
  { name: 'Rye', category: 'grain', subcategory: 'Dark Rye', icon: '🌾', base_value: 1.8, unit: 'bushel', rarity: 'common', description: 'Cold-tolerant grain for northern regions.' },
  { name: 'Oats', category: 'grain', subcategory: 'Field Oats', icon: '🌾', base_value: 1.2, unit: 'bushel', rarity: 'common', description: 'Used for porridge and livestock feed.' },
  { name: 'Rice', category: 'grain', subcategory: 'White Rice', icon: '🌾', base_value: 2.5, unit: 'sack', rarity: 'common', description: 'Water-intensive staple of southern climates.' },
  { name: 'Corn', category: 'grain', subcategory: 'Golden Corn', icon: '🌽', base_value: 2, unit: 'bushel', rarity: 'common', description: 'Versatile grain from the new world.' },
  { name: 'Millet', category: 'grain', subcategory: 'Drought Millet', icon: '🌾', base_value: 1, unit: 'bushel', rarity: 'common', description: 'Drought-resistant grain for arid regions.' },
  { name: 'Sorghum', category: 'grain', subcategory: 'Red Sorghum', icon: '🌾', base_value: 1.3, unit: 'bushel', rarity: 'uncommon', description: 'Tropical grain used for flour and syrup.' },
  { name: 'Spelt', category: 'grain', subcategory: 'Ancient Spelt', icon: '🌾', base_value: 3, unit: 'bushel', rarity: 'uncommon', description: 'Ancient grain prized by nobility.' },
  { name: 'Quinoa', category: 'grain', subcategory: 'Highland Quinoa', icon: '🌾', base_value: 4, unit: 'sack', rarity: 'rare', description: 'High-protein grain from mountain peoples.' },
  // Jewels
  { name: 'Diamond', category: 'jewel', subcategory: 'Clear Diamond', icon: '💎', base_value: 500, unit: 'carat', rarity: 'very_rare', description: 'Hardest natural gemstone, symbol of wealth and power.' },
  { name: 'Ruby', category: 'jewel', subcategory: 'Blood Ruby', icon: '💎', base_value: 400, unit: 'carat', rarity: 'rare', description: 'Deep red gemstone of passion and royalty.' },
  { name: 'Sapphire', category: 'jewel', subcategory: 'Blue Sapphire', icon: '💎', base_value: 350, unit: 'carat', rarity: 'rare', description: 'Blue corundum favored by scholars and clergy.' },
  { name: 'Emerald', category: 'jewel', subcategory: 'Forest Emerald', icon: '💎', base_value: 380, unit: 'carat', rarity: 'rare', description: 'Green beryl prized by elven kingdoms.' },
  { name: 'Amethyst', category: 'jewel', subcategory: 'Purple Amethyst', icon: '🔮', base_value: 80, unit: 'carat', rarity: 'uncommon', description: 'Purple quartz used in royal jewelry.' },
  { name: 'Topaz', category: 'jewel', subcategory: 'Golden Topaz', icon: '💎', base_value: 120, unit: 'carat', rarity: 'uncommon', description: 'Golden gemstone of warmth and clarity.' },
  { name: 'Opal', category: 'jewel', subcategory: 'Fire Opal', icon: '💎', base_value: 200, unit: 'carat', rarity: 'rare', description: 'Iridescent stone with shifting colors.' },
  { name: 'Pearl', category: 'jewel', subcategory: 'Saltwater Pearl', icon: '🫧', base_value: 90, unit: 'piece', rarity: 'uncommon', description: 'Ocean gem from oyster beds.' },
  { name: 'Garnet', category: 'jewel', subcategory: 'Deep Garnet', icon: '🔴', base_value: 60, unit: 'carat', rarity: 'uncommon', description: 'Dark red stone of warriors.' },
  { name: 'Onyx', category: 'jewel', subcategory: 'Black Onyx', icon: '⬛', base_value: 50, unit: 'carat', rarity: 'uncommon', description: 'Black stone used in mourning jewelry.' },
  { name: 'Jade', category: 'jewel', subcategory: 'Imperial Jade', icon: '💚', base_value: 150, unit: 'piece', rarity: 'rare', description: 'Green stone sacred to eastern empires.' },
  { name: 'Turquoise', category: 'jewel', subcategory: 'Sky Turquoise', icon: '🔵', base_value: 40, unit: 'piece', rarity: 'uncommon', description: 'Blue-green stone of desert peoples.' },
  { name: 'Lapis Lazuli', category: 'jewel', subcategory: 'Deep Blue Lapis', icon: '🔷', base_value: 70, unit: 'piece', rarity: 'uncommon', description: 'Intense blue stone for pigments and jewelry.' },
  // Metals
  { name: 'Gold', category: 'metal', subcategory: 'Pure Gold', icon: '🥇', base_value: 100, unit: 'ounce', rarity: 'rare', description: 'Universal standard of wealth and currency.' },
  { name: 'Silver', category: 'metal', subcategory: 'Sterling Silver', icon: '🥈', base_value: 50, unit: 'ounce', rarity: 'uncommon', description: 'Common precious metal for coinage and craft.' },
  { name: 'Iron', category: 'metal', subcategory: 'Pig Iron', icon: '⛓️', base_value: 5, unit: 'ingot', rarity: 'common', description: 'Backbone of weapons and tools.' },
  { name: 'Copper', category: 'metal', subcategory: 'Refined Copper', icon: '🟤', base_value: 8, unit: 'ingot', rarity: 'common', description: 'Soft metal for coins and alloys.' },
  { name: 'Tin', category: 'metal', subcategory: 'Pure Tin', icon: '⬜', base_value: 12, unit: 'ingot', rarity: 'uncommon', description: 'Key component of bronze.' },
  { name: 'Bronze', category: 'metal', subcategory: 'Cast Bronze', icon: '🟫', base_value: 15, unit: 'ingot', rarity: 'uncommon', description: 'Alloy of copper and tin for weapons and art.' },
  { name: 'Steel', category: 'metal', subcategory: 'Forged Steel', icon: '⚔️', base_value: 20, unit: 'ingot', rarity: 'uncommon', description: 'Hardened iron for superior arms and armor.' },
  { name: 'Mithril', category: 'metal', subcategory: 'True-Silver Mithril', icon: '✨', base_value: 1000, unit: 'ingot', rarity: 'legendary', description: 'Legendary lightweight metal stronger than steel.' },
  { name: 'Adamantite', category: 'metal', subcategory: 'Dark Adamantite', icon: '⚫', base_value: 800, unit: 'ingot', rarity: 'legendary', description: 'Indestructible ore of the deep earth.' },
  { name: 'Platinum', category: 'metal', subcategory: 'Noble Platinum', icon: '⚪', base_value: 200, unit: 'ounce', rarity: 'very_rare', description: 'Rare precious metal rarer than gold.' },
  { name: 'Cold Iron', category: 'metal', subcategory: 'Cold-Forged Iron', icon: '🧊', base_value: 300, unit: 'ingot', rarity: 'very_rare', description: 'Iron forged under特定 conditions, bane of fey.' },
  // Spices
  { name: 'Pepper', category: 'spice', subcategory: 'Black Pepper', icon: '🫚', base_value: 30, unit: 'pound', rarity: 'uncommon', description: 'Most traded spice in the world.' },
  { name: 'Cinnamon', category: 'spice', subcategory: 'Bark Cinnamon', icon: '🟤', base_value: 40, unit: 'pound', rarity: 'uncommon', description: 'Sweet bark spice from tropical trees.' },
  { name: 'Clove', category: 'spice', subcategory: 'Dried Cloves', icon: '🟫', base_value: 50, unit: 'pound', rarity: 'rare', description: 'Intense spice from dried flower buds.' },
  { name: 'Nutmeg', category: 'spice', subcategory: 'Whole Nutmeg', icon: '🟤', base_value: 55, unit: 'pound', rarity: 'rare', description: 'Warm spice from tropical seeds.' },
  { name: 'Saffron', category: 'spice', subcategory: 'Red Saffron', icon: '🔴', base_value: 200, unit: 'ounce', rarity: 'very_rare', description: 'Most expensive spice by weight, from crocus flowers.' },
  { name: 'Ginger', category: 'spice', subcategory: 'Root Ginger', icon: '🫚', base_value: 25, unit: 'pound', rarity: 'uncommon', description: 'Pungent root for medicine and cooking.' },
  { name: 'Cardamom', category: 'spice', subcategory: 'Green Cardamom', icon: '🟢', base_value: 60, unit: 'pound', rarity: 'rare', description: 'Aromatic pods prized in eastern cuisine.' },
  { name: 'Vanilla', category: 'spice', subcategory: 'Orchid Vanilla', icon: '🟫', base_value: 80, unit: 'pound', rarity: 'rare', description: 'Sweet flavoring from orchid pods.' },
  // Textiles
  { name: 'Silk', category: 'textile', subcategory: 'Pure Silk', icon: '🧵', base_value: 100, unit: 'bolt', rarity: 'rare', description: 'Luxurious fabric from silkworms.' },
  { name: 'Wool', category: 'textile', subcategory: 'Sheep Wool', icon: '🐑', base_value: 15, unit: 'bolt', rarity: 'common', description: 'Warm fabric from sheep fleece.' },
  { name: 'Cotton', category: 'textile', subcategory: 'Raw Cotton', icon: '☁️', base_value: 20, unit: 'bolt', rarity: 'common', description: 'Soft fabric from cotton plants.' },
  { name: 'Linen', category: 'textile', subcategory: 'Flax Linen', icon: '🧶', base_value: 25, unit: 'bolt', rarity: 'common', description: 'Cool fabric from flax fibers.' },
  { name: 'Velvet', category: 'textile', subcategory: 'Royal Velvet', icon: '🟣', base_value: 80, unit: 'bolt', rarity: 'rare', description: 'Plush fabric worn by nobility.' },
  { name: 'Spider-Silk', category: 'textile', subcategory: 'Giant Spider Silk', icon: '🕸️', base_value: 500, unit: 'bolt', rarity: 'legendary', description: 'Incredibly strong silk from giant spiders.' },
  // Livestock
  { name: 'Cattle', category: 'livestock', subcategory: 'Dairy Cow', icon: '🐄', base_value: 50, unit: 'head', rarity: 'common', description: 'Source of milk, meat, and leather.' },
  { name: 'Sheep', category: 'livestock', subcategory: 'Wool Sheep', icon: '🐑', base_value: 30, unit: 'head', rarity: 'common', description: 'Provider of wool and mutton.' },
  { name: 'Horse', category: 'livestock', subcategory: 'Riding Horse', icon: '🐎', base_value: 100, unit: 'head', rarity: 'uncommon', description: 'War mount and beast of burden.' },
  { name: 'Pig', category: 'livestock', subcategory: 'Farm Pig', icon: '🐖', base_value: 25, unit: 'head', rarity: 'common', description: 'Source of pork and lard.' },
  { name: 'Goat', category: 'livestock', subcategory: 'Mountain Goat', icon: '🐐', base_value: 20, unit: 'head', rarity: 'common', description: 'Hardy livestock for rough terrain.' },
  { name: 'Warhorse', category: 'livestock', subcategory: 'Destrier Warhorse', icon: '🐴', base_value: 500, unit: 'head', rarity: 'rare', description: 'Trained war mount for knights.' },
  { name: 'Wyvern', category: 'livestock', subcategory: 'Tamed Wyvern', icon: '🐉', base_value: 5000, unit: 'head', rarity: 'legendary', description: 'Rare flying mount bred by elite riders.' },
  // Timber
  { name: 'Oak', category: 'timber', subcategory: 'Hard Oak', icon: '🪵', base_value: 10, unit: 'plank', rarity: 'common', description: 'Hard wood for ships and structures.' },
  { name: 'Pine', category: 'timber', subcategory: 'White Pine', icon: '🌲', base_value: 5, unit: 'plank', rarity: 'common', description: 'Soft wood for construction.' },
  { name: 'Cedar', category: 'timber', subcategory: 'Aromatic Cedar', icon: '🪵', base_value: 15, unit: 'plank', rarity: 'uncommon', description: 'Rot-resistant wood with sweet scent.' },
  { name: 'Mahogany', category: 'timber', subcategory: 'Red Mahogany', icon: '🪵', base_value: 30, unit: 'plank', rarity: 'rare', description: 'Rich reddish wood for fine furniture.' },
  { name: 'Ebony', category: 'timber', subcategory: 'Black Ebony', icon: '⬛', base_value: 50, unit: 'plank', rarity: 'very_rare', description: 'Dense black wood for luxury items.' },
  { name: 'Ironwood', category: 'timber', subcategory: 'Petriefied Ironwood', icon: '🪵', base_value: 80, unit: 'plank', rarity: 'very_rare', description: 'Harder than iron, used for siege weapons.' },
  { name: 'Yew', category: 'timber', subcategory: 'Bow Yew', icon: '🏹', base_value: 20, unit: 'plank', rarity: 'uncommon', description: 'Flexible wood ideal for bows.' },
  // Beverages
  { name: 'Wine', category: 'alcoholic', subcategory: 'Table Wine', icon: '🍷', base_value: 15, unit: 'barrel', rarity: 'common', description: 'Fermented grape drink for daily use.' },
  { name: 'Fine Wine', category: 'alcoholic', subcategory: 'Aged Vintage', icon: '🍾', base_value: 80, unit: 'barrel', rarity: 'rare', description: 'Aged wine from renowned vineyards.' },
  { name: 'Ale', category: 'alcoholic', subcategory: 'Common Ale', icon: '🍺', base_value: 8, unit: 'barrel', rarity: 'common', description: 'Grain-based drink of the common folk.' },
  { name: 'Mead', category: 'alcoholic', subcategory: 'Honey Mead', icon: '🍯', base_value: 20, unit: 'barrel', rarity: 'uncommon', description: 'Honey wine for feasts and halls.' },
  { name: 'Tea', category: 'non_alcoholic', subcategory: 'Leaf Tea', icon: '🍵', base_value: 25, unit: 'chest', rarity: 'uncommon', description: 'Leaf brew from eastern lands.' },
  { name: 'Coffee', category: 'non_alcoholic', subcategory: 'Roasted Beans', icon: '☕', base_value: 30, unit: 'sack', rarity: 'uncommon', description: 'Energizing brew from roasted beans.' },
  { name: 'Whisky', category: 'alcoholic', subcategory: 'Single Malt', icon: '🥃', base_value: 60, unit: 'barrel', rarity: 'rare', description: 'Aged spirit from mountain distilleries.' },
  // Materials
  { name: 'Leather', category: 'material', subcategory: 'Tanned Leather', icon: '🟫', base_value: 10, unit: 'hide', rarity: 'common', description: 'Processed animal hide for armor and goods.' },
  { name: 'Ivory', category: 'material', subcategory: 'Elephant Ivory', icon: '🦷', base_value: 100, unit: 'tusk', rarity: 'rare', description: 'White material for carvings and inlay.' },
  { name: 'Amber', category: 'material', subcategory: 'Baltic Amber', icon: '🟡', base_value: 70, unit: 'piece', rarity: 'rare', description: 'Fossilized tree resin with golden glow.' },
  { name: 'Coral', category: 'material', subcategory: 'Red Coral', icon: '🪸', base_value: 60, unit: 'piece', rarity: 'rare', description: 'Marine material for jewelry and art.' },
  { name: 'Obsidian', category: 'material', subcategory: 'Volcanic Glass', icon: '⬛', base_value: 25, unit: 'piece', rarity: 'uncommon', description: 'Sharp volcanic glass for blades.' },
  { name: 'Salt', category: 'material', subcategory: 'Rock Salt', icon: '🧂', base_value: 5, unit: 'sack', rarity: 'common', description: 'Essential preservative and flavoring.' },
  { name: 'Sulfur', category: 'material', subcategory: 'Yellow Sulfur', icon: '🟡', base_value: 12, unit: 'pound', rarity: 'uncommon', description: 'Used in alchemy and black powder.' },
  { name: 'Dragon Scale', category: 'material', subcategory: 'Red Dragon Scale', icon: '🐉', base_value: 2000, unit: 'piece', rarity: 'legendary', description: 'Near-indestructible scale from slain dragons.' },
  // Currency
  { name: 'Copper Coin', category: 'currency', subcategory: 'Common Copper', icon: '🟤', base_value: 1, unit: 'piece', rarity: 'common', description: 'Base denomination of most economies.' },
  { name: 'Silver Coin', category: 'currency', subcategory: 'Standard Silver', icon: '⚪', base_value: 10, unit: 'piece', rarity: 'common', description: 'Standard trade denomination.' },
  { name: 'Gold Coin', category: 'currency', subcategory: 'Royal Gold', icon: '🟡', base_value: 100, unit: 'piece', rarity: 'uncommon', description: 'High-value coin for large transactions.' },
  { name: 'Platinum Coin', category: 'currency', subcategory: 'Noble Platinum', icon: '⚪', base_value: 500, unit: 'piece', rarity: 'rare', description: 'Rare coin for royal treasuries.' },
  { name: 'Gem Token', category: 'currency', subcategory: 'Engraved Gem', icon: '💎', base_value: 1000, unit: 'piece', rarity: 'very_rare', description: 'Gemstone coin used by ancient empires.' },
];

export default function EconomicBank() {
  const { id } = useParams();
  const themeApi = useTheme();
  usePageLabel('Resource Bank');
  const { theme } = themeApi;
  const [world, setWorld] = useState(null);
  const [universe, setUniverse] = useState(null);
  const [goods, setGoods] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [showEditor, setShowEditor] = useState(false);
  const [editingGood, setEditingGood] = useState(null);
  const [showImport, setShowImport] = useState(false);
  const [settlements, setSettlements] = useState([]);
  const [settlementFilter, setSettlementFilter] = useState('all');
  const [params] = useSearchParams();
  const [activeTab, setActiveTab] = useState(() => params.get('tab') || 'all');
  const [sortOrder, setSortOrder] = useState('az');
  const [removingGood, setRemovingGood] = useState(null);

  useEffect(() => {
    base44.entities.World.get(id).then(w => {
      setWorld(w);
      if (w.universe_id) {
        base44.entities.Universe.get(w.universe_id).then((u) => { setUniverse(u); applyWorldTheme(themeApi, w, u); }).catch(() => {});
      }
    }).catch(() => {});
    loadGoods();
    loadSettlements();
  }, [id]);

  const loadSettlements = async () => {
    try {
      const locs = await base44.entities.LoreEntry.filter({ world_id: id, category: 'location' });
      setSettlements(locs);
    } catch (err) { console.error(err); }
  };

  const loadGoods = async () => {
    setLoading(true);
    try {
      const all = await base44.entities.TradeGood.filter({ world_id: id });
      if (all.length === 0) {
        await seedDefaults();
      } else {
        // One-time backfill: resources without type tags get them from their
        // category. After that each resource's own tags are never overwritten.
        // Older broad categories (produce, beverage) are split into the finer ones.
        const stale = all.map(g => {
          const upd = {};
          const moved = migratedCategory(g);
          if (moved) upd.category = moved;
          if (g.isMaterial === undefined || g.isMaterial === null) {
            upd.isIngredient = isIngredientCategory(moved || g.category);
            upd.isMaterial = isMaterialCategory(moved || g.category);
          }
          return Object.keys(upd).length ? { id: g.id, ...upd } : null;
        }).filter(Boolean);
        if (stale.length > 0) {
          await base44.entities.TradeGood.bulkUpdate(stale);
          const refreshed = await base44.entities.TradeGood.filter({ world_id: id });
          setGoods(refreshed);
          setFiltered(refreshed);
        } else {
          setGoods(all);
          setFiltered(all);
        }
      }
      if (await syncSpeciesResources(id)) {
        const withSpecies = await base44.entities.TradeGood.filter({ world_id: id });
        setGoods(withSpecies);
        setFiltered(withSpecies);
      }
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  const seedDefaults = async () => {
    setSeeding(true);
    try {
      const records = DEFAULT_GOODS.map(g => ({
        ...g,
        universe_id: world?.universe_id || '',
        world_id: id,
        is_custom: false,
        isIngredient: isIngredientCategory(g.category),
        isMaterial: isMaterialCategory(g.category),
      }));
      await base44.entities.TradeGood.bulkCreate(records);
      const all = await base44.entities.TradeGood.filter({ world_id: id });
      setGoods(all);
      setFiltered(all);
    } catch (err) { console.error(err); }
    setSeeding(false);
  };

  useEffect(() => {
    let result = goods;
    if (activeTab === 'ingredients') result = result.filter(resourceIsIngredient);
    if (activeTab === 'materials') result = result.filter(resourceIsMaterial);
    result = result.filter(g => matchesResourceCategory(g, activeCategory));
    if (settlementFilter === 'unassigned') {
      result = result.filter(g => !g.settlement_id);
    } else if (settlementFilter !== 'all') {
      result = result.filter(g => g.settlement_id === settlementFilter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(g =>
        g.name.toLowerCase().includes(q) ||
        parseTags(g.tags).some(t => t.toLowerCase().includes(q)) ||
        (g.subcategory || '').toLowerCase().includes(q) ||
        (g.description || '').toLowerCase().includes(q)
      );
    }
    result = [...result].sort((a, b) => {
      const an = (a.name || '').toLowerCase();
      const bn = (b.name || '').toLowerCase();
      return sortOrder === 'az' ? an.localeCompare(bn) : bn.localeCompare(an);
    });
    setFiltered(result);
  }, [search, activeCategory, settlementFilter, goods, activeTab, sortOrder]);

  const handleDelete = async (good) => {
    try {
      await base44.entities.TradeGood.delete(good.id);
      setGoods(prev => prev.filter(g => g.id !== good.id));
    } catch (err) { console.error(err); }
  };

  const handleEditorSaved = async () => {
    const all = await base44.entities.TradeGood.filter({ world_id: id });
    setGoods(all);
  };

  return (
    <div className="flex h-screen" style={{ background: 'hsl(var(--background))' }}>
      <aside className="app-rail fixed left-0 top-0 z-30 flex h-screen w-60 flex-col border-r transition-all duration-200"
        style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}>
        <Link to="/" className="flex items-center gap-2 border-b px-5 py-5" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--primary))' }}>
            <Globe2 className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
          </div>
          <span className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>The Guardian of Lore</span>
        </Link>
        <div className="flex-1 overflow-y-auto p-4">
          <BackLink fallback={`/world/${id}`} fallbackLabel={world?.name} />
          <h2 className="mt-1 font-bold" style={{ color: 'hsl(var(--foreground))' }}>{world?.name}</h2>
        </div>
        <div className="space-y-1 border-t p-3" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          {world?.enable_map !== false && (
            <Link to={`/world/${id}/map`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
              <MapIcon className="h-4 w-4" /> Map Studio
            </Link>
          )}
          {world?.enable_lore !== false && (
            <Link to={`/world/${id}/lore`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
              <BookOpen className="h-4 w-4" /> Lore Library
            </Link>
          )}
          <Link to={`/world/${id}/economy`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium" style={{ background: 'hsl(var(--sidebar-accent))', color: 'hsl(var(--sidebar-accent-foreground))' }}>
            <Coins className="h-4 w-4" /> Resource Bank
          </Link>
          {world?.enable_timeline !== false && (
            <Link to={`/world/${id}/timeline`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
              <Clock className="h-4 w-4" /> Timeline
            </Link>
          )}
          {world?.enable_taxonomy !== false && (
            <Link to={`/world/${id}/taxonomy`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
              <Network className="h-4 w-4" /> Taxonomy
            </Link>
          )}
          <Link to={`/world/${id}/settings`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
            <SettingsIcon className="h-4 w-4" /> Settings
          </Link>
        </div>
        <SidebarRailToggle />
      </aside>

      <main className="ml-60 flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-6xl">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>Resource Bank</h1>
              <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Resources, trade goods, currencies, careers and commodities of {world?.name || 'this world'}</p>
            </div>
            {activeTab !== 'careers' && <div className="flex items-center gap-2">
              <button onClick={() => setShowImport(true)}
                className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium border"
                style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))', background: 'hsl(var(--card))' }}>
                <Download className="h-4 w-4" /> Import Resources
              </button>
              <button onClick={() => { setEditingGood(null); setShowEditor(true); }}
                className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium"
                style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
                <Plus className="h-4 w-4" /> Add Resource
              </button>
            </div>}
          </div>

          <div className="mb-4 flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))', width: 'fit-content' }} role="group" aria-label="Economy section">
            {[['products', 'Products', Coins], ['careers', 'Careers', Briefcase]].map(([k, label, Icon]) => {
              const on = k === 'careers' ? activeTab === 'careers' : activeTab !== 'careers';
              return (
                <button key={k} onClick={() => { setActiveTab(k === 'careers' ? 'careers' : 'all'); setActiveCategory('all'); }} aria-pressed={on}
                  className="flex items-center gap-2 rounded-md px-4 py-1.5 text-sm font-medium transition-colors"
                  style={on ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
                  <Icon className="h-4 w-4" /> {label}
                </button>
              );
            })}
          </div>

          {activeTab !== 'careers' && <ResourceTabs active={activeTab} onChange={(t) => { setActiveTab(t); setActiveCategory('all'); }} />}

          {activeTab === 'careers' ? (
            world ? <CareersPanel world={world} goods={goods} /> : null
          ) : activeTab === 'chains' ? (
            <ProductionDiagram worldId={id} goods={goods} />
          ) : (activeTab === 'food' || activeTab === 'magic') ? (
            <RecipePanel group={activeTab} worldId={id} universeId={world?.universe_id} goods={goods} settlements={settlements} />
          ) : (<>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: 'hsl(var(--muted-foreground))' }} />
              <input value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Search resources..."
                className="w-64 rounded-lg border py-2 pl-9 pr-3 text-sm"
                style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }} />
            </div>
            <button onClick={() => setSortOrder(prev => prev === 'az' ? 'za' : 'az')}
              className="rounded-lg border px-3 py-2 text-xs font-medium"
              style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))', background: 'hsl(var(--card))' }}>
              Sort: {sortOrder === 'az' ? 'A → Z' : 'Z → A'}
            </button>
            <ResourceCategoryChips goods={goods} activeTab={activeTab} active={activeCategory} onChange={setActiveCategory} />
            </div>

            <div className="mb-4 flex items-center gap-2">
             <MapPin className="h-4 w-4 opacity-50" style={{ color: 'hsl(var(--muted-foreground))' }} />
             <select value={settlementFilter} onChange={e => setSettlementFilter(e.target.value)}
               className="rounded-lg border px-3 py-2 text-sm"
               style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }}>
               <option value="all">All Settlements</option>
               <option value="unassigned">— Unassigned —</option>
               {settlements.map(s => (
                 <option key={s.id} value={s.id}>{s.custom_category ? `[${s.custom_category}] ` : ''}{s.title}</option>
               ))}
             </select>
             {settlementFilter !== 'all' && settlementFilter !== 'unassigned' && (() => {
               const s = settlements.find(x => x.id === settlementFilter);
               return s ? <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                 Showing trades assigned to {s.title}
               </span> : null;
             })()}
          </div>

          {loading || seeding ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-6 w-6 animate-spin" style={{ color: 'hsl(var(--muted-foreground))' }} />
              <span className="ml-2 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>{seeding ? 'Seeding trade goods...' : 'Loading...'}</span>
            </div>
          ) : (
            <>
            <SettlementTradeDashboard goods={goods} settlements={settlements} theme={theme} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map(good => {
                const rarity = RARITY_STYLES[good.rarity] || RARITY_STYLES.common;
                return (
                  <Link key={good.id} to={`/world/${id}/resource/${good.id}`}
                    className="group block rounded-xl border p-4 transition-shadow hover:shadow-lg"
                    style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <GoodIcon good={good} className="h-12 w-12 rounded-lg text-2xl" style={{ background: 'hsl(var(--muted))' }} />
                        <div>
                          <h3 className="font-semibold" style={{ color: 'hsl(var(--card-foreground))' }}>{good.name}</h3>
                          {good.subcategory && (
                            <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{good.subcategory}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {resourceIsIngredient(good) && (
                          <span className="rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: 'rgba(74,222,128,0.15)', color: '#4ade80' }}>Ingredient</span>
                        )}
                        {resourceIsMaterial(good) && (
                          <span className="rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: 'rgba(245,158,11,0.15)', color: '#f59e0b' }}>Material</span>
                        )}
                      </div>
                    </div>

                    {good.description && (
                      <p className="mt-2 line-clamp-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{good.description}</p>
                    )}
                    {parseTags(good.tags).length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {parseTags(good.tags).map(t => (
                          <span key={t} className="rounded-full px-2 py-0.5 text-[10px]" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>{t}</span>
                        ))}
                      </div>
                    )}

                    {good.settlement_id && (() => {
                      const s = settlements.find(x => x.id === good.settlement_id);
                      return s ? (
                        <div className="mt-2 flex items-center gap-1 text-[10px]" style={{ color: 'hsl(var(--muted-foreground))' }}>
                          <MapPin className="h-2.5 w-2.5" /> {s.title}
                          {s.custom_category && <span className="opacity-60"> · {s.custom_category}</span>}
                        </div>
                      ) : null;
                    })()}

                    <div className="mt-3 flex items-center justify-between border-t pt-3" style={{ borderColor: 'hsl(var(--border))' }}>
                      <div className="flex items-baseline gap-1">
                        <span className="text-lg font-bold tabular-nums" style={{ color: 'hsl(var(--foreground))' }}>{good.base_value}</span>
                        <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>per {good.unit || 'unit'}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: rarity.bg, color: rarity.text }}>
                          {rarity.label}
                        </span>
                        <button title="Remove resource"
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); setRemovingGood(good); }}
                          className="rounded-md p-1 opacity-0 transition-opacity hover:bg-[hsl(var(--muted))] group-hover:opacity-100"
                          style={{ color: 'hsl(var(--destructive))' }}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
            </>
          )}
          </>)}
        </div>
      </main>

      {showEditor && (
        <TradeGoodEditor
          good={editingGood}
          universeId={world?.universe_id}
          worldId={id}
          onClose={() => setShowEditor(false)}
          onSaved={handleEditorSaved}
        />
      )}

      {removingGood && (
        <RemoveResourceDialog
          good={removingGood}
          settlementName={settlements.find(s => s.id === removingGood.settlement_id)?.title}
          worldName={world?.name}
          onClose={() => setRemovingGood(null)}
          onRemoved={() => { setRemovingGood(null); handleEditorSaved(); }}
        />
      )}

      {showImport && (
        <ImportTradeModal
          currentWorldId={id}
          currentUniverseId={world?.universe_id}
          onClose={() => setShowImport(false)}
          onImported={() => { loadGoods(); setShowImport(false); }}
        />
      )}
    </div>
  );
}