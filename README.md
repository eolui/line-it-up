# CS2 Lineups

A Windows app that shows your CS2 grenade lineups on top of the game. You control it with hotkeys,
so CS2 never loses focus. It does not read or modify the game; the only game integration is Valve's
Game State Integration, which tells the app the current map and your side.

## Install

1. Copy the release to your PC. Run `CS2 Lineups 0.1.0.exe` (a single portable
   file, no installer).
   Windows SmartScreen may warn that the app is unrecognized (it is not code-signed): click
   **More info**, then **Run anyway**.
2. The editor window opens. Go to the **Setup** page and follow it:
   - Check that the CS2 folder was found (or choose it).
   - Click **Install game data config**, then restart CS2 once.
   - Add a radar image for each map you play (Setup explains how to export them from CS2).
3. The app keeps running in the tray when you close the editor. Quit from the tray icon.

## Adding a lineup

1. In a practice server, stand on the spot and press **F12** (Steam screenshot). Aim and press
   **F12** again. Throw it to check it lands.
2. Alt-tab to the editor, pick the map, click **Add lineup**. The two newest screenshots are already
   filled in as position and aim.
3. Fill in side, type and throw details, click where it lands on the radar, and save.

F12 needs the Steam overlay enabled. You can also drag any image into the editor.

## In-game hotkeys (defaults)

| Key | Action |
|---|---|
| F6 | Show / hide the panel |
| F7 | Cycle smoke, flash, molly, HE |
| Num 1-9 | Open a landing spot |
| Num 0 | Next page of spots |
| Num + / Num - | Other lineups for the same spot |
| Num . | Back to the radar |

Numpad keys need Num Lock on. Change any key in **Settings**; avoid keys bound in CS2.

If the panel does not appear over the game, set CS2's display mode to **Fullscreen Windowed**.

## Your data

Lineups live in `Documents\CS2 Lineups` (changeable in Settings) as plain folders of JSON and
images. Back them up or share them by zipping that folder.

## Development

```bash
npm install
npm run dev              # run on macOS/Windows with hot reload
npm test                 # unit tests
npm run fake-gsi -- de_mirage T    # send fake game data to the running app
npm run sample-library -- --use    # generate a sample library and point the app at it
npm run dist:win         # build the Windows release into dist/
```
