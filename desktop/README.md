# The desktop version

The same app as online, with a library on the person's own computer instead of the Base44 server. It works without
internet and without an account. Nothing in this folder is part of the online app.

- `client/` stands in for `src/api/base44Client.js` and `src/lib/AuthContext.jsx`. Everything else comes from `src/`.
- `main/library.js` keeps the records (SQLite), uploaded files and safety copies. `main/server.js` answers the app's
  address, `http://guardian.localhost`, inside the program only. `main/updates.js` looks for new versions.
- `launcher/` is the first window: open, update, safety copies.

New entities and fields need nothing here: they are read from `base44/entities` when the app is built.
In `src/`, `onDesktop` (`src/lib/desktop.js`) tells the two versions apart.

## Commands (in this folder)

    npm install
    npm run content        build the app into content/, and the update files into dist/
    npm start              run it from here
    npm test               library, updater and the whole program (needs content/)
    npm run pack -- --mac --win --linux      installers, in dist/

Try things with a library of your own: `npx electron . --user-data-dir=/some/empty/folder`.

## Where people's worlds are

`library/` inside: Mac `~/Library/Application Support/The Guardian of Lore`, Windows `%APPDATA%\The Guardian of Lore`,
Linux `~/.config/The Guardian of Lore`. Removing the program leaves it there.

## Updates

`updates.json` names the repository whose latest release launchers look at. A release holds the installers, `update.json`
and `guardian-app-<version>.zip`; launchers fetch only the zip (about 11 MB). A change in `main/` or `launcher/` needs a new
installer: raise `SHELL` in `main/updates.js` when the app depends on it, and older launchers send people to the download
page instead.
