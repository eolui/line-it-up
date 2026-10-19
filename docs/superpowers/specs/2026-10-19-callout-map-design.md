# Callout map — Design

**Date:** 2026-10-19
**Status:** Approved in chat, pending spec review
**Builds on:** `2026-10-15-cs2-lineups-design.md`

## Goal

Let the player flip the panel to a callout map of the current map, using an image they import once per map, so they can check callout names without leaving the game.

## Decisions

| Topic | Decision |
|---|---|
| Source | An image the user imports per map (for example a community callout map). The app ships no callout data. |
| Display | A hotkey flips the panel between the lineups view and the callout map. There is no separate window. |
| Hotkey | New action "Show / hide callout map", default `F8`, rebindable. It gets Ctrl and Shift variants like other function keys. |

## Data

- File: `<library>/<map>/callouts.png`. Imported from PNG or JPEG and stored as PNG. Any aspect ratio is allowed; it is displayed fitted (`object-fit: contain`).
- `MapData` gains `calloutsVersion: number | null` (the mtime of `callouts.png`, or `null` when there is none). An unreadable file becomes a `cannot read (CODE)` problem and `null`.
- Library functions: `saveCallouts(root, map, png)` and `removeCallouts(root, map)`. Both use the library write lock and atomic writes, and both validate the map id. Removing a missing file is not an error.
- URL: `calloutsUrl(map, version)` returns `lineup://library/<map>/callouts.png?v=<version>`. The protocol already serves `.png`.

## Overlay behavior

- `OverlayState` gains `callouts: boolean` (default `false`). The radar/lineup state (`view`, `page`, `spotId`, `lineupIndex`) is kept untouched while the callout map shows, so flipping back returns to exactly where the player was.
- New event `{ kind: 'toggleCallouts' }`: flips `callouts`. It is ignored while the panel is hidden, like other navigation events.
- While `callouts` is true, the navigation events (`cycleType`, `openPin`, `nextPage`, `nextLineup`, `prevLineup`, `back`) are ignored. `toggle` (F6) still hides and shows the panel and keeps `callouts` as it was.
- A map or side change keeps `callouts` as it is (the panel shows the new map's callout map), and resets the lineups view to the radar as before.
- New model body `{ kind: 'callouts', imageUrl }`. When the map has no callout image the body is the message "No callout map for <Map>. Add one in the editor." When no map is known, the existing "Waiting for CS2" message is shown.
- Header context while showing callouts: label `callouts` (no count). Footer hints in the callout view: `<toggleCallouts key> lineups`, `<toggle key> hide`. The radar view's hints add `<toggleCallouts key> callouts`, and so do message bodies while a map is known (no radar, no lineups), so the callout map stays discoverable.

## Hotkeys

- `HOTKEY_ACTIONS` gains `toggleCallouts` (after `cycleType`), labelled "Show / hide callout map".
- Default `F8` in both `DEFAULT_HOTKEYS` and `NUMPAD_HOTKEYS`.
- It is registered only while the panel is visible, like the other navigation keys.
- Existing settings without the action get `F8` from the defaults during normalization. The numpad-to-number-row migration still applies, because both preset sets include `F8`.
- If a saved setting already binds `F8` to another action, that binding is kept and the new action takes the first free key of `F9`, `F11`, `F12` (F10 is skipped). If none is free it stays unbound (blank, shown as "Not set"). Blank bindings count as unbound everywhere: no duplicate warning, nothing registered.

## Editor

- The Lineups page tabs become Lineups, Landing spots and **Callout map**. The Callout map tab works whether or not the map has a radar; the other two tabs still show the radar import when there is no radar.
- The Callout map tab shows the current image (fitted), with **Replace image** (drop zone plus Choose image) and **Remove** (with an inline confirm). Without an image it shows a drop zone: "Drop a callout map image for <Map> here, or choose one." Errors are shown inline and cleaned.
- IPC: `calloutsImport(map, filePath)` and `calloutsRemove(map)` are sender-checked like the other editor handlers. Image paths must be absolute PNG/JPEG files. The image is decoded once and saved as PNG. Each handler reloads the library afterwards.
- Setup page, radar step: add "You can also add a callout map image for each map on the Lineups page (Callout map tab)."

## Docs

README: add F8 to the hotkey table and a short "Callout maps" section under "Adding a lineup".

## Testing

- Library: `calloutsVersion` present and absent, unreadable file becomes a problem, save then load, remove, remove when missing, bad map id rejected.
- Reducer: toggle on and off, ignored while hidden, navigation ignored while showing callouts, F6 keeps the flag, a map change keeps the flag and resets the lineups view, and flipping back restores the previous lineup view.
- Model: callouts body URL, the missing-image message, the no-map message, the hints in the callout and radar views, and the header label.
- Hotkeys: defaults include `toggleCallouts: 'F8'`, settings missing the action get `F8`, the numpad migration still works, and F8 gets its variants.
- Visual check with the capture hook: callout view with the sample library (the sample-library script also writes a sample `callouts.png`), and the missing-image message.
