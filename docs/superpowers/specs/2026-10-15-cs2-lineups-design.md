# CS2 Lineups — Design

The app was renamed to Line It Up on 2026-10-21.

**Date:** 2026-10-15
**Status:** Approved in brainstorming, pending spec review

## Goal

A Windows desktop app for checking utility lineups (smokes, flashes, molotovs, HE grenades) while CS2 runs in fullscreen, without alt-tabbing and without touching the game process.

## Decisions

| Topic | Decision |
|---|---|
| Platform | Windows app on the gaming PC. Developed mostly on macOS; overlay behavior verified on Windows. |
| Display | One panel window that can be placed in either of two modes: **overlay** (on the game monitor, shown on demand) or **second monitor** (always visible on a chosen display). |
| Control | Global hotkeys only. The panel never takes focus and is click-through, so CS2 never minimizes or loses input. |
| Context | CS2 Game State Integration (GSI) supplies the current map and the player's side, so the panel opens on the right map and side automatically. |
| Content | Lineups the user creates. The storage format is plain files so that an importer can be added later. |
| Lineup format | Two screenshots (position, aim), throw tags, title, and a one-line note. No video in v1. |
| Navigation | A radar view with numbered landing-spot pins, filtered by utility type. |
| Stack | Electron + TypeScript + React (electron-vite), packaged with electron-builder. |
| Anti-cheat | Nothing reads from, writes to, or injects into the CS2 process. The only game integration is Valve's official GSI. |

## Architecture

One Electron app. The main process owns all state; the renderers only display it and send intents over IPC (`contextIsolation: true`, `nodeIntegration: false`, preload `contextBridge`).

### Main-process modules

Each module has one job and is testable on its own.

- **`gsi-server`**: an HTTP server bound to `127.0.0.1` on a configurable port (default `31982`). It accepts `POST /gsi`, rejects payloads whose `auth.token` does not match the configured token, ignores malformed payloads, and emits `{ map, side }` when either changes. It also tracks when the last payload arrived.
- **`hotkeys`**: registers rebindable global shortcuts through Electron `globalShortcut` and emits actions. It reports registration failures per key.
- **`overlay-state`**: a pure reducer `(state, event) => state` with no Electron imports. Events are game-state changes and hotkey actions. It owns view, type, pin page, and selected lineup.
- **`library`**: reads, writes, and validates the lineup library on disk. All writes are atomic (write to a temp file, then rename).
- **`screenshot-watcher`**: lists the newest images from the watched folders for the editor.
- **`cs2-locator`**: finds Steam, the CS2 install, and the Steam screenshot folders, and writes the GSI config file.

### Windows

- **Overlay window**: `frame: false`, `transparent: true`, `focusable: false`, `skipTaskbar: true`, always on top at level `'screen-saver'`, and `setIgnoreMouseEvents(true)`. It is always shown with `showInactive()`. It renders `overlay-state`.
- **Editor window**: a normal window for adding and editing lineups, landing spots, radars, and settings. It is used outside matches. Closing it hides it; the app keeps running.
- **Tray icon**: "Open editor" and "Quit". Quitting from the tray is the only way to stop the overlay and hotkeys. The app is single-instance: launching it again opens the editor.

Renderers load library images through a custom protocol scoped to the library folder (for example `lineup://de_mirage/lineups/<folder>/aim.jpg`). They never use raw `file://` paths.

## Data model

### Library (default `Documents\CS2 Lineups\`, configurable)

```
CS2 Lineups/
  de_mirage/
    radar.png
    spots.json
    lineups/
      window-from-t-spawn-3f9a/
        lineup.json
        position.jpg
        aim.jpg
```

- Map folders use CS2's internal map names (`de_mirage`), because those are what GSI reports. The UI shows display names from a built-in table (`de_mirage` becomes "Mirage"). For unknown maps, the display name is the internal name with the `de_`/`cs_` prefix removed and the first letter capitalized.
- Lineup folder name: `<slug(title)>-<first 4 hex chars of id>`.

`spots.json`:

```json
{
  "schemaVersion": 1,
  "spots": [{ "id": "window", "name": "Window", "x": 0.52, "y": 0.41 }]
}
```

`x` and `y` are fractions (0–1) of the radar image's width and height.

`lineup.json`:

```json
{
  "schemaVersion": 1,
  "id": "3f9a2c1e-…",
  "title": "Window from T spawn",
  "side": "T",
  "type": "smoke",
  "spotId": "window",
  "movement": "stand",
  "jump": true,
  "click": "left",
  "note": "Corner of the box, aim at the antenna tip."
}
```

| Field | Values |
|---|---|
| `side` | `T`, `CT` |
| `type` | `smoke`, `flash`, `molly`, `he` (`molly` also covers the CT incendiary) |
| `movement` | `stand`, `walk`, `run`, `crouch` |
| `jump` | boolean |
| `click` | `left`, `right`, `both` |
| `note` | string, may be empty |

Rules:

- A spot belongs to a map and is shared by both sides and all utility types.
- Screenshots are copied into the lineup folder and re-encoded as JPEG, at most 1600 px wide (Electron `nativeImage`, no native image dependency). Deleting the originals never breaks a lineup.
- A lineup requires a radar for its map, because its spot is placed on the radar.
- `schemaVersion` lets a future importer or format change migrate old files.

### Settings (`settings.json` in Electron `userData`, separate from the library)

The settings file holds the library path, hotkeys, panel mode (`overlay` | `second-monitor`), target display, panel corner, size, and opacity, extra watched screenshot folders, GSI port and token, the CS2 install path (if set manually), and the last map and side picked in the editor (used when no GSI data exists).

## Behavior

### Game state

- The GSI config requests the `provider`, `map`, and `player_id` components, with a heartbeat of 10 s.
- The map is taken from `map.name`. When a payload has no `map` block (the main menu), the last known map is kept.
- The side is taken from `player.team`, but only when `player.steamid === provider.steamid`. This keeps the side correct when the player is dead or spectating.
- If no payload has ever arrived, the panel uses the editor's last-picked map and side and shows a "no game data" badge.
- If no payload has arrived for 2 minutes, the panel shows a "CS2 not sending data" badge.

### Overlay views

1. **Radar view**: a header (map · side · current type), type tabs, and the radar image with numbered pins. The pins shown are the spots that have at least one lineup for the current side and type.
2. **Lineup view**: a header (map · side · type, spot name · "n of m"), the title, the position and aim screenshots side by side, throw tags, and the note.

Rules:

- Pins are numbered in reading order: sorted by row band `floor(y * 6)`, then by `x`. Numbering is recomputed per filter, so it stays stable until spots are added or moved.
- Pins come in pages of 9. `Num 0` advances to the next page and wraps around to the first. `Num n` opens the nth pin on the current page.
- Opening a pin shows the first lineup for that spot, side, and type. `Num +` and `Num −` cycle through the others, sorted by title.
- Cycling the type goes to the radar view for the new type and resets the pin page.
- When the map or side changes, the panel goes to the radar view of the new map or side. The selected type is kept and the pin page is reset.
- Hiding and re-showing the panel resumes the last view, unless the map or side changed in between.
- **Empty states:** "No lineups for <Map> · <side> · <type>"; "No radar for <map>, add one in the editor".
- Lineups that fail validation are skipped.

### Hotkeys (defaults, all rebindable)

| Action | Default | Registered |
|---|---|---|
| Show/hide panel | `F6` | Always |
| Cycle type (smoke → flash → molly → HE) | `F7` | While the panel is visible |
| Open pin 1–9 | `Num 1`–`Num 9` | While the panel is visible |
| Next pin page | `Num 0` | While the panel is visible |
| Next / previous lineup at spot | `Num +` / `Num −` | While the panel is visible |
| Back to radar | `Num .` | While the panel is visible |

- A hidden panel registers only the toggle key, so the numpad works normally in other apps.
- In second-monitor mode the panel starts visible. Hiding it with `F6` releases the navigation keys.
- Global shortcuts may still reach CS2 as well. The settings screen warns the user to choose keys that are not bound in CS2 (for example numpad buy binds).
- A key that fails to register (it is owned by another app) shows in red in settings with "in use by another app". The other keys keep working.
- Numpad keys only fire with Num Lock on. The setup screen says so.
- **Modifier variants:** Windows `RegisterHotKey` needs an exact modifier match, so a plain `F6` does not fire while the player holds Ctrl (crouch) or Shift (walk). Whenever a base key is registered, its variants are registered too, with the same action. Function keys (`F1`-`F24`) and the numpad operators (`Num +`, `Num -`, `Num *`, `Num /`) get `Ctrl+X`, `Shift+X` and `Ctrl+Shift+X`. `Num 0`-`Num 9` and `Num .` get only `Ctrl+X`: with Shift held, Windows turns them into navigation keys, so `Shift+Num digit` can never fire. Letters, digits, punctuation, navigation keys, and keys that already have a modifier get no variants.
- A variant is skipped when any action explicitly binds it; settings shows a note on the affected row. A variant that fails to register is logged and never marks the action as failed. Variants follow the base: toggle variants are always registered, navigation variants only while the panel is visible.
- Accelerators are stored with canonical modifier names (`Control`, `Alt`, `Shift`, `Super`) and compared case-insensitively.

### Panel placement

- **Overlay mode:** the panel is hidden until the toggle key is pressed. It appears on the chosen display at the chosen corner, size, and opacity.
- **Second-monitor mode:** the panel is visible on the chosen display at the chosen size.
- **Exclusive fullscreen:** this mode is expected to work on Windows 10/11 but is not guaranteed. The supported fallback is CS2's "Fullscreen Windowed" display mode, and the setup screen says so.
- **Stretched or non-native resolution:** the overlay cannot show over exclusive Fullscreen when the game runs stretched or at a non-native resolution. Second-monitor mode or Fullscreen Windowed is required there. The setup screen and README say so.

### Adding a lineup (editor)

1. On a practice server: stand on the spot and press `F12` (Steam screenshot), aim and press `F12` again, throw to verify, then alt-tab to the editor.
2. The editor shows the 20 newest images from the watched folders, newest first. The two newest are pre-assigned: the older is **position**, the newer is **aim**. Clicking a shot swaps or reassigns it, and any image file can be dragged in instead.
3. The user picks the map (defaulting to the current GSI map), side, type, title, movement, jump, click, and note.
4. The user clicks an existing pin on the radar, or clicks empty space and names a new spot.
5. Save writes the lineup folder atomically.

The editor can also edit and delete lineups, rename, move, and delete spots (deleting a spot that has lineups is blocked), and replace a map's radar.

### Watched screenshot folders

- Defaults to `<Steam>\userdata\<accountId>\760\remote\730\screenshots\` for every account ID found.
- The user can add extra folders, for example `Pictures\Screenshots` for Win+PrintScreen.
- Steam's `F12` screenshot requires the Steam overlay to be enabled for CS2. The setup screen says so.

### First-run setup

1. Locate Steam: the `SteamPath` value from `reg query HKCU\Software\Valve\Steam`, falling back to `C:\Program Files (x86)\Steam`. Parse `steamapps\libraryfolders.vdf` to find the library containing app `730`. The CS2 path is `<library>\steamapps\common\Counter-Strike Global Offensive`. If any step fails, the user picks the folder manually.
2. "Install game data config" writes `<CS2>\game\csgo\cfg\gamestate_integration_cs2lineups.cfg` with the port and a random token, then tells the user to restart CS2. A status light turns green once payloads arrive.
3. The user imports a radar image per map by drag-and-drop. It is stored as `radar.png`. The editor links to instructions for extracting radars with Source 2 Viewer (a community tool, not Valve's).
4. The user picks the panel mode, display, corner, size, and opacity.

## Error handling

| Situation | Behavior |
|---|---|
| GSI port in use | Pick a free port, rewrite the GSI config, and tell the user to restart CS2. |
| GSI payload has a bad token or is malformed | Ignore it and log it. |
| No GSI data / stale data | Badges as described in "Game state". |
| Hotkey registration fails | Show the key in red in settings; the other keys keep working. |
| Invalid `lineup.json` or missing image | Skip it in the overlay; list it under "Problems" in the editor with the reason. |
| Invalid `spots.json` | The map's spots are treated as empty (the overlay shows "No lineups ..."), and the editor lists the problem. |
| Steam or CS2 not found | Manual folder picker. Dragging in images still works. |
| Crash during save | Not possible to leave partial files: writes are temp file + rename. |

## Testing

- **Unit tests (Vitest):**
  - `overlay-state`: views, type cycling, pin numbering and paging, spot cycling, map and side changes
  - GSI payload → `{ map, side }`, including spectating and main-menu payloads
  - `library` read, write, and validation using temp directories
  - `cs2-locator` parsing `libraryfolders.vdf` from fixtures
- **`fake-gsi` dev script:** posts sample GSI payloads so the overlay can be developed on macOS without CS2.
- **Manual Windows checklist:**
  1. The panel shows over CS2 in Fullscreen and in Fullscreen Windowed.
  2. CS2 never loses focus when the panel shows, hides, or changes.
  3. All hotkeys fire while CS2 has focus.
  4. The numpad is released while the panel is hidden.
  5. Second-monitor mode works.
  6. The side flips at halftime.
  7. F12 screenshots appear in the editor.

## Build order

0. **Go/no-go test:** a bare window (`focusable: false`, always on top) toggled by `F6`, tested over CS2 on the Windows PC in both display modes. If it fails, revisit the display design before building anything else.
1. `gsi-server` + `overlay-state` + radar and lineup views, using a hand-made sample library.
2. Editor: add and edit lineups, spots, the screenshot picker, radar import.
3. Setup and settings: locator, GSI config install, hotkey rebinding, panel mode and placement.
4. Packaging: electron-builder `zip` of the app folder (`CS2-Lineups-<version>-win.zip`; unzip and run `cs2-lineups.exe`), cross-built on the Mac with `npm run dist:win` (verified to work without Wine). A zip instead of the portable `.exe` because the portable target re-extracts into the same temp folder on every launch, which breaks a second launch. It is unsigned, so SmartScreen warns on first launch.

## Out of scope for v1

- Video clips per lineup
- Importing lineups from third-party sites
- Automatic radar extraction from the CS2 install
- App-owned in-game screenshot capture keys (with auto-drafts)
- Separate radar layers for multi-level maps (lower Nuke is marked on the single image)
- A sharing feature (zip the library folder instead)
- A macOS build
