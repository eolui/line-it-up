# Built-in callout maps (friends-only builds) — Design

**Date:** 2026-10-21
**Status:** Approved in chat ("bundle them for friends only")
**Builds on:** `2026-10-19-callout-map-design.md`, `2026-10-19-throw-positions-and-built-in-radars-design.md`

## Goal

Builds shared with the maintainer's friends come with a callout map for each Active Duty map, so F8 works without importing anything. The images are CSNADES.gg's work, so they never enter the git repository or any public build.

## Decisions

| Topic | Decision |
|---|---|
| Source | CSNADES.gg callout maps for Ancient, Anubis, Cache, Dust II, Inferno, Mirage and Nuke, as supplied by the maintainer. |
| Where they live | `resources/callouts/<map>.png`, listed in `.gitignore`. They exist only on the maintainer's machine. |
| Which builds have them | A build includes them only when the folder is present (the existing `asarUnpack: resources/**` rule packs it). A build from a clean checkout has none. |
| Precedence | A map's own `callouts.png` in the library always wins. Otherwise the built-in image is used. |
| Credit | The editor says "Callout map by CSNADES.gg" whenever it shows a built-in one. |

## Images

- Each image is scaled so its longest side is at most 2048px (the same limit as an imported callout map) and stored as PNG. Any aspect ratio is allowed, as for imported ones.
- `resources/callouts/NOTICE.md` (also ignored by git): "Callout maps by CSNADES.gg. Included only in builds shared privately. Not covered by this project's license; ask CSNADES.gg before any public use."

## Library and data

- The startup discovery that finds built-in radars also finds built-in callout maps (`resources/callouts/<map>.png`, regular files only; a missing folder means none).
- `MapData` gains `calloutsBuiltIn: boolean`. When `<map>/callouts.png` exists it is used as today and `calloutsBuiltIn` is false. When it is missing (and reading it did not fail) and a built-in image exists, `calloutsVersion` is the built-in file's mtime and `calloutsBuiltIn` is true. An unreadable own `callouts.png` stays a problem, with no fallback.
- A known map with a built-in callout map (or radar) is listed in the snapshot even without a library folder, as for radars.
- Nothing is copied into the library: callout maps hold no coordinates, so there is no pinning.

## URLs and protocol

- `calloutsUrl(map, version, builtIn = false)` returns `lineup://builtin/callouts/<map>.png?v=<version>` for a built-in image, and the library URL as today otherwise. A `mapCalloutsUrl(data)` helper mirrors `mapRadarUrl`.
- The `builtin` host serves `radars/*.png` and `callouts/*.png` only, with the same path checks.

## Overlay

- F8 shows the built-in callout map when the map has no own one. The message "No callout map for <Map>. Add one in the editor." appears only when there is neither.

## Editor

- Callout map tab, built-in shown: the image, the caption "Callout map by CSNADES.gg", and the replace drop zone with **Choose image**, which imports the user's own image as today. There is no **Remove** for a built-in image.
- Own image shown: as today (Replace and Remove). After **Remove**, the built-in image shows again when there is one.
- Setup page, callout line: when built-in callout maps were found, it says which maps have one.

## Builds and releases

- README (Development section): `resources/callouts/` is git-ignored and only for private builds; a public build must come from a checkout without it.
- A guard (`scripts/check-private-assets.mjs`) runs before every Windows build. `npm run dist:win` (public) stops with "resources/callouts holds private CSNADES.gg images; use npm run dist:win:private for a private build, or move the folder away for a public one" while the folder holds anything. `npm run dist:win:private` stops with "a private build needs resources/callouts" when the folder is missing or has no PNG, and otherwise builds the same app as `dist:win` into `CS2-Lineups-<version>-private-win.zip`, so a private zip is never mistaken for a release.
- Release notes of a build that includes them say "Includes callout maps by CSNADES.gg (private build)."

## Testing

- Library: built-in callouts used when `callouts.png` is missing; own wins; unreadable own gives a problem and no fallback; a known map with only a built-in callout map is listed; `calloutsBuiltIn` flags; discovery with a missing folder.
- URLs: built-in callouts URL; `mapCalloutsUrl`.
- Protocol path: `builtin/callouts/<map>.png` resolves inside the folder; other folders, traversal and non-PNG rejected.
- Editor: Callout map tab states for built-in (caption, no Remove), own (Replace, Remove), and after Remove falling back to built-in.
- Visual check: F8 on a map with only the built-in image, with the overlay capture hook.
