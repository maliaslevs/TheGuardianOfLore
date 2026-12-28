// The real world, as a place to start from: the calendar we use, the ages of the universe and of
// Earth, and events that really happened. Kept to what is widely agreed; where only a rough date is
// known, the event says so. Used by ourUniverse.js.

// Years are counted as astronomers do, so that they can be subtracted: 1 BCE is year 0 and 753 BCE is -752.
const bce = (y) => 1 - y;
const NOW = 2000; // "years ago" are rounded, so any year of our time will do
const ago = (years) => NOW - years;

// The everyday calendar. The app's calendars have no leap days, so 29 February is left out.
export const MONTHS = [
  ['January', 31, 'Winter'], ['February', 28, 'Winter'], ['March', 31, 'Spring'], ['April', 30, 'Spring'], ['May', 31, 'Spring'], ['June', 30, 'Summer'],
  ['July', 31, 'Summer'], ['August', 31, 'Summer'], ['September', 30, 'Autumn'], ['October', 31, 'Autumn'], ['November', 30, 'Autumn'], ['December', 31, 'Winter'],
].map(([name, days, season]) => ({ name, days, season }));
export const SEASONS = [{ name: 'Spring', color: '#86C06C' }, { name: 'Summer', color: '#E8B93E' }, { name: 'Autumn', color: '#C8702F' }, { name: 'Winter', color: '#9CC4DD' }];

// Each age counts its own years from 0, as every era in the app does. start: its year 0, in years of the Common Era.
export const AGES = [
  { key: 'cosmic', name: 'Cosmic Time', abbreviation: 'ABB', start: ago(13800000000), color: '#7C3AED' }, // after the Big Bang
  { key: 'earth', name: 'Geological Time', abbreviation: 'GT', start: ago(4540000000), color: '#B45309' },
  { key: 'stone', name: 'Prehistory', abbreviation: 'PH', start: ago(3300000), color: '#78716C' },
  { key: 'ancient', name: 'Ancient World', abbreviation: 'AW', start: bce(3300), color: '#CA8A04' },
  { key: 'ce', name: 'Common Era', abbreviation: 'CE', start: 0, color: '#2563EB' },
];

// [age, year, month, day, title, description, { level: civilization level reached, on: another body than Earth ('' = the whole universe) }]
export const EVENTS = [
  ['cosmic', ago(13800000000), 1, 1, 'The Big Bang (13.8 billion years ago)', 'Space, time and matter begin, and the universe has been expanding ever since.', { on: '' }],
  ['cosmic', ago(13600000000), 1, 1, 'The first stars light up (about 13.6 billion years ago)', 'Clouds of hydrogen and helium collapse into the first stars, which end the cosmic dark ages.', { on: '' }],
  ['cosmic', ago(13500000000), 1, 1, 'The Milky Way starts to form (over 13 billion years ago)', 'Our galaxy grows from gas and small galaxies that fall together.', { on: '' }],
  ['cosmic', ago(4570000000), 1, 1, 'The Sun and its planets form (4.57 billion years ago)', 'A cloud of gas and dust collapses. Most of it becomes the Sun, and the disc left around it becomes the planets.', { on: '' }],

  ['earth', ago(4540000000), 1, 1, 'Earth forms (4.54 billion years ago)', 'Rock and metal gather into a molten young planet.', { level: '0' }],
  ['earth', ago(4500000000), 1, 1, 'The Moon forms (about 4.5 billion years ago)', 'The leading idea is that a body the size of Mars struck the young Earth, and that the debris became the Moon.'],
  ['earth', ago(3500000000), 1, 1, 'Life on Earth (at least 3.5 billion years ago)', 'Mats of microbes leave the oldest widely accepted traces of life.', { level: '1' }],
  ['earth', ago(2400000000), 1, 1, 'Oxygen fills the air (about 2.4 billion years ago)', 'The Great Oxidation: microbes that live on sunlight give off oxygen, until it builds up in the air.'],
  ['earth', ago(539000000), 1, 1, 'The Cambrian explosion (539 million years ago)', 'Within some tens of millions of years, most of the main groups of animals appear in the seas.', { level: '2' }],
  ['earth', ago(470000000), 1, 1, 'Plants move onto land (about 470 million years ago)', 'Small plants like mosses begin to turn bare rock green.'],
  ['earth', ago(252000000), 1, 1, 'The Great Dying (252 million years ago)', 'The largest mass extinction known. Most species in the sea disappear, probably because of enormous volcanic eruptions in Siberia.'],
  ['earth', ago(233000000), 1, 1, 'The first dinosaurs (about 233 million years ago)', 'Dinosaurs appear on the supercontinent Pangaea.'],
  ['earth', ago(200000000), 1, 1, 'Pangaea breaks apart (about 200 million years ago)', 'The supercontinent splits, and the Atlantic Ocean begins to open.'],
  ['earth', ago(66000000), 1, 1, 'An asteroid ends the age of dinosaurs (66 million years ago)', 'It strikes at Chicxulub, in what is now Mexico. About three quarters of all species die out. Birds are the dinosaurs that remain.'],

  ['stone', ago(3300000), 1, 1, 'The oldest known stone tools (3.3 million years ago)', 'Found at Lomekwi in Kenya, and older than our own genus, Homo.'],
  ['stone', ago(1000000), 1, 1, 'Fire is put to use (about 1 million years ago)', 'Burnt bone and ash in Wonderwerk Cave in South Africa are among the earliest good evidence.'],
  ['stone', ago(300000), 1, 1, 'Homo sapiens (about 300,000 years ago)', 'The oldest known fossils of our own species come from Jebel Irhoud in Morocco.', { level: '3' }],
  ['stone', ago(60000), 1, 1, 'People spread out of Africa (about 60,000 years ago)', 'Some groups had left before, but most people outside Africa descend from this wave.'],
  ['stone', ago(45000), 1, 1, 'Pictures in caves (at least 45,000 years ago)', 'People paint animals on cave walls, among them the pigs of Sulawesi in Indonesia.'],
  ['stone', ago(11700), 1, 1, 'The last ice age ends (11,700 years ago)', 'The climate warms and settles, and the seas rise.'],
  ['stone', bce(9500), 1, 1, 'Farming begins (about 9500 BCE)', 'People of the Fertile Crescent start to grow wheat and barley. Farming is later invented separately in China, New Guinea, Africa and the Americas.'],
  ['stone', bce(3500), 1, 1, 'The wheel (about 3500 BCE)', 'The first wheeled wagons appear in Mesopotamia and in Europe.'],

  ['ancient', bce(3300), 1, 1, 'Writing is invented in Sumer (about 3300 BCE)', 'Marks pressed into clay to keep accounts grow into cuneiform. Egyptian hieroglyphs appear at about the same time.', { level: '4' }],
  ['ancient', bce(3100), 1, 1, 'Egypt becomes one kingdom (about 3100 BCE)', 'Upper and Lower Egypt are united, by tradition under King Narmer.'],
  ['ancient', bce(2600), 1, 1, 'Cities of the Indus valley (about 2600 BCE)', 'Mohenjo-daro and Harappa flourish, with straight streets and drains.'],
  ['ancient', bce(2560), 1, 1, 'The Great Pyramid of Giza (about 2560 BCE)', 'Built for King Khufu. It stays the tallest building in the world for more than 3,800 years.'],
  ['ancient', bce(1750), 1, 1, 'The Code of Hammurabi (about 1750 BCE)', 'The king of Babylon has his laws carved in stone.'],
  ['ancient', bce(1250), 1, 1, 'Oracle bones in China (about 1250 BCE)', 'Questions to the ancestors of the Shang kings, scratched into bone, are the oldest known Chinese writing.'],
  ['ancient', bce(776), 7, 1, 'The first recorded Olympic Games (776 BCE)', 'Held at Olympia in Greece, by tradition.'],
  ['ancient', bce(753), 4, 21, 'Rome is founded (753 BCE, by tradition)', 'Roman legend gives the date as 21 April, and the founder as Romulus.'],
  ['ancient', bce(508), 1, 1, 'Democracy in Athens (about 508 BCE)', 'The reforms of Cleisthenes give the citizens of Athens a say in how they are ruled.'],
  ['ancient', bce(323), 6, 11, 'Alexander the Great dies (323 BCE)', 'His empire reaches from Greece to India. His generals divide it between them.'],
  ['ancient', bce(221), 1, 1, 'China’s first emperor (221 BCE)', 'Qin Shi Huang unites the warring states.'],
  ['ancient', bce(44), 3, 15, 'Julius Caesar is killed (44 BCE)', 'Senators stab him on the Ides of March. The Roman Republic does not survive the wars that follow.'],

  ['ce', 79, 8, 24, 'Vesuvius buries Pompeii', '24 August is the date handed down. Finds in the ash suggest that it was in October.'],
  ['ce', 105, 1, 1, 'Paper is made known in China', 'The court official Cai Lun reports a way to make paper from bark, rags and nets.'],
  ['ce', 476, 9, 4, 'The last emperor in Rome', 'Romulus Augustulus is deposed, the usual date for the end of the Western Roman Empire. The eastern half lasts almost another thousand years.'],
  ['ce', 622, 7, 16, 'Year 1 of the Islamic calendar', 'Its years are counted from the Hijra, Muhammad’s move from Mecca to Medina.'],
  ['ce', 820, 1, 1, 'Algebra gets its name (about 820)', 'Al-Khwarizmi writes his book on al-jabr in Baghdad.'],
  ['ce', 1054, 7, 4, 'A new star in the sky', 'Astronomers in China record a supernova that can be seen by day. What is left of it is the Crab Nebula.'],
  ['ce', 1100, 1, 1, 'Polynesians settle Hawaiʻi (about 1100)', 'Voyagers cross thousands of kilometres of open ocean, steering by stars, swells and birds. Estimates run from about 1000 to 1200.'],
  ['ce', 1206, 1, 1, 'Genghis Khan unites the Mongols', 'His heirs will rule the largest empire on connected land that there has ever been.'],
  ['ce', 1215, 6, 15, 'Magna Carta', 'King John of England has to agree that the king, too, is bound by law.'],
  ['ce', 1324, 1, 1, 'Mansa Musa’s journey to Mecca', 'The ruler of Mali gives away so much gold in Cairo that its price falls.'],
  ['ce', 1347, 10, 1, 'The Black Death reaches Europe', 'Plague kills a third of Europe’s people or more within a few years, and many in Asia and North Africa.'],
  ['ce', 1438, 1, 1, 'The Inca Empire grows (about 1438)', 'Under Pachacuti, Cusco begins to rule much of the Andes.'],
  ['ce', 1453, 5, 29, 'Constantinople falls', 'The Ottomans under Mehmed II take the city, and the Eastern Roman Empire ends.'],
  ['ce', 1455, 1, 1, 'Gutenberg’s Bible (about 1455)', 'Printed in Mainz with movable metal type, which had been used in Korea before. Books become cheaper all over Europe.'],
  ['ce', 1492, 10, 12, 'Columbus reaches the Americas', 'Lasting contact begins. For the peoples who live there it brings conquest and disease.'],
  ['ce', 1522, 9, 6, 'The first voyage round the world', 'One of Magellan’s five ships, the Victoria, comes home to Spain under Juan Sebastián Elcano.'],
  ['ce', 1610, 1, 7, 'Galileo sees the moons of Jupiter', 'Points of light that circle another planet show that not everything goes round the Earth.'],
  ['ce', 1687, 7, 5, 'Newton’s Principia', 'One law of gravity for a falling apple and for the Moon.'],
  ['ce', 1769, 1, 5, 'James Watt’s steam engine', 'His patent makes steam power practical, and helps the Industrial Revolution along.'],
  ['ce', 1776, 7, 4, 'The American Declaration of Independence', 'Thirteen British colonies declare themselves free.'],
  ['ce', 1789, 7, 14, 'The storming of the Bastille', 'The French Revolution breaks out in Paris.'],
  ['ce', 1804, 1, 1, 'Haiti becomes independent', 'The only revolution of enslaved people that founded a state.'],
  ['ce', 1859, 11, 24, 'On the Origin of Species', 'Charles Darwin explains evolution by natural selection.'],
  ['ce', 1893, 9, 19, 'Women win the vote in New Zealand', 'The first self-governing country where women can vote for parliament.'],
  ['ce', 1903, 12, 17, 'The first powered flight', 'The Wright brothers fly for 12 seconds near Kitty Hawk.'],
  ['ce', 1914, 7, 28, 'The First World War begins', 'It lasts until 11 November 1918.'],
  ['ce', 1928, 9, 28, 'Penicillin is discovered', 'Alexander Fleming notices that mould kills the bacteria in a dish.'],
  ['ce', 1939, 9, 1, 'The Second World War begins in Europe', 'Germany invades Poland. China and Japan had been at war since 1937.'],
  ['ce', 1945, 9, 2, 'The Second World War ends', 'Japan signs its surrender. Tens of millions of people have died, six million of them Jews murdered in the Holocaust.'],
  ['ce', 1945, 10, 24, 'The United Nations is founded', 'Fifty-one countries join to keep the peace.'],
  ['ce', 1947, 8, 15, 'India becomes independent', 'British India is divided into India and Pakistan, which became independent the day before.'],
  ['ce', 1953, 5, 29, 'The top of Mount Everest', 'Tenzing Norgay and Edmund Hillary are the first known to reach it.'],
  ['ce', 1957, 10, 4, 'Sputnik 1', 'The Soviet Union launches the first artificial satellite, and the Space Age begins.'],
  ['ce', 1961, 4, 12, 'The first person in space', 'Yuri Gagarin circles the Earth once, in 108 minutes.'],
  ['ce', 1969, 7, 20, 'People walk on the Moon', 'Neil Armstrong and Buzz Aldrin land with Apollo 11, while Michael Collins circles above.'],
  ['ce', 1977, 9, 5, 'Voyager 1 is launched', 'It passes Jupiter and Saturn and carries a golden record with sounds of Earth. In 2012 it is the first craft to reach the space between the stars.'],
  ['ce', 1980, 5, 8, 'Smallpox is declared gone', 'The first human disease ever to be wiped out, by vaccination all over the world.'],
  ['ce', 1989, 11, 9, 'The Berlin Wall opens', 'The Cold War is coming to its end.'],
  ['ce', 1990, 4, 24, 'The Hubble Space Telescope is launched', 'It sees far into the universe from above the air.'],
  ['ce', 1991, 8, 6, 'The World Wide Web goes public', 'Tim Berners-Lee invites everyone to try it.'],
  ['ce', 1994, 4, 27, 'South Africa votes', 'The first election in which everyone may take part ends apartheid. Nelson Mandela becomes president.'],
  ['ce', 1995, 10, 6, 'A planet around another Sun-like star', 'Michel Mayor and Didier Queloz announce 51 Pegasi b.'],
  ['ce', 2000, 11, 2, 'People live in space', 'The first crew moves into the International Space Station.', { level: '5' }],
  ['ce', 2003, 4, 14, 'The human genome is read', 'The Human Genome Project is declared complete. The last gaps are filled in 2022.'],
  ['ce', 2015, 9, 14, 'Ripples in space', 'The LIGO detectors measure gravitational waves for the first time, from two black holes that merged.'],
  ['ce', 2019, 4, 10, 'The first picture of a black hole', 'The Event Horizon Telescope shows the shadow of M87*.'],
  ['ce', 2020, 3, 11, 'COVID-19 is declared a pandemic', 'Much of the world stays at home, and vaccines are made in record time.'],
  ['ce', 2021, 12, 25, 'The James Webb Space Telescope is launched', 'It sees galaxies as they were within 300 million years of the Big Bang.'],
  ['ce', 2026, 4, 1, 'Artemis II sets out for the Moon', 'Four astronauts fly round the Moon and come back on 10 April, the first people to go there since 1972.'],
  ['ce', 2061, 7, 28, 'Halley’s Comet comes back (expected)', 'An event that is still to come: the comet will be nearest to the Sun. It was last here in 1986.'],

  // Firsts on other worlds
  ['ce', 1969, 7, 20, 'Apollo 11 lands', 'The first people on another world, in the Sea of Tranquility.', { on: 'Moon' }],
  ['ce', 1972, 12, 14, 'The last people leave, for now', 'Apollo 17 lifts off. Eugene Cernan was the last to leave a footprint.', { on: 'Moon' }],
  ['ce', 1974, 3, 29, 'Mariner 10 flies past', 'The first visit by a spacecraft.', { on: 'Mercury' }],
  ['ce', 1970, 12, 15, 'Venera 7 lands', 'The first craft to send data from the surface of another planet.', { on: 'Venus' }],
  ['ce', 1976, 7, 20, 'Viking 1 lands', 'It sends the first clear pictures from the surface, and works for more than six years.', { on: 'Mars' }],
  ['ce', 2021, 2, 18, 'Perseverance lands', 'A rover that looks for signs of past life. It brought the helicopter Ingenuity, the first aircraft to fly on another planet.', { on: 'Mars' }],
  ['ce', 1979, 3, 5, 'Voyager 1 flies past', 'It finds a faint ring, and volcanoes on Io.', { on: 'Jupiter' }],
  ['ce', 2004, 7, 1, 'Cassini arrives', 'The first craft to orbit Saturn. It stays for 13 years.', { on: 'Saturn' }],
  ['ce', 2005, 1, 14, 'Huygens lands', 'The most distant landing there has been, on a plain with pebbles of ice.', { on: 'Titan' }],
  ['ce', 1986, 1, 24, 'Voyager 2 flies past', 'Still the only visit there has been.', { on: 'Uranus' }],
  ['ce', 1989, 8, 25, 'Voyager 2 flies past', 'Still the only visit there has been.', { on: 'Neptune' }],
  ['ce', 2015, 7, 14, 'New Horizons flies past', 'It shows mountains of ice and a heart-shaped glacier.', { on: 'Pluto' }],
];
