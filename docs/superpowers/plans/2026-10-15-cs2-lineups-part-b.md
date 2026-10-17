# CS2 Lineups — Part B Implementation Plan (editor, setup, settings, release)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the editor window (lineups, landing spots, radar import, screenshot picker), the setup and settings pages, and produce the v0.1.0 Windows build.

**Architecture:** Builds on Part A (`docs/superpowers/plans/2026-10-15-cs2-lineups-part-a.md`). The main process exposes editor operations over IPC (`src/main/editor-ipc.ts`) using the existing library, settings, locator and image modules; the editor renderer is a React app with three pages. Small pure helpers live in `src/shared` with unit tests; React components are verified by typecheck, build and the dev capture hook.

**Tech Stack:** Same as Part A. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-10-15-cs2-lineups-design.md`

**Conventions for every task:**
- Project root: `~/Documents/cs2-lineups`, branch `build/v1`. Run all commands from there.
- Tests are colocated: `foo.ts` → `foo.test.ts`. Run one file with `npx vitest run src/path/foo.test.ts`.
- `src/shared` must not import Node or Electron modules.
- Style: 2-space indent, single quotes, no semicolons, print width 100.
- No emojis anywhere (UI text, code, comments).
- UI copy: plain, short, sentence case.
- Commit after each task with the message given.
- Every task ends with `npm test && npm run build` passing.

**What already exists from Part A (read these files before changing them):**
- `src/shared/`: `types.ts` (Side, UtilityType, Movement, Click, Spot, Lineup, LineupRecord, MapData, LibrarySnapshot, Problem, labels), `maps.ts` (KNOWN_MAP_IDS, isValidMapId, mapDisplayName), `slug.ts` (slugify, uniqueSlug), `hotkeys.ts` (HotkeyAction, HOTKEY_ACTIONS, DEFAULT_HOTKEYS, HOTKEY_LABELS, keyEventToAccelerator, acceleratorLabel), `urls.ts` (radarUrl, lineupImageUrl), `settings.ts` (Settings, PanelMode, ranges), `status.ts` (AppStatus, GameStatus), `ipc.ts` (IPC channel names, OverlayApi, EditorApi), `displays.ts` (DisplayInfo), `panel-bounds.ts` (Corner, CORNERS).
- `src/main/`: `controller.ts` (AppController), `library/library.ts` (loadLibrary, saveLineup, deleteLineup, saveSpots, addSpot, saveRadar, LineupInput), `settings.ts` (normalizeSettings, saveSettings), `images.ts` (toJpegBuffer, toPngBuffer, thumbnailDataUrl), `screenshots.ts` (listRecentImages), `displays.ts` (listDisplays), `windows/editor-window.ts` (createEditorWindow), `dev-capture.ts`.
- `src/preload/index.ts` exposes `window.overlayApi` and `window.api` (EditorApi with getStatus/onStatus).
- `src/renderer/src/editor/`: placeholder `EditorApp.tsx`, `main.tsx`, `editor.css` (all replaced in Task 15).

---

## File map (Part B)

```
src/shared/
  screenshot-assign.ts   position/aim slot assignment helpers
  radar-coords.ts        client point -> radar fraction
  lineup-form.ts         form validation messages
  ipc-errors.ts          strip Electron's IPC error prefix
  time.ts                "2 min ago" labels
  hotkeys.ts             + duplicateBindings
  ipc.ts                 + full EditorApi, SaveLineupRequest, SpotChoice, ScreenshotInfo
  status.ts              + screenshotDirs
src/main/
  editor-ipc.ts          ipcMain handlers for the editor
  library/library.ts     + removeSpot
  controller.ts          + settings/library pushes, fallback, hotkey suspend, panel preview
  windows/editor-window.ts  + optional query
  dev-capture.ts         + CS2L_CAPTURE_EDITOR_PAGE
src/preload/index.ts     + full editor API
src/renderer/src/editor/
  main.tsx, EditorApp.tsx, hooks.ts, editor.css
  components/RadarCanvas.tsx, components/StatusPill.tsx
  lineups/LineupsPage.tsx, LineupList.tsx, LineupForm.tsx, ScreenshotPicker.tsx,
          SpotPicker.tsx, SpotsEditor.tsx, RadarImport.tsx, ProblemsList.tsx
  setup/SetupPage.tsx
  settings/SettingsPage.tsx, settings/HotkeyInput.tsx
README.md
```

---

### Task 13: Pure editor helpers

**Files:**
- Create: `src/shared/screenshot-assign.ts`, `src/shared/radar-coords.ts`, `src/shared/lineup-form.ts`, `src/shared/ipc-errors.ts`, `src/shared/time.ts`
- Modify: `src/shared/hotkeys.ts` (add `duplicateBindings`), `src/shared/ipc.ts` (add `SpotChoice` now; the rest in Task 14)
- Test: `src/shared/screenshot-assign.test.ts`, `src/shared/radar-coords.test.ts`, `src/shared/lineup-form.test.ts`, `src/shared/ipc-errors.test.ts`, `src/shared/time.test.ts`, `src/shared/hotkeys.test.ts` (append)

- [ ] **Step 1: Add `SpotChoice` to `src/shared/ipc.ts`**

Append:
```ts
export type SpotChoice =
  | { kind: 'existing'; id: string }
  | { kind: 'new'; name: string; x: number; y: number }
```

- [ ] **Step 2: Write failing tests**

`src/shared/screenshot-assign.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { assignShot, EMPTY_SHOTS, nextSlot, preassignShots } from './screenshot-assign'

const shot = (path: string) => ({ path })

describe('preassignShots', () => {
  it('uses the older of the two newest as position and the newest as aim', () => {
    expect(preassignShots([shot('new'), shot('old'), shot('older')])).toEqual({ position: 'old', aim: 'new' })
  })
  it('assigns a single shot to position', () => {
    expect(preassignShots([shot('only')])).toEqual({ position: 'only', aim: null })
  })
  it('returns empty slots for no shots', () => {
    expect(preassignShots([])).toEqual(EMPTY_SHOTS)
  })
})

describe('assignShot', () => {
  it('fills a slot', () => {
    expect(assignShot(EMPTY_SHOTS, 'aim', 'a')).toEqual({ position: null, aim: 'a' })
  })
  it('swaps when the shot is already in the other slot', () => {
    expect(assignShot({ position: 'p', aim: 'a' }, 'position', 'a')).toEqual({ position: 'a', aim: 'p' })
  })
  it('replaces the slot otherwise', () => {
    expect(assignShot({ position: 'p', aim: 'a' }, 'position', 'x')).toEqual({ position: 'x', aim: 'a' })
  })
})

describe('nextSlot', () => {
  it('moves to the other slot when it is empty', () => {
    expect(nextSlot({ position: 'p', aim: null }, 'position')).toBe('aim')
  })
  it('stays when the other slot is filled', () => {
    expect(nextSlot({ position: 'p', aim: 'a' }, 'position')).toBe('position')
  })
})
```

`src/shared/radar-coords.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { clientToRadar } from './radar-coords'

const rect = { left: 100, top: 50, width: 400, height: 400 }

describe('clientToRadar', () => {
  it('converts a client point to fractions of the radar', () => {
    expect(clientToRadar(300, 150, rect)).toEqual({ x: 0.5, y: 0.25 })
  })
  it('clamps to 0-1 and rounds to 4 decimals', () => {
    expect(clientToRadar(0, 1000, rect)).toEqual({ x: 0, y: 1 })
    expect(clientToRadar(100 + 400 / 3, 50, rect)).toEqual({ x: 0.3333, y: 0 })
  })
})
```

`src/shared/lineup-form.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { lineupFormErrors } from './lineup-form'

const complete = {
  title: 'Window',
  spot: { kind: 'existing' as const, id: 'window' },
  shots: { position: 'p.jpg', aim: 'a.jpg' },
  isNew: true
}

describe('lineupFormErrors', () => {
  it('accepts a complete new lineup', () => {
    expect(lineupFormErrors(complete)).toEqual([])
  })
  it('lists everything missing for a new lineup', () => {
    expect(
      lineupFormErrors({ title: ' ', spot: null, shots: { position: null, aim: null }, isNew: true })
    ).toEqual([
      'Add a title.',
      'Pick a landing spot on the radar.',
      'Pick a position screenshot.',
      'Pick an aim screenshot.'
    ])
  })
  it('requires a name for a new spot', () => {
    expect(lineupFormErrors({ ...complete, spot: { kind: 'new', name: '', x: 0, y: 0 } })).toEqual([
      'Name the new landing spot.'
    ])
  })
  it('does not require screenshots when editing', () => {
    expect(lineupFormErrors({ ...complete, shots: { position: null, aim: null }, isNew: false })).toEqual([])
  })
})
```

`src/shared/ipc-errors.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { cleanIpcError } from './ipc-errors'

describe('cleanIpcError', () => {
  it("strips Electron's remote method prefix", () => {
    const err = new Error("Error invoking remote method 'lineup:save': Error: Landing spot \"x\" does not exist")
    expect(cleanIpcError(err)).toBe('Landing spot "x" does not exist')
  })
  it('passes other messages through', () => {
    expect(cleanIpcError(new Error('plain'))).toBe('plain')
    expect(cleanIpcError('text')).toBe('text')
  })
})
```

`src/shared/time.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { timeAgo } from './time'

const now = 1_000_000_000

describe('timeAgo', () => {
  it.each([
    [now - 20_000, 'just now'],
    [now - 2 * 60_000, '2 min ago'],
    [now - 3 * 3_600_000, '3 h ago'],
    [now - 2 * 86_400_000, '2 days ago'],
    [now - 86_400_000, '1 day ago']
  ])('formats %d', (t, label) => {
    expect(timeAgo(t, now)).toBe(label)
  })
})
```

Append to `src/shared/hotkeys.test.ts`:
```ts
import { duplicateBindings } from './hotkeys'

describe('duplicateBindings', () => {
  it('returns no actions for the defaults', () => {
    expect(duplicateBindings(DEFAULT_HOTKEYS)).toEqual([])
  })
  it('returns every action that shares a key, case-insensitively', () => {
    expect(duplicateBindings({ ...DEFAULT_HOTKEYS, back: 'NUM1' })).toEqual(['pin1', 'back'])
  })
})
```
(Merge the new import into the existing import from `./hotkeys` at the top of the file rather than adding a second import line.)

- [ ] **Step 3: Run tests to verify they fail**

Run: `npx vitest run src/shared`
Expected: the new test files FAIL (modules or exports not found); existing tests still pass.

- [ ] **Step 4: Implement**

`src/shared/screenshot-assign.ts`:
```ts
export type ShotSlot = 'position' | 'aim'

export interface ShotAssignment {
  position: string | null
  aim: string | null
}

export const EMPTY_SHOTS: ShotAssignment = { position: null, aim: null }

/** Takes screenshots newest first. The older of the two newest is the position shot. */
export function preassignShots(newestFirst: { path: string }[]): ShotAssignment {
  if (newestFirst.length === 0) return EMPTY_SHOTS
  if (newestFirst.length === 1) return { position: newestFirst[0].path, aim: null }
  return { position: newestFirst[1].path, aim: newestFirst[0].path }
}

function otherSlot(slot: ShotSlot): ShotSlot {
  return slot === 'position' ? 'aim' : 'position'
}

export function assignShot(a: ShotAssignment, slot: ShotSlot, path: string): ShotAssignment {
  const other = otherSlot(slot)
  if (a[other] === path) return { ...a, [other]: a[slot], [slot]: path }
  return { ...a, [slot]: path }
}

/** After filling `slot`, move to the other slot if it is still empty. */
export function nextSlot(a: ShotAssignment, slot: ShotSlot): ShotSlot {
  const other = otherSlot(slot)
  return a[other] === null ? other : slot
}
```

`src/shared/radar-coords.ts`:
```ts
export interface ClientRect {
  left: number
  top: number
  width: number
  height: number
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v))
const round4 = (v: number): number => Math.round(v * 10_000) / 10_000

export function clientToRadar(clientX: number, clientY: number, rect: ClientRect): { x: number; y: number } {
  return {
    x: round4(clamp01((clientX - rect.left) / rect.width)),
    y: round4(clamp01((clientY - rect.top) / rect.height))
  }
}
```

`src/shared/lineup-form.ts`:
```ts
import type { SpotChoice } from './ipc'
import type { ShotAssignment } from './screenshot-assign'

export interface LineupFormCheck {
  title: string
  spot: SpotChoice | null
  shots: ShotAssignment
  isNew: boolean
}

export function lineupFormErrors(f: LineupFormCheck): string[] {
  const errors: string[] = []
  if (f.title.trim() === '') errors.push('Add a title.')
  if (!f.spot) errors.push('Pick a landing spot on the radar.')
  else if (f.spot.kind === 'new' && f.spot.name.trim() === '') errors.push('Name the new landing spot.')
  if (f.isNew && !f.shots.position) errors.push('Pick a position screenshot.')
  if (f.isNew && !f.shots.aim) errors.push('Pick an aim screenshot.')
  return errors
}
```

`src/shared/ipc-errors.ts`:
```ts
export function cleanIpcError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err)
  return message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '')
}
```

`src/shared/time.ts`:
```ts
export function timeAgo(timeMs: number, nowMs: number): string {
  const s = Math.max(0, Math.round((nowMs - timeMs) / 1000))
  if (s < 60) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.round(h / 24)
  return d === 1 ? '1 day ago' : `${d} days ago`
}
```

Append to `src/shared/hotkeys.ts`:
```ts
/** Actions whose key is also used by another action (case-insensitive). */
export function duplicateBindings(bindings: HotkeyBindings): HotkeyAction[] {
  const firstByKey = new Map<string, HotkeyAction>()
  const dups = new Set<HotkeyAction>()
  for (const action of HOTKEY_ACTIONS) {
    const key = bindings[action].toLowerCase()
    const first = firstByKey.get(key)
    if (first) {
      dups.add(first)
      dups.add(action)
    } else {
      firstByKey.set(key, action)
    }
  }
  return HOTKEY_ACTIONS.filter((a) => dups.has(a))
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npm test`
Expected: all PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "Add pure helpers for the editor"
```

---

### Task 14: Editor IPC, controller additions, preload

**Adjustments after Part A reviews (these override the steps below where they conflict):**
- `reloadLibrary()` already exists with a `reconcile` dispatch and a generation counter: do NOT replace it. Only add `this.pushLibrary()` at its end.
- `updateSettings()` is serialized with a promise chain: add `this.pushSettings()` inside the serialized body, at the end.
- `dispatch()` already calls `pushStatus()` when map/side/visible change, and `onGsi` dispatches on every payload. Keep that.
- Hotkey suspend: add `releaseAll()` to `HotkeyManager` (`src/main/hotkeys.ts`) that unregisters everything WITHOUT clearing failures (test it). `setHotkeysSuspended(true)` calls `releaseAll()`; `setHotkeysSuspended(false)` calls `this.hotkeys.check(this.settings.hotkeys)` then `applyHotkeys()`.
- `previewPanel()` must restore the previous visibility and yield to the user:
  ```ts
  previewPanel(): void {
    if (this.previewTimer) clearTimeout(this.previewTimer)
    const restoreHidden = !this.state.visible || this.previewRestoreHidden
    this.previewRestoreHidden = restoreHidden
    if (!this.state.visible) this.dispatch({ kind: 'setVisible', visible: true })
    this.previewTimer = setTimeout(() => {
      this.previewTimer = null
      this.previewRestoreHidden = false
      if (restoreHidden) this.dispatch({ kind: 'setVisible', visible: false })
    }, 5000)
  }
  ```
  and at the top of `dispatch()`: if `event.kind === 'toggle'` and a preview timer is pending, clear it and reset `previewRestoreHidden` (the user's toggle wins).
- Radar import: reject non-square images. Add `imageSize(path): { width: number; height: number }` to `src/main/images.ts`; in the `radarImport` handler throw `Radar images must be square (this one is WxH).` when `Math.abs(w - h) > 0.02 * Math.max(w, h)`.
- Preload is per-window (it branches on a `--cs2l-window=` argument): replace only the editor API object, keep the branching, and keep exposing `api` to the editor only.
- `AppStatus` already has `gsiError`; keep it when adding `screenshotDirs`.


**Files:**
- Modify: `src/shared/ipc.ts`, `src/shared/status.ts`, `src/main/controller.ts`, `src/main/windows/editor-window.ts`, `src/main/dev-capture.ts`, `src/main/index.ts` (only if needed to register IPC), `src/preload/index.ts`, `src/preload/index.d.ts`
- Create: `src/main/editor-ipc.ts`
- Modify: `src/renderer/src/editor/EditorApp.tsx` only if the placeholder no longer typechecks.

- [ ] **Step 1: Library API check (no code)**

The library (`src/main/library/library.ts`) already provides everything the editor needs, all serialized by a per-root write lock: `loadLibrary`, `saveLineupWithSpot(root, map, fields, spot, images, id?)` (adds a new spot if needed, saves the lineup, and restores `spots.json` exactly if the lineup save fails), `deleteLineup`, `saveSpots` (refuses to drop spots still in use and refuses to overwrite an invalid `spots.json`), `removeSpot`, `saveRadar`. Its `SpotChoice` type is structurally identical to the one in `src/shared/ipc.ts`. Do not add library functions in this task.

- [ ] **Step 2: Extend shared types**

In `src/shared/status.ts`, add to `AppStatus`:
```ts
  /** CS2 screenshot folders found in the Steam install. */
  screenshotDirs: string[]
```

Replace `src/shared/ipc.ts` with (keeps `SpotChoice` from Task 13):
```ts
import type { DisplayInfo } from './displays'
import type { OverlayModel } from './overlay-model'
import type { Settings } from './settings'
import type { AppStatus } from './status'
import type { Lineup, LibrarySnapshot, LineupRecord, Side, Spot } from './types'

export const IPC = {
  overlayModel: 'overlay:model',
  overlayReady: 'overlay:ready',
  statusGet: 'status:get',
  statusChanged: 'status:changed',
  libraryGet: 'library:get',
  libraryChanged: 'library:changed',
  settingsGet: 'settings:get',
  settingsSave: 'settings:save',
  settingsChanged: 'settings:changed',
  lineupSave: 'lineup:save',
  lineupDelete: 'lineup:delete',
  spotsSave: 'spots:save',
  radarImport: 'radar:import',
  screenshotsRecent: 'screenshots:recent',
  imageThumbnail: 'image:thumbnail',
  gsiInstall: 'gsi:install',
  pickFolder: 'dialog:pick-folder',
  pickImage: 'dialog:pick-image',
  displaysList: 'displays:list',
  fallbackSet: 'fallback:set',
  hotkeysSuspend: 'hotkeys:suspend',
  panelPreview: 'panel:preview'
} as const

export type SpotChoice =
  | { kind: 'existing'; id: string }
  | { kind: 'new'; name: string; x: number; y: number }

/** Lineup fields the form edits (the spot is chosen separately). */
export type LineupFields = Omit<Lineup, 'schemaVersion' | 'id' | 'spotId'>

export interface SaveLineupRequest {
  map: string
  /** Set when editing an existing lineup. */
  id?: string
  lineup: LineupFields
  spot: SpotChoice
  /** Source image paths. Required for a new lineup; omit to keep the current image when editing. */
  positionPath?: string
  aimPath?: string
}

export interface ScreenshotInfo {
  path: string
  mtimeMs: number
  /** data: URL of a small thumbnail. */
  thumbUrl: string
}

export interface OverlayApi {
  ready(): void
  onModel(cb: (model: OverlayModel) => void): () => void
}

export interface EditorApi {
  getStatus(): Promise<AppStatus>
  onStatus(cb: (status: AppStatus) => void): () => void
  getLibrary(): Promise<LibrarySnapshot>
  onLibrary(cb: (library: LibrarySnapshot) => void): () => void
  getSettings(): Promise<Settings>
  onSettings(cb: (settings: Settings) => void): () => void
  /** Saves and applies settings; resolves with the settings actually applied. */
  saveSettings(settings: Settings): Promise<Settings>
  saveLineup(request: SaveLineupRequest): Promise<LineupRecord>
  deleteLineup(map: string, id: string): Promise<void>
  saveSpots(map: string, spots: Spot[]): Promise<void>
  importRadar(map: string, filePath: string): Promise<void>
  recentScreenshots(): Promise<ScreenshotInfo[]>
  thumbnail(filePath: string): Promise<string>
  installGsiConfig(): Promise<AppStatus>
  pickFolder(title: string): Promise<string | null>
  pickImage(): Promise<string | null>
  listDisplays(): Promise<DisplayInfo[]>
  setFallback(map: string, side: Side): Promise<void>
  setHotkeysSuspended(suspended: boolean): Promise<void>
  previewPanel(): Promise<void>
  /** Absolute path of a file dropped onto the page. */
  getPathForFile(file: File): string
}
```

- [ ] **Step 3: Controller additions**

Edit `src/main/controller.ts`:

1. Imports: add `import { isValidMapId } from '@shared/maps'` and `import type { Side } from '@shared/types'` (merge with the existing `@shared/types` import).
2. New fields:
```ts
  private hotkeysSuspended = false
  private previewTimer: ReturnType<typeof setTimeout> | null = null
```
3. Add a private helper and use it everywhere the controller currently calls `this.hotkeys.apply(this.settings.hotkeys, this.state.visible)` or `this.hotkeys.apply(next.hotkeys, this.state.visible)` (in `start`, `dispatch`, `updateSettings`):
```ts
  private applyHotkeys(): void {
    if (!this.hotkeysSuspended) this.hotkeys.apply(this.settings.hotkeys, this.state.visible)
  }
```
4. `status()` gains `screenshotDirs: this.screenshotDirs`.
5. `reloadLibrary()` also pushes the library to the editor:
```ts
  async reloadLibrary(): Promise<void> {
    this.snapshot = await loadLibrary(this.settings.libraryPath)
    this.pushModel()
    this.pushLibrary()
  }

  private pushLibrary(): void {
    if (!this.editor || this.editor.isDestroyed()) return
    this.editor.webContents.send(IPC.libraryChanged, this.snapshot)
  }

  private pushSettings(): void {
    if (!this.editor || this.editor.isDestroyed()) return
    this.editor.webContents.send(IPC.settingsChanged, this.settings)
  }
```
6. Call `this.pushSettings()` at the end of `updateSettings()` and after the port fallback rewrite in `startGsi()`.
7. New public methods:
```ts
  async setFallback(map: string, side: Side): Promise<void> {
    if (!isValidMapId(map)) throw new Error(`Invalid map id: ${map}`)
    await this.updateSettings({ ...this.settings, fallback: { map, side } })
    if (this.gameStatus !== 'live') this.dispatch({ kind: 'game', map, side })
  }

  /** While the editor captures a new hotkey, release all global shortcuts so the key reaches it. */
  setHotkeysSuspended(suspended: boolean): void {
    if (this.hotkeysSuspended === suspended) return
    this.hotkeysSuspended = suspended
    if (suspended) this.hotkeys.dispose()
    else this.applyHotkeys()
  }

  /** Shows the panel for 5 seconds so placement can be checked. */
  previewPanel(): void {
    if (this.state.visible && !this.previewTimer) return
    this.dispatch({ kind: 'setVisible', visible: true })
    if (this.previewTimer) clearTimeout(this.previewTimer)
    this.previewTimer = setTimeout(() => {
      this.previewTimer = null
      if (this.settings.panel.mode === 'overlay') this.dispatch({ kind: 'setVisible', visible: false })
    }, 5000)
  }
```
8. In `start()`, after creating the editor window, resume hotkeys if the editor loses focus mid-capture:
```ts
    this.editor.on('blur', () => this.setHotkeysSuspended(false))
```
9. In `start()`, create the editor with an optional page query for the capture hook:
```ts
    const capturePage = process.env['CS2L_CAPTURE_EDITOR_PAGE']
    this.editor = createEditorWindow(capturePage ? { page: capturePage } : {})
```

Edit `src/main/windows/editor-window.ts`: `createEditorWindow(query: Record<string, string> = {})` and pass `query` to `loadPage(win, 'editor', query)`.

Edit `src/main/dev-capture.ts`: add `CS2L_CAPTURE_EDITOR_PAGE=lineups|setup|settings` to the doc comment (the controller reads it; nothing else changes).

- [ ] **Step 4: Editor IPC handlers**

`src/main/editor-ipc.ts`:
```ts
import { dialog, ipcMain, type OpenDialogOptions } from 'electron'
import { IPC, type SaveLineupRequest, type ScreenshotInfo } from '@shared/ipc'
import type { Settings } from '@shared/settings'
import type { Side, Spot } from '@shared/types'
import type { AppController } from './controller'
import { listDisplays } from './displays'
import { thumbnailDataUrl, toJpegBuffer, toPngBuffer } from './images'
import { deleteLineup, saveLineupWithSpot, saveRadar, saveSpots } from './library/library'
import { listRecentImages } from './screenshots'
import { normalizeSettings } from './settings'

const RECENT_SCREENSHOTS = 20

export function registerEditorIpc(c: AppController): void {
  const root = (): string => c.currentSettings.libraryPath

  const showOpen = async (options: OpenDialogOptions): Promise<string | null> => {
    const owner = c.getEditorWindow()
    const result = owner ? await dialog.showOpenDialog(owner, options) : await dialog.showOpenDialog(options)
    return result.canceled ? null : (result.filePaths[0] ?? null)
  }

  ipcMain.handle(IPC.libraryGet, () => c.librarySnapshot)
  ipcMain.handle(IPC.settingsGet, () => c.currentSettings)

  ipcMain.handle(IPC.settingsSave, async (_e, raw: Settings) => {
    await c.updateSettings(normalizeSettings(raw, c.currentSettings))
    return c.currentSettings
  })

  ipcMain.handle(IPC.lineupSave, async (_e, req: SaveLineupRequest) => {
    // Convert images before touching the library so a bad image changes nothing.
    const images = {
      position: req.positionPath ? toJpegBuffer(req.positionPath) : undefined,
      aim: req.aimPath ? toJpegBuffer(req.aimPath) : undefined
    }
    try {
      return await saveLineupWithSpot(root(), req.map, req.lineup, req.spot, images, req.id)
    } finally {
      await c.reloadLibrary()
    }
  })

  ipcMain.handle(IPC.lineupDelete, async (_e, map: string, id: string) => {
    await deleteLineup(root(), map, id)
    await c.reloadLibrary()
  })

  ipcMain.handle(IPC.spotsSave, async (_e, map: string, spots: Spot[]) => {
    try {
      await saveSpots(root(), map, spots)
    } finally {
      await c.reloadLibrary()
    }
  })

  ipcMain.handle(IPC.radarImport, async (_e, map: string, filePath: string) => {
    await saveRadar(root(), map, toPngBuffer(filePath))
    await c.reloadLibrary()
  })

  ipcMain.handle(IPC.screenshotsRecent, async (): Promise<ScreenshotInfo[]> => {
    const files = await listRecentImages(c.screenshotFolders, RECENT_SCREENSHOTS)
    const out: ScreenshotInfo[] = []
    for (const f of files) {
      try {
        out.push({ ...f, thumbUrl: thumbnailDataUrl(f.path) })
      } catch {
        // unreadable image: leave it out of the picker
      }
    }
    return out
  })

  ipcMain.handle(IPC.imageThumbnail, (_e, filePath: string) => thumbnailDataUrl(filePath))

  ipcMain.handle(IPC.gsiInstall, async () => {
    await c.installGsiConfig()
    return c.status()
  })

  ipcMain.handle(IPC.pickFolder, (_e, title: string) =>
    showOpen({ title, properties: ['openDirectory', 'createDirectory'] })
  )

  ipcMain.handle(IPC.pickImage, () =>
    showOpen({
      title: 'Choose an image',
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg'] }]
    })
  )

  ipcMain.handle(IPC.displaysList, () => listDisplays())
  ipcMain.handle(IPC.fallbackSet, (_e, map: string, side: Side) => c.setFallback(map, side))
  ipcMain.handle(IPC.hotkeysSuspend, (_e, suspended: boolean) => c.setHotkeysSuspended(suspended))
  ipcMain.handle(IPC.panelPreview, () => c.previewPanel())
}
```

Register it in `AppController.start()` right after `ipcMain.handle(IPC.statusGet, ...)`: `registerEditorIpc(this)` (import from `./editor-ipc`). If that creates an import cycle warning in the build, register it from `src/main/index.ts` after `controller.start()` instead and note the choice in the commit message.

- [ ] **Step 5: Preload**

Replace the `editorApi` object in `src/preload/index.ts` (add `webUtils` to the electron import, and import the new types):
```ts
const editorApi: EditorApi = {
  getStatus: () => ipcRenderer.invoke(IPC.statusGet),
  onStatus: (cb) => subscribe<AppStatus>(IPC.statusChanged, cb),
  getLibrary: () => ipcRenderer.invoke(IPC.libraryGet),
  onLibrary: (cb) => subscribe<LibrarySnapshot>(IPC.libraryChanged, cb),
  getSettings: () => ipcRenderer.invoke(IPC.settingsGet),
  onSettings: (cb) => subscribe<Settings>(IPC.settingsChanged, cb),
  saveSettings: (settings) => ipcRenderer.invoke(IPC.settingsSave, settings),
  saveLineup: (request) => ipcRenderer.invoke(IPC.lineupSave, request),
  deleteLineup: (map, id) => ipcRenderer.invoke(IPC.lineupDelete, map, id),
  saveSpots: (map, spots) => ipcRenderer.invoke(IPC.spotsSave, map, spots),
  importRadar: (map, filePath) => ipcRenderer.invoke(IPC.radarImport, map, filePath),
  recentScreenshots: () => ipcRenderer.invoke(IPC.screenshotsRecent),
  thumbnail: (filePath) => ipcRenderer.invoke(IPC.imageThumbnail, filePath),
  installGsiConfig: () => ipcRenderer.invoke(IPC.gsiInstall),
  pickFolder: (title) => ipcRenderer.invoke(IPC.pickFolder, title),
  pickImage: () => ipcRenderer.invoke(IPC.pickImage),
  listDisplays: () => ipcRenderer.invoke(IPC.displaysList),
  setFallback: (map, side) => ipcRenderer.invoke(IPC.fallbackSet, map, side),
  setHotkeysSuspended: (suspended) => ipcRenderer.invoke(IPC.hotkeysSuspend, suspended),
  previewPanel: () => ipcRenderer.invoke(IPC.panelPreview),
  getPathForFile: (file) => webUtils.getPathForFile(file)
}
```

- [ ] **Step 6: Verify**

Run: `npm test && npm run build`
Expected: all tests pass, typecheck and build succeed.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "Add editor IPC, settings and library pushes, hotkey suspend and panel preview"
```

---

### Task 15: Editor shell, lineup list, radar import, problems

**Adjustments after Part A reviews (these override the code below where they conflict):**
- `RadarCanvas` pins: the element positioned at `left/top` with `translate(-50%, -50%)` must be exactly the dot (not dot + label), and the label must be absolutely positioned beside it (`left: calc(100% + 4px); top: 50%; transform: translateY(-50%); white-space: nowrap`), flipping to the left side when `x > 0.7`. Mirror the overlay's fixed `RadarView`/`overlay.css` (read them first). The radar box must be square: wrap it in a container with `container-type: size` and size it `width/height: min(100cqw, 100cqh)` in the spots editor/picker layouts, or give `.radar-canvas` `aspect-ratio: 1; width: 100%` inside a column of fixed width (pick one, consistently).
- Every drop zone already calls `preventDefault`; the windows also block navigation, so a missed drop is harmless.
- The status pill should also show `status.gsiError` when set.
- Problems list: the filter must include library-level problems (paths without '/'), as written below.


**Files:**
- Replace: `src/renderer/src/editor/EditorApp.tsx`, `src/renderer/src/editor/editor.css`
- Create: `src/renderer/src/editor/hooks.ts`, `components/StatusPill.tsx`, `components/RadarCanvas.tsx`, `lineups/LineupsPage.tsx`, `lineups/LineupList.tsx`, `lineups/RadarImport.tsx`, `lineups/ProblemsList.tsx`, `setup/SetupPage.tsx` (stub), `settings/SettingsPage.tsx` (stub), `lineups/LineupForm.tsx` (stub), `lineups/SpotsEditor.tsx` (stub)

Stubs exist so the shell compiles; Tasks 16-18 replace them. Each stub renders `<section className="page"><h1>{title}</h1><p>Coming in the next task.</p></section>` and accepts the props listed for it below (unused props prefixed with `_` are not needed: just destructure nothing and type the props interface).

- [ ] **Step 1: Hooks**

`src/renderer/src/editor/hooks.ts`:
```ts
import { useCallback, useEffect, useState } from 'react'
import type { Settings } from '@shared/settings'
import type { AppStatus } from '@shared/status'
import type { LibrarySnapshot } from '@shared/types'

export function useStatus(): AppStatus | null {
  const [status, setStatus] = useState<AppStatus | null>(null)
  useEffect(() => {
    void window.api.getStatus().then(setStatus)
    return window.api.onStatus(setStatus)
  }, [])
  return status
}

export function useLibrary(): LibrarySnapshot | null {
  const [library, setLibrary] = useState<LibrarySnapshot | null>(null)
  useEffect(() => {
    void window.api.getLibrary().then(setLibrary)
    return window.api.onLibrary(setLibrary)
  }, [])
  return library
}

export type SaveSettings = (next: Settings) => Promise<void>

export function useSettings(): [Settings | null, SaveSettings] {
  const [settings, setSettings] = useState<Settings | null>(null)
  useEffect(() => {
    void window.api.getSettings().then(setSettings)
    return window.api.onSettings(setSettings)
  }, [])
  const save = useCallback<SaveSettings>(async (next) => {
    setSettings(next)
    setSettings(await window.api.saveSettings(next))
  }, [])
  return [settings, save]
}
```

- [ ] **Step 2: Shared components**

`src/renderer/src/editor/components/StatusPill.tsx`:
```tsx
import { mapDisplayName } from '@shared/maps'
import type { AppStatus } from '@shared/status'

const TEXT = { never: 'No game data yet', live: 'Receiving game data', stale: 'CS2 not sending data' } as const

export function StatusPill({ status }: { status: AppStatus }): React.JSX.Element {
  return (
    <div className="status-pill">
      <span className={`dot ${status.game}`} />
      <div>
        <div>{TEXT[status.game]}</div>
        <div className="muted">
          {status.map ? mapDisplayName(status.map) : 'No map'} - {status.side}
        </div>
      </div>
    </div>
  )
}
```

`src/renderer/src/editor/components/RadarCanvas.tsx`:
```tsx
import { useEffect, useRef, useState } from 'react'
import { clientToRadar } from '@shared/radar-coords'

export interface RadarPin {
  id: string
  label: string
  x: number
  y: number
  selected?: boolean
  pending?: boolean
}

interface Props {
  radarUrl: string
  pins: RadarPin[]
  onPinClick?: (id: string) => void
  onEmptyClick?: (pos: { x: number; y: number }) => void
  /** Enables dragging pins; called once on drop with the new position. */
  onPinDrag?: (id: string, pos: { x: number; y: number }) => void
}

interface Drag {
  id: string
  x: number
  y: number
  moved: boolean
}

export function RadarCanvas(props: Props): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const dragRef = useRef<Drag | null>(null)
  const justDragged = useRef(false)
  const onPinDragRef = useRef(props.onPinDrag)
  onPinDragRef.current = props.onPinDrag
  const [drag, setDrag] = useState<Drag | null>(null)
  const dragging = drag !== null

  useEffect(() => {
    if (!dragging) return
    const onMove = (e: PointerEvent): void => {
      const rect = box.current?.getBoundingClientRect()
      const pos = rect ? clientToRadar(e.clientX, e.clientY, rect) : null
      if (!pos || !dragRef.current) return
      dragRef.current = { ...dragRef.current, ...pos, moved: true }
      setDrag(dragRef.current)
    }
    const onUp = (): void => {
      const d = dragRef.current
      dragRef.current = null
      setDrag(null)
      if (d?.moved) {
        justDragged.current = true
        onPinDragRef.current?.(d.id, { x: d.x, y: d.y })
      }
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [dragging])

  const onBoxClick = (e: React.MouseEvent<HTMLDivElement>): void => {
    if (!props.onEmptyClick || !box.current) return
    if ((e.target as HTMLElement).closest('.radar-pin')) return
    const pos = clientToRadar(e.clientX, e.clientY, box.current.getBoundingClientRect())
    if (pos) props.onEmptyClick(pos)
  }

  return (
    <div
      ref={box}
      className={`radar-canvas${props.onEmptyClick ? ' clickable' : ''}`}
      onClick={onBoxClick}
    >
      <img src={props.radarUrl} alt="" draggable={false} />
      {props.pins.map((pin) => {
        const pos = drag?.id === pin.id ? drag : pin
        const cls = ['radar-pin', pin.selected ? 'selected' : '', pin.pending ? 'pending' : '']
          .filter(Boolean)
          .join(' ')
        return (
          <button
            key={pin.id}
            type="button"
            className={cls}
            style={{ left: `${pos.x * 100}%`, top: `${pos.y * 100}%` }}
            onPointerDown={(e) => {
              if (!props.onPinDrag || e.button !== 0) return
              dragRef.current = { id: pin.id, x: pin.x, y: pin.y, moved: false }
              setDrag(dragRef.current)
            }}
            onClick={(e) => {
              e.stopPropagation()
              if (justDragged.current) {
                justDragged.current = false
                return
              }
              props.onPinClick?.(pin.id)
            }}
          >
            <span className="dot" />
            <span className="label">{pin.label}</span>
          </button>
        )
      })}
    </div>
  )
}
```

- [ ] **Step 3: Lineup pages**

`src/renderer/src/editor/lineups/ProblemsList.tsx`:
```tsx
import type { Problem } from '@shared/types'

export function ProblemsList({ problems }: { problems: Problem[] }): React.JSX.Element | null {
  if (problems.length === 0) return null
  return (
    <section className="card problems">
      <h2>Problems</h2>
      <p className="muted">These files were skipped. Fix or delete them in the library folder.</p>
      <ul>
        {problems.map((p) => (
          <li key={`${p.path}:${p.message}`}>
            <code>{p.path}</code> - {p.message}
          </li>
        ))}
      </ul>
    </section>
  )
}
```

`src/renderer/src/editor/lineups/RadarImport.tsx`:
```tsx
import { useState } from 'react'
import { cleanIpcError } from '@shared/ipc-errors'
import { mapDisplayName } from '@shared/maps'

export function RadarImport({ map, compact = false }: { map: string; compact?: boolean }): React.JSX.Element {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)

  const importPath = async (path: string): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      await window.api.importRadar(map, path)
    } catch (err) {
      setError(cleanIpcError(err))
    } finally {
      setBusy(false)
    }
  }

  const choose = async (): Promise<void> => {
    const path = await window.api.pickImage()
    if (path) await importPath(path)
  }

  return (
    <div
      className={`drop-zone${compact ? ' compact' : ''}${over ? ' over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const file = e.dataTransfer.files[0]
        if (file) void importPath(window.api.getPathForFile(file))
      }}
    >
      {compact ? (
        <span>Drop a new radar image here to replace it, or</span>
      ) : (
        <>
          <h2>No radar for {mapDisplayName(map)} yet</h2>
          <p>
            Drop the radar image for this map here, or choose the file. The Setup page explains how
            to get radar images from your CS2 files.
          </p>
        </>
      )}
      <button type="button" disabled={busy} onClick={() => void choose()}>
        {busy ? 'Importing...' : compact ? 'Choose image' : 'Choose radar image'}
      </button>
      {error && <p className="error">{error}</p>}
    </div>
  )
}
```

`src/renderer/src/editor/lineups/LineupList.tsx`:
```tsx
import { useState } from 'react'
import { cleanIpcError } from '@shared/ipc-errors'
import {
  MOVEMENT_LABELS,
  SIDES,
  UTILITY_LABELS,
  UTILITY_TYPES,
  type LineupRecord,
  type MapData,
  type Side,
  type UtilityType
} from '@shared/types'
import { lineupImageUrl } from '@shared/urls'

interface Props {
  data: MapData
  side: Side | 'all'
  type: UtilityType | 'all'
  onSide: (side: Side | 'all') => void
  onType: (type: UtilityType | 'all') => void
  onAdd: () => void
  onEdit: (lineup: LineupRecord) => void
}

export function LineupList(props: Props): React.JSX.Element {
  const { data, side, type } = props
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const spotNames = new Map(data.spots.map((s) => [s.id, s.name]))
  const rows = data.lineups.filter(
    (l) => (side === 'all' || l.side === side) && (type === 'all' || l.type === type)
  )

  const remove = async (id: string): Promise<void> => {
    setError(null)
    try {
      await window.api.deleteLineup(data.map, id)
    } catch (err) {
      setError(cleanIpcError(err))
    } finally {
      setConfirmId(null)
    }
  }

  return (
    <section className="card">
      <div className="toolbar">
        <div className="segmented">
          {(['all', ...SIDES] as const).map((s) => (
            <button key={s} className={side === s ? 'on' : ''} onClick={() => props.onSide(s)}>
              {s === 'all' ? 'Both sides' : s}
            </button>
          ))}
        </div>
        <div className="segmented">
          {(['all', ...UTILITY_TYPES] as const).map((t) => (
            <button key={t} className={type === t ? 'on' : ''} onClick={() => props.onType(t)}>
              {t === 'all' ? 'All types' : UTILITY_LABELS[t]}
            </button>
          ))}
        </div>
        <button className="primary" onClick={props.onAdd}>
          Add lineup
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      {rows.length === 0 ? (
        <p className="empty">
          No lineups here yet. In a practice server, press F12 where you stand and again where you
          aim, then click Add lineup.
        </p>
      ) : (
        <table className="lineups">
          <thead>
            <tr>
              <th />
              <th>Title</th>
              <th>Side</th>
              <th>Type</th>
              <th>Landing spot</th>
              <th>Throw</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id}>
                <td>
                  <img className="thumb" src={lineupImageUrl(l, 'aim.jpg')} alt="" />
                </td>
                <td>{l.title}</td>
                <td>{l.side}</td>
                <td>{UTILITY_LABELS[l.type]}</td>
                <td>{spotNames.get(l.spotId) ?? l.spotId}</td>
                <td className="muted">
                  {l.jump ? 'Jump, ' : ''}
                  {MOVEMENT_LABELS[l.movement].toLowerCase()}, {l.click}
                </td>
                <td className="actions">
                  {confirmId === l.id ? (
                    <>
                      <span>Delete?</span>
                      <button className="danger" onClick={() => void remove(l.id)}>
                        Yes
                      </button>
                      <button onClick={() => setConfirmId(null)}>No</button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => props.onEdit(l)}>Edit</button>
                      <button onClick={() => setConfirmId(l.id)}>Delete</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
```

`src/renderer/src/editor/lineups/LineupsPage.tsx`:
```tsx
import { useMemo, useState } from 'react'
import { KNOWN_MAP_IDS, mapDisplayName } from '@shared/maps'
import type { Settings } from '@shared/settings'
import type { AppStatus } from '@shared/status'
import type { LibrarySnapshot, LineupRecord, Side, UtilityType } from '@shared/types'
import { LineupForm } from './LineupForm'
import { LineupList } from './LineupList'
import { ProblemsList } from './ProblemsList'
import { RadarImport } from './RadarImport'
import { SpotsEditor } from './SpotsEditor'

type Mode = { kind: 'list' } | { kind: 'form'; lineup: LineupRecord | null } | { kind: 'spots' }

interface Props {
  library: LibrarySnapshot
  status: AppStatus
  settings: Settings
}

export function LineupsPage({ library, status, settings }: Props): React.JSX.Element {
  const [map, setMap] = useState(
    () => status.map ?? settings.fallback.map ?? Object.keys(library.maps)[0] ?? 'de_mirage'
  )
  const [side, setSide] = useState<Side | 'all'>('all')
  const [type, setType] = useState<UtilityType | 'all'>('all')
  const [mode, setMode] = useState<Mode>({ kind: 'list' })

  const mapIds = useMemo(() => {
    const ids = new Set([...KNOWN_MAP_IDS, ...Object.keys(library.maps)])
    if (status.map) ids.add(status.map)
    return [...ids].sort((a, b) => mapDisplayName(a).localeCompare(mapDisplayName(b)))
  }, [library.maps, status.map])

  const data = library.maps[map]
  const hasRadar = data !== undefined && data.radarVersion !== null
  const fallbackSide = side === 'all' ? settings.fallback.side : side

  const changeMap = (next: string): void => {
    setMap(next)
    setMode({ kind: 'list' })
    void window.api.setFallback(next, fallbackSide)
  }

  const changeSide = (next: Side | 'all'): void => {
    setSide(next)
    if (next !== 'all') void window.api.setFallback(map, next)
  }

  if (mode.kind === 'form' && data && hasRadar) {
    return (
      <LineupForm
        map={map}
        data={data}
        lineup={mode.lineup}
        defaults={{ side: fallbackSide, type: type === 'all' ? 'smoke' : type }}
        onDone={() => setMode({ kind: 'list' })}
      />
    )
  }

  return (
    <section className="page">
      <header className="page-head">
        <h1>Lineups</h1>
        <select value={map} onChange={(e) => changeMap(e.target.value)}>
          {mapIds.map((id) => (
            <option key={id} value={id}>
              {mapDisplayName(id)}
            </option>
          ))}
        </select>
        {hasRadar && (
          <div className="tabs">
            <button className={mode.kind === 'list' ? 'on' : ''} onClick={() => setMode({ kind: 'list' })}>
              Lineups ({data.lineups.length})
            </button>
            <button className={mode.kind === 'spots' ? 'on' : ''} onClick={() => setMode({ kind: 'spots' })}>
              Landing spots ({data.spots.length})
            </button>
          </div>
        )}
      </header>
      {!hasRadar ? (
        <RadarImport map={map} />
      ) : mode.kind === 'spots' ? (
        <SpotsEditor map={map} data={data} />
      ) : (
        <LineupList
          data={data}
          side={side}
          type={type}
          onSide={changeSide}
          onType={setType}
          onAdd={() => setMode({ kind: 'form', lineup: null })}
          onEdit={(lineup) => setMode({ kind: 'form', lineup })}
        />
      )}
      <ProblemsList
        problems={library.problems.filter(
          (p) => p.path.startsWith(`${map}/`) || !p.path.includes('/')
        )}
      />
    </section>
  )
}
```

Stub props (Tasks 16-18 implement them):
- `LineupForm` props: `{ map: string; data: MapData; lineup: LineupRecord | null; defaults: { side: Side; type: UtilityType }; onDone: () => void }` (stub renders a Cancel button calling `onDone`).
- `SpotsEditor` props: `{ map: string; data: MapData }`.
- `SetupPage` props: `{ status: AppStatus; settings: Settings; saveSettings: SaveSettings; library: LibrarySnapshot }`.
- `SettingsPage` props: `{ status: AppStatus; settings: Settings; saveSettings: SaveSettings }`.

- [ ] **Step 4: App shell**

`src/renderer/src/editor/EditorApp.tsx`:
```tsx
import { useEffect, useRef, useState } from 'react'
import { StatusPill } from './components/StatusPill'
import { useLibrary, useSettings, useStatus } from './hooks'
import { LineupsPage } from './lineups/LineupsPage'
import { SettingsPage } from './settings/SettingsPage'
import { SetupPage } from './setup/SetupPage'

type Page = 'lineups' | 'setup' | 'settings'
const PAGES: readonly Page[] = ['lineups', 'setup', 'settings']
const LABELS: Record<Page, string> = { lineups: 'Lineups', setup: 'Setup', settings: 'Settings' }

function pageFromQuery(): Page | null {
  const p = new URLSearchParams(window.location.search).get('page')
  return PAGES.includes(p as Page) ? (p as Page) : null
}

export function EditorApp(): React.JSX.Element {
  const status = useStatus()
  const library = useLibrary()
  const [settings, saveSettings] = useSettings()
  const [page, setPage] = useState<Page>(() => pageFromQuery() ?? 'lineups')
  const routed = useRef(pageFromQuery() !== null)

  const setupNeeded =
    status !== null &&
    library !== null &&
    (status.gsiConfig !== 'installed' ||
      !Object.values(library.maps).some((m) => m.radarVersion !== null))

  useEffect(() => {
    if (routed.current || status === null || library === null) return
    routed.current = true
    if (setupNeeded) setPage('setup')
  }, [status, library, setupNeeded])

  if (!status || !library || !settings) return <div className="loading">Loading...</div>

  return (
    <div className="app">
      <nav className="sidebar">
        <div className="brand">CS2 Lineups</div>
        {PAGES.map((p) => (
          <button key={p} className={page === p ? 'on' : ''} onClick={() => setPage(p)}>
            {LABELS[p]}
            {p === 'setup' && setupNeeded && <span className="attention" />}
          </button>
        ))}
        <div className="spacer" />
        <StatusPill status={status} />
      </nav>
      <main className="main">
        {page === 'lineups' && <LineupsPage library={library} status={status} settings={settings} />}
        {page === 'setup' && (
          <SetupPage status={status} settings={settings} saveSettings={saveSettings} library={library} />
        )}
        {page === 'settings' && (
          <SettingsPage status={status} settings={settings} saveSettings={saveSettings} />
        )}
      </main>
    </div>
  )
}
```

- [ ] **Step 5: Styles**

Replace `src/renderer/src/editor/editor.css`:
```css
:root {
  --bg: #f4f5f7;
  --card: #ffffff;
  --line: #d9dee3;
  --text: #1c2127;
  --muted: #5c6670;
  --accent: #2f5fd0;
  --accent-soft: #e6edfb;
  --danger: #c0392b;
  --ok: #2e9d57;
  --warn: #d49b1d;
}
* {
  box-sizing: border-box;
}
html,
body,
#root {
  margin: 0;
  height: 100%;
}
body {
  font-family: system-ui, 'Segoe UI', sans-serif;
  font-size: 14px;
  background: var(--bg);
  color: var(--text);
}
button {
  font: inherit;
  padding: 5px 12px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--card);
  color: var(--text);
  cursor: pointer;
}
button:disabled {
  opacity: 0.5;
  cursor: default;
}
button.primary {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}
button.danger {
  color: var(--danger);
  border-color: var(--danger);
}
input,
select,
textarea {
  font: inherit;
  padding: 5px 8px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: #fff;
  color: var(--text);
}
code {
  font-size: 12px;
}
.muted {
  color: var(--muted);
}
.error {
  color: var(--danger);
}
.loading {
  padding: 40px;
  color: var(--muted);
}
.app {
  display: flex;
  height: 100%;
}
.sidebar {
  width: 200px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 12px;
  border-right: 1px solid var(--line);
  background: #eceff2;
}
.sidebar .brand {
  font-weight: 700;
  margin: 0 8px 12px;
}
.sidebar > button {
  text-align: left;
  border: none;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.sidebar > button.on {
  background: var(--card);
  box-shadow: 0 0 0 1px var(--line);
}
.sidebar .attention {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--warn);
}
.sidebar .spacer {
  flex: 1;
}
.status-pill {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  font-size: 12px;
  padding: 8px;
  border-radius: 8px;
  background: var(--card);
  border: 1px solid var(--line);
}
.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-top: 3px;
  flex-shrink: 0;
  background: #9aa4ae;
}
.dot.live {
  background: var(--ok);
}
.dot.stale {
  background: var(--warn);
}
.main {
  flex: 1;
  overflow: auto;
  padding: 20px 24px 40px;
}
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 1200px;
}
.page-head {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.page-head h1 {
  margin: 0;
  font-size: 20px;
}
.tabs,
.segmented {
  display: inline-flex;
  border: 1px solid var(--line);
  border-radius: 6px;
  overflow: hidden;
}
.tabs button,
.segmented button {
  border: none;
  border-radius: 0;
  border-right: 1px solid var(--line);
}
.tabs button:last-child,
.segmented button:last-child {
  border-right: none;
}
.tabs button.on,
.segmented button.on {
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}
.card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 16px;
}
.card h2 {
  margin: 0 0 8px;
  font-size: 15px;
}
.toolbar {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  align-items: center;
  margin-bottom: 12px;
}
.toolbar .primary {
  margin-left: auto;
}
.empty {
  color: var(--muted);
}
table.lineups {
  width: 100%;
  border-collapse: collapse;
}
table.lineups th {
  text-align: left;
  font-weight: 600;
  color: var(--muted);
  font-size: 12px;
  border-bottom: 1px solid var(--line);
  padding: 6px;
}
table.lineups td {
  padding: 6px;
  border-bottom: 1px solid #eef0f2;
  vertical-align: middle;
}
.thumb {
  width: 72px;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: 4px;
  display: block;
  background: #e6eaee;
}
td.actions {
  white-space: nowrap;
  text-align: right;
}
td.actions > * {
  margin-left: 6px;
}
.drop-zone {
  border: 2px dashed var(--line);
  border-radius: 10px;
  padding: 28px;
  text-align: center;
  background: var(--card);
}
.drop-zone.over {
  border-color: var(--accent);
  background: var(--accent-soft);
}
.drop-zone.compact {
  padding: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  font-size: 13px;
}
.drop-zone h2 {
  margin: 0 0 6px;
}
.problems ul {
  margin: 8px 0 0;
  padding-left: 18px;
}
.radar-canvas {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  user-select: none;
}
.radar-canvas.clickable {
  cursor: crosshair;
}
.radar-canvas img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  border-radius: 6px;
  background: #1d2228;
}
.radar-pin {
  position: absolute;
  transform: translate(-50%, -50%);
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
}
.radar-pin .dot {
  margin: 0;
  width: 14px;
  height: 14px;
  background: #e3e8ec;
  box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.6);
}
.radar-pin .label {
  font-size: 11px;
  color: #fff;
  text-shadow: 0 1px 2px #000;
  white-space: nowrap;
}
.radar-pin.selected .dot {
  background: #4a8cff;
  box-shadow: 0 0 0 3px #fff;
}
.radar-pin.pending .dot {
  background: #ffb020;
}
```

- [ ] **Step 6: Verify with the capture hook**

Run: `npm test && npm run build`, then:
```bash
env -u ELECTRON_RUN_AS_NODE CS2L_CAPTURE_DIR=<scratchpad>/captures/b15 CS2L_CAPTURE_EDITOR_PAGE=lineups npx electron-vite preview; true
```
Expected: `<scratchpad>/captures/b15/editor.png` shows the sidebar (Lineups, Setup with an attention dot if setup is incomplete, Settings, status pill) and the Lineups page for the sample library (Mirage selected, tabs, filter toolbar, table with thumbnails). Report the PNG path. If the settings file does not point at the sample library, run `npm run sample-library -- --use` first.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "Add editor shell, lineup list, radar import and problems list"
```

---

### Task 16: Lineup form, screenshot picker, spot picker

**Adjustments after Part A reviews:** `SpotPicker` uses the fixed `RadarCanvas` from Task 15 (centered dots). Lineup screenshots in the editor use `object-fit: contain` (4:3 stretched screenshots must not be cropped).
- `window.api.getPathForFile(file)` returns `''` for files that aren't on disk (e.g., an image dragged from a browser): show "Drag an image file from your computer" instead of calling the API.
- Refetch recent screenshots when `status.screenshotDirs` changes (the first load can happen before Steam is located); pass the dirs (or a key derived from them) into `ScreenshotPicker` as a dependency.
- Catch every promise from `window.api.*` and show the cleaned error; never leave a `void` promise that can reject.
- Thumbnails are JPEG data URLs, cached in main; calling `recentScreenshots()` on focus is cheap.


**Files:**
- Replace stub: `src/renderer/src/editor/lineups/LineupForm.tsx`
- Create: `src/renderer/src/editor/lineups/ScreenshotPicker.tsx`, `src/renderer/src/editor/lineups/SpotPicker.tsx`
- Modify: `src/renderer/src/editor/editor.css` (append)

- [ ] **Step 1: Screenshot picker**

`src/renderer/src/editor/lineups/ScreenshotPicker.tsx`:
```tsx
import { useEffect, useRef, useState } from 'react'
import type { ScreenshotInfo } from '@shared/ipc'
import { cleanIpcError } from '@shared/ipc-errors'
import {
  assignShot,
  nextSlot,
  preassignShots,
  type ShotAssignment,
  type ShotSlot
} from '@shared/screenshot-assign'
import { timeAgo } from '@shared/time'

interface Props {
  shots: ShotAssignment
  onChange: (shots: ShotAssignment) => void
  /** Current images of a lineup being edited; shown when a slot has no new pick. */
  existing: { position: string; aim: string } | null
  /** Pre-assign the two newest screenshots once (new lineups only). */
  autoAssign: boolean
}

const SLOT_TITLES: Record<ShotSlot, string> = {
  position: 'Position (where to stand)',
  aim: 'Aim (where to point the crosshair)'
}

export function ScreenshotPicker({ shots, onChange, existing, autoAssign }: Props): React.JSX.Element {
  const [recent, setRecent] = useState<ScreenshotInfo[]>([])
  const [extraThumbs, setExtraThumbs] = useState<Record<string, string>>({})
  const [active, setActive] = useState<ShotSlot>('position')
  const [error, setError] = useState<string | null>(null)
  const [over, setOver] = useState(false)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  useEffect(() => {
    let cancelled = false
    void window.api.recentScreenshots().then((list) => {
      if (cancelled) return
      setRecent(list)
      if (autoAssign && list.length > 0) {
        const pre = preassignShots(list)
        onChangeRef.current(pre)
        setActive(pre.aim === null ? 'aim' : 'position')
      }
    })
    const onFocus = (): void => {
      void window.api.recentScreenshots().then((list) => !cancelled && setRecent(list))
    }
    window.addEventListener('focus', onFocus)
    return () => {
      cancelled = true
      window.removeEventListener('focus', onFocus)
    }
  }, [autoAssign])

  const thumbFor = (path: string | null): string | null =>
    path === null ? null : (recent.find((r) => r.path === path)?.thumbUrl ?? extraThumbs[path] ?? null)

  const pick = (path: string): void => {
    const next = assignShot(shots, active, path)
    onChange(next)
    setActive(nextSlot(next, active))
  }

  const addFile = async (path: string): Promise<void> => {
    setError(null)
    try {
      const thumb = await window.api.thumbnail(path)
      setExtraThumbs((t) => ({ ...t, [path]: thumb }))
      pick(path)
    } catch (err) {
      setError(cleanIpcError(err))
    }
  }

  const browse = async (): Promise<void> => {
    const path = await window.api.pickImage()
    if (path) await addFile(path)
  }

  const now = Date.now()

  return (
    <div
      className={`shot-picker${over ? ' over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const file = e.dataTransfer.files[0]
        if (file) void addFile(window.api.getPathForFile(file))
      }}
    >
      <div className="slots">
        {(['position', 'aim'] as const).map((slot) => {
          const src = thumbFor(shots[slot]) ?? existing?.[slot] ?? null
          return (
            <button
              key={slot}
              type="button"
              className={`slot${active === slot ? ' active' : ''}`}
              onClick={() => setActive(slot)}
            >
              <span className="slot-title">{SLOT_TITLES[slot]}</span>
              {src ? <img src={src} alt="" /> : <span className="slot-empty">Pick a screenshot</span>}
            </button>
          )
        })}
      </div>
      <div className="shot-head">
        <span className="muted">
          Click a screenshot to put it in the highlighted slot. Drag in any image to use it.
        </span>
        <button type="button" onClick={() => void browse()}>
          Browse...
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      {recent.length === 0 ? (
        <p className="empty">
          No CS2 screenshots found. Press F12 in CS2 (the Steam overlay must be on), or drag an
          image here.
        </p>
      ) : (
        <div className="shot-grid">
          {recent.map((r) => {
            const tag = shots.position === r.path ? 'Position' : shots.aim === r.path ? 'Aim' : null
            return (
              <button key={r.path} type="button" className={`shot${tag ? ' used' : ''}`} onClick={() => pick(r.path)}>
                <img src={r.thumbUrl} alt="" />
                <span className="shot-meta">{tag ?? timeAgo(r.mtimeMs, now)}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Spot picker**

`src/renderer/src/editor/lineups/SpotPicker.tsx`:
```tsx
import type { SpotChoice } from '@shared/ipc'
import type { Spot } from '@shared/types'
import { RadarCanvas, type RadarPin } from '../components/RadarCanvas'

interface Props {
  radarUrl: string
  spots: Spot[]
  value: SpotChoice | null
  onChange: (value: SpotChoice) => void
}

const NEW_PIN = '__new__'

export function SpotPicker({ radarUrl, spots, value, onChange }: Props): React.JSX.Element {
  const pins: RadarPin[] = spots.map((s) => ({
    id: s.id,
    label: s.name,
    x: s.x,
    y: s.y,
    selected: value?.kind === 'existing' && value.id === s.id
  }))
  if (value?.kind === 'new') {
    pins.push({ id: NEW_PIN, label: value.name || 'New spot', x: value.x, y: value.y, selected: true, pending: true })
  }
  const selectedName = value?.kind === 'existing' ? spots.find((s) => s.id === value.id)?.name : null

  return (
    <div className="spot-picker">
      <RadarCanvas
        radarUrl={radarUrl}
        pins={pins}
        onPinClick={(id) => {
          if (id !== NEW_PIN) onChange({ kind: 'existing', id })
        }}
        onEmptyClick={(pos) => onChange({ kind: 'new', name: value?.kind === 'new' ? value.name : '', ...pos })}
      />
      {value?.kind === 'new' ? (
        <label className="field">
          <span>Name for the new landing spot</span>
          <input
            autoFocus
            value={value.name}
            placeholder="For example: Window"
            onChange={(e) => onChange({ ...value, name: e.target.value })}
          />
        </label>
      ) : (
        <p className="muted">
          {selectedName
            ? `Landing spot: ${selectedName}`
            : 'Click a pin where the grenade lands, or click empty space to add a new spot.'}
        </p>
      )}
    </div>
  )
}
```

- [ ] **Step 3: Lineup form**

`src/renderer/src/editor/lineups/LineupForm.tsx`:
```tsx
import { useState } from 'react'
import type { SpotChoice } from '@shared/ipc'
import { cleanIpcError } from '@shared/ipc-errors'
import { lineupFormErrors } from '@shared/lineup-form'
import { mapDisplayName } from '@shared/maps'
import { EMPTY_SHOTS, type ShotAssignment } from '@shared/screenshot-assign'
import {
  CLICK_LABELS,
  CLICKS,
  MOVEMENT_LABELS,
  MOVEMENTS,
  SIDES,
  UTILITY_LABELS,
  UTILITY_TYPES,
  type Click,
  type LineupRecord,
  type MapData,
  type Movement,
  type Side,
  type UtilityType
} from '@shared/types'
import { lineupImageUrl, radarUrl } from '@shared/urls'
import { ScreenshotPicker } from './ScreenshotPicker'
import { SpotPicker } from './SpotPicker'

interface Props {
  map: string
  data: MapData
  lineup: LineupRecord | null
  defaults: { side: Side; type: UtilityType }
  onDone: () => void
}

function Segmented<T extends string>(props: {
  options: readonly T[]
  value: T
  label: (v: T) => string
  onChange: (v: T) => void
}): React.JSX.Element {
  return (
    <div className="segmented">
      {props.options.map((o) => (
        <button key={o} type="button" className={props.value === o ? 'on' : ''} onClick={() => props.onChange(o)}>
          {props.label(o)}
        </button>
      ))}
    </div>
  )
}

export function LineupForm({ map, data, lineup, defaults, onDone }: Props): React.JSX.Element {
  const [title, setTitle] = useState(lineup?.title ?? '')
  const [side, setSide] = useState<Side>(lineup?.side ?? defaults.side)
  const [type, setType] = useState<UtilityType>(lineup?.type ?? defaults.type)
  const [movement, setMovement] = useState<Movement>(lineup?.movement ?? 'stand')
  const [jump, setJump] = useState(lineup?.jump ?? false)
  const [click, setClick] = useState<Click>(lineup?.click ?? 'left')
  const [note, setNote] = useState(lineup?.note ?? '')
  const [spot, setSpot] = useState<SpotChoice | null>(lineup ? { kind: 'existing', id: lineup.spotId } : null)
  const [shots, setShots] = useState<ShotAssignment>(EMPTY_SHOTS)
  const [attempted, setAttempted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const errors = lineupFormErrors({ title, spot, shots, isNew: lineup === null })

  const save = async (): Promise<void> => {
    setAttempted(true)
    if (errors.length > 0 || !spot) return
    setSaving(true)
    setError(null)
    try {
      await window.api.saveLineup({
        map,
        id: lineup?.id,
        lineup: { title: title.trim(), side, type, movement, jump, click, note: note.trim() },
        spot: spot.kind === 'new' ? { ...spot, name: spot.name.trim() } : spot,
        positionPath: shots.position ?? undefined,
        aimPath: shots.aim ?? undefined
      })
      onDone()
    } catch (err) {
      setError(cleanIpcError(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="page">
      <header className="page-head">
        <h1>
          {lineup ? 'Edit lineup' : 'Add lineup'} - {mapDisplayName(map)}
        </h1>
      </header>
      <div className="form-grid">
        <div className="card form-fields">
          <label className="field">
            <span>Title</span>
            <input value={title} placeholder="For example: Window from T spawn" onChange={(e) => setTitle(e.target.value)} />
          </label>
          <div className="field">
            <span>Side</span>
            <Segmented options={SIDES} value={side} label={(s) => s} onChange={setSide} />
          </div>
          <div className="field">
            <span>Type</span>
            <Segmented options={UTILITY_TYPES} value={type} label={(t) => UTILITY_LABELS[t]} onChange={setType} />
          </div>
          <div className="field">
            <span>Movement</span>
            <Segmented options={MOVEMENTS} value={movement} label={(m) => MOVEMENT_LABELS[m]} onChange={setMovement} />
          </div>
          <label className="check">
            <input type="checkbox" checked={jump} onChange={(e) => setJump(e.target.checked)} />
            Jump throw
          </label>
          <div className="field">
            <span>Click</span>
            <Segmented options={CLICKS} value={click} label={(c) => CLICK_LABELS[c]} onChange={setClick} />
          </div>
          <label className="field">
            <span>Note (optional)</span>
            <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
        </div>
        <div className="card">
          <h2>Screenshots</h2>
          <ScreenshotPicker
            shots={shots}
            onChange={setShots}
            existing={
              lineup
                ? { position: lineupImageUrl(lineup, 'position.jpg'), aim: lineupImageUrl(lineup, 'aim.jpg') }
                : null
            }
            autoAssign={lineup === null}
          />
        </div>
        <div className="card">
          <h2>Landing spot</h2>
          <SpotPicker radarUrl={radarUrl(map, data.radarVersion ?? 0)} spots={data.spots} value={spot} onChange={setSpot} />
        </div>
      </div>
      <footer className="form-footer">
        <div>
          {attempted && errors.length > 0 && (
            <ul className="error">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
          {error && <p className="error">{error}</p>}
        </div>
        <button type="button" onClick={onDone}>
          Cancel
        </button>
        <button type="button" className="primary" disabled={saving} onClick={() => void save()}>
          {saving ? 'Saving...' : 'Save lineup'}
        </button>
      </footer>
    </section>
  )
}
```

- [ ] **Step 4: Styles (append to `editor.css`)**

```css
.form-grid {
  display: grid;
  grid-template-columns: minmax(260px, 1fr) minmax(300px, 1.2fr) minmax(300px, 1.2fr);
  gap: 16px;
  align-items: start;
}
.form-fields {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.field > span {
  font-size: 12px;
  color: var(--muted);
}
.check {
  display: flex;
  gap: 6px;
  align-items: center;
}
.form-footer {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  justify-content: flex-end;
}
.form-footer > div {
  flex: 1;
}
.form-footer ul {
  margin: 0;
  padding-left: 18px;
}
.shot-picker {
  display: flex;
  flex-direction: column;
  gap: 10px;
  border-radius: 8px;
}
.shot-picker.over {
  outline: 2px dashed var(--accent);
  outline-offset: 4px;
}
.slots {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.slot {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px;
  text-align: left;
}
.slot.active {
  border-color: var(--accent);
  box-shadow: 0 0 0 2px var(--accent-soft);
}
.slot-title {
  font-size: 12px;
  color: var(--muted);
}
.slot img,
.slot-empty {
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #e6eaee;
  color: var(--muted);
  font-size: 12px;
}
.shot-head {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
}
.shot-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
  gap: 6px;
  max-height: 320px;
  overflow: auto;
}
.shot {
  padding: 3px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.shot img {
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: 3px;
  display: block;
}
.shot.used {
  border-color: var(--accent);
}
.shot-meta {
  font-size: 11px;
  color: var(--muted);
}
.spot-picker {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
```

- [ ] **Step 5: Verify**

Run: `npm test && npm run build`. Then a manual-free smoke check is not possible for the form without clicking; confirm the Lineups capture still renders:
```bash
env -u ELECTRON_RUN_AS_NODE CS2L_CAPTURE_DIR=<scratchpad>/captures/b16 CS2L_CAPTURE_EDITOR_PAGE=lineups npx electron-vite preview; true
```

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "Add lineup form with screenshot and landing spot pickers"
```

---

### Task 17: Landing spots editor

**Files:**
- Replace stub: `src/renderer/src/editor/lineups/SpotsEditor.tsx`
- Modify: `src/renderer/src/editor/editor.css` (append)

- [ ] **Step 1: Implement**

`src/renderer/src/editor/lineups/SpotsEditor.tsx`:
```tsx
import { useEffect, useMemo, useState } from 'react'
import { cleanIpcError } from '@shared/ipc-errors'
import { uniqueSlug } from '@shared/slug'
import type { MapData, Spot } from '@shared/types'
import { radarUrl } from '@shared/urls'
import { RadarCanvas, type RadarPin } from '../components/RadarCanvas'
import { RadarImport } from './RadarImport'

const NEW_PIN = '__new__'

export function SpotsEditor({ map, data }: { map: string; data: MapData }): React.JSX.Element {
  const [spots, setSpots] = useState<Spot[]>(data.spots)
  const [selected, setSelected] = useState<string | null>(null)
  const [draftName, setDraftName] = useState('')
  const [newSpot, setNewSpot] = useState<{ x: number; y: number; name: string } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => setSpots(data.spots), [data.spots])

  const usage = useMemo(() => {
    const counts = new Map<string, number>()
    for (const l of data.lineups) counts.set(l.spotId, (counts.get(l.spotId) ?? 0) + 1)
    return counts
  }, [data.lineups])

  const persist = async (next: Spot[]): Promise<boolean> => {
    setError(null)
    setSpots(next)
    try {
      await window.api.saveSpots(map, next)
      return true
    } catch (err) {
      setError(cleanIpcError(err))
      setSpots(data.spots)
      return false
    }
  }

  const selectedSpot = spots.find((s) => s.id === selected) ?? null
  const selectedUses = selectedSpot ? (usage.get(selectedSpot.id) ?? 0) : 0

  const pins: RadarPin[] = spots.map((s) => ({ id: s.id, label: s.name, x: s.x, y: s.y, selected: s.id === selected }))
  if (newSpot) pins.push({ id: NEW_PIN, label: newSpot.name || 'New spot', x: newSpot.x, y: newSpot.y, pending: true })

  const select = (id: string): void => {
    if (id === NEW_PIN) return
    setNewSpot(null)
    setSelected(id)
    setDraftName(spots.find((s) => s.id === id)?.name ?? '')
  }

  const rename = async (): Promise<void> => {
    const name = draftName.trim()
    if (!selectedSpot || name === '' || name === selectedSpot.name) return
    await persist(spots.map((s) => (s.id === selectedSpot.id ? { ...s, name } : s)))
  }

  const addNew = async (): Promise<void> => {
    if (!newSpot || newSpot.name.trim() === '') return
    const spot: Spot = {
      id: uniqueSlug(newSpot.name, spots.map((s) => s.id)),
      name: newSpot.name.trim(),
      x: newSpot.x,
      y: newSpot.y
    }
    if (await persist([...spots, spot])) {
      setNewSpot(null)
      setSelected(spot.id)
      setDraftName(spot.name)
    }
  }

  return (
    <section className="card spots-editor">
      <div className="spots-layout">
        <RadarCanvas
          radarUrl={radarUrl(map, data.radarVersion ?? 0)}
          pins={pins}
          onPinClick={select}
          onEmptyClick={(pos) => {
            setSelected(null)
            setNewSpot({ ...pos, name: newSpot?.name ?? '' })
          }}
          onPinDrag={(id, pos) => {
            if (id === NEW_PIN) setNewSpot((n) => (n ? { ...n, ...pos } : n))
            else void persist(spots.map((s) => (s.id === id ? { ...s, ...pos } : s)))
          }}
        />
        <div className="spot-panel">
          {newSpot ? (
            <>
              <h2>New landing spot</h2>
              <label className="field">
                <span>Name</span>
                <input
                  autoFocus
                  value={newSpot.name}
                  placeholder="For example: Jungle"
                  onChange={(e) => setNewSpot({ ...newSpot, name: e.target.value })}
                  onKeyDown={(e) => e.key === 'Enter' && void addNew()}
                />
              </label>
              <div className="row">
                <button className="primary" disabled={newSpot.name.trim() === ''} onClick={() => void addNew()}>
                  Add spot
                </button>
                <button onClick={() => setNewSpot(null)}>Cancel</button>
              </div>
            </>
          ) : selectedSpot ? (
            <>
              <h2>{selectedSpot.name}</h2>
              <label className="field">
                <span>Name</span>
                <input
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onBlur={() => void rename()}
                  onKeyDown={(e) => e.key === 'Enter' && void rename()}
                />
              </label>
              <p className="muted">
                Used by {selectedUses} lineup{selectedUses === 1 ? '' : 's'}.
              </p>
              <button
                className="danger"
                disabled={selectedUses > 0}
                title={selectedUses > 0 ? 'Delete or move its lineups first' : undefined}
                onClick={() => {
                  void persist(spots.filter((s) => s.id !== selectedSpot.id)).then((ok) => ok && setSelected(null))
                }}
              >
                Delete spot
              </button>
            </>
          ) : (
            <p className="muted">
              Click a spot to rename or delete it. Drag a spot to move it. Click empty space on the
              radar to add one.
            </p>
          )}
          {error && <p className="error">{error}</p>}
        </div>
      </div>
      <RadarImport map={map} compact />
    </section>
  )
}
```

- [ ] **Step 2: Styles (append)**

```css
.spots-editor {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.spots-layout {
  display: grid;
  grid-template-columns: minmax(320px, 640px) minmax(220px, 1fr);
  gap: 16px;
  align-items: start;
}
.spot-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.spot-panel h2 {
  margin: 0;
}
.row {
  display: flex;
  gap: 8px;
}
```

- [ ] **Step 3: Verify**

Run: `npm test && npm run build`

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "Add landing spots editor"
```

---

### Task 18: Setup and settings pages

**Adjustments after Part A reviews:**
- The slider debounce must flush on unmount: if the Settings page unmounts with a pending width/opacity change, save it immediately in the effect cleanup instead of dropping it.
- Catch every promise from `window.api.*` and `saveSettings(...)`; show the cleaned error inline.
- `getPathForFile` can return `''`: guard drag-and-drop paths.


**Files:**
- Replace stubs: `src/renderer/src/editor/setup/SetupPage.tsx`, `src/renderer/src/editor/settings/SettingsPage.tsx`
- Create: `src/renderer/src/editor/settings/HotkeyInput.tsx`
- Modify: `src/renderer/src/editor/editor.css` (append)

- [ ] **Step 1: Setup page**

`src/renderer/src/editor/setup/SetupPage.tsx`:
```tsx
import { useState } from 'react'
import { cleanIpcError } from '@shared/ipc-errors'
import { KNOWN_MAP_IDS, mapDisplayName } from '@shared/maps'
import type { Settings } from '@shared/settings'
import type { AppStatus } from '@shared/status'
import type { LibrarySnapshot } from '@shared/types'
import type { SaveSettings } from '../hooks'

interface Props {
  status: AppStatus
  settings: Settings
  saveSettings: SaveSettings
  library: LibrarySnapshot
}

const GSI_TEXT: Record<AppStatus['gsiConfig'], string> = {
  'no-cs2': 'CS2 folder not found yet.',
  'not-installed': 'Not installed.',
  outdated: 'Installed, but out of date. Install it again.',
  installed: 'Installed.'
}

const GAME_TEXT: Record<AppStatus['game'], string> = {
  never: 'No game data received yet.',
  live: 'Receiving game data from CS2.',
  stale: 'CS2 stopped sending data.'
}

export function SetupPage({ status, settings, saveSettings, library }: Props): React.JSX.Element {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const chooseCs2 = async (): Promise<void> => {
    const path = await window.api.pickFolder('Choose the "Counter-Strike Global Offensive" folder')
    if (path) await saveSettings({ ...settings, cs2Path: path })
  }

  const install = async (): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      await window.api.installGsiConfig()
    } catch (err) {
      setError(cleanIpcError(err))
    } finally {
      setBusy(false)
    }
  }

  const mapIds = [...new Set([...KNOWN_MAP_IDS, ...Object.keys(library.maps)])].sort((a, b) =>
    mapDisplayName(a).localeCompare(mapDisplayName(b))
  )

  return (
    <section className="page setup">
      <header className="page-head">
        <h1>Setup</h1>
      </header>

      <section className="card">
        <h2>1. Steam and CS2</h2>
        <dl className="facts">
          <dt>Steam</dt>
          <dd>{status.steamPath ?? 'Not found'}</dd>
          <dt>CS2 folder</dt>
          <dd>{status.cs2Path ?? 'Not found'}</dd>
        </dl>
        <button onClick={() => void chooseCs2()}>Choose CS2 folder...</button>
        <p className="muted">
          It is usually <code>...\steamapps\common\Counter-Strike Global Offensive</code>.
        </p>
      </section>

      <section className="card">
        <h2>2. Game data from CS2</h2>
        <p>
          CS2 can send the current map and your side to this app (Valve's Game State Integration).
          Nothing is injected into the game.
        </p>
        <dl className="facts">
          <dt>Config file</dt>
          <dd>{GSI_TEXT[status.gsiConfig]}</dd>
          <dt>Status</dt>
          <dd>
            <span className={`dot inline ${status.game}`} /> {GAME_TEXT[status.game]}
          </dd>
        </dl>
        <button className="primary" disabled={!status.cs2Path || busy} onClick={() => void install()}>
          {status.gsiConfig === 'installed' ? 'Install again' : 'Install game data config'}
        </button>
        {status.restartCs2Needed && (
          <p className="notice">Restart CS2 once so it picks up the config.</p>
        )}
        {error && <p className="error">{error}</p>}
      </section>

      <section className="card">
        <h2>3. Radar images</h2>
        <p>
          Each map needs its radar image once. Radar images come with CS2; this app does not ship
          any. One way to get them:
        </p>
        <ol>
          <li>
            Install Source 2 Viewer (a free community tool, not made by Valve) from{' '}
            <a href="https://valveresourceformat.github.io/" target="_blank" rel="noreferrer">
              valveresourceformat.github.io
            </a>
            .
          </li>
          <li>
            Open <code>game\csgo\pak01_dir.vpk</code> inside your CS2 folder.
          </li>
          <li>
            Find the map's radar image (usually under <code>panorama/images/overheadmaps</code>,
            named like <code>de_mirage_radar</code>) and export it as PNG.
          </li>
          <li>On the Lineups page, pick the map and drop the PNG on it.</li>
        </ol>
        <ul className="map-status">
          {mapIds.map((id) => (
            <li key={id}>
              {mapDisplayName(id)}:{' '}
              {library.maps[id]?.radarVersion != null ? <span className="ok">radar added</span> : <span className="muted">no radar</span>}
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>4. Tips</h2>
        <ul>
          <li>
            If the panel does not show over the game, set CS2's display mode to Fullscreen Windowed.
          </li>
          <li>
            F12 screenshots need the Steam overlay on: Steam, Settings, In Game, Enable the Steam
            Overlay while in-game.
          </li>
          <li>Numpad hotkeys only work with Num Lock on.</li>
          <li>Choose hotkeys that are not bound in CS2 (for example numpad buy binds).</li>
          <li>Closing this window keeps the app running in the tray. Quit from the tray icon.</li>
        </ul>
      </section>
    </section>
  )
}
```

- [ ] **Step 2: Hotkey input**

`src/renderer/src/editor/settings/HotkeyInput.tsx`:
```tsx
import { useEffect, useState } from 'react'
import { acceleratorLabel, keyEventToAccelerator } from '@shared/hotkeys'

interface Props {
  value: string
  problem: string | null
  onChange: (accelerator: string) => void
}

export function HotkeyInput({ value, problem, onChange }: Props): React.JSX.Element {
  const [capturing, setCapturing] = useState(false)

  useEffect(() => {
    if (!capturing) return
    void window.api.setHotkeysSuspended(true)
    return () => {
      void window.api.setHotkeysSuspended(false)
    }
  }, [capturing])

  return (
    <span className="hotkey">
      <button
        type="button"
        className={`key${capturing ? ' capturing' : ''}${problem ? ' bad' : ''}`}
        onClick={() => setCapturing(true)}
        onBlur={() => setCapturing(false)}
        onKeyDown={(e) => {
          if (!capturing) return
          e.preventDefault()
          if (e.code === 'Escape') {
            setCapturing(false)
            return
          }
          const accelerator = keyEventToAccelerator(e)
          if (accelerator) {
            onChange(accelerator)
            setCapturing(false)
          }
        }}
      >
        {capturing ? 'Press a key...' : acceleratorLabel(value)}
      </button>
      {problem && <span className="error">{problem}</span>}
    </span>
  )
}
```

- [ ] **Step 3: Settings page**

`src/renderer/src/editor/settings/SettingsPage.tsx`:
```tsx
import { useEffect, useState } from 'react'
import type { DisplayInfo } from '@shared/displays'
import { DEFAULT_HOTKEYS, duplicateBindings, HOTKEY_ACTIONS, HOTKEY_LABELS } from '@shared/hotkeys'
import { CORNERS, type Corner } from '@shared/panel-bounds'
import { PANEL_OPACITY_RANGE, PANEL_WIDTH_RANGE, type Settings } from '@shared/settings'
import type { AppStatus } from '@shared/status'
import type { SaveSettings } from '../hooks'
import { HotkeyInput } from './HotkeyInput'

interface Props {
  status: AppStatus
  settings: Settings
  saveSettings: SaveSettings
}

const CORNER_LABELS: Record<Corner, string> = {
  'top-left': 'Top left',
  'top-right': 'Top right',
  'bottom-left': 'Bottom left',
  'bottom-right': 'Bottom right'
}

export function SettingsPage({ status, settings, saveSettings }: Props): React.JSX.Element {
  const [displays, setDisplays] = useState<DisplayInfo[]>([])
  const [width, setWidth] = useState(settings.panel.width)
  const [opacity, setOpacity] = useState(settings.panel.opacity)

  useEffect(() => {
    void window.api.listDisplays().then(setDisplays)
  }, [])
  useEffect(() => setWidth(settings.panel.width), [settings.panel.width])
  useEffect(() => setOpacity(settings.panel.opacity), [settings.panel.opacity])

  // Save slider changes 300 ms after the last movement.
  useEffect(() => {
    if (width === settings.panel.width && opacity === settings.panel.opacity) return
    const t = setTimeout(() => {
      void saveSettings({ ...settings, panel: { ...settings.panel, width, opacity } })
    }, 300)
    return () => clearTimeout(t)
  }, [width, opacity, settings, saveSettings])

  const panel = (patch: Partial<Settings['panel']>): void => {
    void saveSettings({ ...settings, panel: { ...settings.panel, ...patch } })
  }

  const failures = new Set(status.hotkeyFailures)
  const duplicates = new Set(duplicateBindings(settings.hotkeys))

  const chooseLibrary = async (): Promise<void> => {
    const path = await window.api.pickFolder('Choose the lineup library folder')
    if (path) await saveSettings({ ...settings, libraryPath: path })
  }

  const addScreenshotFolder = async (): Promise<void> => {
    const path = await window.api.pickFolder('Choose a screenshot folder')
    if (path && !settings.extraScreenshotDirs.includes(path)) {
      await saveSettings({ ...settings, extraScreenshotDirs: [...settings.extraScreenshotDirs, path] })
    }
  }

  return (
    <section className="page settings">
      <header className="page-head">
        <h1>Settings</h1>
      </header>

      <section className="card">
        <h2>Hotkeys</h2>
        <p className="muted">
          Pick keys that are not bound in CS2. Numpad keys need Num Lock on. Only the show/hide key
          is active while the panel is hidden.
        </p>
        <table className="hotkeys">
          <tbody>
            {HOTKEY_ACTIONS.map((action) => (
              <tr key={action}>
                <td>{HOTKEY_LABELS[action]}</td>
                <td>
                  <HotkeyInput
                    value={settings.hotkeys[action]}
                    problem={
                      duplicates.has(action)
                        ? 'Used twice'
                        : failures.has(action)
                          ? 'In use by another app'
                          : null
                    }
                    onChange={(accelerator) =>
                      void saveSettings({ ...settings, hotkeys: { ...settings.hotkeys, [action]: accelerator } })
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button onClick={() => void saveSettings({ ...settings, hotkeys: { ...DEFAULT_HOTKEYS } })}>
          Reset to defaults
        </button>
      </section>

      <section className="card">
        <h2>Panel</h2>
        <div className="field">
          <span>Mode</span>
          <label className="check">
            <input type="radio" checked={settings.panel.mode === 'overlay'} onChange={() => panel({ mode: 'overlay' })} />
            Overlay on the game screen (show and hide with the hotkey)
          </label>
          <label className="check">
            <input
              type="radio"
              checked={settings.panel.mode === 'second-monitor'}
              onChange={() => panel({ mode: 'second-monitor' })}
            />
            Second monitor (always visible)
          </label>
        </div>
        <label className="field">
          <span>Display</span>
          <select
            value={settings.panel.displayId ?? ''}
            onChange={(e) => panel({ displayId: e.target.value === '' ? null : Number(e.target.value) })}
          >
            <option value="">Primary display</option>
            {displays.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label} ({d.width}x{d.height}){d.primary ? ', primary' : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Corner</span>
          <select value={settings.panel.corner} onChange={(e) => panel({ corner: e.target.value as Corner })}>
            {CORNERS.map((c) => (
              <option key={c} value={c}>
                {CORNER_LABELS[c]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Width: {width} px</span>
          <input
            type="range"
            min={PANEL_WIDTH_RANGE.min}
            max={PANEL_WIDTH_RANGE.max}
            step={10}
            value={width}
            onChange={(e) => setWidth(Number(e.target.value))}
          />
        </label>
        <label className="field">
          <span>Background opacity: {Math.round(opacity * 100)}%</span>
          <input
            type="range"
            min={PANEL_OPACITY_RANGE.min}
            max={PANEL_OPACITY_RANGE.max}
            step={0.05}
            value={opacity}
            onChange={(e) => setOpacity(Number(e.target.value))}
          />
        </label>
        <button onClick={() => void window.api.previewPanel()}>Show the panel for 5 seconds</button>
      </section>

      <section className="card">
        <h2>Lineup library</h2>
        <p>
          <code>{settings.libraryPath}</code>
        </p>
        <button onClick={() => void chooseLibrary()}>Change folder...</button>
      </section>

      <section className="card">
        <h2>Screenshot folders</h2>
        <p className="muted">The editor lists the newest images from these folders.</p>
        <ul className="folders">
          {status.screenshotDirs.map((d) => (
            <li key={d}>
              <code>{d}</code> <span className="muted">(Steam)</span>
            </li>
          ))}
          {settings.extraScreenshotDirs.map((d) => (
            <li key={d}>
              <code>{d}</code>{' '}
              <button
                onClick={() =>
                  void saveSettings({
                    ...settings,
                    extraScreenshotDirs: settings.extraScreenshotDirs.filter((x) => x !== d)
                  })
                }
              >
                Remove
              </button>
            </li>
          ))}
          {status.screenshotDirs.length === 0 && settings.extraScreenshotDirs.length === 0 && (
            <li className="muted">No folders yet.</li>
          )}
        </ul>
        <button onClick={() => void addScreenshotFolder()}>Add folder...</button>
      </section>
    </section>
  )
}
```

- [ ] **Step 4: Styles (append)**

```css
.setup .card,
.settings .card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: flex-start;
}
.setup p,
.settings p,
.setup ol,
.setup ul {
  margin: 0;
}
.facts {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 4px 16px;
  margin: 0;
}
.facts dt {
  color: var(--muted);
}
.facts dd {
  margin: 0;
  word-break: break-all;
}
.dot.inline {
  display: inline-block;
  margin: 0 4px 0 0;
  vertical-align: -1px;
}
.notice {
  background: #fff6e0;
  border: 1px solid #f0d58a;
  border-radius: 6px;
  padding: 6px 10px;
}
.ok {
  color: var(--ok);
}
.map-status {
  columns: 3;
  padding-left: 18px;
}
table.hotkeys td {
  padding: 3px 12px 3px 0;
}
.hotkey {
  display: inline-flex;
  gap: 8px;
  align-items: center;
}
.key {
  min-width: 110px;
  font-family: ui-monospace, Consolas, monospace;
}
.key.capturing {
  border-color: var(--accent);
  background: var(--accent-soft);
}
.key.bad {
  border-color: var(--danger);
}
.folders {
  margin: 0;
  padding-left: 18px;
}
.folders li {
  margin: 4px 0;
}
```

- [ ] **Step 5: Verify with captures**

Run: `npm test && npm run build`, then:
```bash
env -u ELECTRON_RUN_AS_NODE CS2L_CAPTURE_DIR=<scratchpad>/captures/b18s CS2L_CAPTURE_EDITOR_PAGE=setup npx electron-vite preview; true
env -u ELECTRON_RUN_AS_NODE CS2L_CAPTURE_DIR=<scratchpad>/captures/b18t CS2L_CAPTURE_EDITOR_PAGE=settings npx electron-vite preview; true
```
Expected: `editor.png` in each folder shows the Setup page and the Settings page. Report the paths.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "Add setup and settings pages"
```

---

### Task 19: README, spec touch-ups, release build

**Adjustments after Part B reviews (do these first):**
- `src/main/windows/editor-window.ts`: size the editor from the display it opens on so the lineup form's three columns fit by default: `width = Math.min(1320, workArea.width - 40)`, `height = Math.min(880, workArea.height - 40)` (use `screen.getPrimaryDisplay().workArea`); keep `minWidth: 900, minHeight: 600`.
- Packaging must not run inside iCloud-synced folders' heavy IO paths if avoidable: the project is in `~/Documents` (iCloud). Build normally; if `npm run dist:win` stalls in the 7-Zip step for more than ~5 minutes with no CPU progress, stop it and instead zip `dist/win-unpacked` with `ditto -c -k --keepParent` as `dist/CS2-Lineups-0.1.0-win.zip`, and report that.
- README: the release artifact may be a zip of the app folder (run `cs2-lineups.exe` inside it) rather than a single portable exe; describe whichever was produced.


**Files:**
- Create: `README.md`
- Modify: `docs/superpowers/specs/2026-10-15-cs2-lineups-design.md` (error table row for invalid `spots.json`)

- [ ] **Step 1: README**

`README.md`:
```markdown
# CS2 Lineups

A Windows app that shows your CS2 grenade lineups on top of the game. You control it with hotkeys,
so CS2 never loses focus. It does not read or modify the game; the only game integration is Valve's
Game State Integration, which tells the app the current map and your side.

## Install

1. Copy `CS2 Lineups 0.1.0.exe` to your PC and run it. Windows SmartScreen will warn that the app is
   unrecognized (it is not code-signed): click **More info**, then **Run anyway**.
2. The editor window opens on the **Setup** page. Follow it:
   - Check that the CS2 folder was found (or choose it).
   - Click **Install game data config**, then restart CS2 once.
   - Add a radar image for each map you play.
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
npm run dist:win         # build the portable Windows .exe into dist/
```
```

- [ ] **Step 2: Spec touch-up**

In `docs/superpowers/specs/2026-10-15-cs2-lineups-design.md`, replace the error-table row
`| Invalid `spots.json` | The map shows "Problems" in the editor, and the overlay shows the no-radar empty state for that map. |`
with
`| Invalid `spots.json` | The map's spots are treated as empty (the overlay shows "No lineups ..."), and the editor lists the problem. |`
(Match the row by its first cell if the wording differs slightly.)

- [ ] **Step 3: Full verification**

Run: `npm test && npm run build`
Expected: all tests pass; build succeeds.

Run the overlay capture once more to confirm nothing regressed:
```bash
env -u ELECTRON_RUN_AS_NODE CS2L_CAPTURE_DIR=<scratchpad>/captures/final CS2L_CAPTURE_GAME=de_mirage:T CS2L_CAPTURE_EDITOR_PAGE=lineups npx electron-vite preview; true
```

- [ ] **Step 4: Release build**

Run: `npm run dist:win`
Expected: `dist/CS2 Lineups 0.1.0.exe` exists. Report its path and size.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Add README and finish v0.1.0 build"
```

---

## Self-review notes (Part B)

- Spec coverage: editor add/edit/delete lineups (Tasks 15-16), screenshot auto-assign and drag-in (16), landing spot pick/create (16), spots rename/move/delete with the "still used" guard (17, library from Part A), radar import and replace (15, 17), problems list (15), first-run setup steps and tips including Fullscreen Windowed, Steam overlay, Num Lock, CS2 binds (18), settings for hotkeys with conflict display, panel mode/display/corner/size/opacity, library path, extra screenshot folders (18), fallback map/side from the editor (14-15), tray and close-to-tray (Part A), README and release build (19).
- Hotkey capture suspends global shortcuts so already-registered keys can be captured (14, 18); the editor losing focus resumes them.
- Settings changes made in main (port fallback, fallback map) are pushed to the editor so a later save cannot overwrite them with stale values (14).
