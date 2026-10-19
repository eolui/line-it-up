# Callout Map Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the player flip the overlay panel (F8) to an imported callout-map image of the current map.

**Architecture:** A per-map `callouts.png` in the library, exposed as `MapData.calloutsVersion`. A `callouts` flag in the pure overlay reducer, rendered by a new model body, plus an F8 hotkey action. An editor tab imports and removes the image over two new sender-checked IPC handlers.

**Tech Stack:** Existing stack (Electron 44, React 19, TypeScript 5.9, Vitest).

**Spec:** `docs/superpowers/specs/2026-10-19-callout-map-design.md`

**Conventions:**
- Repo `~/Documents/cs2-lineups`, branch `build/v1`.
- Stage only your files, by explicit path. Never amend; check `git log -1` after committing. Don't push.
- Run prettier on the files you touch. No emojis.
- Launch Electron only with `env -u ELECTRON_RUN_AS_NODE`.
- Read the current file before editing it. The snippets below show intent and must be merged into the real code.

---

### Task C1: Library storage, types and URL

**Files:**
- Modify: `src/shared/types.ts` (add `calloutsVersion: number | null` to `MapData`, with a doc comment)
- Modify: `src/shared/urls.ts` (add `calloutsUrl`)
- Modify: `src/main/library/library.ts` (read the mtime in `loadLibrary`; add `saveCallouts` and `removeCallouts`)
- Modify: `src/shared/test-fixtures.ts` (the `mirage()` fixture gets `calloutsVersion: null`) and every test that builds `MapData` literals, so the typecheck passes
- Test: `src/shared/urls.test.ts`, `src/main/library/library.test.ts`

- [ ] **Step 1: Write failing tests.**

`urls.test.ts`:
```ts
it('builds a callouts url with a version', () => {
  expect(calloutsUrl('de_mirage', 1700000000123.4)).toBe(
    'lineup://library/de_mirage/callouts.png?v=1700000000123'
  )
})
```

`library.test.ts`, in a new `describe('callouts')` that reuses the file's existing temp-root helpers:
```ts
it('reports no callouts when the file is missing', async () => {
  await saveRadar(root, 'de_mirage', Buffer.from('png'))
  expect((await loadLibrary(root)).maps.de_mirage.calloutsVersion).toBeNull()
})
it('saves, loads and removes callouts', async () => {
  await saveCallouts(root, 'de_nuke', Buffer.from('png'))
  const snap = await loadLibrary(root)
  expect(snap.maps.de_nuke.calloutsVersion).toEqual(expect.any(Number))
  expect(snap.maps.de_nuke.radarVersion).toBeNull()
  await removeCallouts(root, 'de_nuke')
  expect((await loadLibrary(root)).maps.de_nuke.calloutsVersion).toBeNull()
})
it('removing missing callouts is not an error', async () => {
  await expect(removeCallouts(root, 'de_inferno')).resolves.toBeUndefined()
})
it('rejects bad map ids', async () => {
  await expect(saveCallouts(root, '../x', Buffer.from('png'))).rejects.toThrow('Invalid map id')
  await expect(removeCallouts(root, '../x')).rejects.toThrow('Invalid map id')
})
it('reports an unreadable callouts file as a problem', async () => {
  await mkdir(join(root, 'de_mirage', 'callouts.png'), { recursive: true }) // a directory, so stat-as-file fails
  const snap = await loadLibrary(root)
  expect(snap.maps.de_mirage.calloutsVersion).toBeNull()
  expect(snap.problems).toContainEqual({ path: 'de_mirage/callouts.png', message: expect.stringMatching(/^cannot read/) })
})
```
Note: `mtimeOrNull` may not throw on a directory. If it doesn't, make the loader treat a non-file as unreadable (check `stat().isFile()`, or a small helper in `fs-utils.ts`), and apply the same rule to `radar.png` only if that doesn't change existing tests.

- [ ] **Step 2: Run the tests and confirm they fail.** `npx vitest run src/shared/urls.test.ts src/main/library/library.test.ts`

- [ ] **Step 3: Implement.**
  - `urls.ts`:
    ```ts
    export function calloutsUrl(map: string, version: number): string {
      return `${BASE}/${encodeURIComponent(map)}/callouts.png?v=${Math.floor(version)}`
    }
    ```
  - `library.ts`:
    - Add `const CALLOUTS_FILE = 'callouts.png'`.
    - In `loadLibrary`, compute `calloutsVersion` the same way as `radarVersion` (try/catch, then a `cannot read (CODE)` problem) and include it in `maps[map]`.
    - Add `saveCallouts(root, map, png)` and `removeCallouts(root, map)`, mirroring `saveRadar`. Both take the write lock and call `assertMap`. Save is `mkdir` plus `writeFileAtomic`. Remove is `rm(..., { force: true })`.
- [ ] **Step 4: Run** `npx vitest run` and `npm run typecheck`. Everything must pass.
- [ ] **Step 5: Commit** with "Library: per-map callout image".

---

### Task C2: The toggleCallouts hotkey action

**Files:**
- Modify: `src/shared/hotkeys.ts`:
  - Add `'toggleCallouts'` to the `HotkeyAction` union and to `HOTKEY_ACTIONS` right after `'cycleType'`.
  - Add `toggleCallouts: 'F8'` to `DEFAULT_HOTKEYS` and `NUMPAD_HOTKEYS`.
  - `HOTKEY_LABELS.toggleCallouts = 'Show / hide callout map'`.
  - `hotkeyToEvent('toggleCallouts')` returns `{ kind: 'toggleCallouts' }`.
- Modify: `src/shared/overlay-state.ts`: add `| { kind: 'toggleCallouts' }` to `OverlayEvent`. A minimal no-op case can return `state` until C3.
- Modify: `src/shared/overlay-model.ts`: add `callouts: string` to `KeyHints`, filled with `acceleratorLabel(h.toggleCallouts)`.
- Test: `src/shared/hotkeys.test.ts`, `src/main/settings.test.ts`, `src/main/hotkeys.test.ts` (update counts and expectations that enumerate actions)

- [ ] **Step 1: Write failing tests.**
  - `hotkeys.test.ts`:
    ```ts
    it('binds the callout map to F8 in both presets', () => {
      expect(DEFAULT_HOTKEYS.toggleCallouts).toBe('F8')
      expect(NUMPAD_HOTKEYS.toggleCallouts).toBe('F8')
      expect(hotkeyToEvent('toggleCallouts')).toEqual({ kind: 'toggleCallouts' })
      expect(modifierVariants('F8')).toEqual(['Control+F8', 'Shift+F8', 'Control+Shift+F8'])
    })
    ```
  - `settings.test.ts`:
    ```ts
    it('gives settings saved before the callout map an F8 binding', () => {
      const { toggleCallouts: _omit, ...older } = DEFAULT_HOTKEYS
      expect(normalizeSettings({ hotkeys: older }, defaults).hotkeys.toggleCallouts).toBe('F8')
    })
    it('still migrates an untouched numpad set that predates the callout map', () => {
      const { toggleCallouts: _omit, ...olderNumpad } = NUMPAD_HOTKEYS
      expect(normalizeSettings({ hotkeys: olderNumpad }, defaults).hotkeys).toEqual(DEFAULT_HOTKEYS)
    })
    ```
    (Use whatever unused-variable convention the test files already use.)
- [ ] **Step 2: Run the tests and confirm they fail.**
- [ ] **Step 3: Implement** the changes listed above. Run the whole suite and fix tests that enumerate actions, such as registration counts, `HOTKEY_ACTIONS.length` usages and label maps. The duplicate-binding test for the defaults must still pass (F8 is unique).
- [ ] **Step 4: Run** `npx vitest run` and `npm run typecheck`.
- [ ] **Step 5: Commit** with "Hotkeys: F8 toggles the callout map".

---

### Task C3: Reducer, model and overlay text

**Files:**
- Modify: `src/shared/overlay-state.ts`: `OverlayState.callouts: boolean` (false in `initialOverlayState`), plus the event handling below
- Modify: `src/shared/overlay-model.ts`: body `| { kind: 'callouts'; imageUrl: string }` and its message cases
- Modify: `src/shared/overlay-text.ts`: context and hints for the callout view; add the radar-view hint
- Modify: test fixtures and helpers that build `OverlayState` or `OverlayModel` literals
- Test: `src/shared/overlay-state.test.ts`, `src/shared/overlay-model.test.ts`, `src/shared/overlay-text.test.ts`

Rules (from the spec):
- `toggleCallouts` flips `callouts` and is ignored while hidden.
- While `callouts` is true, `cycleType`, `openPin`, `nextPage`, `nextLineup`, `prevLineup` and `back` return the state unchanged (the same object).
- `toggle` and `setVisible` keep `callouts`.
- `game` (map or side change) keeps `callouts` and resets the lineup view as before (`toRadar` only touches view, page, spotId and lineupIndex).
- `reconcile` keeps `callouts`.
- The model: if `state.callouts`, then with no map, the existing "Waiting for CS2…" message. With a map whose `calloutsVersion` is null (or a map missing from the snapshot), the message `No callout map for <Map>. Add one in the editor.`. Otherwise `{ kind: 'callouts', imageUrl: calloutsUrl(map, calloutsVersion) }`. A radar is not required.
- Overlay text for the `callouts` body: context `{ label: 'callouts', count: '' }`, and hints `[{ key: hints.callouts, label: 'lineups' }, { key: hints.toggle, label: 'hide' }]`. When the callouts flag is on but a message body is shown, the hints are the same and the context is null. To detect this, add `callouts: boolean` to `OverlayModel` (taken from `s.callouts`).
- The radar view hints gain `{ key: hints.callouts, label: 'callouts' }` before `hide`.

- [ ] **Step 1: Write failing tests.** Use the existing fixtures (`mirage()`, `snapshotOf`, `visibleOnMirage` or equivalent helpers in the test files):
  - `overlay-state.test.ts`:
    ```ts
    it('toggles the callout map and keeps the lineup view underneath', () => {
      let s = reduceOverlay(visibleOnMirage(), { kind: 'openPin', n: 2 }, snap)
      s = reduceOverlay(s, { kind: 'toggleCallouts' }, snap)
      expect(s.callouts).toBe(true)
      expect(s.view).toBe('lineup')
      s = reduceOverlay(s, { kind: 'toggleCallouts' }, snap)
      expect(s).toMatchObject({ callouts: false, view: 'lineup', spotId: 'window' })
    })
    it('ignores the callout toggle while hidden', () => {
      const s = visibleOnMirage({ visible: false })
      expect(reduceOverlay(s, { kind: 'toggleCallouts' }, snap)).toBe(s)
    })
    it('ignores navigation while the callout map shows', () => {
      const s = visibleOnMirage({ callouts: true })
      for (const event of [
        { kind: 'openPin', n: 1 }, { kind: 'cycleType' }, { kind: 'nextPage' },
        { kind: 'nextLineup' }, { kind: 'prevLineup' }, { kind: 'back' }
      ] as const) expect(reduceOverlay(s, event, snap)).toBe(s)
    })
    it('keeps the callout map across hide/show and map changes', () => {
      let s = visibleOnMirage({ callouts: true, view: 'lineup', spotId: 'window' })
      s = reduceOverlay(s, { kind: 'toggle' }, snap)
      s = reduceOverlay(s, { kind: 'toggle' }, snap)
      expect(s.callouts).toBe(true)
      s = reduceOverlay(s, { kind: 'game', map: 'de_nuke', side: null }, snap)
      expect(s).toMatchObject({ callouts: true, map: 'de_nuke', view: 'radar', spotId: null })
    })
    ```
  - `overlay-model.test.ts`:
    ```ts
    it('shows the callout image', () => {
      const withCallouts = snapshotOf(mirage({ calloutsVersion: 7 }))
      const m = buildOverlayModel(onMirage({ callouts: true }), withCallouts, 'live', prefs)
      expect(m.callouts).toBe(true)
      expect(m.body).toEqual({ kind: 'callouts', imageUrl: 'lineup://library/de_mirage/callouts.png?v=7' })
    })
    it('asks for a callout image when the map has none', () => {
      const m = buildOverlayModel(onMirage({ callouts: true }), snap, 'live', prefs)
      expect(m.body).toEqual({ kind: 'message', text: 'No callout map for Mirage. Add one in the editor.' })
    })
    it('shows callouts even without a radar', () => {
      const s2 = snapshotOf(mirage({ radarVersion: null, calloutsVersion: 3 }))
      expect(buildOverlayModel(onMirage({ callouts: true }), s2, 'live', prefs).body.kind).toBe('callouts')
    })
    ```
  - `overlay-text.test.ts`: in the callout view, `context` is `{ label: 'callouts', count: '' }` and the hints are `[{ key: 'F8', label: 'lineups' }, { key: 'F6', label: 'hide' }]`. The radar view hints include `{ key: 'F8', label: 'callouts' }` right before `hide`. Message plus callouts flag: hints are lineups and hide, context is null.
- [ ] **Step 2: Run the tests and confirm they fail.**
- [ ] **Step 3: Implement** the rules above. In `reduceOverlay`, handle `toggleCallouts` after the hidden check: `return { ...state, callouts: !state.callouts }`. Before the navigation switch, add `if (state.callouts) return state`. Keep the exhaustive `never` default.
- [ ] **Step 4: Run** `npx vitest run` and `npm run typecheck`.
- [ ] **Step 5: Commit** with "Overlay: callout map view state and model".

---

### Task C4: Overlay UI, IPC, editor tab, docs

**Files:**
- Create: `src/renderer/src/overlay/CalloutsView.tsx` (an `<img>` filling the body, `object-fit: contain`, centered), plus a CSS rule in `overlay.css`
- Modify: `src/renderer/src/overlay/OverlayApp.tsx`: render `body.kind === 'callouts'`; the header shows the map and side as usual, with context from `overlayText`
- Modify: `src/shared/ipc.ts`: `IPC.calloutsImport: 'callouts:import'` and `IPC.calloutsRemove: 'callouts:remove'`; `EditorApi.importCallouts(map, filePath): Promise<void>` and `removeCallouts(map): Promise<void>`
- Modify: `src/preload/index.ts`: wire the two methods in the editor API only (keep the per-window branching)
- Modify: `src/main/images.ts`: add `imagePng(path): Buffer`, which loads once and returns `toPNG()` (radar keeps its square check through `radarPng`)
- Modify: `src/main/editor-ipc.ts`: two sender-checked handlers through the existing `handle` wrapper. Both validate the image path with the existing `imagePath()`, call `saveCallouts`/`removeCallouts` and reload the library in `finally`. Import validates the map id first, as radar import does.
- Create: `src/renderer/src/editor/lineups/CalloutMapPanel.tsx`
- Modify: `src/renderer/src/editor/lineups/LineupsPage.tsx`:
  - The tabs become Lineups, Landing spots and Callout map, always shown.
  - The Lineups and Landing spots tabs show `RadarImport` when there's no radar, as now.
  - The Callout map tab renders `CalloutMapPanel` with `key={map}`.
- Modify: `src/renderer/src/editor/setup/SetupPage.tsx`, radar step: add "You can also add a callout map image for each map on the Lineups page (Callout map tab)."
- Modify: `README.md`: add F8 to the hotkey table, and a short "Callout maps" paragraph under "Adding a lineup" (import on the Lineups page → Callout map tab; F8 in game).
- Modify: `scripts/make-sample-library.mjs`: also write a sample `de_mirage/callouts.png`, using a different-looking generated PNG (for example a lighter grid with a few filled rectangles) so the capture check can tell it apart from the radar.

`CalloutMapPanel` behavior:
- Props: `{ map: string; data: MapData | undefined }`.
- With an image:
  - Show it (`calloutsUrl`, fitted, max height about 60vh) with a compact `RadarImport`-style drop zone and a "Choose image" button to replace it.
  - Show a **Remove** button with an inline "Remove? Yes / No" confirm. While removing, it is disabled.
- Without an image: a drop zone with "Drop a callout map image for <Map> here, or choose one." and a **Choose image** button.
- Errors: show them inline with `role="alert"`, cleaned with `cleanIpcError`. `getPathForFile('')` gives "Drag an image file from your computer.". Drops are ignored while busy, and dragleave between children is ignored.
- Reuse patterns and CSS from `RadarImport.tsx`. If a small shared hook or component is the cleanest way to avoid duplicating the drop-zone logic, extract it; otherwise copy carefully.

- [ ] **Step 1:** Implement the IPC and preload first, and confirm `npm run typecheck`.
- [ ] **Step 2:** Implement the overlay view and the editor tab.
- [ ] **Step 3:** Update the sample library script, the docs and the setup copy.
- [ ] **Step 4: Verify.**
  - `npm test && npm run build`.
  - `npm run sample-library -- --use` to regenerate with `callouts.png`.
  - Captures (scratchpad `captures/c4-*`):
    - `CS2L_CAPTURE_GAME=de_mirage:T CS2L_CAPTURE_ACTIONS=toggleCallouts` should show the callout image, header context "callouts" and footer "F8 lineups, F6 hide".
    - `CS2L_CAPTURE_GAME=de_nuke:T CS2L_CAPTURE_ACTIONS=toggleCallouts` should show the "No callout map for Nuke…" message.
    - The radar capture should show the new "F8 callouts" hint.
    - An editor capture of the Lineups page should show the three tabs (add a temporary capture-only way to open the Callout map tab only if it's trivial; otherwise describe it as unverified).
  - View the PNGs.
- [ ] **Step 5: Commit** with "Callout map: overlay view, editor tab, import IPC, docs".

---

### Task C5: Release 0.1.3

- [ ] Bump `package.json` to 0.1.3 and sync the lockfile with `npm install --package-lock-only`.
- [ ] Run `env -u ELECTRON_RUN_AS_NODE npm run dist:win` in the background and poll it. If 7-Zip stalls for about 5 minutes, fall back to `npx electron-builder --win --dir` plus `ditto -c -k --keepParent`.
- [ ] Verify the zip lists `cs2-lineups.exe` and `resources/app.asar`.
- [ ] Commit with "v0.1.3".

---

## Self-review

- **Spec coverage:**
  - Data and URL: C1.
  - Hotkey and migration: C2.
  - Reducer rules, model bodies, header and hints: C3.
  - Overlay UI, IPC, editor tab, setup copy, README and sample data: C4.
  - Release: C5.
- **Type names are consistent across tasks:** `calloutsVersion`, `calloutsUrl`, `saveCallouts`, `removeCallouts`, `toggleCallouts`, `KeyHints.callouts`, `OverlayModel.callouts`, `importCallouts` and `removeCallouts` (the EditorApi methods), `IPC.calloutsImport` and `IPC.calloutsRemove`.
