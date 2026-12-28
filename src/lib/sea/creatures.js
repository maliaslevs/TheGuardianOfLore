// The creatures of the sea: what each of them is called, where it lives, how long it is (metres), how it moves and what
// company it keeps. Plain facts, so that anything can ask: the scenes under water, the 3D Models library, and later what
// fishers catch and what swimmers meet. Their shapes are in life.js.
//   id|name|home|long|move|company (least-most)|where in the water|look
//   home: reef, open (the open sea), floor (on the sea bed), deep, river (rivers and lakes); several joined by +
//   move: see MOVES · where: how high it keeps, low-high, 0 the bed and 1 the surface · look: how wide and tall it is drawn against how long, where the shape is stockier than the real one
const LIST = `001|Ocellaris clownfish|reef|0.11|fish|2-6|0.02-0.2
002|Black clownfish|reef|0.11|fish|2-5|0.02-0.2
003|Tomato clownfish|reef|0.12|fish|2-5|0.02-0.2
004|Pink skunk clownfish|reef|0.1|fish|2-6|0.02-0.2
005|Blue devil damselfish|reef|0.08|fish|8-20|0.05-0.4
006|Yellowtail damselfish|reef|0.08|fish|8-20|0.05-0.4
007|Domino damselfish|reef|0.12|fish|4-9|0.05-0.35
008|Garibaldi|reef|0.3|fish|1-3|0.05-0.4
009|Sergeant major|reef|0.18|fish|8-22|0.2-0.75
010|Green chromis|reef|0.09|fish|16-40|0.15-0.6
011|Regal blue tang|reef|0.26|fish|3-9|0.1-0.5
012|Yellow tang|reef|0.19|fish|8-20|0.08-0.45
013|Purple tang|reef|0.22|fish|2-6|0.08-0.45
014|Powder blue tang|reef|0.22|fish|6-14|0.08-0.45
015|Achilles tang|reef|0.24|fish|2-6|0.1-0.5
016|Sailfin tang|reef|0.36|fish|1-3|0.08-0.4
017|Clown triggerfish|reef|0.42|fish|1-1|0.05-0.4
018|Picasso triggerfish|reef|0.26|fish|1-2|0.04-0.3
019|Mandarinfish|reef|0.08|fish|1-2|0.01-0.06
020|Royal gramma|reef|0.08|fish|3-9|0.03-0.2
021|Flame wrasse|reef|0.12|fish|5-12|0.05-0.35
022|Rainbow parrotfish|reef|0.7|fish|2-7|0.04-0.35
023|Moorish idol|reef|0.21|fish|2-6|0.06-0.4
024|Emperor angelfish|reef|0.36|fish|1-2|0.06-0.4
025|Queen angelfish|reef|0.4|fish|1-2|0.06-0.4
026|Flame angelfish|reef|0.1|fish|2-5|0.03-0.2
027|Bicolour angelfish|reef|0.14|fish|2-5|0.03-0.25
028|Copperband butterflyfish|reef|0.18|fish|1-2|0.05-0.35
029|Raccoon butterflyfish|reef|0.2|fish|2-8|0.05-0.4
030|Longnose butterflyfish|reef|0.2|fish|1-3|0.05-0.35
031|Silver angelfish|river|0.15|fish|3-8|0.2-0.7
032|Koi angelfish|river|0.15|fish|2-6|0.2-0.7
033|Blue discus|river|0.19|fish|4-9|0.15-0.6
034|Red turquoise discus|river|0.19|fish|4-9|0.15-0.6
035|Kohaku koi|river|0.65|fish|2-6|0.2-0.85
036|Sanke koi|river|0.65|fish|2-5|0.2-0.85
037|Showa koi|river|0.65|fish|2-5|0.2-0.85
038|Golden koi|river|0.65|fish|1-4|0.2-0.85
039|Platinum koi|river|0.65|fish|1-4|0.2-0.85
040|Comet goldfish|river|0.28|fish|4-10|0.2-0.85
041|Shubunkin|river|0.26|fish|3-8|0.2-0.85
042|Black moor|river|0.18|fish|2-5|0.1-0.6
043|Mirror carp|river|0.8|fish|1-4|0.03-0.4
044|Blue koi|river|0.65|fish|1-4|0.2-0.85
045|Rainbow trout|river|0.55|fish|2-6|0.2-0.8|0.85
046|Sockeye salmon|river+open|0.68|fish|6-16|0.25-0.8|0.85
047|Atlantic salmon|open+river|0.85|fish|5-14|0.3-0.85|0.85
048|Largemouth bass|river|0.5|fish|1-4|0.1-0.6
049|Bluefin tuna|open|2.4|tuna|5-12|0.35-0.85|0.9
050|Yellowfin tuna|open|1.7|tuna|6-16|0.35-0.85|0.9
051|Mahi-mahi|open|1.2|tuna|3-8|0.6-0.95|0.85
052|Red snapper|open+reef|0.7|fish|5-14|0.08-0.45
053|Barracuda|open+reef|1.3|tuna|1-14|0.4-0.85|0.6
054|Northern pike|river|0.95|fish|1-1|0.1-0.5|0.7
055|Yellow perch|river|0.26|fish|8-20|0.1-0.6
056|Neon tetra|river|0.045|fish|24-50|0.15-0.7
057|Crimson veiltail betta|river|0.08|fish|1-1|0.3-0.95
058|Royal blue betta|river|0.08|fish|1-1|0.3-0.95
059|Mustard gas betta|river|0.08|fish|1-1|0.3-0.95
060|Koi galaxy betta|river|0.08|fish|1-1|0.3-0.95
061|Emerald halfmoon betta|river|0.08|fish|1-1|0.3-0.95
062|Orchid crowntail betta|river|0.08|fish|1-1|0.3-0.95
063|Sunset orange betta|river|0.08|fish|1-1|0.3-0.95
064|Platinum white betta|river|0.08|fish|1-1|0.3-0.95
065|Golden pufferfish|reef|0.34|puff|1-2|0.06-0.5
066|Porcupine puffer|reef|0.4|puff|1-2|0.06-0.5
067|Green spotted puffer|river+reef|0.14|puff|1-3|0.1-0.6
068|Yellow boxfish|reef|0.3|puff|1-2|0.05-0.4
069|Blue spotted toby|reef|0.12|puff|1-3|0.04-0.3
070|Saddled puffer|reef|0.11|puff|1-3|0.04-0.3
071|Coral pink puffer|reef|0.18|puff|1-2|0.05-0.4
072|Starry night puffer|reef+open|0.7|puff|1-1|0.06-0.5
073|Blue marlin|open|3.4|tuna|1-2|0.55-0.92|0.8
074|Atlantic sailfish|open|2.6|tuna|1-5|0.55-0.92|0.8
075|Swordfish|open|3|tuna|1-1|0.3-0.85|0.8
076|Striped marlin|open|2.8|tuna|1-4|0.55-0.92|0.8
077|Golden sailfish|open|2.5|tuna|1-4|0.55-0.92|0.8
078|Crimson needlefish|open|0.9|tuna|6-16|0.75-0.96|0.5
079|Great white shark|open|4.4|shark|1-1|0.25-0.85|0.85
080|Blacktip reef shark|reef+open|1.5|shark|1-4|0.12-0.6|0.75
081|Tiger shark|open|3.7|shark|1-1|0.15-0.75|0.8
082|Whale shark|open|9|shark|1-1|0.4-0.88
083|Blue shark|open|2.9|shark|1-2|0.3-0.85|0.7
084|Leopard shark|reef+floor|1.9|shark|1-2|0.03-0.2|0.75
085|Oceanic manta ray|open|4.6|ray|1-3|0.35-0.88
086|Blue spotted stingray|floor+reef|0.7|ray|1-2|0.01-0.08
087|Spotted eagle ray|reef+open|2|ray|1-6|0.2-0.75
088|Golden cownose ray|open+reef|1|ray|8-20|0.35-0.88
089|Electric ray|floor|0.65|ray|1-1|0.01-0.06
090|Reef manta|reef+open|3.2|ray|1-3|0.25-0.8
091|Green moray eel|reef+floor|1.7|eel|1-1|0.01-0.1|0.8
092|Blue ribbon eel|reef+floor|1|eel|1-1|0.01-0.12|0.5
093|Snowflake moray|reef+floor|0.75|eel|1-1|0.01-0.08|0.8
094|Zebra moray|reef+floor|1.1|eel|1-1|0.01-0.08|0.8
095|Giant oarfish|deep|6|eel|1-1|0.2-0.7|0.45
096|Abyssal anglerfish|deep|0.45|angler|1-2|0.05-0.5
097|Crimson lantern anglerfish|deep|0.4|angler|1-2|0.05-0.5
098|Violet anglerfish|deep|0.4|angler|1-2|0.05-0.5
099|Emerald anglerfish|deep|0.42|angler|1-2|0.05-0.5
100|Golden anglerfish|deep|0.4|angler|1-2|0.05-0.5
101|Red king crab|floor|0.5|crab|1-3|0-0
102|Blue swimmer crab|floor|0.2|crab|1-4|0-0
103|Mud crab|floor|0.24|crab|1-3|0-0
104|Hermit crab|floor|0.13|hermit|1-5|0-0
105|Golden apple snail|river|0.08|snail|1-4|0-0
106|Tiger nerite snail|river+floor|0.05|snail|2-6|0-0
107|Blue mystery snail|river|0.07|snail|1-4|0-0
108|Anchovy|open|0.14|fish|60-130|0.45-0.9|0.8
109|Sardine|open|0.22|fish|60-130|0.4-0.9|0.8
110|Fancy guppy|river|0.05|fish|8-20|0.3-0.9
111|Mourala carplet|river|0.1|fish|20-40|0.4-0.9
112|King salmon|open+river|1|fish|4-10|0.3-0.8|0.85
113|Silver salmon|open+river|0.75|fish|6-14|0.3-0.8|0.85
114|Pink salmon|open+river|0.58|fish|8-18|0.3-0.8|0.85
115|Padma hilsa|river+open|0.45|fish|12-28|0.35-0.8
116|Golden monsoon hilsa|river+open|0.45|fish|10-24|0.35-0.8
117|Silver river hilsa|river+open|0.45|fish|12-28|0.35-0.8
118|Silver pomfret|open|0.32|fish|14-30|0.25-0.7
119|Black pomfret|open|0.34|fish|10-22|0.25-0.7
120|Golden pomfret|open|0.32|fish|10-22|0.25-0.7
121|Red swamp crayfish|river|0.14|lobster|1-4|0-0
122|Electric blue crayfish|river|0.14|lobster|1-3|0-0
123|Marbled crayfish|river|0.13|lobster|1-4|0-0
124|Tiger prawn|floor|0.28|lobster|2-7|0-0
125|Giant river prawn|river|0.3|lobster|1-4|0-0
126|Cherry shrimp|river|0.04|lobster|6-14|0-0
127|Reef squid|reef+open|0.35|squid|4-10|0.3-0.8
128|Giant squid|deep|8|squid|1-1|0.2-0.6
129|Common octopus|reef+floor|0.6|octopus|1-1|0-0
130|Blue-ringed octopus|reef+floor|0.18|octopus|1-1|0-0
131|Green sea turtle|reef+open|1.1|turtle|1-3|0.08-0.85
132|Hawksbill turtle|reef|0.85|turtle|1-2|0.05-0.7
133|Leatherback turtle|open|1.9|turtle|1-1|0.3-0.92
134|Pond turtle|river|0.26|turtle|1-4|0.1-0.9
135|Bottlenose dolphin|open|2.6|whale|3-9|0.45-0.95
136|Hourglass dolphin|open|1.8|whale|6-16|0.5-0.96
137|Orca|open|6.8|whale|2-6|0.4-0.92
138|Humpback whale|open|13|whale|1-2|0.35-0.9
139|Blue whale|open|24|whale|1-1|0.35-0.88
140|Sperm whale|deep+open|14|whale|1-3|0.2-0.8
141|Beluga whale|open|4.2|whale|2-8|0.4-0.92
142|Narwhal|open|5.6|whale|2-7|0.35-0.92
143|Manatee|river+reef|3|whale|1-3|0.1-0.85
144|Harbor seal|reef+open|1.6|whale|1-4|0.1-0.9
145|Moon jellyfish|reef+open|0.32|jelly|8-26|0.3-0.92
146|Compass jellyfish|open|0.9|jelly|2-7|0.35-0.9
147|Lion’s mane jellyfish|open+deep|2.6|jelly|1-2|0.3-0.8
148|Crystal jellyfish|open+deep|0.22|jelly|6-20|0.25-0.85
149|Crimson crown jellyfish|deep|0.3|jelly|2-7|0.15-0.7
150|Yellow seahorse|reef|0.16|seahorse|1-3|0.01-0.08
151|Violet seahorse|reef|0.14|seahorse|1-4|0.01-0.08
152|Leafy sea dragon|reef|0.34|seahorse|1-2|0.02-0.12
153|Orange sea star|floor+reef|0.24|star|1-5|0-0
154|Blue sea star|reef+floor|0.26|star|1-3|0-0
155|Crown-of-thorns star|reef+floor|0.38|star|1-2|0-0
156|Purple sea urchin|floor+reef|0.12|star|3-9|0-0
157|Long-spined urchin|reef+floor|0.34|star|2-7|0-0
158|Sea cucumber|floor+reef|0.34|snail|1-3|0-0
159|Blue ribbon sea slug|reef+floor|0.09|snail|1-3|0-0
160|Flame sea slug|reef+floor|0.08|snail|1-3|0-0
161|Cuttlefish|reef+open|0.42|squid|1-4|0.05-0.4
162|Nautilus|deep+open|0.24|squid|1-6|0.1-0.6
163|Scalloped hammerhead|open|3|shark|1-12|0.3-0.8
164|Sawfish|floor+river|3.8|shark|1-1|0.02-0.1
165|Horseshoe crab|floor|0.46|lobster|1-4|0-0
166|Blue lobster|floor+reef|0.5|lobster|1-2|0-0
167|Axolotl|river|0.24|eel|1-3|0.01-0.2
168|Banded sea snake|reef|1.1|eel|1-3|0.03-0.7
169|Dumbo octopus|deep|0.32|jelly|1-3|0.05-0.4
170|Sea serpent|open+deep|17|serpent|1-1|0.3-0.85
171|Hippocampus|open+reef|2.7|whale|1-5|0.2-0.85
172|Kraken|deep|15|squid|1-1|0.2-0.6
173|Island turtle|open|26|turtle|1-1|0.75-0.95`;
export const HOMES = [['reef', 'Reefs'], ['open', 'Open sea'], ['floor', 'On the sea bed'], ['deep', 'The deep'], ['river', 'Rivers and lakes']];
// how they get about · pace: metres a second at rest, for one a metre long · walks: along the bottom · swings: see motion.js
export const MOVES = { fish: { pace: 0.75 }, tuna: { pace: 1.35 }, shark: { pace: 0.72 }, eel: { pace: 0.42 }, puff: { pace: 0.42 }, angler: { pace: 0.2 }, ray: { pace: 0.75 }, squid: { pace: 0.7 }, crab: { pace: 0.5, walks: true }, hermit: { pace: 0.22, walks: true }, snail: { pace: 0.045, walks: true }, lobster: { pace: 0.32, walks: true }, octopus: { pace: 0.22, walks: true }, turtle: { pace: 0.5 }, whale: { pace: 0.9 }, jelly: { pace: 0.16 }, seahorse: { pace: 0.14 }, star: { pace: 0.014, walks: true }, serpent: { pace: 0.8 } }; // (new ones go last: motion.js counts them)
// how high and wide they are against their length, where that is not what `look` says · those out of the old stories are only met where somebody lets them in · wave: which update they came with
const BULKS = { turtle: 0.4, whale: 0.34, jelly: 1.25, seahorse: 1.5, star: 0.3, 145: 0.9, 152: 0.5, 161: 0.35, 162: 1, 163: 0.55, 164: 0.4, 167: 0.45, 168: 0.12, 170: 0.16, 171: 0.75, 172: 0.6 }, TALES = new Set(['170', '171', '172', '173']); export const WAVE = 2;
export const CREATURES = LIST.split('\n').map((l) => { const [id, name, home, long, move, many, where, look] = l.split('|'), two = (s) => s.split('-').map(Number), [few, most] = two(many), [low, high] = two(where); return { id, name, homes: home.split('+'), long: Number(long), move, few, most, low, high, thick: look ? Number(look) : 1, ...((BULKS[id] ?? BULKS[move]) ? { bulk: BULKS[id] ?? BULKS[move] } : {}), ...(TALES.has(id) ? { tale: true } : {}), wave: Number(id) > 130 ? 2 : 1 }; });
const BY_ID = new Map(CREATURES.map((c) => [c.id, c]));
export const creatureOf = (id) => BY_ID.get(id) || null;
export const paceOf = (c) => MOVES[c.move].pace * Math.max(0.28, Math.min(1.7, Math.sqrt(c.long))); // metres a second

// Which of them live somewhere: { off: [ids left out], much: how many, 0–2, size: how large they are drawn, 0.5–3, on: [those out of the old stories that are let in],
//   wrecks: how many old ships lie on the sea bed, 0–2, wave: up to which update the planet was given species cards }, or null for all of them, as they are.
// (Those left out are kept, not those let in, so whatever is added later turns up by itself.)
export const readSea = (v) => { let q = v; if (typeof q === 'string') { try { q = JSON.parse(q); } catch { q = null; } } const n = (x, a, b) => (Number.isFinite(Number(x)) && x !== null && x !== '' ? Math.max(a, Math.min(b, Number(x))) : 1); const off = Array.isArray(q?.off) ? q.off.filter((id) => BY_ID.has(id) || /^card:./.test(id)) : [], asked = Array.isArray(q?.on) ? q.on : []; for (const id of TALES) if (!off.includes(id) && !asked.includes(id)) off.push(id); return { off, on: [...TALES].filter((id) => !off.includes(id)), much: n(q?.much, 0, 2), size: n(q?.size, 0.5, 3), wrecks: n(q?.wrecks, 0, 2), wave: Math.round(n(q?.wave, 1, 99)) }; };
export const packSea = (v) => { const s = readSea(v), off = s.off.filter((id) => !TALES.has(id)), out = { ...(off.length ? { off } : {}), ...(s.on.length ? { on: s.on } : {}), ...(s.much !== 1 ? { much: s.much } : {}), ...(s.size !== 1 ? { size: s.size } : {}), ...(s.wrecks !== 1 ? { wrecks: s.wrecks } : {}), ...(s.wave > 1 ? { wave: s.wave } : {}) }; return Object.keys(out).length ? out : null; };
export const livesIn = (home, sea) => { const { off } = readSea(sea); return CREATURES.filter((c) => c.homes.includes(home) && !off.includes(c.id)); };
