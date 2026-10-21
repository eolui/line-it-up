# Throw positions and built-in radars — Design

**Date:** 2026-10-19
**Status:** Approved; implemented on build/v1 (T1-T8), radar images pending (T9)
**Builds on:** `2026-10-15-cs2-lineups-design.md`, `2026-10-19-callout-map-design.md`
**Release:** v0.1.4

## Goal

1. When a landing spot has lineups thrown from different places, let the player see all of them on the radar at once and pick the one they are standing at, instead of stepping through them blind.
2. Ship the radar images, so new players can add lineups without exporting radars themselves, and shared lineup folders line up because everyone uses the same images.
3. Add Cache, which is in the Active Duty pool since Premier Season 5 (July 2026).

## Decisions

| Topic | Decision |
|---|---|
| Throw point | Each lineup can have one optional "thrown from" point on the radar. It is never required. |
| Throw view | Opening a landing spot with 2 or more lineups shows a throw view: numbered throw points with lines to the landing spot. A spot with 1 lineup opens it directly, as today. |
| Lineups without a point | Listed as numbered text under the radar in the throw view. The editor tags them. |
| Marker labels | The lineup title. There is no separate name field. |
| Radar source | Valve's radar images from CS2's game files, exported once with Source 2 Viewer and shipped inside the app. |
| Radar precedence | A map's own `radar.png` in the library always wins. A map without one uses the built-in radar. |
| Pinning | The first write that adds a landing spot to a map using the built-in radar copies that radar into the library as `radar.png`. |
| Maps | Known maps: Ancient, Anubis, Cache, Dust II, Inferno, Mirage, Nuke, Overpass, Train, Vertigo. Built-in radars ship for the Active Duty maps: Ancient, Anubis, Cache, Dust II, Inferno, Mirage, Nuke. Overpass, Train and Vertigo can be added later as files. |

## Part 1: Throw positions

### Data

- `Lineup` gains an optional `from: { x: number; y: number }`, fractions (0–1) of the radar image like spot coordinates. In `lineup.json` it is the key `"from": { "x": 0.41, "y": 0.62 }`, or the key is absent.
- `schemaVersion` stays `1`; the field is additive. `parseLineup`: a missing `from` means no throw point; a present `from` that is not an object with finite `x` and `y` in 0–1 is a problem ("from must be an object with x and y between 0 and 1"), like other invalid fields.
- Older app versions ignore `from` (their parser builds the lineup field by field). If an older version re-saves that lineup, the point is lost. This is acceptable for prereleases and is noted in the release notes.
- `LineupInput` (the save path) carries `from` through, and an edit can set, move or clear it.

### Order

- The lineups of one landing spot (for the current side and type) are ordered as: lineups with a throw point first, in radar reading order of the point (the same 6 row bands then x as landing pins), then lineups without a point by title. Ties break on title, then id.
- This one order is used everywhere for that spot: throw-view numbering, the lineup view's "N of M", and Alt+= / Alt+-. So marker 2 is always "2 of M".

### Overlay state

- `OverlayView` becomes `'radar' | 'throws' | 'lineup'`.
- `OverlayState` gains `throwPage: number` (default 0, and always 0 outside the throw view). The radar `page` is kept while in the throw and lineup views, so back returns to the same radar page.
- `OverlayState` gains `lineupId: string | null`: the lineup the lineup view shows (null in the other views), set whenever the lineup view opens or `nextLineup` / `prevLineup` moves. `reconcile` follows it: if an edit reorders the spot (a throw point added, a rename), `lineupIndex` moves to where that lineup now is, so the panel keeps showing it; if it was deleted, the index is wrapped as before (`lineupIndex % count`) and `lineupId` becomes the lineup now shown.
- `openPin n` in the radar view: the spot's lineup count decides the view. 1 lineup: `view: 'lineup'`, `lineupIndex: 0`. 2 or more: `view: 'throws'`, `throwPage: 0`.
- `openPin n` in the throw view: entry `throwPage * 9 + (n - 1)` in the spot's order, if it exists, opens with `view: 'lineup'` and that `lineupIndex`.
- `nextPage` in the throw view pages the throw entries (9 per page, wrapping), like pins in the radar view.
- `back` in the lineup view: if the spot has 2 or more lineups, go to the throw view with `throwPage` set to the page that holds the current lineup; otherwise go to the radar. `back` in the throw view: go to the radar (radar `page` kept).
- `nextLineup` / `prevLineup`: unchanged, but in the new order.
- `cycleType`, map or side changes, and `callouts` behave as today (cycleType and map/side changes go to the radar view and reset `throwPage`).
- `reconcile`: in the throw view, if the spot now has 0 lineups go to the radar; if it has exactly 1, show it in the lineup view; clamp `throwPage` to the last page. The lineup view rules stay as they are, plus `lineupId` above. In both views a `spotId` that is not in the map's spots counts as 0 lineups.

### Overlay model and text

- New body `{ kind: 'throws', radarUrl, spot: { name, x, y }, markers, unplaced, page, pageCount, total }`:
  - `markers`: `{ n, label, x, y }` for the entries on this page that have a throw point.
  - `unplaced`: `{ n, label }` for the entries on this page without one.
  - `n` is 1–9 within the page.
- The radar shows the landing spot as a highlighted target, each marker as a numbered dot with a line to the landing spot, and the `unplaced` entries as a numbered list under the radar ("4 Mid smoke · no position").
- A marker within 0.03 (in radar fractions, strictly less) of an earlier chip's point (its first marker) joins that chip, which holds all their numbers ("1 2") at that point, so numbers never cover each other. Chips form in entry order.
- Header context: label = spot name, count = "<total> lineups", followed by " · page N of M" when there is more than one page (for example "11 lineups · page 2 of 2").
- Footer hints in the throw view: `<pins> open`, `<nextPage> more` (only with more than one page), `<back> back`, `<callouts> callouts`, `<toggle> hide`. Blank keys are dropped as elsewhere.

### Editor

- Lineup form: after the landing spot is chosen, a "Thrown from (optional)" step lets the user click the radar to place the throw point. The radar shows the landing spot and the throw point joined by a line. The point can be moved by clicking again and removed with **Clear**.
- Lineup list: a lineup without a throw point gets a small "no throw position" tag, but only where the throw view shows, at a spot with 2 or more lineups for that lineup's side and type. A spot with one lineup opens it directly, so it needs no point.
- Validation: the throw point is never required. Saving without one keeps working exactly as today.

## Part 2: Built-in radars and Cache

### Images

- `resources/radars/<map>.png`, Valve's radar images exported from CS2 (`panorama/images/overheadmaps`) with Source 2 Viewer, copied unchanged. They ship for the Active Duty maps (Ancient, Anubis, Cache, Dust II, Inferno, Mirage, Nuke); adding another known map is adding its file. Each is square (the radar import rule) and stored as PNG. `resources/radars/NOTICE.md` says they are Valve's and not covered by the project's license.
- They ship unpacked from the asar through the existing `asarUnpack: resources/**` rule in `electron-builder.yml`, and are found under the app's `resources/radars` folder: `<project>/resources/radars` in development and `resources/app.asar.unpacked/resources/radars` when packaged (`resourcesDir` in `src/main/resources-dir.ts` maps the app path to it). A missing or empty folder means no built-in radars, and every map behaves as before.
- A test (`builtin-radars.files.test.ts`) checks that the Active Duty radars exist, that every PNG there is named after a known map and is square, and that only `NOTICE.md` sits beside them, so a release can't ship with one missing or with a stray file.
- Multi-level maps keep a single image (lower Nuke and so on are marked on it), as before.

### Library

- The app looks for the built-in radars once at startup and passes what it found to the library (a `loadLibrary` parameter, not a global), so tests can use a temporary folder.
- `MapData` gains `radarBuiltIn: boolean`. When `<map>/radar.png` exists it is used as today and `radarBuiltIn` is false. When it is missing and a built-in radar exists for the map, `radarVersion` is the built-in file's version (its mtime) and `radarBuiltIn` is true. A `radar.png` that exists but cannot be read stays a problem, with no fallback.
- A known map with a built-in radar is in the snapshot even when the library has no folder for it, with no spots and no lineups.
- Pinning: `saveLineupWithSpot` (when it adds a new spot) and `saveSpots` (when the list is not empty) take the map's built-in radar file as an option. Inside their library lock, before writing spots, they copy it to `<map>/radar.png` with an atomic write when that file is missing. If the copy fails, nothing is written. If the write after it fails, the call removes the radar only if it pinned it itself, so a failed write still leaves the library as it was; an existing `radar.png` is never touched. The editor passes the built-in radar it found at startup.
- `saveRadar` (Replace radar) is unchanged and always writes the library's own `radar.png`.

### URLs and protocol

- `radarUrl(map, version, builtIn)` returns `lineup://library/<map>/radar.png?v=<version>` as today, or `lineup://builtin/radars/<map>.png?v=<version>` for a built-in radar.
- The `lineup://` handler serves the `builtin` host from the built-in radars folder only (`radars/<file>.png` under the resources folder, nothing else there), with the same path checks (no `..`, PNG only).

### Maps

- `KNOWN_MAPS` gains `de_cache: 'Cache'`. Map detection, the editor's map list and display names pick it up from there.

### Editor and Setup

- A map using the built-in radar shows it on the Lineups page right away; the radar import prompt only appears for maps with no radar at all (custom or workshop maps).
- **Replace radar** stays available for every map.
- Setup page, radar step: it names the maps whose built-in radar the app found at startup (the app status carries that list), for example "Radars for Ancient, Anubis, Cache, Dust II, Inferno, Mirage and Nuke are built in, so you can add lineups right away." The Source 2 Viewer steps move under a collapsed "Use your own radar image", for replacing a radar or for other maps. If no built-in radar was found, the page says so and shows the Source 2 Viewer steps directly.
- Setup's per-map status: "radar added" when the map has a `radar.png` in the library (its own, or a pinned copy of the built-in one), "built-in radar" when it uses the built-in one, "no radar" otherwise.

### Docs

- README: the install steps drop the radar export; a line credits the radar images to Valve (from Counter-Strike 2); the "Adding a lineup" steps mention the optional throw point; the hotkey table's Alt+1 to Alt+9 row reads "Open a landing spot, then a throw position".
- Release notes for v0.1.4 mention that a lineup re-saved in an older version loses its throw point.

## Testing

- Validation: `from` absent, valid, and invalid (not an object, missing x or y, out of range) gives a problem.
- Order: points in reading order first, then unplaced by title; ties.
- Reducer:
  - 1 lineup opens directly; 2 or more open the throw view;
  - opening an entry from the throw view, including on page 2;
  - nextPage in the throw view wraps;
  - back from the lineup view goes to the throw view on the right page (2+ lineups) or to the radar (1 lineup); back from the throw view keeps the radar page;
  - reconcile when a spot drops to 1 or 0 lineups, and `throwPage` clamping;
  - cycleType and map/side changes reset to the radar; callouts still block navigation.
- Model and text: throws body markers and unplaced split per page, header count, hints with and without paging, blank keys dropped.
- Library: built-in radar used when `radar.png` is missing; own radar wins; a known map without a folder appears; pinning in saveLineupWithSpot (new spot) and saveSpots (non-empty list), none for an existing spot or an empty list; no pin when `radar.png` exists, and an own radar is never touched; a failed copy writes nothing; a failed write takes back a radar it pinned; an unreadable `radar.png` is a problem with no fallback; `radarBuiltIn` flags.
- Protocol path: `builtin` host resolves inside the built-in folder only; `..` and non-PNG rejected.
- Resources: the Active Duty radars exist; every radar file is a square PNG named after a known map; only `NOTICE.md` is beside them.
- Visual check with the capture hook: a throw view with 3 placed points (two close together) and 1 unplaced entry, a spot with 1 lineup opening directly, and the editor's throw step. The sample-library script gains throw points for that.
