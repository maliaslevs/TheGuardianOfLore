// Little true stories about fantasy and writing, told while something loads.
export const TALES = [
  'Tolkien was marking exam papers when he found a blank page, and on it he wrote the first line about a hobbit living in a hole in the ground.',
  'Narnia began with a picture in C. S. Lewis’s head: a faun carrying an umbrella and parcels through a snowy wood. He had seen it since he was about sixteen.',
  'Mary Shelley was eighteen when she began Frankenstein, during a ghost story contest on a rainy summer holiday.',
  'Treasure Island started as a map, painted on a wet holiday in Scotland. Robert Louis Stevenson looked at it, and the pirates came out of it.',
  'Ursula K. Le Guin drew the map of Earthsea first, then sailed around it to find the story.',
  'When Terry Pratchett was knighted, he made his own sword. He dug up the iron ore himself and added some meteorite.',
  'Alice’s adventures were first told aloud in a rowing boat, on a July afternoon in 1862, to keep three sisters amused.',
  'In Bram Stoker’s early notes, Dracula was called Count Wampyr.',
  'Douglas Adams said he loved deadlines, and most of all the whooshing sound they make as they fly by.',
  'Beowulf survives in a single old manuscript, and that one was singed in a library fire in 1731.',
  'In the 1400s a scribe in Deventer found that a cat had ruined his page in the night. He drew the cat, and cursed it, right there in the book.',
  'A cat once walked across a drying manuscript in Dubrovnik. Its inky paw prints are still there, almost six hundred years later.',
  'Medieval scribes loved to draw knights fighting snails in the margins. Nobody is quite sure why.',
  '“Here be dragons” is hardly on any real old map. The best-known example is a small copper globe from about 1510.',
  'The national animal of Scotland is the unicorn.',
  'Gandalf’s name comes from a list of dwarfs in an old Norse poem.',
  'Christopher Paolini began writing Eragon when he was fifteen.',
  'Octavia Butler used to get up at two in the morning to write before going to work.',
  'Diana Wynne Jones went to lectures by both Tolkien and C. S. Lewis. She said that Tolkien mumbled.',
  'Tolkien and C. S. Lewis met their writing friends in a pub called the Eagle and Child. They called it the Bird and Baby.',
  'Tolkien invented the languages first. The stories were made to give the words a world to live in.',
  'The earliest author whose name we know is Enheduanna, a priestess who wrote hymns more than four thousand years ago.',
  'A puppy ate about half of the first draft of Of Mice and Men. John Steinbeck suspected it of being a critic.',
  'Dune was turned down by about twenty publishers. The one that took it was best known for car repair manuals.',
  'A Wrinkle in Time was turned down more than two dozen times before it was printed, and then it won the Newbery Medal.',
  'Watership Down began as a story told to two girls on a long car journey. They insisted that their father write it down.',
  'Pippi Longstocking got her name from Astrid Lindgren’s daughter, who was ill in bed and wanted a story about her.',
  'For about a hundred years, sailors’ maps of the North Atlantic showed an island called Frisland. It was never there.',
  'Mapmakers once invented a town called Agloe to catch people copying their map. Then someone built a shop there and named it Agloe.',
  'If it spouts water, it is a gargoyle. If it only sits there looking dreadful, it is a grotesque.',
  'Medieval books often carried a curse on the first or last page for anyone who stole them.',
  'In some old libraries the books are chained to the shelves. In Hereford Cathedral you can still see them.',
  'The Voynich manuscript is full of unknown plants and an unknown script. After six hundred years, nobody can read it.',
  'Mervyn Peake drew his characters in the margins of the Gormenghast manuscripts, so he could hear how they spoke.',
  'Merlyn, in The Once and Future King, lives backwards in time. That is why he remembers the future and muddles the past.',
  'Some of the oldest written stories we have were pressed into wet clay with a reed.',
  'The Tale of Genji was written about a thousand years ago by a lady of the Japanese court, and it is still in print.',
  'Old English had a word, orcneas, for certain monsters in Beowulf. Tolkien borrowed it for his orcs.',
  'L. Frank Baum liked to say that he found the name Oz on a filing drawer marked O to Z.',
  'The story goes that Victor Hugo locked away his clothes, so that he could not go out until his book was finished.',
];

// One at a time, in a shuffled order. The same one carries on when one wait follows straight after another.
// Inside a planet or universe the stories are its own lore instead (see loreTales.js).
let order = [], now = '', seen = 0, pool = TALES;
// returns true when the stories to tell have changed
export const setTalePool = (list) => { const p = list?.length ? list : TALES; if (p === pool) return false; pool = p; order = []; return true; };
export const nextTale = () => { if (!order.length) { order = pool.filter((t) => t !== now); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } } now = order.pop(); return now; };
export const firstTale = () => (now && pool.includes(now) && Date.now() - seen < 1500 ? now : nextTale());
export const taleSeen = () => { seen = Date.now(); };