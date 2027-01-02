<p align="center"><img src="desktop/build/icon.png" width="128" alt="The Guardian of Lore: a golden shield with an open book and a star"></p>

<h1 align="center">The Guardian of Lore</h1>

<p align="center">Build a universe, keep every piece of its lore together, and walk around inside it.<br>For authors, dungeon masters and worldbuilders. It runs on your own computer, offline and without an account.</p>

<p align="center"><b><a href="https://github.com/maliaslevs/TheGuardianOfLore/releases/latest">Download for Mac, Windows or Linux</a></b></p>

> [!WARNING]
> **This app was built with Claude, an AI, and it is highly buggy.** Things will break, and you could lose work. Download a backup often (**Backup**, then **Download everything**), and keep copies of anything you can't afford to lose. Found a bug? [Open an issue](https://github.com/maliaslevs/TheGuardianOfLore/issues).

![A spaceship control room: screens for documents, languages and boards along both sides, and a green planet through the front window](desktop/public-pictures/control-room.jpg)

| A map in 3D | Inside the inn on that map |
|---|---|
| ![An island with forests, a cliff and two place markers, seen from above in the 3D map](desktop/public-pictures/map.jpg) | ![A timber-framed taproom with tables, a bar, a stone chimney and stairs](desktop/public-pictures/inn.jpg) |

## What it does

**Your lore**
- **Lore cards** for characters, places, factions, species, artifacts, events, religions, magic systems, recipes, spells, illnesses, curses and kinds of your own. They link to each other by name.
- **Timelines** in your planet's own calendar, with eras and storylines.
- **Languages** with sounds, a lexicon, grammar, scripts and flashcards. The spell check in your documents knows their words.
- **Boards** for planning, with notes, pictures, arrows and family trees.
- **Documents and spreadsheets**, with page layouts for a printed book.
- **Economies, careers and taxonomy**: goods, prices, currencies, jobs and the tree of life.
- **Import** from Word, Google Docs, Notion, Obsidian and text files, with ready-made templates.

**Your worlds, in 3D**
- **A universe to fly through**, with galaxies, solar systems, planets and moons.
- **Maps you sculpt and paint**: mountains, canyons, cliffs, rivers, woods and biomes, flat or in 3D.
- **Towns, castles and ships** at their true size, from ready-made designs or floorplans you draw.
- **Buildings you can walk into**, decorated with over a thousand pieces of furniture and decor.
- **Control rooms**, such as a spaceship, a medieval tower or a dragon's hoard, where the books, scrolls and maps open your lore.
- **Day, night and seasons** on every planet.

**The Lore Librarian** is optional and switched off until you set it up. It answers questions about your lore and points out contradictions. It doesn't make up lore for you. Four extra helpers have their own switches: making changes to your cards, documents and spreadsheets, for you to approve; talking to your characters; checking your chapters for continuity; and checking the misleads you plan for your readers. It uses an AI program on your own computer (Ollama or LM Studio), or an AI service with your own key.

## Install

Download the file for your computer from the [latest release](https://github.com/maliaslevs/TheGuardianOfLore/releases/latest), under **Assets**.

| Your computer | File |
|---|---|
| Mac with an Apple chip (M1 or later), macOS 13 or later | `Guardian-of-Lore-…-mac-arm64.dmg` |
| Windows, 64-bit | `Guardian-of-Lore-…-win-x64.exe` |
| Linux, 64-bit | `Guardian-of-Lore-…-linux-x86_64.AppImage` |

The app isn't signed yet, so your computer warns you the first time you open it.

### Mac

1. Open the `.dmg` file and drag **The Guardian of Lore** into **Applications**.
2. Open it from Applications. If your Mac blocks it, choose **Done**.
3. Go to **System Settings › Privacy & Security**, scroll down, and choose **Open Anyway**.

### Windows

1. Open the `.exe` file.
2. If you see "Windows protected your PC", choose **More info**, then **Run anyway**.
3. Follow the installer.

### Linux

1. Allow the file to run as a program: right-click it and look under **Properties**, or use the command below.
2. Open it.

```bash
chmod +x Guardian-of-Lore-*-linux-x86_64.AppImage
```

The Windows and Linux versions are built and packaged, but haven't been tried on a real computer yet. If something goes wrong, please [open an issue](https://github.com/maliaslevs/TheGuardianOfLore/issues).

## Updates

The launcher looks for a new version each time it opens. When there is one, choose **Install update**. It copies your library first, and you can go back to the version you had.

The first versions were numbered 1.0.X. They are now called 0.0.X, because the app is still early: 1.0.8 is 0.0.8, and 0.0.9 comes after it. A launcher you installed before 0.0.9 still shows the old numbers. It updates as usual; to see the new ones, install the newest version over it once. Your worlds stay where they are.

Versions 0.0.0 and 0.0.1 (then 1.0.0 and 1.0.1) can't update themselves. Install the newest version over them once.

## Your worlds stay yours

Everything you make is kept in a folder on your own computer. **Show folder** in the launcher opens it. The app goes online only to:

- look for updates on GitHub
- fetch fonts from Google the first time you use them
- show pictures or links you added from the web
- ask an AI service, if you set one up

The library is copied once a day and before every update. To move to another computer, open **Backup**, choose **Download everything**, and upload that file on the other one.

## Build it yourself

You need [Node.js](https://nodejs.org) 22 or later.

```bash
git clone https://github.com/maliaslevs/TheGuardianOfLore.git
cd TheGuardianOfLore
npm install
cd desktop
npm install
npm run content
npm start
```

`npm run pack` makes an installer for your own system, in `desktop/dist`. [desktop/README.md](desktop/README.md) explains how the desktop version is put together.

| Folder | What is in it |
|---|---|
| `src/` | The app: React, Vite and Three.js |
| `base44/entities/` | The kinds of record it keeps and their fields |
| `desktop/` | The desktop version: Electron, the launcher and the library on your computer |

## License

Everyone can use, change and share the code, under the [MIT License](LICENSE). It comes with no warranty.

The dictionary isn't covered by it and has its own licenses (below).

## Credits

The dictionary comes from WordNet and the CMU Pronouncing Dictionary; [their licenses are here](src/data/DICTIONARY-LICENSE.md).
