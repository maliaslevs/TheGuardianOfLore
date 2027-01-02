import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { GraduationCap, X, Check, ChevronDown } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { isTutorialUniverse } from '@/lib/tutorialUniverse';
import { useTutorialSpot } from '@/lib/tutorialSpot';

// The tutorial guide: a panel in the corner of every page (drag it by its title) while you are in
// the tutorial universe (and on the pages shared by all universes, such as
// the Multiversal Library, after visiting it). It says what the page you are
// on does; any step in the list can be opened to read about it.

// Steps in tour order. `match` is tested against the path (most specific
// steps are checked first, see MATCH_ORDER); `spot` is what a page has open
// inside it (see lib/tutorialSpot.js) and wins over the path. Steps with
// neither are read from the list (they live inside other pages).
const TUTORIAL_STEPS = [
  { part: 'Start here',
    id: 'home', title: 'Universe Home', match: /^\/universe\/[^/]+\/home/,
    description: 'Each universe has a home page. Universe Tools open the universe-wide Lore Library, Timeline, Taxonomy, Resource Bank, Languages, Boards, Documents, Series & Misleads, Planetary Registry and Images, in the universe’s own theme. Bodies in the Universe is a folding tree from super-galaxies down to moons; Manage Universe (galaxies, systems, bodies, templates, trade) and Pocket Universes sit here too. Every section folds away, and the sidebar jumps to each one. The app can be open in several windows at once, such as a map beside a document: use the arrow button at the foot of the sidebar, or your profile menu. In the desktop app, Ctrl or Cmd + N opens another window too.',
    tip: 'Press Open on the Universe View to go aboard, or unfold Bodies in the Universe to find the planet Verdania.',
  },
  {
    id: 'universe', title: 'Universe control room and 3D view', match: /^\/universe\/[^/]+\/?$/,
    description: 'Opening a universe puts you in its 3D control room: a spaceship to begin with, or any other kind of room. Its screens and furniture open the Lore Library, Timeline, Boards and the rest, and a hologram shows your solar systems. The Space Hatch takes you out among the planets: fly with W A S D, E and Q for up and down, Shift for speed. Click a planet to read about it and enter it. Classic view leaves the room for the plain pages.',
    tip: 'Open Go to, choose the Space Hatch, and fly to the green planet Verdania.',
  },
  {
    id: 'registry', title: 'Planetary Registry', match: /^\/universe\/[^/]+\/registry/,
    description: 'Every planet, moon and star by solar system, with buttons for its settings, appearance, orbit and civilization level. Appearance holds the surface designer: palettes of up to eight colours, patterns, clouds, glow and ready-made looks.',
    tip: 'Open Verdania’s appearance and give it another pattern.',
  },
  {
    id: 'world', title: 'Planet page', match: /^\/world\/[^/]+\/?$/,
    description: 'A planet’s page gathers its tools: the Planetary Control Room, Map Studio, Lore Library, Timeline, Taxonomy, Resource Bank, Careers, Boards and Documents, plus Settings. Some tools unlock with the planet’s civilization level: Taxonomy at Level 1, the Resource Bank and Careers at Level 3. Ask the Librarian answers questions about everything you have written for this planet. Your work saves by itself; the Save button, or ⌘S (Ctrl+S on Windows), saves everything at once and tells you if something couldn’t be saved.',
    tip: 'Open the Lore Library first: the tutorial cards there show what cards can hold.',
  },
  { part: 'Your lore',
    id: 'lore', title: 'Lore Library', match: /^\/world\/[^/]+\/lore\/?$/,
    description: 'Every lore card for this planet: characters, locations, factions, species, artifacts, events, religions, deities, magic systems, food recipes, spells and rituals, illnesses, curses, and categories of your own. Filter, search, switch between grid and list, and select several cards (hover and tick, or Shift/⌘-click) to export, copy or delete them together.',
    tip: 'Open “Aria Thornwood” to see a character card.',
  },
  {
    id: 'card', title: 'Lore cards', match: /^\/world\/[^/]+\/lore\/[^/]+/,
    description: 'A card’s fields follow its planet’s template. Many are dropdowns that pick other cards, planets, languages, careers, trade products or currencies, and link to them. Any mention of another card’s name links to it, with a preview on hover. Cards have picture galleries, long-text sections, attached PDFs, relationships, and the maps they are pinned on. Places list their trade goods and local prices. Share gives a copy of the card to other people, on the community page or as a file.',
    tip: 'Click Edit and look at a field’s dropdown, or open the Elmsreach card to see its Primary Currency and Local prices.',
  },
  {
    id: 'creator', title: 'Character creator (3D)',
    description: 'A character card has an Appearance section that opens the 3D creator, with a tab each for people, features, face, body, parts, hair, outfits, gear and pose. Every character belongs to a species, and begins with the model on that species’ card. Open a species card and press Change (or Create model) to make its typical models, up to six, and to set under Limits how small and how large anyone of that species can be. Under People, choose one of those models, or take the hair and clothes of a ready-made person. Nearly every choice is a small picture in this character’s own colors, with the colors beside it. A species can start from a dozen or so kinds (human, elf, demon, fairy, orc, merfolk and more), and Features has the ears, horns, tusks, wings and tails. Merfolk are a species of their own, with the tail of a fish in colors you choose: they swim and cannot walk on land, where they sit with their tail beside them. Under Legs on land, in Features, a potion, spell, amulet, gift or curse of your own can give them legs: name it, choose the color of its light, how long it lasts, what it costs, and whether the tail comes back in the water. Under Parts, build a hybrid: upload or choose a model and take its arms, another’s legs and a third’s head, or add wings, a tail or shoulders. Whole models are taken apart at their joints for you, and Fit turns, moves and sizes each part. Under Face, choose a face shape, eyes, brows, nose, mouth, lips and an expression, and add birthmarks, freckles, blush, eye shadow or face paint; Fine-tune opens the sliders for each, such as cheekbone height, iris size or how uneven the two sides are, and Style there goes from natural to storybook. Skin has an undertone (cool, neutral, warm or olive) and any tone from the lightest to the deepest. Under Body, choose a body type and figure, then set height, softness, muscle and the size of every part, from shoulders to feet: clothes follow, and Reset proportions takes you back. In the Pose tab, start from one of more than ninety ready-made poses, then pull the dots on the figure or turn a joint with its rings or sliders, shape the hands, and keep poses of your own for any character. The body is jointed, and every part can be sized on its own (both sides together or apart) with its own muscle, fat and colour. Bring your own 3D part models from Blender, or a whole character with bones inside (from Mixamo, Blender, Unreal, VRoid…), which takes the same poses and holds the same gear. A person without bones gets some from the app, so it walks and can be posed; if something bends in the wrong place, pull its joints right with Adjust its joints. If a sword, flower or other thing floats beside an uploaded character, it is saved as gear by itself, for any character to hold. The Hair, Outfits and Gear tabs each have an upload button for hair, clothes, shoes, hats and accessories of your own: hair is fitted to the head and clothes to the body, whatever its shape, and they move with it. The Outfits tab also has clothes to put together at once: tunics, robes, a leather vest, chainmail and plate armor, and for every day a shirt with rolled sleeves, an open jacket, shorts, trousers, skirts, shoes and boots, with a crown, circlet, hood, wizard hat or helmet on top. Main cloth colors the garment and Accent cloth its trim, trousers or skirt; a cape is under Gear. Whatever goes in a hand is taken by its handle and the fingers close round it; to change that, press Set the hand on it in the Gear or Pose tab, then pull the arrows and rings to move and turn it, choose a hand shape or bend each finger, and keep the grip for this character or for everyone who holds it. You can also download the character as a .glb file.',
    tip: 'Open Aria Thornwood’s card and press Create appearance (or Customize) in its Appearance section.',
  },
  {
    id: 'fashion', title: 'Fashion studio',
    description: 'Design clothes of your own for your characters. In the character creator, open Outfits and press Design clothes, or press the same button in the Multiversal Library under 3D Models. Four steps run along the top. Shape: a top, dress, skirt or trousers, or begin with a ready design such as a T-shirt, jeans, sundress, laced tunic or velvet gown. Cut: neckline, sleeves, fit, length and fullness. Fabric: cotton, denim, knit, linen, wool, velvet, silk or leather, with Quick colors for one click, or your own colors and patterns. Finish: trim along the edges, and a laced bodice, belt or shirt underneath where they suit. The clothes are sewn to fit whoever tries them on, which takes a few seconds, and Stand, Walk and Sit show how they move. Saved clothes hang in Your wardrobe under Outfits, for every character in every universe; the pencil on one opens it again.',
    tip: 'Begin with Sundress, pick a square under Quick colors, then press Walk.',
  },
  {
    id: 'species', title: 'Creatures and sea life',
    description: 'Every habitable planet begins with a species card for each of 169 sea creatures, from clownfish, seahorses and jellyfish to turtles, dolphins, sharks and whales, and they swim in its waters. They stay out of your recent cards until you change one. On any species card, Shaped like switches between a person, with typical models for its characters, and a creature. A creature has a 3D look: press Customize to make a creature of your own, choose one of the built-in sea creatures or upload a model. Make a creature starts from a horse, wolf, dragon, centaur, alien or another of fifteen, or from Surprise me; then you change its build and size, its head, eyes, ears and horns, its legs, feet, wings and tail, and its coat, pattern and colors. A four-legged one can carry the upper half of a person, like a centaur. It stands, walks, runs, flies, eats and lies down by itself. For the others you can change every color, set its size and how it moves, and say whether it swims in the planet’s waters, where it lives, how many keep together and whether it is good to eat. An uploaded model with legs or wings, or shaped like a snake, comes to life by itself: the app finds its joints, and it stands, walks, runs, eats, lies down or flies. Under Size, Its joints and movement opens a window where you pull the joints into place, add or remove some, choose another body such as six legs, swap head and tail, and set its speed, steps, tail and wings. If the file has bones or movements of its own, they are used. Creatures you make, and uploads that come to life, also roam the planet: On land chooses their country, such as forests, mountains or deserts, how often you meet them, how many keep together, and whether they let you come close, keep their distance, run off, or come over to look at you. Sea life, above the species in the Lore Library, sets how many creatures there are and how large, turns any kind on or off, and says how many shipwrecks lie on the sea bed. Four creatures out of the old stories, a sea serpent, a hippocampus, a kraken and a turtle as large as an island, are only there if you let them in. Cards you delete stay deleted, and Sea life can bring the missing ones back.',
    tip: 'In the Lore Library choose Species, open any species card, pick A creature and press Customize, then Make a creature › Surprise me.',
  },
  {
    id: 'import', title: 'Bringing in what you have', match: /^\/world\/[^/]+\/settings\/files/,
    description: 'Already have notes? “Bring in your existing lore” has a Word template for each kind of card, and more for things such as timelines, languages and careers. Fill one in, or upload your own Word, Google Docs, Notion, Obsidian or text files. You see every card it found, and anything it couldn’t match, before a thing is saved. This page also holds the planet’s map files and body part models.',
    tip: 'Press Template beside Character & People, write one character in it, and upload it here.',
  },
  {
    id: 'timeline', title: 'Timeline', match: /\/timeline/,
    description: 'Events in order, dated in the planet’s own calendar, grouped into eras and linked to lore cards. Eras can be added between others, and later eras move to stay after their events. “Storylines and plot holes” on a planet’s timeline follows one character, place or faction through its events, moves or reorders them, and points out what doesn’t add up. The universe timeline shows every planet’s events, with a switch for each planet. Beside the star date you see what day it is there now, with a way to compare it with other worlds.',
    tip: 'Open the tutorial events, then add one of your own.',
  },
  {
    id: 'multiverse', title: 'The Akashic Records', match: /^\/multiverse\/?$/,
    description: 'All your universes as open doors in a round hall in 3D, with bookcases between them. Through each door you see a glimpse of that universe: its own cover picture if it has one, otherwise a landscape that suits its theme. Right-click a door (on a phone, hold your finger on it) and press View to choose from eleven scenes, such as a galaxy, a castle in the clouds or a neon city, and to change them: another version, dawn or night, snow, petals or fireflies, and the colours. Or put a picture of your own there, or a 3D scene (a .glb file, or one of your 3D Models) that you look round as you walk past. What is behind a door lies there like a real place: it moves with you as you walk by, opens up as you come nearer, and whatever you place in it stands on its land. Click a door to step through; or walk there with W A S D and press E. M opens the same menu as a right click, for the door before you. A branch stands beside the universe it came from, joined to it by a golden thread, and Branch in the right-click menu begins a new one. With many universes the hall has more floors: climb the spiral stairs, by clicking them or walking up. The bookcases open the Multiversal Library. With AI on, the crystal ball in the middle speaks as the Lore Librarian: ask it about any of your universes, or say “take me to” one of them. Its other side, “Find a universe”, is there with AI off too: it finds any universe and brings you to its door, tells you what day it is on every world, ties the time of two worlds together, and lifts you to another floor. “Edit hall” furnishes it as you would any room, puts your characters and creatures in it, paints the furniture, gives the hall another theme or your own colours, and has the choice of who you walk about as. Click a piece of furniture while furnishing and choose what it “Opens”: a part of the Multiversal Library, one of your maps, or the Lore Librarian; a map table holds several maps. A door leads into its universe’s control room, and the first time you choose what kind of room that is. Every universe’s control room has a glowing door that leads back here, and in any room a piece of furniture can be the way back too: under Edit room, Decorate, click it and set “Opens” to the way back to the Akashic Records. A shut door creates a new universe; right-click one and press Door colour to give it a colour of its own. The magic mirror on the wall is the way out. “Branch map”, under Edit hall, shows the flat map instead; the app remembers which you like.',
    tip: 'Press “Enter in 3D” on the first screen or in the Multiversal Library, and click the crystal ball.',
  },
  {
    id: 'time', title: 'Time across worlds', match: /^\/multiverse\/time/,
    description: 'What day it is on every planet of every universe at the same moment, and how many years pass there while one passes here. “Tie two worlds” sets how fast time runs on a planet, or in a whole universe, compared with any other: for every year on Earth, a hundred years there. From then on its star date, its clock and the date of its new events keep to that by themselves. You can let two dates fall together, look at any date instead of today, and untie a world again. The Lore Librarian can do all of this too, on every planet and in every room, so there is no need to go back to the Records: ask it what day it is on any of your worlds, or tell it how two worlds compare. The crystal ball in the Akashic Records shows the day on every world and leads to this page, and so does the link beside the star date on a planet’s timeline. For a familiar place to start, everyone has Universe A on the first screen: the real universe, with the Milky Way, the Solar System, and Earth with its known history. Work or play in it, or delete it, and it stays away. To have it again, choose “Our universe” when you create a new one.',
    tip: 'Press Tie two worlds, and let ten years pass on Verdania for every year on another planet.',
  },
  {
    id: 'boards', title: 'Boards', match: /\/boards/,
    description: 'Boards are canvases for planning: place lore cards, notes, headings, pictures, links, maps, events, documents, tables and columns, join them with labelled arrows, and draw on them. 3D figure puts a character, a creature, one of your models or any other thing from the 3D Models on a board: turn it, pull its arms and legs into a pose, add others for a fight or a scene, choose what is behind them, and take a picture for your Images. Hover over its card for Another pose, or over a character’s card to put them on the board in 3D. Each board has its own theme. Auto-link family draws the family tree between character cards.',
    tip: 'Open the “Tutorial board”, then double-click an empty spot to add something.',
  },
  {
    id: 'documents', title: 'Documents', match: /\/documents/,
    description: 'Write documents in the app, import Word and Pages files, or upload PDFs and mark them up. Chapters, in the side panel, lists every Heading 1: drag one to move it with all its text, or rename, join, copy and delete it, group chapters into parts, and give each a status and notes only you see. The Pages button lays the document out for a printed book: a Book spread, ready-made looks, borders, ornaments, title designs, decorated first letters, old paper and a page listing the chapters. Under Colours, give the pages and everything on them their own colours, for the whole book, one chapter or a single page; double-click something on a page to find its colour. Text and the border’s line both go around the shape of a picture you place on a page. Words from the languages of any planet in the same universe count as spelled correctly, also ones you have only just added, and highlighting them shows what they mean. Spreadsheets hold lists, prices and stats with formulas, new or from Excel and CSV files. Ask the Librarian, in the bar at the top, opens the Lore Librarian beside your page; select some words first to ask about just those. Cover, spine & series, in a document’s ⋯ menu, gives it a cover picture and chooses the colour of its title on the bookshelves in your 3D rooms; in a room, the palette beside each book under Go to › Documents does the same. Keep it all in folders and link it to cards, events, maps and boards.',
    tip: 'Write a page or two with a Heading 1, press Pages, and try the Grimoire look.',
  },
  {
    id: 'series', title: 'Series & misleads', match: /^\/universe\/[^/]+\/series/,
    description: 'Plan a series of books in one place. The plot holds the whole story and any sections you add; Books lists what happens in each, written or only planned (a document joins with Cover, spine & series in its menu, or from here). Misleads are the things readers should wrongly believe until the truth comes out, perhaps several books later: write down the false belief, the truth, where it begins and where it is revealed. None of it is ever part of a book. With the Mislead checker on in AI Settings, the Librarian reads your books in order and shows, with the words themselves, what leads readers on, what pushes too hard, what gives the truth away too soon and what wouldn’t be fair, and a table follows each mislead from book to book. The same list opens beside a book with the Misleads button in its side panel. With Librarian can make changes on, you can also just tell the Librarian about a mislead and it writes it down for you to approve.',
    tip: 'Press New series, plan three books, and add a mislead that begins in the first and comes out in the third.',
  },
  {
    id: 'economy', title: 'Resource Bank and Careers', match: /\/(economy|resource\/)/,
    description: 'The planet’s resources: food, materials, reagents, livestock and currencies. They come from places and species, go into recipes, and have prices in each kingdom. Currencies have exchange rates, so prices can be compared. The Careers tab starts with hundreds of real and fictional jobs in groups, with duties, skills and pay, all yours to change.',
    tip: 'Open Bloomtide Spice to see its prices by kingdom, then look through the Careers tab.',
  },
  {
    id: 'taxonomy', title: 'Taxonomy', match: /\/taxonomy/,
    description: 'Classify the species into ranks (Kingdom, Phylum, Class, Order, Family, Genus) for the whole universe or for one planet.',
    tip: 'Add a taxon at any rank.',
  },
  {
    id: 'librarian', title: 'Lore Librarian',
    description: 'The Librarian answers questions about your lore, like an oracle: it reads your cards, documents, timeline, boards, maps and languages, names its sources, and points out contradictions and gaps. It never writes new lore. Ask it from the planet page, the Lore Library, Documents, boards and the universe home page, or beside a document, spreadsheet or PDF while you work on it. It speaks from a cloud of coloured smoke, its words floating in it like a conversation. The palette at the top of the cloud changes the colours of the smoke and the words. While it thinks it tells you about how long the answer will still take, going by how long its last answers took on your device. You don’t have to wait: close it or go to another page, and a note tells you when the answer is there. Call it anywhere in the same universe to read it; the conversation stays until you close the app or start a new one. In a control room it is an object to click, such as a crystal ball or a desk bell, and in any room, also one on a floorplan, a piece of furniture can call it: under Edit room, Decorate, click the piece and set “Opens” to the Lore Librarian. The Librarian is only there while AI is on. AI is off until you turn it on in AI Settings (in the profile menu), where there is also a guide to setting up a free AI on your own computer. Checking the connection there only looks whether the AI is ready, without starting it, and the app asks you first when a model looks too big for your computer’s memory. There are also switches for four extra helpers: a Librarian that can make changes for you to approve, talking to your characters, a continuity checker for your chapters, and a checker for the misleads you plan. With the first one on, it can also bring one document in line with another: ask it to update the classrooms in a class schedule from a class book, and it lists every cell before and after, for you to tick. It can change written documents and spreadsheets, not PDFs. Which AI is best? Claude (Anthropic) reads the most lore at once and is the most careful; it needs an API key, and you pay for what you use. The best free one is gemma4 in Ollama, which runs privately on your own computer, in a size that suits its memory: gemma4:e4b-it-qat for 16 GB, and larger ones from 24 GB. The guide in AI Settings lists them. An answer often takes a minute or two. Avoid older small models such as nous-hermes2, which can’t hold enough to read your lore.',
    tip: 'On the planet page, press Ask the Librarian and ask “What currency does Elmsreach use?”',
  },
  { part: 'Maps',
    id: 'map3d', title: 'Map Studio: the 3D map', match: /^\/world\/[^/]+\/map/, spot: 'map3d',
    description: 'Landmasses open in 3D Relief. Drag to move, right-drag to turn, scroll to zoom right down to the doorsteps. The tools are along the bottom: Travel flies to a spot, Roads lays roads (click a road to see its points and drag them, or pull a small dot between two to curve it; the Curve slider goes from sharp corners to one sweeping curve; over water it becomes a bridge). Choose what a road is paved with from pictures of the same floors that rooms have. Start or end a road on another to join them, click a crossing with Roundabout to make one, and Pave between fills the space inside connected roads, for a market square. Walls draws a great wall, city wall, wall of ice, hedge, palisade or fence anywhere on the land, point by point like a road: set its height and color, click its first point to close it all round, and where a road crosses it a gate opens. Measure gives distance, area, a landmass’s size, or the climb. Every place has a pin; click it for its panel, with Go to it and Walk there. Close to the ground, grass, earth, sand, snow, rock and bark each have their own texture, the sea has the colors you painted on the globe, and far hills fade into the haze; if that is slow on your device, set 3D detail to Plain. Layers shows and hides things. Your own creatures roam here in herds, each in its kind of country: they walk, graze, rest and fly, and keep their distance when you walk up to them, unless their card says they are curious: then a few of the herd come over and look at you. Find, under Creatures that roam here in Layers, flies to the nearest; click one for its species card, or press Walk there. The other landmasses of the planet lie around the open one, with the sea between them: scroll out, or press the globe button at the lower right to see them all, and click a name to fly there. A sea lane (Roads, Sea lane) can run from one land across the sea to another. Build works out there too: put a town, city or kingdom down in the open sea and it stands on the sea bed, on a new map of that stretch of sea, or put it on another land and that land opens with it. “Other lands and the open sea” under Layers hides all this. The list on the left holds landmasses, islands and floating islands, with the kingdoms, cities, towns and buildings on each.',
    tip: 'Click The Gilded Stag’s pin and press Go to it to fly down to the inn.',
  },
  {
    id: 'land', title: 'Shaping the land',
    description: 'Land, on the 3D map, has three tabs. Sculpt raises, lowers and smooths, and makes mountains, canyons, lakes, islands, beaches, cliffs of the height you choose, caves dug into the side of the rock (hold to go deeper, move to steer; Walk takes you inside), and terraces with a step height. It works at any size: zoom in and make the brush small to level the ground for a village, cut a lane or a harbor, or raise a single hill. The Lake brush also works high up: Dig makes a pond or mountain lake, Fill puts water in a hollow or valley, and Drain lets it out. Cut through the bank and the water runs down. Paint lays down biomes; unpainted land picks its own by height and climate. Trees plants woods, single trees and crops in rows, with a Blend brush for the edges, and saves your own brushes. Each biome grows its own trees, which you can choose, and painting one over a wood you planted replaces those trees. Undo is always there.',
    tip: 'Choose Land › Sculpt › Cliff, set a height, and draw a line near the shore.',
  },
  {
    id: 'explore', title: 'Exploring the whole planet', spot: 'explore3d',
    description: 'Globe, at the top of Map Studio, has three views: View, Arrange and Explore. Explore is the whole planet in 3D, with every landmass where your globe has it and the sea in the colors you painted, from space down to the waves. It is only for looking, so nothing can be changed by accident. Drag to turn the planet and scroll to go down, on land or at sea; Go there takes you to any spot you click. Fly keeps you moving: hold and drag to steer, or use W A S D, with Shift to go faster. The higher you fly, the faster you travel, so climb to cross an ocean. Go to finds any land, sea or place. Layers has the names, borders, roads and the height of the mountains. Open, at the top, takes you to that landmass’s own 3D map at the same spot, to walk there or change something.',
    tip: 'Choose Globe › Explore, press Fly, and cross the sea from one landmass to another.',
  },
  {
    id: 'map', title: 'Map Studio: the 2D map', spot: 'map2d',
    description: 'Edit in 2D, or the 2D switch at the top, opens the flat map. Its modes are along the bottom: Review to look, Sculpt for the land and rivers, Elements for pins, landforms, portals and biomes, Borders for kingdoms, Roads for roads, canals and trade routes (all of them can curve, as a whole or at a single point; roads can be joined, turned into roundabouts, and the space between them paved; the undo and redo arrows beside its tools, or ⌘Z, take back anything done to the roads, also a deleted one, and the 3D map has the same arrows at the top of its Roads panel), Labels for curved names, and Measure. In Labels, Name the coast finds the bays, straits, capes and islands you have drawn and suggests a name for each; you keep, change or skip them. Display and Generate are menus. The download arrow at the top saves the whole map as a PNG or JPEG picture, floorplans too. Eras, at the top, let the map change over time. Click a pin to give its place a Founding date and a Fall date: it shows in every era from the one to the other. Everything you do here shows on the 3D map, and the other way round; volcanoes, caves, waterfalls and other landforms stand there at their true size, and show on the globe too. Zoom in on a coast or a river in 3D to see the water move.',
    tip: 'Choose Elements › Place and put down a volcano, then switch to 3D Relief to see it.',
  },
  {
    id: 'towns', title: 'Buildings, towns and kingdoms', spot: 'town',
    description: 'Build, on the 3D map, places things at their true size. Ready-made has more than 200 designs, from cottages and castles to windmills and ships; any of them can become a floorplan with rooms. Every boat can be boarded: click one, by itself, at a dock or in a harbour, and press Go aboard. You choose what is inside, and it can be far bigger than the boat: a cottage, a mead hall, a great library, a whole galleon or a floorplan of yours. Upload a building of your own turns a 3D model file into one more: click its front door, say how wide it is, and it joins Yours. Scroll while you place or move a building to turn it, or with the pointer on one you have chosen; Shift turns it finer. Go close and its stone, boards, bricks, tiles or thatch show; choose the colour of its walls, roof, woodwork, stonework, windows and sails, and of each boat moored at a dock, what its walls and roof are made of, and how much grime and rain have marked it. New hamlet, town, city and kingdom each get a map of their own. Border draws round a piece of land and makes a town or kingdom of what stands inside. Click a town that stands on the map to give it a border, or to change the one it has: drag its corners, add or take some away, and put a hedge, fence or wall on it, or no wall at all. By the sea, walls and borders stay open along the water. A town can be up to two miles across. Its own map grows with it, and buildings on the land inside the line join the town. On a town’s map, lay out streets, fill them with houses, and add walls; More room on every side, under Border, makes the map larger. A building or floorplan taken off a map is kept: find it in the list on the left, marked Not on a map, or under Build, Places, and put it back. A town whose pin stands in the sea is built under water.',
    tip: 'Choose Build › Ready-made, pick a cottage, and set it down beside the inn.',
  },
  {
    id: 'walk', title: 'Walking, the clock and seasons',
    description: 'Walk puts you on the ground at true size: W A S D to walk, Shift to run, drag to look round, and walk into a door to go inside. Where a door lies above the ground, steps lead up to it by themselves, as many as the slope needs. Decorate, beside Walk as, opens the same furnishing and painting tools as in the rooms: put benches, lamps, statues, plants, pictures and your own 3D models on the ground, on house walls or on the bed of the sea, drag and turn them, and they stay on the map. Beside a boat, look at it and press E to go aboard; Leave the boat, under Go to, brings you back out next to it. With Walk as you go about as one of your characters, seen from behind; V switches to their eyes. It works in the rooms too. Time runs by itself: the sun rises, crosses the sky and sets, and the moon and stars come out. Seasons come from the planet’s own calendar, with snow, blossom, falling leaves and fields that ripen. Clock jumps to sunrise, noon, sunset or night, or to a date, plays a whole day in under a minute with Watch a day, and pauses or turns time off. A day takes 24 minutes unless you choose otherwise.',
    tip: 'Click The Gilded Stag’s pin, press Walk there, and go in by its front door.',
  },
  {
    id: 'water', title: 'Swimming and fishing',
    description: 'While walking on the 3D map, go into the sea or a lake and you swim. Look where you want to go and press W, with Shift to go faster; C or Dive takes you down and Space or Up brings you back to the top. Under the water are the sea bed, corals, weeds and kelp, rock arches to swim through, hot vents and whale bones in the deep, now and then a shipwreck, and the planet’s own sea life, and as one of your characters you see them swim. You never run out of breath. Merfolk swim faster, with their tail, and stay in the water unless something gives them legs; those who live in a town by the water swim there. To fish, stand on a dock or a shore facing the water and press E, or Fish here: wait for the float to go under, then press E again to pull it in. Under water, E catches a small creature near you by hand. What you catch goes into My catch, where you can eat it, let it go, or give it to a town close by for its stores. Not everything is good to eat, and its card says so.',
    tip: 'Press Walk, choose a shore, face the water and press E.',
  },
  { part: 'Buildings and rooms',
    id: 'floorplans', title: 'Floorplans', spot: 'floorplan',
    description: 'Floorplans are maps of buildings: houses, inns, castles, temples, caves, docks, ships, spaceships, trains and carriages. Start from an empty sheet, a design from the pictures, or a control room. Draw walls and rooms, add floors above and below, and pick doors, windows, stairs and nearly 700 pieces of furniture from one searchable list. Its Shops and town type has what a village needs: cafés, bars, jewellers, banks, barbers, tailors, bakers’ and butchers’ counters, workshops, a post office, a school, a doctor and a court. Ready-made shops, from a coffee shop to a bank, come furnished with them. Double-click a wall to add a point and bend it. Water puts a swimming pool, pond, hot spring or fountain in any room: draw it point by point or as a rectangle or oval, curve it like a road or a wall, and choose its depth, edge, tiles and light. In 3D you can swim in it. In the list on the left, the arrow beside a town folds its floorplans away. Copy, cut and paste doors, windows and furniture with ⌘C, ⌘X and ⌘V (Ctrl on Windows) or the buttons beside them: onto another floor, another floorplan, or into a room in 3D. The Building panel changes the roof and the shape outside. For homes under the sea there are coral, shell and shipwreck pieces, rocks and sea plants, and a ready-made home in a wreck. Save as ready-made keeps a building to use again. Once a building stands on a map, the roads, shores, rivers, canals and neighbours round it show faintly behind its floorplan. Choose Place to drag it along them, move it a little with the arrow keys, or turn it with [ and ]: its place on the map changes with it. On the map, in the list on the right, hides the land or shows it again.',
    tip: 'Open The Gilded Stag from the map list, choose a room, and press Enter this room in 3D.',
  },
  {
    id: 'townlife', title: 'Town life, farms and animals', match: /^\/world\/[^/]+\/map/, spot: 'map3d',
    description: 'On the 3D map, click a city, town or village and choose Town life. Let characters move in, or let four settlers make a start: each finds a house, takes up their work, and then lives by themselves while the clock runs. They work, eat, sleep, talk and make friends. Go close and their faces show how they feel: they smile at a friend, frown at somebody they dislike and droop when they are tired, they look at whoever they talk with, and now and then at you. Woodcutters, miners, bakers, weavers and smiths make goods for the town, merchants trade with your other towns, and as more people come builders put up houses, a market and more. The Town tab shows all of that, and you can switch growing and trading off there. For a working harbour, choose Build, take a dock from Harbour under Ready-made and set it on the shore close to the town: fishers cast from the quay and go out in the boat (in a town by the sea or a lake without a dock they fish from the shore, and Stores names what they caught), dockworkers carry the cargo, and a trading ship sails to your other harbour towns. Its card is on the Town tab too. Add fields for the farmers to plough, sow and harvest, and paddocks with cows, sheep, goats, pigs, hens, ducks, geese, horses, donkeys, unicorns and beehives, each in the size you choose. Fields shows when each crop will be ripe, how much it will bring, what grew there before and what can be sown now: the same kind of crop twice running tires the soil, while beans, clover or a rest feed it. Sow next lists your own plants too, once you have set them up under What it grows. Milk becomes cheese, grapes wine and apples cider, hay feeds the animals longer, bees help blossom bear fruit, and a barn keeps food from going off. To work the land yourself, choose Walk, go to a field or a paddock and press E or the button for what needs doing. The animals graze, look about and watch whoever comes near. The Diary tells what happened. Pause time in this town, at the top of its panel and beside its button on the map, stops time there while the rest of the planet goes on; nobody grows hungry or older, and when you let it go on they carry on where they were. Go into a building that has a floorplan with rooms, and whoever is in there at that hour is in its rooms: asleep in the beds, at the table, by the stove, at a desk or with a book. They come and go through its doors, and use the furniture you have placed. Click one to see how they are or ask something of them; the button at the top says how many are in and in which room.',
    tip: 'Click somebody to ask them to do something, send them to a spot, or give them habits such as “When it rains: read at home”. Tick “Under my control” and they wait for you; untick it and they go back to their own life.',
  },
  {
    id: 'rooms', title: 'Walking through a building', match: /^\/world\/[^/]+\/room\//,
    description: 'Any room on a floorplan can be entered in 3D, and what you change here changes on the plan. Click a door or stairs to go through, and click things to use them: sit, sleep, cook, light a lamp. Edit room has the tabs: Decorate moves and adds furniture, set out by what it is for, with Style to see only one look. Characters & creatures puts your own characters in the room: choose what they sit or lie on, choose a pose, or press Pose by hand and pull the dots. It also has your creatures, those you made yourself too, and 25 animals to begin with, from a chick or a red fox to a lion, a centaur and a dragon: click one to let it live in the room. It wanders about, stays in its place or follows you, round the furniture and up the stairs, and has its own size and colors. Paint colours any surface, chooses what it feels like up close (wood, cloth, stone, brushed metal and more), how worn and dusty it is and how many fingerprints are on it, and changes what one wall is made of. From a yard or balcony it also paints any outside wall of the building you can see, one at a time or all together. Doors adds doors and windows. Copy, Cut and Paste in Decorate and Doors take a piece, a door or a window to any other room, with its size, colours and paint. A door can also lead to another building, planet or pocket dimension. Rooms can have curved, A-frame or glass ceilings. Stairs are made to match the room they lead to; choose some to change that, or to give them another railing or none.',
    tip: 'Open Edit room › Paint, click one wall, and make it greenhouse glass.',
  },
  {
    id: 'control', title: 'Planetary Control Room', spot: 'control',
    description: 'A 3D room where the furniture opens your lore. The bookcase opens as real books with pages to turn, the timeline unrolls as a scroll, maps unroll as clear line drawings that stay sharp as you zoom in, and boards hang on the wall. Every kind of room has its own objects for each tool, and Decorate has more of them, farm and space sets included: search for what one should open, such as timeline or languages. Under Edit room › Room, choose from 20 kinds: an office, a medieval tower, a sea ship, a treehouse, a dragon’s hoard and more, each with its own looks. Daylight comes in at the windows as the day goes by, and Ray tracing, on the same tab, sets how real the light, shadows and reflections are. 3D detail, beside it, is Plain, Balanced or Finest: how finely rooms, maps, planets and people are drawn on this device. It is under Layers on the 3D map too, and in the universe’s settings. Materials up close, further down the tab, has sliders for fine scratches, fingerprints, dust, grime, worn edges and highlights, and for the reflections and tint of window glass, or choose Like new, A little worn, or Old and dusty. Weather outside, there too, brings rain, storms, snow, mist or shooting stars to the windows. The Sound button turns on the room’s own sounds and the weather’s; Sound and movement has the volume, and Less stops what sways or falls, all through the app. Decorate adds and moves anything: pick a type of furniture, or search, and choose a Style if you only want one look (scroll while you drag a piece, or with the pointer on the chosen one, to turn it) and sets what a piece opens. Floorplan adds more rooms to walk into. Build out… turns it into a building, to put on your map. Classic view goes back to the plain page.',
    tip: 'Click the bookcase, then try another kind of room under Edit room › Room.',
  },
  { part: 'Everything else',
    id: 'settings', title: 'Planet settings', match: /^\/world\/[^/]+\/settings/,
    description: 'Planet settings hold the planet’s theme, its calendar with months and seasons, its civilization level, which tools are switched on, and Lore Card Templates: the fields each kind of card starts with, in order, with dropdowns you can edit and field types that pick cards, planets, languages, trade products, currencies or dates.',
    tip: 'Open Lore Card Templates and add a field to Location cards.',
  },
  {
    id: 'library', title: 'A universe’s own library', match: /^\/universe\/[^/]+\/library/,
    description: 'Everything on all the planets of one universe, laid out like a planet’s own pages: Lore Library, Resource Bank, Languages, Boards, Documents and Images, with links between them at the foot of the left column. Choose a planet at the top of that column to see only what is there. Something new goes on the chosen planet; with all planets showing, you are asked which one.',
    tip: 'Open the Lore Library from Universe Tools and choose Verdania in the Planet list.',
  },
  {
    id: 'multiversal', title: 'Multiversal Library', match: /^\/multiversal/,
    description: 'Everything across all your universes in one place: lore cards, the economy, languages, boards, documents, images and 3D models. Add, edit, delete and select several at once, copy cards and resources into another universe, share cards with other people, and filter by universe. The 3D Models tab has every character model, piece of furniture, plant, building, door and window: turn any of them round, upload your own, bring an uploaded creature to life with joints and movement, make a building of one, sort hair, clothes and gear into categories, and archive what you don’t use so the pickers stop offering it. Download any of them with the arrow on its card, or select several to get them in one .zip: your uploads come back as the files they were, everything else as a .glb for Blender and other 3D programs. The bin deletes what is yours: uploads, the 3D look of a character (their lore card stays) and saved buildings that stand on no map. The pencil opens a model to rename it; the pencil is there too when you add characters or your own models to a 3D room.',
    tip: 'Open the 3D Models tab, choose Decor, and make a category for your favourite furniture.',
  },
  {
    id: 'community', title: 'Community',
    description: 'The Community tab of the Multiversal Library holds lore cards that other people chose to share. Search them, read one, and bring it into your library on a planet of your choice: the copy is yours to change, and its citation says who shared it. To share your own, press Share on a card’s page, or select several cards and press Share. You see exactly what others will get before anything is sent. They see the name you choose, never your account or email. Links to your other cards, pictures from other websites and 3D models you uploaded stay behind, and you can also leave out the pictures or the 3D look. What I share lists your shared cards, to renew or take down. Report a card that shouldn’t be there. Nothing is shared unless you choose it. You can also save cards as a file for one person, which works in the desktop version too.',
    tip: 'Open one of your lore cards and press Share to see what others would get. Nothing is sent until you tick the box and press Share again.',
  },
  {
    id: 'languages', title: 'Languages', match: /^\/language\//,
    description: 'Build a constructed language: sounds, a lexicon with word derivation, grammar, scripts and writing systems, sentence order, phrasebooks, and flashcards to study it. The spell check in this universe’s documents knows its words, and highlighting them there shows their translation. Species and other cards can pick a language from a dropdown.',
    tip: 'Add a few words, then try the flashcards.',
  },
  {
    id: 'backup', title: 'Backup', match: /^\/backup/,
    description: 'Multiverse Backup saves all your universes in one file on your own computer, pictures and maps included, and how you furnished the Akashic Records. Upload it later to bring back only what is missing, or to move your worlds to another copy of the app. Using the same file twice adds nothing twice. Share one universe makes a file of a single universe for someone else, with or without your documents and private plans: they upload it here and get a copy of their own. Share is also in the menu on each universe’s card. Backup is also in your account menu on the first screen.',
    tip: 'Press Download everything, and keep the file somewhere safe.',
  },
];
// test specific pages before general ones
const MATCH_ORDER = ['card', 'lore', 'import', 'settings', 'map3d', 'rooms', 'boards', 'documents', 'series', 'timeline', 'economy', 'taxonomy', 'registry', 'home', 'universe', 'world', 'library', 'multiversal', 'languages', 'time', 'multiverse', 'backup'];

const STORAGE_KEY = 'cosmolore_tutorial_progress';
const OPEN_KEY = 'cosmolore_tutorial_open';
const PLACE_KEY = 'cosmolore_tutorial_place';
const ACTIVE_KEY = 'cosmolore_tutorial_active'; // the last universe visited was the tutorial

// Which universe a path belongs to (by its universe or planet id), cached.
const universeNames = new Map();
async function universeNameFor(path) {
  const u = path.match(/^\/universe\/([^/]+)/);
  const w = path.match(/^\/world\/([^/]+)/);
  const key = u ? `u:${u[1]}` : w ? `w:${w[1]}` : null;
  if (!key) return undefined; // a page shared by every universe
  if (universeNames.has(key)) return universeNames.get(key);
  let name = null;
  try {
    const uid = u ? u[1] : (await base44.entities.World.get(w[1]))?.universe_id;
    if (uid) name = (await base44.entities.Universe.get(uid))?.name || null;
  } catch { name = null; }
  universeNames.set(key, name);
  return name;
}

const readJson = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } };

export default function TutorialGuide() {
  const { pathname } = useLocation(), spot = useTutorialSpot();
  const [inTutorial, setInTutorial] = useState(false);
  const [open, setOpen] = useState(() => readJson(OPEN_KEY, true));
  const [completed, setCompleted] = useState(() => readJson(STORAGE_KEY, {}));
  const [viewing, setViewing] = useState(null); // a step opened from the list

  useEffect(() => {
    let alive = true;
    universeNameFor(pathname).then((name) => {
      if (!alive) return;
      if (name === undefined) { setInTutorial(sessionStorage.getItem(ACTIVE_KEY) === '1' && !['/', '/about'].includes(pathname)); return; }
      const yes = isTutorialUniverse(name);
      if (yes) sessionStorage.setItem(ACTIVE_KEY, '1'); else sessionStorage.removeItem(ACTIVE_KEY);
      setInTutorial(yes);
    });
    return () => { alive = false; };
  }, [pathname]);
  useEffect(() => { setViewing(null); }, [pathname, spot]);

  // Dragged by its title; until then it keeps clear of the tools of maps and rooms, which are on the right.
  const box = useRef(null), [at, setAt] = useState(() => readJson(PLACE_KEY, null));
  const inside = (p) => { const b = box.current; return b ? { x: Math.max(8, Math.min(window.innerWidth - b.offsetWidth - 8, p.x)), y: Math.max(8, Math.min(window.innerHeight - b.offsetHeight - 8, p.y)) } : p; };
  useLayoutEffect(() => {
    if (!at || !open || !inTutorial) return undefined;
    const fit = () => setAt((p) => { const q = p && inside(p); return !p || (q.x === p.x && q.y === p.y) ? p : q; });
    fit(); window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [open, inTutorial, viewing, spot, pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  const drag = (e) => {
    if (e.button || e.target.closest('button')) return;
    const r = box.current.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top, el = e.currentTarget; let last = null;
    el.setPointerCapture(e.pointerId);
    const move = (v) => { last = inside({ x: v.clientX - dx, y: v.clientY - dy }); setAt(last); };
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); if (last) localStorage.setItem(PLACE_KEY, JSON.stringify(last)); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  };

  useEffect(() => { const d = document.documentElement.dataset; if (inTutorial && !at && !/^\/(world\/[^/]+\/(map|room)|universe\/[^/]+\/?$)/.test(pathname) && !spot) d.guide = open ? 'panel' : 'button'; else delete d.guide; return () => { delete d.guide; }; }, [inTutorial, open, at, pathname, spot]); // (the Save button in the corner makes room)

  if (!inTutorial) return null;

  const spotId = spot && TUTORIAL_STEPS.find((s) => s.spot === spot)?.id;
  const hereId = spotId || MATCH_ORDER.find((id) => TUTORIAL_STEPS.find((s) => s.id === id)?.match?.test(pathname));
  const shownId = viewing || hereId;
  const shown = TUTORIAL_STEPS.find((s) => s.id === shownId) || null;

  const setOpenSaved = (v) => { setOpen(v); localStorage.setItem(OPEN_KEY, JSON.stringify(v)); };
  const toggleComplete = (stepId) => {
    const updated = { ...completed, [stepId]: !completed[stepId] };
    setCompleted(updated);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  };
  const total = TUTORIAL_STEPS.length;
  const completedCount = TUTORIAL_STEPS.filter((s) => completed[s.id]).length;
  const allDone = completedCount === total;
  const muted = { color: 'hsl(var(--muted-foreground))' };

  const corner = spot || /^\/(world\/[^/]+\/(map|room)|universe\/[^/]+\/?$)/.test(pathname) ? 'left-6' : 'right-6';

  if (!open) {
    return (
      <button type="button" onClick={() => setOpenSaved(true)}
        className={`fixed bottom-6 ${corner} z-50 flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-3 text-sm font-medium text-white shadow-lg transition-transform hover:scale-105`}>
        <GraduationCap className="h-5 w-5" />
        Tutorial ({completedCount}/{total})
      </button>
    );
  }

  return (
    <div ref={box} className={`fixed z-50 flex max-h-[calc(100vh-3rem)] w-80 flex-col overflow-hidden rounded-2xl border shadow-2xl ${at ? '' : `bottom-6 ${corner}`}`}
      style={{ ...(at ? { left: at.x, top: at.y } : {}), borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
      <div onPointerDown={drag} title="Drag to move the guide" className="flex shrink-0 cursor-move touch-none select-none items-center justify-between bg-gradient-to-r from-indigo-600 to-purple-600 px-4 py-3">
        <div className="flex items-center gap-2 text-white">
          <GraduationCap className="h-5 w-5" />
          <span className="text-sm font-semibold">Tutorial Guide</span>
        </div>
        <button type="button" onClick={() => setOpenSaved(false)} className="text-white/70 hover:text-white" title="Fold the guide away">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="px-4 pt-3">
        <div className="mb-1 flex items-center justify-between text-xs" style={muted}>
          <span>Progress</span><span>{completedCount}/{total}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full" style={{ background: 'hsl(var(--muted))' }}>
          <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all" style={{ width: `${(completedCount / total) * 100}%` }} />
        </div>
      </div>

      {shown ? (
        <div className="max-h-[45vh] overflow-y-auto border-b px-4 py-3" style={{ borderColor: 'hsl(var(--border))' }}>
          <div className="mb-1 flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wide text-indigo-500">{shown.id === hereId ? 'You are here' : 'About'}</span>
            {viewing && hereId && viewing !== hereId && (
              <button type="button" onClick={() => setViewing(null)} className="ml-auto text-[11px] text-indigo-500 hover:underline">Back to this page</button>
            )}
          </div>
          <h3 className="mb-1 text-sm font-semibold" style={{ color: 'hsl(var(--foreground))' }}>{shown.title}</h3>
          <p className="mb-2 text-xs leading-relaxed" style={muted}>{shown.description}</p>
          <div className="rounded-lg p-2 text-xs" style={{ background: 'hsl(var(--muted))' }}>
            <span className="font-medium" style={{ color: 'hsl(var(--foreground))' }}>💡 Try it: </span>
            <span style={muted}>{shown.tip}</span>
          </div>
          <button type="button" onClick={() => toggleComplete(shown.id)} className="mt-2 flex items-center gap-1.5 text-xs font-medium text-indigo-500 hover:opacity-80">
            <Check className="h-3.5 w-3.5" />
            {completed[shown.id] ? 'Done! (click to undo)' : 'Mark as done'}
          </button>
        </div>
      ) : (
        <p className="border-b px-4 py-3 text-xs" style={{ ...muted, borderColor: 'hsl(var(--border))' }}>Pick a step below to read about it.</p>
      )}

      <div className="max-h-48 overflow-y-auto px-2 py-2">
        {TUTORIAL_STEPS.map((step) => (<React.Fragment key={step.id}>
          {step.part && <p className="px-2 pb-1 pt-2 text-[11px] font-semibold" style={{ color: 'hsl(var(--foreground))' }}>{step.part}</p>}
          <div className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs"
            style={{ background: step.id === shownId ? 'hsl(var(--muted))' : 'transparent' }}>
            <button type="button" onClick={() => toggleComplete(step.id)} title={completed[step.id] ? 'Done' : 'Mark as done'}
              className="flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full border-2 transition-colors"
              style={{ borderColor: completed[step.id] ? '#22C55E' : 'hsl(var(--border))', background: completed[step.id] ? '#22C55E' : 'transparent' }}>
              {completed[step.id] && <Check className="h-2.5 w-2.5 text-white" />}
            </button>
            <button type="button" onClick={() => setViewing(step.id === hereId ? null : step.id)} className="flex flex-1 items-center gap-1 text-left hover:underline"
              style={{ color: step.id === shownId ? 'hsl(var(--foreground))' : 'hsl(var(--muted-foreground))' }}>
              {step.title}
              {step.id === shownId && <ChevronDown className="h-3 w-3 -rotate-90" />}
            </button>
            {step.id === hereId && <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" title="You are here" />}
          </div>
        </React.Fragment>))}
      </div>

      {allDone && (
        <div className="border-t px-4 py-3 text-center" style={{ borderColor: 'hsl(var(--border))' }}>
          <p className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>🎉 Tutorial complete!</p>
          <p className="mt-1 text-xs" style={muted}>You’re ready to build your own universe. Delete the tutorial universe whenever you like.</p>
        </div>
      )}
    </div>
  );
}
