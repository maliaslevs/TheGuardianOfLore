// What a species card says of each of the sea creatures when a planet is given them (see creatures.js for the creatures themselves).
//   id|what it eats|how dangerous|food|a few words|how it has its young: L alive, S spawn, nothing: eggs
//   eats: H plants, C meat, O both, P fish, F what drifts by, S what others leave, several together · dangerous: 0 harmless – 4 deadly · food: 1 eaten, 0 not, 2 only when prepared with care
const LIST = `001|O|0|0|Lives among the stinging arms of a sea anemone, which spares it, and hardly ever swims far from home.
002|O|0|0|A dark form of the clownfish. The largest of each little group is the female, and leads it.
003|O|1|0|Bold for its size: it will charge a diver many times larger to guard its anemone.
004|O|0|0|A pale stripe runs along its back from nose to tail. Shyer than other clownfish, and rarely out of reach of its anemone.
005|O|0|0|Bright blue and quarrelsome. Each keeps a small patch of reef and chases all others from it.
006|O|0|0|Hovers in clouds just over branching coral and vanishes between the branches when a shadow passes.
007|O|0|0|Black with white spots when young; the spots fade as it ages. Shelters in coral and in sea urchins.
008|C|1|0|A male tends a nest of red weed, clears it of everything else, and guards the eggs fiercely.
009|O|0|0|Barred like a soldier's sleeve. Gathers in crowds wherever there is something to eat.
010|F|0|0|Hangs in shimmering green clouds above the coral, picking specks from the current.
011|F|1|0|Carries a blade as sharp as a scalpel at the root of its tail. Lies flat among coral when frightened.
012|H|0|0|Grazes the reef all day long and keeps the coral free of weed. Turns paler as it sleeps.
013|H|1|0|Deep purple with a bright yellow tail. Grazes on weed, and flicks its tail blade at rivals.
014|H|1|0|Grazes over shallow reefs, sometimes in great feeding crowds that overwhelm those who guard their own patch.
015|H|1|0|A drop-shaped orange mark warns of the blade beside its tail. Loves strong surf.
016|H|1|0|Raises its fins like sails to seem twice as large.
017|C|2|0|Cracks crabs and urchins with its strong teeth. Locks itself into a crevice by raising a spine on its back.
018|O|1|0|Looks as if someone had painted it. Blows jets of water to turn sea urchins over.
019|C|0|0|Covered in slime that tastes foul instead of scales. Comes out of the rubble at dusk to court.
020|F|0|0|Half violet, half gold. Often swims upside down along the roofs of caves.
021|F|0|0|The males flash electric colours at one another above the rubble at the foot of the reef.
022|H|0|1|Bites off coral with its beak and passes it as fine white sand; whole beaches are made this way.
023|O|0|0|Trails a long white streamer from its back. Pairs stay together, and it hardly ever settles down in captivity.
024|O|0|1|Dark with white rings when young, then striped in blue and yellow: two fish that few would think were one.
025|C|0|1|Wears a blue-speckled crown on its forehead. Eats mostly sponges.
026|H|0|0|Small, bright and wary. Darts from one hole in the coral to the next.
027|O|0|0|Yellow before and behind, deep blue in between. Lives in pairs or in small groups.
028|C|0|0|Picks worms out of cracks with a snout like a pair of tweezers. An eye painted near its tail misleads hunters.
029|O|0|0|Dark across the eyes like a masked thief, and busiest at night.
030|C|0|0|Reaches deep between coral branches with a long, thin snout.
031|C|0|0|Tall and thin, it glides between water plants. Parents guard their young together.
032|C|0|0|Bred for its orange and white patches. Calm, and at home among tall water plants.
033|C|0|0|Round as a plate. The young feed from the skin of both their parents.
034|C|0|0|Lined with red and turquoise. Wants warm, soft, quiet water.
035|O|0|1|White with red patches, bred over generations for the garden ponds of the wealthy. Can grow very old.
036|O|0|1|White, with red patches and small black ones. Learns to know who feeds it.
037|O|0|1|Black, with bold red and white markings that change as it grows.
038|O|0|1|A single shining gold from nose to tail. Said by many to bring luck.
039|O|0|1|Pure white with the gleam of metal, easily seen even at night.
040|O|0|0|A goldfish with a long, flowing tail. Quick, hardy and fond of company.
041|O|0|0|Spotted in blue, orange and black under see-through scales.
042|O|0|0|Velvet black with eyes that stand out from its head. Sees poorly and swims slowly.
043|O|0|1|Has only a few very large, mirror-like scales. Roots in the mud for food, and is fattened in ponds.
044|O|0|1|A rare slate-blue koi, prized by those who breed them.
045|C|0|1|A pink band runs along its side. Loves cold, fast water, and takes flies from the surface.
046|F|0|1|Silver at sea; turns bright red with a green head when it swims up the rivers to spawn and die.
047|P|0|1|Finds its way back across the sea to the very river it hatched in, leaping up falls on the way.
048|P|0|1|Lies in wait among weeds and sucks in its prey with a mouth wider than its head.
049|P|1|1|Warm-blooded and among the fastest of all fish. Crosses whole oceans, and is worth a fortune at market.
050|P|0|1|Hunts in fast schools near the surface, often together with dolphins.
051|P|0|1|Gold and green when alive, and grey within minutes of being caught. Gathers under anything that floats.
052|C|0|1|A prized catch that keeps close to the bottom, near reefs and wrecks. Can live for half a century.
053|P|2|2|Hangs quite still, then strikes like a thrown spear. The large ones can be poisonous to eat.
054|P|1|1|Waits without moving among the reeds and strikes with a mouth full of teeth. Eats its own kind too.
055|C|0|1|Swims in schools near the bottom by day and lies still through the night. A favourite with young anglers.
056|O|0|0|A blue line runs along its side and glows in dark, tea-coloured water. Always in a crowd.
057|C|0|0|Trails long red fins. Two males must never share one pond: they fight until one of them gives way.
058|C|0|0|Deep blue, with flowing fins. Breathes air from the surface when the water is stale.
059|C|0|0|Blue in the body and mustard yellow in the fins. The male builds a nest of bubbles for the eggs.
060|C|0|0|Marbled like a koi and sprinkled with dark stars. No two are ever alike.
061|C|0|0|Spreads its green tail in a perfect half circle when it shows off.
062|C|0|0|The rays of its violet fins reach out beyond the skin like the points of a crown.
063|C|0|0|Glows like the evening sky. Lives alone in warm, still, weedy water.
064|C|0|0|White with a metal gleam. Its long fins make it a slow swimmer.
065|O|1|2|Swallows water until it is round as a ball. Its flesh is deadly unless a master prepares it.
066|C|1|2|Covered in spines that stand up when it puffs itself up. Cracks shellfish with a beak.
067|C|1|0|Lives in fresh water when young and closer to the sea as it grows. Curious, and a nipper of fins.
068|O|1|0|A swimming box of bone, with spots like dice. Frightened, it poisons the water around it.
069|O|1|0|A small puffer with blue spots. Bold, because hardly anything dares to eat it.
070|O|1|0|Wears four dark saddles. A harmless filefish wears the same pattern to be left alone.
071|O|1|0|Pink as the coral it sleeps beside. Moves with quick little beats of its smallest fins.
072|C|1|2|White stars on midnight blue, and as long as an arm. Can bite through a crab.
073|P|2|1|Strikes through a school with its long bill and turns back for the stunned. The dream of every deep-sea fisher.
074|P|2|1|Raises its great sail to herd small fish together. Among the fastest swimmers in the sea.
075|P|2|1|Fights with a flat blade as long as a man's arm. Warms its eyes and brain to hunt in the cold depths.
076|P|2|1|Its stripes light up blue when it hunts. Leaps clear of the water again and again when hooked.
077|P|2|1|Golden, sail-backed and very fast. Hunts at first light, close to the surface.
078|P|2|1|Thin as a needle, it leaps at lights in the night, and has wounded people in small boats.
079|C|4|0|The great hunter of the open sea. It can smell a drop of blood from far away, and strikes from below.
080|P|2|1|Patrols the shallows of the reef with black-tipped fins. Curious, but easily scared off.
081|C|4|0|Eats anything at all, and has been found with armour and drums in its belly. Hunts at night, near the shore.
082|F|0|0|The largest of all fish, and among the gentlest: it strains the smallest creatures from the water as it glides along.
083|P|3|1|Slender and deep blue. Travels across whole oceans on the great currents.
084|C|1|1|Saddled and spotted. Rests on the sea bed and digs for clams and worms; harmless to people.
085|F|0|0|Flies through the water on wings wider than a cottage. Has the largest brain of any fish, and seems to enjoy company.
086|C|3|1|Lies buried in the sand with only its eyes showing. The barbs in its tail are poisonous: shuffle your feet as you wade.
087|C|2|1|White spots on dark wings. Digs up shellfish with its snout, and leaps from the water, no one knows quite why.
088|C|2|1|Travels in golden flocks of thousands, wing tip to wing tip.
089|P|3|0|Stuns its prey with a shock strong enough to fell a grown person. Healers once used it against pain.
090|F|0|0|Returns to the same reef for its whole life to have small fish clean its wings.
091|C|2|2|Brown, but green with slime. Looks out of its hole all day with an open mouth, which is only how it breathes.
092|P|0|0|A living blue ribbon with flared nostrils. Male when young, and later female.
093|C|1|0|Hunts crabs at night by scent, its blunt teeth made for cracking shells.
094|C|1|0|Banded in dark and white. Shy, and gentler than other morays.
095|F|0|0|A silver ribbon with a red crest, as long as a ship's boat. Seldom seen, and the start of many tales of sea serpents.
096|P|1|0|Dangles a glowing lure before a mouth full of needles. The tiny male fastens himself to her for life.
097|P|1|0|Its lamp burns red, which few creatures of the deep can see.
098|P|1|0|Drifts in the dark with hardly a movement and waits for something to follow its violet light.
099|P|1|0|Shines green in water no daylight has ever reached.
100|P|1|0|Its lure is as warm as a lantern in a window. Whatever swims in does not swim out.
101|O|1|1|Spiny, long-legged and heavy. Marches over the cold sea bed in crowds. Fetches a high price.
102|O|1|1|Swims sideways with paddles on its last legs. Buries itself in the sand by day.
103|O|2|1|Digs burrows among mangrove roots. Its claws can break a finger.
104|S|0|0|Wears a shell that someone else has left, and must look for a larger one whenever it grows.
105|H|0|1|Climbs out of the water at night to lay its pink eggs on reeds.
106|H|0|0|Striped like a tiger, and no two alike. Cleans stones of weed better than any brush.
107|H|0|0|Breathes with both gills and lungs, and feels its way with long tentacles.
108|F|0|1|Small, silver and beyond counting. Half of the sea lives on it, and it is salted by the barrel.
109|F|0|1|Moves in shoals so large that they darken the water. Whole towns live from the catch.
110|O|0|0|The males wear tails like painted fans. Bears its young alive, and very many of them.
111|F|0|1|A small river fish, eaten whole. Said to be good for the eyes.
112|P|0|1|The largest of the salmon. It eats nothing on its last journey up the river.
113|P|0|1|Bright silver, and a fierce fighter on the line.
114|F|0|1|The smallest and most plentiful of the salmon. The males grow a great hump before they spawn.
115|F|0|1|Silver with a rosy sheen. It comes up the great rivers with the rains, and feasts are held for it.
116|F|0|1|Turns golden when the rains begin. Rich, full of fine bones, and worth the trouble.
117|F|0|1|Lives in the sea and spawns in the rivers. Its roe is prized even more than its flesh.
118|F|0|1|Flat, silver and delicate, with hardly any scales. Served whole at weddings.
119|F|0|1|Dark and round. Keeps near muddy bottoms by day and comes up at night.
120|F|0|1|A golden cousin of the pomfrets, drifting in shoals below the waves.
121|O|1|1|Digs deep burrows beside swamps and walks overland on wet nights. Boiled by the bucket.
122|O|1|0|A freshwater crayfish of startling blue, which quarrels with everything it meets.
123|O|0|0|All of them are female and need no mate: one alone can fill a pond.
124|O|0|1|Striped like a tiger and as long as a hand. Farmed in ponds along warm coasts.
125|O|1|1|Its blue claws are longer than its body. Lives in rivers, but must hatch in brackish water.
126|H|0|0|Red, tiny and never still. Picks everything clean of weed.
127|P|0|1|Speaks with its skin: colours race over it as it hovers. Shoots off backwards in a cloud of ink.
128|P|3|0|Eyes as large as plates and arms as long as a mast. Wrestles with whales in the dark, and gave sailors their tales of the kraken.
129|C|0|1|Changes colour and shape in a blink, opens jars, and slips through any gap wider than its beak. Has three hearts.
130|C|4|0|No larger than a hand. When its rings flash blue it is already too late: its bite can kill, and no cure is known.
131|H|0|0|Grazes on seagrass like a cow of the sea, and swims across whole oceans to lay its eggs on the beach where it was born.
132|O|0|0|Its narrow beak picks sponges from between the corals. Its shell looks like amber and dark wood.
133|C|0|0|The largest of all turtles. It has no hard shell but a leathery back with seven ridges, and dives a thousand metres deep for jellyfish.
134|O|0|0|Basks on logs in the sun, one on top of the other, and slips into the water at the first footstep.
135|P|1|0|Quick, curious and playful. Each has a whistle of its own that the others call it by.|L
136|P|0|0|Named for the pale hourglass along its sides. Crowds of them race along beside ships.|L
137|CP|3|0|Hunts in families led by the oldest mother, each with its own calls and its own way of hunting.|L
138|F|1|0|Sings songs that last for hours and cross whole seas, and throws itself out of the water as if it weighed nothing.|L
139|F|1|0|The largest creature that has ever lived. Its heart is as large as a cart, and it eats nothing but tiny shrimp.|L
140|C|2|0|Holds its breath for more than an hour and hunts giant squid in the dark. Sleeps standing upright in the water.|L
141|PC|0|0|White as ice, and so talkative that sailors call it the canary of the sea.|L
142|PC|1|0|Its tusk is a tooth that winds out through its lip. It has been sold for the horn of a unicorn.|L
143|H|0|0|Slow, gentle and always hungry. Tired sailors once took it for a mermaid.|L
144|P|1|0|Clumsy on the rocks and graceful below them. Watches swimmers with great round eyes.|L
145|F|1|0|Drifts wherever the current takes it. The four pale rings are where its young grow.|S
146|C|2|0|Marked like the face of a compass. Its long arms sting, and leave red lines on the skin.|S
147|C|3|0|Its hundreds of threads can trail longer than a whale. Even one that lies dead on the beach still stings.|S
148|C|0|0|Clear as glass, with a ring of blue-green light round its rim when it is touched.|S
149|C|1|0|When something seizes it, it flashes like a whirling lantern, to call something larger to deal with its attacker.|S
150|F|0|0|Holds on to seagrass with its tail. The father carries the eggs in his pouch until they hatch.
151|F|0|0|Pairs dance together every morning, tails entwined, changing colour as they go.
152|F|0|0|Looks so much like drifting weed that it is seldom noticed, even from an arm’s length away.
153|C|0|0|Creeps along on hundreds of tiny feet and pulls mussels open. An arm that is lost grows back.
154|S|0|0|As blue as a summer sky. From one of its arms alone a whole new star can grow.
155|C|3|0|Eats living coral and can strip a reef bare. Its thorns are venomous.
156|H|1|1|Scrapes weed from the rocks with five teeth. What is inside it is thought a delicacy.
157|H|2|0|Its thin black spines turn towards any shadow, and break off in the skin.
158|S|0|1|Cleans the sand by eating its way through it. Throws out sticky threads when it is bothered.
159|C|1|0|No longer than a finger, and as bright as a jewel: a warning that it tastes dreadful.
160|C|1|0|Eats stinging creatures and keeps their stings for itself, in the flames along its back.
161|C|1|1|Changes its colours and even the feel of its skin faster than one can blink. Hovers on the hem round its body.
162|S|0|0|Has lived in the sea since before there were fish. It fills the rooms of its shell with air to rise, and with water to sink.
163|PC|3|0|Its wide head finds the faintest stir of life under the sand. By day it gathers in great, silent schools.|L
164|PC|2|0|A ray with a saw. It stirs up the sand with it and strikes at fish left and right.|L
165|O|0|0|Older than the dinosaurs, and no crab at all: its kin are the spiders. Its blood is blue.
166|OS|1|1|Blue as the deep, and red only when it is cooked. One claw crushes, the other cuts.
167|C|0|0|Never quite grows up: it keeps its feathery gills all its life, and can grow back a lost leg.
168|P|4|0|Banded in black and blue. It comes up to breathe, and seldom bites, but its venom is among the strongest there is.
169|C|0|0|Hovers over the floor of the deep, rowing with the two fins that look like ears.
170|C|4|0|The old charts are full of it. Its coils have been taken for a row of islands, until they moved.
171|H|1|0|A horse before and a fish behind. It draws the chariots of the sea kings, and comes only to those it trusts.|L
172|C|4|0|Ships have been found with the marks of its arms on their hulls, and others were never found at all.
173|H|1|0|So old that a forest has grown on its back. Sailors have landed there, lit a fire, and felt the ground begin to swim.`;
const EATS = { H: 'Herbivore', C: 'Carnivore', O: 'Omnivore', P: 'Piscivore', F: 'Filter Feeder', S: 'Scavenger' }, DANGER = ['Harmless', 'Low', 'Moderate', 'High', 'Deadly'];
const FACTS = new Map(LIST.split('\n').map((l) => { const [id, eats, danger, food, words, young] = l.split('|'); return [id, { young: { L: 'Live Birth', S: 'Spawning' }[young] || 'Eggs', eats: [...eats].map((k) => EATS[k]), danger: DANGER[+danger], food: +food, words }]; }));
export const factsOf = (id) => FACTS.get(id) || null;

const TYPES = { crab: 'Crustacean', hermit: 'Crustacean', lobster: 'Crustacean', snail: 'Mollusc', squid: 'Mollusc', octopus: 'Mollusc', turtle: 'Reptile', whale: 'Mammal', jelly: 'Jellyfish', star: 'Echinoderm' }, TYPE = { 158: 'Echinoderm', 165: 'Arachnid', 167: 'Amphibian', 168: 'Reptile', 169: 'Mollusc', 170: 'Magical Beast', 171: 'Magical Beast', 172: 'Magical Beast', 173: 'Magical Beast' };
export const typeOf = (c) => TYPE[c.id] || TYPES[c.move] || 'Fish';
const WHERE = { reef: 'Coral reef', open: 'Open sea', floor: 'Sea bed', deep: 'Deep sea', river: 'Rivers and lakes' };
export const lengthWords = (m, metric = false) => { if (metric) return m < 1 ? `${Math.round(m * 100)} cm long` : `${Number(m.toFixed(1))} m long`; const inches = m * 39.37; return inches < 23.5 ? `${inches < 3 ? Number(inches.toFixed(1)) : Math.round(inches)} in long` : `${Number((inches / 12).toFixed(inches < 72 ? 1 : 0))} ft long`; };
const company = (c) => (c.most <= 1 ? 'Solitary' : c.most <= 2 ? 'Pairs' : c.most <= 4 && c.few <= 2 ? 'Family Group' : c.move === 'whale' ? 'Pack' : c.move === 'jelly' ? 'Swarm / Hive' : ['crab', 'hermit', 'snail', 'lobster', 'star'].includes(c.move) ? 'Colony' : 'School');
// can it be eaten as it is caught? (what is poisonous, or guarded by nobody's hunger, goes back or to the healer)
export const isFood = (id) => { const f = FACTS.get(id); return f ? f.food === 1 : true; };

// the fields of its species card
export function fieldsOf(c, { metric = false } = {}) {
  const f = FACTS.get(c.id) || { eats: ['Omnivore'], danger: 'Harmless', food: 1, words: '' };
  return {
    Type: typeOf(c), Habitat: c.homes.map((h) => WHERE[h]).join(', '), Diet: f.eats.join(', '), 'Social Structure': company(c), Size: lengthWords(c.long, metric), Appearance: '', Reproduction: f.young || 'Eggs', 'Danger Level': f.danger,
    Domestication: /koi|goldfish|Shubunkin|moor|betta|guppy|carp$|Cherry shrimp/i.test(c.name) ? 'Domesticated' : 'Wild', Uses: [f.food ? 'Food' : '', /koi|goldfish|Shubunkin|moor|betta|guppy|tetra|discus|angelfish/i.test(c.name) ? 'Companion' : '', f.food === 2 || f.danger === 'Deadly' && !f.food && c.long < 1 ? 'Alchemy' : ''].filter(Boolean).join(', '),
  };
}
