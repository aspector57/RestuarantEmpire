# The desktop app

`app/` is a small Electron shell around `web/Restaurant3D.html`. There is still one game: change it in `web/`, build it, then pack.

- **`main.js`**: the window, the menu, quitting. It blocks the network, new windows and every permission but full screen.
- **`preload.js`**: all the page may ask for, as `DESK`: a store, quit, full screen, show the save files. In a browser there is no `DESK` and the page uses `localStorage`.
- **`saves.js`**: saves as readable JSON, `restaurant-1.json` to `-3.json`, in `~/Library/Application Support/The Pass/saves` on a Mac. A file is replaced whole or not at all.
  The last five of each are kept in `earlier/` (made at start and at quit). A file that cannot be read is set aside and the newest good one is used.
- **Title screen** (`web/room/title.js`): the restaurant being played is fixed when the page loads, so changing it loads the page again. Add `#play` to the address to skip the title and the studio card in a test.
- **Studio card**: `web/room/studio.webp`, first thing in the page (`tools/build-linked.py`). Shown about three seconds or until the game is loaded, whichever is longer.
- An evening in progress is saved every minute, and on quitting.
- If a save cannot be written, a notice stays on the screen until one can (`web/room/noticing.js`).

## Test and pack

    SHOTS=folder xvfb-run -a node app/test.js path/to/electron      # drives the real app; needs playwright; no xvfb-run on a Mac
    python3 app/pack.py mac ZIPS OUT                                # see the top of the file for what it needs

## Not done

- **Never run on a Mac yet.** Packed and signed on Linux; the seals were checked file by file. The tests ran the same code in Electron for Linux.
- **Apple silicon only**, macOS 13 or later. An Intel version needs `darwin-x64` in `pack.py`; Windows needs its own branch there.
- **Not notarized.** A downloaded copy is blocked until the player allows it in System Settings, Privacy & Security. Selling it needs a paid Apple Developer account, its certificate and notarization.
- Saves made in a browser do not move by themselves: on the title screen there, Your restaurants, Save a copy; in the app, Bring in a saved restaurant.
