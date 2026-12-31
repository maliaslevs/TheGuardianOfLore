// What every piece of furniture and decor is for, whatever age or world it comes from, and which styles it goes with.
// A thing has one type and one kind within it, so there is one place to look for it; style is a filter over all of them.
//   Names of the floorplan maker's objects stand as they are (floorplanItems.js), those of the small decor after a dot (room/decor/pieces.js).
//   What other rooms lend is sorted by its name (LENT). lost() at the end tells what has no place yet.
const T = (key, label, icon, team, subs) => ({ key, label, icon, team, subs: subs.map(([k, l, ids]) => ({ key: k, label: l, ids: ids.split(/\s+/).filter(Boolean) })) });
const FURNISH = 'Furniture', DECOR = 'Decor', MORE = 'Everything else';
export const TYPES = [
  T('seats', 'Seats', 'Sofa', FURNISH, [
    ['chairs', 'Chairs', 'chair wing_chair egg_chair elf_chair anemone_chair command_chair flightseat coachseat .armchair .highchair'],
    ['sofas', 'Sofas', 'sofa sofa_leather chaise hover_sofa shell_sofa .divan'],
    ['benches', 'Benches', 'bench settle pew garden_bench driftwood_bench oyster_bench .bench .ironbench'],
    ['stools', 'Stools and cushions', 'stool bar_stool camp_seats sponge_stool .stool .pouf .leatherpouf .cushions .milkstool'],
    ['thrones', 'Thrones', 'throne dragon_throne shell_throne sea_king_throne'],
  ]),
  T('tables', 'Tables and desks', 'Table2', FURNISH, [
    ['tables', 'Tables', 'table table_round coffee_table round_council feast_table elf_table toadstool_table float_table coral_table sea_banquet fortune_table book_table maptable galaxy_table captain_table .sidetable .table .roundtable .traytable'],
    ['desks', 'Desks', 'desk bureau scribe_desk holo_desk shell_desk dressing_table mermaid_dresser'],
    ['work', 'Workbenches', 'alchemy_table lab_bench shipwright_bench seed_bench dairy_bench .cogbench .worktable'],
    ['counters', 'Counters and bars', 'counter bar shop_counter potion_counter moss_counter cake_counter neon_bar'],
    ['stands', 'Pedestals and altars', 'altar tide_altar .pedestal'],
  ]),
  T('beds', 'Beds', 'BedDouble', FURNISH, [
    ['beds', 'Beds', 'bed bed_double four_poster elf_bed hover_bed clam_bed jelly_bed .canopybed'],
    ['small', 'Bunks, hammocks and cradles', 'bunk hammock net_hammock cradle shell_cradle bedrolls capsule_bunks sleeppod cryo_tube'],
  ]),
  T('storage', 'Storage', 'Archive', FURNISH, [
    ['shelves', 'Bookcases and shelves', 'bookshelf library_wall shelves shop_shelves spell_books potion_wall potion_corner bakery_shelves neon_shelf coral_shelves boat_shelf .shelfunit .wallshelf .farmalmanacs .scilore'],
    ['cupboards', 'Cupboards and drawers', 'wardrobe shell_wardrobe larder map_chest potion_cabinet apothecary glass_case suit_locker .dresser .farmseeds'],
    ['chests', 'Chests and trunks', 'chest sea_chest_big wreck_chest luggage .chest'],
    ['barrels', 'Barrels, crates and sacks', 'barrel crate sack cargo wreck_cargo crate_stack barrel_cradle ale_rack goods_barrels cargo_pods cargo_net grain_bin grain_sacks apple_crates toxic_drums fish_barrels .crate .barrel .basket .bucket .tapbarrel .grainsacks .supplycrate .shopbasket'],
    ['racks', 'Racks and rails', 'broom_rack herb_rack robe_rail clothes_rail towel_rail oar_rack .scrollrack .teatowels'],
  ]),
  T('lights', 'Lights and fires', 'Lamp', FURNISH, [
    ['lamps', 'Lamps and lanterns', 'lamp jelly_lamp nautilus_lamp wreck_lantern .lantern .floorlamp .tablelamp .globelamp .floorlantern .bellflower .filigreelamp .stormlantern .levlamp .plasmaglobe .bubblelamp .arcfloorlamp .jellylamp .pearllamp .tidelantern .fireflies'],
    ['candles', 'Candles', '.candle .candles .candelabra .crystalcandles'],
    ['hanging', 'Hanging from the ceiling', '.hanglantern .droplamp .lampcluster .stringlamps .wheelchandelier .antlerchandelier .floatcandles .bottlelights .bottlelight .orbchandelier .crystalstrands .haloring .tubelights .lightcables .sealamp .jellyshoal .coralchandelier'],
    ['wall', 'Wall lights and neon', 'torch .torch .glowring .twinsconce .shellsconce .neonsign .neonbare .neonplanet .neonheart .neonbolt .neoncat .neonarrow .neonnoodles .neoneye .lightbars .hexlights'],
    ['fires', 'Fires and fireplaces', 'fireplace campfire brazier great_hearth holo_hearth burner .brazier'],
    ['posts', 'Outdoor lights', 'lightpost street_light stone_lantern harbour_lamp charge_post landing_light light_column'],
    ['glow', 'Glowing things', 'tide_crystal .crystals .orb .floortubes'],
  ]),
  T('bath', 'Bathroom', 'Bath', FURNISH, [
    ['baths', 'Baths and showers', 'bathtub bath_canopy shell_bath shower sonic_shower'],
    ['toilets', 'Toilets', 'garderobe outhouse privy_row close_stool toilet toilet_high toilet_sci .chamberpot'],
    ['basins', 'Basins', 'wash_stand basin_stand font .lavabo'],
    ['bits', 'Soap, towels and small things', '.looroll .loorolls .loobrush .rubberduck .soapdish .towelring .bathmat .mopbucket'],
  ]),
  T('ornaments', 'Ornaments', 'Frame', DECOR, [
    ['statues', 'Statues and figures', 'statue gargoyle angel_statue sea_king_statue mermaid_statue wreck_figurehead dolphin_statue seahorse_statue .bust .statue .genie .dragon .dragonegg .hatchling .robot .figurehead .seahorsefigure .dolphinfigure .farmscarecrow'],
    ['vases', 'Vases, jars and glass', 'amphora_stand amphora_heap .vase .cloche .claypots .crocks .brasspot .amphora .decglobe .decsquare .dectall .bottleship .glassfloats .perfumes'],
    ['clocks', 'Clocks', 'long_clock .hourglass .mantelclock .wallclock .digiclock .shipclock .farmclock .sciclock'],
    ['globes', 'Globes and instruments', 'great_globe .globe .orrery .telescope .armillary .bigcompass .spyglass .sextant .tidechart .planetmobile .farmfields .farmvane .scimap .scigate'],
    ['models', 'Models and holograms', 'holo_city dolls_house .hologram .shipmodel .starshipmodel .rocketmodel .satellitemodel .atlantismodel .holoplanet .holodna .holoperson .holokoi .holowords .scimind .scispecimen'],
    ['treasure', 'Treasure and jewels', 'dragon_hoard .treasure .cointree .crowncushion .goblet .skull .cutgem .gems .amulet .coinpurse .jewelbust .ringtray .gifts .datacrystals .powercube .opencase .pearldish .seacrown .nautiluscup .goldeneggs .farmchurn .scivault'],
    ['shells', 'Shells, stones and curios', 'crystal_table crystal_basket giant_clam bones dragon_skull dino_skeleton fossil_slab .crystalcluster .runestones .conch .shellpile .bottlenote .coralred .seafan .reefrock .urchins .seaorb .tidetablet .tideshards .moonrock .alienegg .shellchimes .bubblestrings .combandmirror .magiclamp'],
  ]),
  T('wall', 'On the walls', 'Image', DECOR, [
    ['words', 'Signs and notes', '.label .note .sign .countersign .pricetag .asign .shopsign .opensign .wallscreen .farmboard .sciboard'],
    ['banners', 'Banners and tapestries', 'banner .banner .kilimhanging .swag .stagtapestry .heraldbanner'],
    ['mirrors', 'Mirrors', '.mirror .wallmirror .smartmirror .shellmirror'],
    ['trophies', 'Shields, trophies and masks', '.shield .swords .mask .antlers .dragonhead .fishplaque .wallstrident .horseshoe .oxyoke .farmhands .scicrew'],
    ['hangings', 'Wreaths and things to hang', '.wreath .compass .rosewindow .fairydoor .walltools .wallhelm .wallanchor .walloars .wallnet .starfishwall .shellgarland .dolphinmosaic .scythewall .crossedtools .strawhat .cowbell .harvestwreath'],
    ['screens', 'Screens and panels', 'media_wall pipe_wall .controlpanel .wallpipes .airvent .securitycam'],
  ]),
  T('rugs', 'Rugs, curtains and screens', 'Layers', DECOR, [
    ['rugs', 'Rugs and floor designs', 'rug spell_circle .carpetride .roundrug .rug .pelt .glowrug .landingmark .tidemosaic .scalerug .shellpath'],
    ['screens', 'Curtains and folding screens', 'folding_screen kelp_screen bubble_wall .carvedscreen .beadcurtain .kelphanging'],
  ]),
  T('books', 'Books and papers', 'BookOpen', DECOR, [
    ['books', 'Books', '.docbook .docopen .farmledger .books .openbook .spelltome .jewelbook .mossbook .tomes'],
    ['papers', 'Scrolls, papers and easels', '.docscroll .docpage .spellscroll .easel .farmpainting .scipicture .farmpapers .scipapers .glasstablet .datapads'],
    ['stands', 'Lecterns', 'spell_lectern .doclectern .farmslate .scivoice .scilog'],
  ]),
  T('food', 'Kitchen and food', 'UtensilsCrossed', DECOR, [
    ['cook', 'Ovens and cooking fires', 'oven smart_kitchen food_maker vent_stove .range .breadoven .firecauldron .spit .hangcauldron .kettlehook'],
    ['tools', 'Pots, pans and tools', '.potrack .panrail .spiceshelf .platerack .bellows .breadpeels .butterchurn .mortar .choppingblock .doughboard .quern .knifeblock .scales .utensils .copperpots .kettle .storagejars'],
    ['meals', 'Meals', '.feast .pie .trencher .hogroast .boarshead .drumsticks .salmon .lobster .sausagedish .dragonsteak .pasties .peacockpie .stewpot .pumpkinsoup .mushroomdish .onionsoup .lobsterdish .oysters .mealtray .cupnoodles .leafbread'],
    ['sweets', 'Cakes and sweet things', '.honeycakes .honeypot .gingercastle .jamtarts .berrybowl .castlecake .toffeeapples .chocfountain .macarons .fairycakes .glowjelly .sweetjar .pretzels'],
    ['stores', 'Bread, fruit and stores', 'fruit_press .herbrack .garlic .hams .vegcrate .eggs .bread .cheese .fruitbowl .cheeseboard .fruitplatter .moonfruit .seagrapes .applebasket .rootbasket .cornbunch .pepperstring .corncrate .fishcrate .pumpkinpile'],
    ['drinks', 'Drinks and tea', '.teaset .tankards .meadhorn .winejug .spicedale .skullpunch .pouringpot .dewdrinks .glowcans .milkpail .milkchurn'],
  ]),
  T('magic', 'Potions and magic', 'Sparkles', DECOR, [
    ['potions', 'Potions and bottles', '.potions .flasks .decheart .decskull .decanters .vialbox .potionlot .potioncrate .stormjar .potionshelf .herbjars .oddjars .herbbowls'],
    ['tools', 'Cauldrons, wands and tools', 'cauldron cauldron_display wand_wall .crystalball .tarot .minicauldron .crystalmortar .spoons .brassscales .wandcushion .wandbox .pointedhat .dryingherbs'],
    ['wonders', 'Portals and wonders', 'portal_ring teleporter moon_basin rune_stone sword_stone tide_engine fairy_house'],
  ]),
  T('plants', 'Plants and garden', 'Trees', DECOR, [
    ['pots', 'In pots and vases', 'plant planter .palm .fern .tree .cactus .flowers .monstera .tubpalm .orchids .snakeplant .bonsai .succulents .lavenderpot .topiary .dreambowl .peacock .mandrake .mandrakepots .alienplant .growpod .seedtray .moonwheatvase .wheatsheaf .whisperflower .glowflowers .glowshrooms'],
    ['hanging', 'Hanging and climbing', '.hangplant .wisteria .ivywall .hangbasket .pearls .mossball'],
    ['flowers', 'Flowers and beds', 'flower_bed flowers rose_bush t_flowers t_lavender t_sunflower t_lilies t_tulips t_bluebells t_foxgloves t_poppies t_heather t_hydrangea t_wildflowers t_bellwisp t_birdofparadise .flowerbed'],
    ['trees', 'Trees', 'tree pine fruit_tree willow palm tree_pod t_oak t_maple t_birch t_willow t_poplar t_olive t_blossom t_pine t_fir t_snowfir t_cypress t_redwood t_palm t_acacia t_baobab t_bamboo t_mangrove t_beech t_larch t_juniper t_jacaranda t_joshua t_banana t_dead t_crystal t_magnolia t_ginkgo t_wisteria t_jmaple t_cedar t_monkeypuzzle t_treefern t_dragonblood t_rainbowgum t_ribbonwood t_duskwood t_marblewood t_limewood t_cloudtree t_coralsprig t_appletree t_orangetree t_lemontree t_cherrytree fruit_pod'],
    ['bushes', 'Bushes, grass and mushrooms', 'bush hedge topiary mushrooms giant_mushrooms t_bush t_hedge t_fern t_reeds t_grass t_cactus t_mushroom t_agave t_pricklypear t_toadstools t_ivymound t_dreamgrass t_featherplume t_mistmoss t_nightfern'],
    ['crops', 'Vegetables and crops', 'veg_patch tilled_bed tilled_sown compost cold_frame grow_tower grow_rack t_wheat t_barley t_maize t_rice t_grapevine t_hops t_cotton t_cabbages t_pumpkins t_tomatoes t_carrots t_strawberries t_potatoes t_clover t_beans t_tea t_sugarcane t_flax t_sprouts t_mandrakes t_moonwheat t_beanstalk t_haystack t_sheaves t_scarecrow'],
    ['water', 'Ponds and fountains', 'well pool fountain birdbath lily_pond shell_fountain tide_pool .fountain'],
    ['paths', 'Paths, arbours and greenhouses', 'stepping_stones gravel_path arbor mini_glasshouse'],
    ['sea', 'Under the sea', 'coral_garden coral_tree kelp_tall table_coral barrel_sponge rose_coral sea_whips anemone_big sea_pens tube_worms sea_grapes ribbon_weed sea_lettuce red_weed'],
  ]),
  T('animals', 'Animals and creatures', 'PawPrint', DECOR, [
    ['pets', 'Small animals', 'falcon familiar_cages .cat .toad .seagull .gullflying .crabby .fishbowl .nesthen .chicks'],
    ['farm', 'Farm animals', 'cow horse sheep pig goat hens cockerel geese'],
    ['homes', 'Coops, stalls and hives', 'beehive chicken_coop hive_row pig_sty horse_stall manger pump_trough'],
    ['fantasy', 'Fantasy creatures', 'unicorn dragon_nest specimen_tank'],
    ['sea', 'Sea creatures', 'fish_column octopus_friend turtle_friend whale_ribs seahorse_mount .clownanemone .reeffish .seaturtle .mantaray'],
    ['robots', 'Robots', 'robot_helper farm_robot .robothand .robothead .robotdog .butlerbot .hoverdrone'],
  ]),
  T('play', 'Music and games', 'Music', MORE, [
    ['music', 'Music', 'grand_piano pipe_organ cello_stand war_drums great_gong lute_rack shell_harp coral_organ ships_bell .harp .synth .orbspeaker .shopbell'],
    ['games', 'Games and sport', 'chess_table billiards card_table arcade_game rocking_horse seahorse_rocker archery_target training_dummy gravity_bench .vrset'],
  ]),
  T('arms', 'Weapons and armour', 'Swords', MORE, [
    ['arms', 'Weapons', 'weapon_rack arms_display blaster_rack .raygun .energyblade'],
    ['armour', 'Armour and suits', 'armor_stand diving_suit exo_suit .armour .jetpack .gravboots .spacehelmet .ledhelmet'],
    ['siege', 'Cannons and siege', 'cannon wreck_cannon catapult ballista trebuchet battering_ram sharp_stakes sentry_turret'],
    ['dungeon', 'Dungeon', 'cage chains stocks'],
  ]),
  T('town', 'Shops and town', 'Store', MORE, [
    ['shop', 'Shop goods and stalls', 'market_stall produce_stand flower_stand cloth_bolts mannequin fish_stall noodle_stall vend_machine basket_stall news_stand .till .parcels .clothpile .deskbell'],
    ['cafe', 'Cafés and food shops', 'coffee_counter coffee_roaster bean_wall cafe_set cafe_booth ice_cream_cart sweet_shelves cheese_shelves butcher_counter butcher_block meat_rail .espressomaker .coffeegrinder .coffeesacks .cupsaucer .mokapot .cakestand .pastryplate .menuboard .conestand .hungham .sausagestring .cleaverboard'],
    ['bar', 'Bars and breweries', 'tap_bar back_bar high_table wine_rack pot_still brew_vat jukebox .dartboard .cocktails .spiritrow .beertaps .hungglasses .icebucket'],
    ['jewels', 'Jewellers and clockmakers', 'jewel_case jewel_tower jeweller_bench gem_wheel clock_wall .ringbox .gemtray .tiara .crownjewel .watchstand'],
    ['bank', 'Banks and money', 'teller_counter vault_door deposit_boxes safe gold_stack coin_table rope_posts banker_desk .goldbars .coinstacks .moneybags .banklamp .abacus .banknotes'],
    ['clothes', 'Barbers, tailors and shoemakers', 'barber_chair barber_station sewing_machine fitting_mirror hat_display shoe_shelves cobbler_bench carpet_rolls .barberpole .shavingset .threadbox .clothmeasure .shoepair .bootpair .tophat .ribbonhat .hatboxes'],
    ['trades', 'Workshops and laundries', 'potters_wheel kiln pot_shelves glass_shelves carpenter_bench lumber_rack candle_rack printing_press type_case wheel_stand saddle_rack toy_shelves camera_stand mangle clothes_line dye_vats .potterypots .teddybear .toytrain .toysoldiers'],
    ['post', 'Post, inn and offices', 'letter_rack pillar_box mail_cart inn_desk filing_cabinet telephone_box .letters .mailbag .stamps .keyrack'],
    ['school', 'School and doctor', 'school_desk blackboard counting_frame exam_couch medicine_cabinet skeleton_stand wheeled_chair .handbell .slate .modelskull .doctorbag .remedies'],
    ['law', 'Court, votes and cells', 'judge_bench ballot_box cell_bars .gavel .wantedposter'],
    ['street', 'Streets and squares', 'notice_board signpost town_clock bell_frame village_pump litter_bin fire_pump puppet_booth maypole'],
  ]),
  T('work', 'Work and machines', 'Hammer', MORE, [
    ['craft', 'Crafts and forge', 'anvil forge loom spinning_wheel millstones net_rack'],
    ['farm', 'Farm and garden tools', 'hay hay_bales plough barrow tool_rack .wateringcan .trowels .farmcan .seedbox .smallbale .beesmoker .grainscoop .hayfork .weathervane'],
    ['fishing', 'Fishing and ropes', 'rope rope_coils lobster_pots .ropecoil .tackle .fishingrod .wetboots .lifebuoy'],
    ['machines', 'Machines and controls', 'console reactor boiler drivewheel locobox periscope ai_core server_racks quantum_computer plasma_core energy_cells med_scanner robot_arm maker_machine drone_rack fuel_tanks signal_dish console_post .energycan'],
  ]),
  T('building', 'Stairs, columns and rocks', 'Castle', MORE, [
    ['stairs', 'Stairs and ladders', 'stairs stairs_spiral stairs_winding stairs_tower stairs_curved stairs_stone stairs_corner stairs_turn stairs_grand stairs_split stairs_ship stairs_glow stairs_glowturn stairs_glowcurve stairs_helix stairs_glass stairs_grate stairs_moving stairs_log ladder_rope ladder trapdoor ramp lift grav_lift'],
    ['stages', 'Stages', 'stage stage_round stage_half'],
    ['columns', 'Columns', 'pillar pillar_square drowned_column fallen_column col_doric col_ionic col_corinth col_papyrus col_persian col_minoan col_dougong col_india col_moorish col_stave col_gothic col_twist col_veranda col_maya col_deco'],
    ['arches', 'Arches and gateways', 'moon_arch bulkhead_arch triumph_arch torii paifang trilithon drowned_arch reef_arch'],
    ['monuments', 'Monuments and graves', 'obelisk stupa chhatri stele step_pyramid standing_stone dolmen coffin sarcophagus headstones celtic_cross mausoleum open_grave'],
    ['tents', 'Tents and small houses', 'yurt tipi roundhouse fale longhut war_tent ridge_tent lighthouse'],
    ['rocks', 'Rocks and caves', 'boulder stalagmite stalagmites rock_column rock_columns stalactite stalactites rock_curtain rubble crystal_giant reef_spire reef_ledge boulder_heap basalt_columns deep_vent'],
  ]),
  T('travel', 'Boats and vehicles', 'Anchor', MORE, [
    ['boats', 'Boats', 'rowboat canoe coracle log_raft gondola_boat swan_boat sail_dinghy fishing_boat longship_moored merchant_cog galleon_moored steam_tug boat_upturned'],
    ['wrecks', 'Shipwrecks', 'wreck_bow wreck_stern wreck_ribs wreck_mast wreck_boat diving_bell'],
    ['vehicles', 'Carts and vehicles', 'hay_wagon hover_bike flying_car hover_skiff escape_pod shell_chariot coalheap grabpole'],
    ['harbour', 'Ship and harbour parts', 'mast helm capstan funnel ship_wheel bollard mooring_post harbour_crane anchor_big wreck_anchor wreck_wheel lifebuoy_post gangplank harbour_sign prow_dragon sea_buoy'],
  ]),
];

// ── what other rooms lend, by its name: the first that fits ──
const LENT = [
  // (the way into space, the book of languages and the picture stand, as each kind of room has them: see room/universeArt.js)
  [/^(great astrolabe|star stone with an eye|spyglass on the rail|star-finder with a crescent|telescope in a creeper|golden rings of the sky|nautilus spyglass|hollow-branch spyglass|geared telescope|lens of ice|scrying bowl of stars|basin of the heavens|caravan astrolabe|rose window of the heavens|dewdrop full of stars|crystal eye in a claw|observation-car telescope|honeycomb lens)$/i, 'ornaments/globes'], [/^(scribe’s lectern of tongues|stone of signs|signal book on a barrel|folding stand of many tongues|lectern of pressed flowers|lectern of golden leaves|clam of many tongues|lectern grown from a stump|translating machine|tablet of ice|lectern of ciphers|tablet of the tongues|merchant’s book of tongues|choir book of tongues|toadstool lectern|slab of dragon runes|traveller’s phrasebook|wax tablet of tongues)$/i, 'books/stands'], [/^(tapestry on a frame|painted hide on poles|picture on crossed oars|mirror of pictures|trellis for pictures|picture among golden boughs|coral easel|easel of twigs|winding easel|picture in frost|picture in copper coils|fresco between columns|tiled arch of pictures|altarpiece|picture in spider silk|stolen painting on gold|travel poster on luggage|picture in the comb)$/i, 'books/papers'],
  [/genie of|great trunk/i, 'ornaments/statues'], [/clockwork librarian/i, 'ornaments/statues'], [/lectern/i, 'books/stands'], [/giant toadstool/i, 'plants/bushes'], [/marble bench/i, 'seats/benches'], [/glowing globe/i, 'lights/lamps'], [/bookcase|shelves|documents rack/i, 'storage/shelves'], [/cabinet|drawers/i, 'storage/cupboards'], [/scales and coins|offering bowl|jar of coins|cup of coins|hollow of coins|reliquary|lead turned|golden coins|clam of pearls|heap of treasure|crown and cups/i, 'ornaments/treasure'], [/chest|trunk\b(?!.*owl)|strongbox|suitcase|briefcase|cash box/i, 'storage/chests'], [/barrel|keg|crate|baskets(?! of)|luggage rack/i, 'storage/barrels'], [/coat, /i, 'storage/racks'],
  [/throne/i, 'seats/thrones'], [/bed steps/i, 'building/stairs'], [/velvet seats|sofa/i, 'seats/sofas'], [/stool|pouf|cushions$|six-sided cushion|stump seat|toadstool seat/i, 'seats/stools'], [/marble bench|bench by|settee|window seat|stalls|garden bench|buttoned bench|curved bench|cushioned bench|log seat|^bench$|bench with books|divan/i, 'seats/benches'], [/chair|pilot seat/i, 'seats/chairs'],
  [/watchmaker|potting bench|long worktable|still on a bench|bench of/i, 'tables/work'], [/writing slope/i, 'tables/desks'], [/^desk$|laptop/i, 'tables/desks'], [/table$|log table/i, 'tables/tables'], [/hammock/i, 'beds/small'], [/flower bed/i, 'plants/flowers'], [/daybed|raised bed/i, 'beds/beds'], [/wooden tub/i, 'bath/baths'],
  [/board|poster|name in a frame|name plate|carved plank|hide on a frame|hanging of letters/i, 'wall/words'], [/banner|botanical hanging|silk hanging|woven hanging|wall rug|silk swag|swagged pelmet|kin hide|creatures of the deep/i, 'wall/banners'], [/badges|shields|plaques/i, 'wall/trophies'], [/mirror/i, 'wall/mirrors'], [/print|painting|painted rock|sea chart|hanging ropes|cogs on the wall|golden scrollwork|ship in a storm/i, 'wall/hangings'],
  [/clock|chronometer|sandglass|year stone|sun and moon dial/i, 'ornaments/clocks'], [/globe(?! .*lamp)|^world|telescope|spyglass/i, 'ornaments/globes'],
  [/chandelier|ceiling l|string of|lanterns on a line|cluster of lanterns|lantern on a cord|hanging lantern|pierced lantern|wheel of|honey lamp/i, 'lights/hanging'], [/wall candles|wall lantern|alcove lantern/i, 'lights/wall'], [/clay oven|hearth|furnace|brazier|fire bowl|oracle’s flame/i, 'lights/fires'], [/candle(?!lit)|candelabra/i, 'lights/candles'], [/lamp$|lamp on|lamp in|lantern|glowing globe|fireflies|little sun|librarian’s light|bell and signal lamp/i, 'lights/lamps'], [/glowing ice|threads of light|orb of honey/i, 'lights/glow'],
  [/rug|carpet|kilim|mat$|runner|white fur|bearskin|inlaid stone|set in the floor|circle of signs/i, 'rugs/rugs'], [/curtain|veil|awning/i, 'rugs/screens'],
  [/open book|book on|book of|tome|journal|log$|ledger/i, 'books/books'], [/scroll|papers|ink and quill|charts|easel/i, 'books/papers'],
  [/potion|flasks/i, 'magic/potions'], [/crystal ball|cauldron|skull/i, 'magic/tools'], [/goblet|decanter|bottles|^cup$|tea for/i, 'food/drinks'], [/grinding stone/i, 'food/tools'],
  [/tree|palm|gilded shell canopy|bank of grass/i, 'plants/trees'], [/creeper|hanging fern|hanging wisteria|wisteria/i, 'plants/hanging'], [/herbs/i, 'food/stores'], [/pool|fountain/i, 'plants/water'], [/toadstool|mushroom|fern/i, 'plants/bushes'], [/coral/i, 'plants/sea'], [/plant|flower|orchid|feathers/i, 'plants/pots'],
  [/spears|cutlass/i, 'arms/arms'], [/helmet/i, 'arms/armour'], [/watering can/i, 'work/farm'], [/bell/i, 'play/music'], [/ship’s wheel/i, 'travel/harbour'],
  [/stairs|steps/i, 'building/stairs'], [/landing/i, 'building/stages'], [/moon gate/i, 'building/arches'], [/canopy/i, 'building/tents'], [/poles|great stone/i, 'building/monuments'],
  [/statue|genie|angel|clockwork librarian|snowflake|sculpture|dragon|owl/i, 'ornaments/statues'], [/jar|pot$/i, 'ornaments/vases'], [/crystal|float|cloche|glass bell/i, 'ornaments/shells'],
];

// ── styles ──
export const STYLES = [['home', 'Everyday home'], ['medieval', 'Castle and medieval'], ['magic', 'Magic and fairy tales'], ['farm', 'Farm and country'], ['garden', 'Garden and woodland'], ['ancient', 'Caves and prehistoric'], ['temple', 'Old temples and monuments'], ['east', 'Desert and genie'], ['sea', 'Ships and harbour'], ['undersea', 'Mermaids and Atlantis'], ['steam', 'Clockwork, steam and trains'], ['scifi', 'Future and space']];
const GROUP_STYLE = {
  Furniture: 'home', 'Kitchen & hearth': 'home medieval', 'Tavern & storage': 'medieval home farm', 'Temple & hall': 'medieval temple', 'Castle & dungeon': 'medieval', Ship: 'sea', Spaceship: 'scifi', Vehicles: 'steam', 'Nature & cave': 'ancient garden', 'Garden & landscape': 'garden', 'Stairs & levels': 'home', 'Columns of the world': 'temple', 'Monuments of the world': 'temple', 'Dwellings of the world': 'temple ancient', 'Trees & bushes': 'garden', 'Crops & orchards': 'farm', 'Spell & potion shop': 'magic', 'Shops & market': 'home medieval', 'Future home & city': 'scifi', 'Laboratory & machines': 'scifi', 'Castle & manor': 'medieval', 'Elves, dragons & fairies': 'magic', 'Toilets & washing': 'home', 'Farm & harvest': 'farm', 'Farm animals': 'farm', 'Boats & ships': 'sea', Harbour: 'sea', 'Living room & library': 'home', 'Music & games': 'home', 'Camp, training & siege': 'medieval', 'Graveyard & museum': 'medieval', 'Mermaids & Atlantis': 'undersea', Shipwrecks: 'sea undersea', 'Sea bed': 'undersea',
  'Café, bar & food shops': 'home medieval', 'Jeweller & bank': 'home medieval', 'Trades & workshops': 'home medieval', 'Town & public rooms': 'home medieval', '.town': 'home medieval',
  '.docs': 'home', '.tools': 'home', '.plants': 'garden home', '.lights': 'home', '.seats': 'home', '.storage': 'home medieval', '.kitchen': 'medieval home farm', '.feast': 'medieval', '.farm': 'farm', '.sea': 'sea', '.mermaid': 'undersea', '.wash': 'home', '.spells': 'magic', '.shop': 'home', '.scifi': 'scifi', '.farmtools': 'farm', '.scitools': 'scifi', '.ornaments': 'home', '.wall': 'home medieval', '.rugs': 'home', '.figures': 'home',
};
// those that go with something else than, or (+) something besides, what the rest of their group does
const OTHER = {
  medieval: '+chair +desk +wardrobe +bookshelf +rug +wing_chair +.wallmirror +.roundrug +.rug +chest +barrel +bench +table +stool +long_clock +pipe_organ +lute_rack +war_drums +stairs_spiral stairs_winding stairs_tower stairs_stone stairs_grand stairs_split ladder trapdoor garderobe privy_row close_stool bath_canopy wash_stand +lamp col_gothic +t_oak +.docscroll +.doclectern +.chest +.candle +.candles .candelabra .brazier .torch .wheelchandelier .antlerchandelier +.twinsconce +.lantern .highchair +.bench +.table +.pedestal +.skull .goblet .treasure .crowncushion +.harp .stagtapestry .heraldbanner .dragonhead .shield .swords .pelt .armour +.statue +.bust +.hourglass +.bigcompass',
  magic: 'cauldron +mushrooms unicorn sword_stone t_mushroom t_crystal t_toadstools t_ribbonwood t_duskwood t_marblewood t_limewood t_cloudtree t_coralsprig t_bellwisp t_dreamgrass t_featherplume t_mistmoss t_nightfern t_mandrakes t_moonwheat t_beanstalk +portal_ring .glowflowers .glowshrooms .dreambowl .crystals .orb .bellflower .floatcandles +.candles .crystalball .potions .cloche .flasks .cointree .whisperflower .fairydoor .dragonegg .dragon .hatchling +.genie .mandrakepots .moonwheatvase .dragonsteak .leafbread .fairycakes .glowjelly .moonfruit .goldeneggs .pouringpot .dewdrinks +.skullpunch +.minicauldron',
  farm: '+oven +well +outhouse +ladder +t_appletree +garden_bench +veg_patch +beehive +.wateringcan +.bench +.quern',
  garden: '+plant +bench +stairs_stone +bubble_wall +t_appletree +t_orangetree +t_lemontree +t_cherrytree +cold_frame +mini_glasshouse +seed_bench .ironbench .wateringcan .fountain +.lavenderpot +.wreath +.seedtray +.trowels',
  ancient: '+campfire stairs_log standing_stone trilithon dolmen bones +dino_skeleton +fossil_slab +camp_seats +.pelt +.mask +.antlers',
  temple: '+obelisk +statue +fountain +t_olive +t_cypress +.bust +.statue +.pedestal +.vase +.amphora +amphora_stand +drowned_column +fallen_column',
  east: '+chhatri +col_moorish +t_palm +rug .globelamp .droplamp .lampcluster .floorlantern .stringlamps .leatherpouf .cushions .divan .canopybed .traytable .carvedscreen .teaset .magiclamp .beadcurtain .kilimhanging .genie .carpetride +.peacock +.roundrug +.rug',
  sea: 'hammock +desk +bench +bookshelf +barrel +crate +great_globe +map_chest +stairs_ship +ladder_rope +cannon +.telescope +.globe +.chest +.barrel +.compass +.crate',
  undersea: '+diving_suit +fish_column +.coralred +.conch',
  steam: '+coffee_roaster +coffee_counter +pot_still +brew_vat +printing_press +sewing_machine +telephone_box +fire_pump +town_clock +vault_door +.espressomaker +.toytrain +.watchstand boiler funnel +steam_tug +street_light .cogbench .walltools .mantelclock +.orrery +.armillary +.wallclock +.mechanical +long_clock',
  scifi: 'stairs_glow stairs_glowturn stairs_glowcurve stairs_helix stairs_glass stairs_grate stairs_moving toilet_sci .hologram .robot .glowring',
  home: '+t_flowers +grand_piano +potion_cabinet +.scrollrack',
};
const FROM_STYLE = { office: 'home', tower: 'medieval', ancient: 'ancient', sea: 'sea', genie: 'east', garden: 'garden steam', eden: 'garden scifi', ship: 'scifi', reef: 'undersea sea', treehouse: 'garden magic', clockwork: 'steam', ice: 'magic', alchemy: 'magic medieval', temple: 'temple', desert: 'east', cathedral: 'medieval temple', mushroom: 'magic garden', hoard: 'magic medieval', train: 'steam', hive: 'magic garden' };

const placed = new Map(); for (const t of TYPES) for (const s of t.subs) for (const id of s.ids) if (!placed.has(id)) placed.set(id, `${t.key}/${s.key}`);
const others = new Map(); for (const [style, l] of Object.entries(OTHER)) for (const w of l.split(/\s+/)) { const add = w[0] === '+', id = add ? w.slice(1) : w; if (!others.has(id)) others.set(id, { add: [], own: [] }); others.get(id)[add ? 'add' : 'own'].push(style); }
const styled = (id, group) => { const o = others.get(id), usual = (GROUP_STYLE[group] || 'home').split(' '); return o ? [...new Set([...(o.own.length ? o.own : usual), ...o.add])] : usual; };
const lentTo = (name) => { const bare = name.replace(/ on a (toadstool|comb stand)$/i, ''); return LENT.find(([re]) => re.test(bare))?.[1]; }; // (what it stands on is not what it is)
const lostOnes = [], put = (at, name) => { if (!at) lostOnes.push(name); const [type, part] = (at || 'ornaments/shells').split('/'); return { type, part }; };
// → { type, part, styles } of an object of the floorplan maker, a piece of small decor, and something another room lends
export const kindOfObject = (id, group) => ({ ...put(placed.get(id), id), styles: styled(id, group) });
export const kindOfPiece = (k, group) => ({ ...put(placed.get(`.${k}`), `.${k}`), styles: styled(`.${k}`, `.${group}`) });
export const kindOfLent = (from, name) => ({ ...put(lentTo(name), `${from} ${name}`), styles: (FROM_STYLE[from.split('/')[0]] || 'home').split(' ') });
export const lost = () => [...new Set(lostOnes)]; // what nobody has given a place yet (it shows among the ornaments)

// Things set out by type: → [{ key, label, icon, team, parts: [[its kind, things, the key of the kind]…] }], without the empty ones.
//   things: { id, label, words, type, part, styles } — they can be searched for by their type, kind and styles too
const STYLE_WORDS = Object.fromEntries(STYLES);
export const byType = (things) => {
  const m = new Map(); for (const x of things) { const k = `${x.type}/${x.part}`; if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
  return TYPES.map((t) => ({ key: t.key, label: t.label, icon: t.icon, team: t.team, parts: t.subs.map((s) => [s.label, (m.get(`${t.key}/${s.key}`) || []).map((x) => ({ ...x, words: `${x.words || ''} ${t.label} ${s.label} ${x.styles.map((k) => STYLE_WORDS[k]).join(' ')}` })), s.key]).filter((p) => p[1].length) })).filter((t) => t.parts.length);
};
