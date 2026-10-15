# CS2 Lineups — Part A Implementation Plan (scaffold, overlay test, core, overlay)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the project scaffold, a Windows overlay go/no-go test app, all core logic (tested), and the in-game overlay wired to Game State Integration and hotkeys.

**Architecture:** Electron app (electron-vite, React, TypeScript). The main process owns all state: pure modules in `src/shared` (reducer, model builder, pins, hotkey helpers) and Node modules in `src/main` (GSI server, library on disk, settings, locator). Renderers display what main sends over IPC. Part B (separate plan) adds the editor UI, settings UI and packaging polish.

**Tech Stack:** Electron 44, electron-vite 6, Vite 8, React 19, TypeScript 5.9, Vitest 5, electron-builder 26. Node 25 on the dev Mac.

**Spec:** `docs/superpowers/specs/2026-10-15-cs2-lineups-design.md`

**Conventions for every task:**
- Project root: `~/Documents/cs2-lineups` (git repo, branch `main`). Run all commands from there.
- Tests are colocated: `foo.ts` → `foo.test.ts`. Run one file with `npx vitest run src/path/foo.test.ts`.
- `src/shared` must not import Node or Electron modules (the renderer bundles it).
- Style: 2-space indent, single quotes, no semicolons (matches the electron-vite template's prettier config: `singleQuote: true`, `semi: false`, `printWidth: 100`, `trailingComma: none`).
- No emojis anywhere (UI text, code, comments).
- Commit after each task with the message given.

---

## File map (Part A)

```
package.json, electron.vite.config.ts, vitest.config.ts, electron-builder.yml
tsconfig.json, tsconfig.node.json, tsconfig.web.json, .prettierrc.yaml, .editorconfig, .gitignore
build/icon.ico, build/icon.png, resources/icon.png
scripts/fake-gsi.mjs                 dev: POST a fake GSI payload to the running app
scripts/make-sample-library.mjs      dev: generate a sample library (radar + lineups)
src/shared/
  guards.ts            isObject
  types.ts             Side, UtilityType, Movement, Click, Spot, Lineup, LineupRecord, MapData, LibrarySnapshot, labels
  maps.ts              map display names, map id validation
  slug.ts              slugify, uniqueSlug
  panel-bounds.ts      panel rectangle for a display corner
  displays.ts          DisplayInfo type
  pins.ts              lineupsFor, pinSpots (reading order), paging
  overlay-state.ts     OverlayState, OverlayEvent, reduceOverlay
  hotkeys.ts           HotkeyAction, defaults, labels, hotkeyToEvent, keyEventToAccelerator, acceleratorLabel
  urls.ts              lineup:// URL builders
  overlay-model.ts     OverlayModel, buildOverlayModel
  settings.ts          Settings types
  status.ts            GameStatus, AppStatus types
  probe.ts             (Task 2 only, deleted in Task 12) probe IPC types
src/main/
  index.ts             app bootstrap
  fs-utils.ts          writeFileAtomic, mtimeOrNull
  displays.ts          listDisplays
  windows/overlay-window.ts   overlay BrowserWindow factory, placement, show
  windows/editor-window.ts    editor BrowserWindow (hide on close)
  windows/load-page.ts        load a renderer page in dev or prod
  tray.ts              tray icon + menu
  gsi/parse.ts         payload -> {map, side}
  gsi/tracker.ts       GameTracker (last map/side, live/stale)
  gsi/config-file.ts   GSI .cfg text, path, status, install
  gsi/server.ts        HTTP server on 127.0.0.1
  hotkeys.ts           HotkeyManager (register only what is needed)
  library/validate.ts  parseLineup, parseSpots
  library/library.ts   loadLibrary, saveLineup, deleteLineup, saveSpots, addSpot, saveRadar
  settings.ts          defaultSettings, normalizeSettings, loadSettings, saveSettings
  locator/vdf.ts       parseVdf, libraryPathsWithApp
  locator/locate.ts    findSteamPath, findCs2Path, findSteamScreenshotDirs
  screenshots.ts       listRecentImages
  protocol.ts          lineup:// scheme
  images.ts            nativeImage conversions
  controller.ts        AppController: wires everything
  dev-capture.ts       env-driven screenshot hook for verification
  probe.ts             (Task 2 only, deleted in Task 12)
src/preload/index.ts, src/preload/index.d.ts
src/renderer/overlay.html, src/renderer/editor.html, src/renderer/probe.html (Task 2 only)
src/renderer/src/env.d.ts
src/renderer/src/overlay/  main.tsx, OverlayApp.tsx, RadarView.tsx, LineupView.tsx, overlay.css
src/renderer/src/editor/   main.tsx, EditorApp.tsx (status-only placeholder; Part B replaces)
src/renderer/src/probe/    (Task 2 only)
```

---

### Task 1: Project scaffold + panel bounds

**Files:**
- Create: `package.json`, `electron.vite.config.ts`, `vitest.config.ts`, `electron-builder.yml`, `tsconfig.json`, `tsconfig.node.json`, `tsconfig.web.json`, `.prettierrc.yaml`, `.editorconfig`
- Copy: `build/icon.ico`, `build/icon.png`, `resources/icon.png` from `<scratchpad>/scaffold/probe/` (same relative paths)
- Modify: `.gitignore`
- Create: `src/shared/panel-bounds.ts`, `src/shared/panel-bounds.test.ts`

- [ ] **Step 1: Write config files**

`package.json`:
```json
{
  "name": "cs2-lineups",
  "productName": "CS2 Lineups",
  "version": "0.1.0",
  "description": "Hotkey-driven CS2 utility lineup overlay",
  "private": true,
  "main": "./out/main/index.js",
  "scripts": {
    "dev": "electron-vite dev",
    "start": "electron-vite preview",
    "typecheck:node": "tsc --noEmit -p tsconfig.node.json --composite false",
    "typecheck:web": "tsc --noEmit -p tsconfig.web.json --composite false",
    "typecheck": "npm run typecheck:node && npm run typecheck:web",
    "test": "vitest run",
    "build": "npm run typecheck && electron-vite build",
    "dist:win": "npm run build && electron-builder --win",
    "fake-gsi": "node scripts/fake-gsi.mjs",
    "sample-library": "node scripts/make-sample-library.mjs",
    "postinstall": "install-electron && electron-builder install-app-deps"
  },
  "dependencies": {
    "@electron-toolkit/preload": "^3.0.2",
    "@electron-toolkit/utils": "^4.0.0"
  },
  "devDependencies": {
    "@electron-toolkit/tsconfig": "^2.0.0",
    "@types/node": "^24.19.2",
    "@types/react": "^19.3.0",
    "@types/react-dom": "^19.3.0",
    "@vitejs/plugin-react": "^6.1.2",
    "electron": "^44.7.2",
    "electron-builder": "^26.15.3",
    "electron-vite": "^6.0.0",
    "prettier": "^3.9.10",
    "react": "^19.3.0",
    "react-dom": "^19.3.0",
    "typescript": "^5.9.3",
    "vite": "^8.3.4",
    "vitest": "^5.0.5"
  }
}
```

`electron.vite.config.ts` (the `input` list grows in later tasks):
```ts
import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'

const shared = { '@shared': resolve('src/shared') }

export default defineConfig({
  main: { resolve: { alias: shared } },
  preload: { resolve: { alias: shared } },
  renderer: {
    resolve: { alias: { ...shared, '@renderer': resolve('src/renderer/src') } },
    plugins: [react()],
    build: {
      rollupOptions: {
        input: {
          probe: resolve('src/renderer/probe.html')
        }
      }
    }
  }
})
```

`vitest.config.ts`:
```ts
import { resolve } from 'path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { alias: { '@shared': resolve('src/shared') } },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node'
  }
})
```

`tsconfig.json`:
```json
{
  "files": [],
  "references": [{ "path": "./tsconfig.node.json" }, { "path": "./tsconfig.web.json" }]
}
```

`tsconfig.node.json`:
```json
{
  "extends": "@electron-toolkit/tsconfig/tsconfig.node.json",
  "include": [
    "electron.vite.config.*",
    "vitest.config.*",
    "src/main/**/*",
    "src/preload/**/*",
    "src/shared/**/*"
  ],
  "compilerOptions": {
    "composite": true,
    "types": ["electron-vite/node"],
    "baseUrl": ".",
    "paths": { "@shared/*": ["src/shared/*"] }
  }
}
```

`tsconfig.web.json`:
```json
{
  "extends": "@electron-toolkit/tsconfig/tsconfig.web.json",
  "include": [
    "src/renderer/src/env.d.ts",
    "src/renderer/src/**/*",
    "src/renderer/src/**/*.tsx",
    "src/preload/*.d.ts",
    "src/shared/**/*"
  ],
  "exclude": ["src/**/*.test.ts"],
  "compilerOptions": {
    "composite": true,
    "jsx": "react-jsx",
    "baseUrl": ".",
    "paths": {
      "@renderer/*": ["src/renderer/src/*"],
      "@shared/*": ["src/shared/*"]
    }
  }
}
```

`electron-builder.yml`:
```yaml
appId: com.cs2lineups.app
productName: CS2 Lineups
directories:
  buildResources: build
files:
  - '!**/.vscode/*'
  - '!src/**'
  - '!scripts/**'
  - '!docs/**'
  - '!.superpowers/**'
  - '!electron.vite.config.{js,ts,mjs,cjs}'
  - '!vitest.config.{js,ts,mjs,cjs}'
  - '!{.eslintcache,.prettierignore,.prettierrc.yaml,.editorconfig,README.md}'
  - '!{tsconfig.json,tsconfig.node.json,tsconfig.web.json}'
asarUnpack:
  - resources/**
win:
  executableName: cs2-lineups
  signExecutable: false
  target:
    - target: portable
      arch:
        - x64
portable:
  artifactName: ${productName} ${version}.${ext}
npmRebuild: false
```

`.prettierrc.yaml`:
```yaml
singleQuote: true
semi: false
printWidth: 100
trailingComma: none
```

`.editorconfig`:
```
root = true

[*]
charset = utf-8
indent_style = space
indent_size = 2
end_of_line = lf
insert_final_newline = true
trim_trailing_whitespace = true
```

`.gitignore` (replace contents):
```
.superpowers/
node_modules/
out/
dist/
.DS_Store
*.log*
```

Copy the icons:
```bash
P=<scratchpad>/scaffold/probe
mkdir -p build resources
cp "$P/build/icon.ico" "$P/build/icon.png" build/
cp "$P/resources/icon.png" resources/
```

- [ ] **Step 2: Install**

Run: `npm install`
Expected: completes; `node_modules/.bin/electron-vite` and `node_modules/.bin/vitest` exist.

- [ ] **Step 3: Write the failing test**

`src/shared/panel-bounds.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { panelBounds, panelHeight } from './panel-bounds'

const fullHd = { x: 0, y: 0, width: 1920, height: 1080 }

describe('panelBounds', () => {
  it('places the panel in the top-right corner with a margin', () => {
    expect(panelBounds(fullHd, 'top-right', 520)).toEqual({ x: 1376, y: 24, width: 520, height: 468 })
  })

  it('places the panel in the bottom-left corner of a second display', () => {
    const second = { x: 1920, y: 0, width: 1920, height: 1080 }
    expect(panelBounds(second, 'bottom-left', 520)).toEqual({ x: 1944, y: 588, width: 520, height: 468 })
  })

  it('clamps the panel to the work area', () => {
    const small = { x: 0, y: 0, width: 1280, height: 720 }
    expect(panelBounds(small, 'top-left', 3000)).toEqual({ x: 24, y: 24, width: 1232, height: 672 })
  })

  it('derives height from width', () => {
    expect(panelHeight(520)).toBe(468)
  })
})
```

- [ ] **Step 4: Run test to verify it fails**

Run: `npx vitest run src/shared/panel-bounds.test.ts`
Expected: FAIL (cannot resolve `./panel-bounds`).

- [ ] **Step 5: Implement**

`src/shared/panel-bounds.ts`:
```ts
export type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

export const CORNERS: readonly Corner[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right']

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export const PANEL_MARGIN = 24

export function panelHeight(width: number): number {
  return Math.round(width * 0.9)
}

export function panelBounds(workArea: Rect, corner: Corner, width: number, margin = PANEL_MARGIN): Rect {
  const w = Math.min(width, workArea.width - margin * 2)
  const h = Math.min(panelHeight(width), workArea.height - margin * 2)
  const left = workArea.x + margin
  const right = workArea.x + workArea.width - margin - w
  const top = workArea.y + margin
  const bottom = workArea.y + workArea.height - margin - h
  return {
    x: corner.endsWith('left') ? left : right,
    y: corner.startsWith('top') ? top : bottom,
    width: w,
    height: h
  }
}
```

- [ ] **Step 6: Run test to verify it passes**

Run: `npx vitest run src/shared/panel-bounds.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "Scaffold Electron app and add panel bounds"
```

---

### Task 2: Overlay go/no-go test app (Windows build)

A throwaway app that answers the one big risk: does a never-focused, always-on-top window show over CS2, and do global hotkeys fire while CS2 has focus. `overlay-window.ts`, `load-page.ts` and `displays.ts` are permanent; the `probe` files are deleted in Task 12.

**Files:**
- Create: `src/shared/displays.ts`, `src/shared/probe.ts`
- Create: `src/main/windows/load-page.ts`, `src/main/windows/overlay-window.ts`, `src/main/displays.ts`, `src/main/probe.ts`, `src/main/index.ts`
- Create: `src/preload/index.ts`, `src/preload/index.d.ts`
- Create: `src/renderer/probe.html`, `src/renderer/src/env.d.ts`, `src/renderer/src/probe/main.tsx`, `src/renderer/src/probe/ProbeOverlay.tsx`, `src/renderer/src/probe/ProbeControl.tsx`, `src/renderer/src/probe/probe.css`

No unit tests (Electron runtime only). Verification is typecheck + build + producing the `.exe`.

- [ ] **Step 1: Shared types**

`src/shared/displays.ts`:
```ts
export interface DisplayInfo {
  id: number
  label: string
  width: number
  height: number
  primary: boolean
}
```

`src/shared/probe.ts`:
```ts
import type { Corner } from './panel-bounds'
import type { DisplayInfo } from './displays'

export type ProbeMode = 'overlay' | 'second-monitor'

export interface ProbeConfig {
  mode: ProbeMode
  displayId: number | null
  corner: Corner
}

export interface ProbeState extends ProbeConfig {
  visible: boolean
  counts: { f6: number; f7: number; num1: number }
  registered: { F6: boolean; F7: boolean; num1: boolean }
  overlayFocused: boolean
  focusEverStolen: boolean
}

export interface ProbeApi {
  getState(): Promise<ProbeState>
  displays(): Promise<DisplayInfo[]>
  apply(config: ProbeConfig): Promise<void>
  showNow(): Promise<void>
  quit(): void
  onState(cb: (state: ProbeState) => void): () => void
}
```

- [ ] **Step 2: Window helpers**

`src/main/windows/load-page.ts`:
```ts
import { BrowserWindow } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'

export const PRELOAD_PATH = join(__dirname, '../preload/index.js')

export function loadPage(win: BrowserWindow, page: string, query: Record<string, string> = {}): void {
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (is.dev && devUrl) {
    const qs = new URLSearchParams(query).toString()
    void win.loadURL(`${devUrl}/${page}.html${qs ? `?${qs}` : ''}`)
  } else {
    void win.loadFile(join(__dirname, `../renderer/${page}.html`), { query })
  }
}
```

`src/main/windows/overlay-window.ts`:
```ts
import { BrowserWindow, screen } from 'electron'
import { panelBounds, type Corner } from '@shared/panel-bounds'
import { loadPage, PRELOAD_PATH } from './load-page'

export interface PanelPlacement {
  displayId: number | null
  corner: Corner
  width: number
}

export function createOverlayWindow(page: string, query: Record<string, string> = {}): BrowserWindow {
  const win = new BrowserWindow({
    width: 520,
    height: 468,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    webPreferences: { preload: PRELOAD_PATH, sandbox: false }
  })
  win.setAlwaysOnTop(true, 'screen-saver')
  win.setIgnoreMouseEvents(true)
  loadPage(win, page, query)
  return win
}

export function placeOverlay(win: BrowserWindow, placement: PanelPlacement): void {
  const target =
    screen.getAllDisplays().find((d) => d.id === placement.displayId) ?? screen.getPrimaryDisplay()
  win.setBounds(panelBounds(target.workArea, placement.corner, placement.width))
}

export function showOverlay(win: BrowserWindow): void {
  win.showInactive()
  win.setAlwaysOnTop(true, 'screen-saver')
  win.moveTop()
}
```

`src/main/displays.ts`:
```ts
import { screen } from 'electron'
import type { DisplayInfo } from '@shared/displays'

export function listDisplays(): DisplayInfo[] {
  const primaryId = screen.getPrimaryDisplay().id
  return screen.getAllDisplays().map((d, i) => ({
    id: d.id,
    label: d.label || `Display ${i + 1}`,
    width: d.size.width,
    height: d.size.height,
    primary: d.id === primaryId
  }))
}
```

- [ ] **Step 3: Probe main process**

`src/main/probe.ts`:
```ts
import { app, BrowserWindow, globalShortcut, ipcMain } from 'electron'
import type { ProbeConfig, ProbeState } from '@shared/probe'
import { listDisplays } from './displays'
import { loadPage, PRELOAD_PATH } from './windows/load-page'
import { createOverlayWindow, placeOverlay, showOverlay } from './windows/overlay-window'

const PANEL_WIDTH = 520

function safeRegister(accelerator: string, cb: () => void): boolean {
  try {
    return globalShortcut.register(accelerator, cb)
  } catch {
    return false
  }
}

export function startProbe(): void {
  const state: ProbeState = {
    mode: 'overlay',
    displayId: null,
    corner: 'top-right',
    visible: false,
    counts: { f6: 0, f7: 0, num1: 0 },
    registered: { F6: false, F7: false, num1: false },
    overlayFocused: false,
    focusEverStolen: false
  }

  const overlay = createOverlayWindow('probe', { view: 'overlay' })
  placeOverlay(overlay, { displayId: state.displayId, corner: state.corner, width: PANEL_WIDTH })

  const control = new BrowserWindow({
    width: 780,
    height: 760,
    show: false,
    autoHideMenuBar: true,
    title: 'CS2 Lineups - overlay test',
    webPreferences: { preload: PRELOAD_PATH, sandbox: false }
  })
  loadPage(control, 'probe', { view: 'control' })
  control.once('ready-to-show', () => control.show())
  control.on('closed', () => app.quit())

  const broadcast = (): void => {
    for (const w of [overlay, control]) {
      if (!w.isDestroyed()) w.webContents.send('probe:state', state)
    }
  }

  const setVisible = (visible: boolean): void => {
    state.visible = visible
    if (visible) showOverlay(overlay)
    else overlay.hide()
    broadcast()
  }

  state.registered.F6 = safeRegister('F6', () => {
    state.counts.f6++
    setVisible(!state.visible)
  })
  state.registered.F7 = safeRegister('F7', () => {
    state.counts.f7++
    broadcast()
  })
  state.registered.num1 = safeRegister('num1', () => {
    state.counts.num1++
    broadcast()
  })

  setInterval(() => {
    const focused = !overlay.isDestroyed() && overlay.isFocused()
    if (focused !== state.overlayFocused) {
      state.overlayFocused = focused
      if (focused) state.focusEverStolen = true
      broadcast()
    }
  }, 500)

  ipcMain.handle('probe:get-state', () => state)
  ipcMain.handle('probe:displays', () => listDisplays())
  ipcMain.handle('probe:apply', (_e, config: ProbeConfig) => {
    state.mode = config.mode
    state.displayId = config.displayId
    state.corner = config.corner
    placeOverlay(overlay, { displayId: state.displayId, corner: state.corner, width: PANEL_WIDTH })
    setVisible(config.mode === 'second-monitor' ? true : state.visible)
  })
  ipcMain.handle('probe:show', () => setVisible(true))
  ipcMain.on('probe:quit', () => app.quit())

  app.on('will-quit', () => globalShortcut.unregisterAll())
}
```

`src/main/index.ts`:
```ts
import { app } from 'electron'
import { electronApp } from '@electron-toolkit/utils'
import { startProbe } from './probe'

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.cs2lineups.app')
  startProbe()
})

app.on('window-all-closed', () => app.quit())
```

- [ ] **Step 4: Preload**

`src/preload/index.ts`:
```ts
import { contextBridge, ipcRenderer } from 'electron'
import type { ProbeApi, ProbeConfig, ProbeState } from '../shared/probe'

const probe: ProbeApi = {
  getState: () => ipcRenderer.invoke('probe:get-state'),
  displays: () => ipcRenderer.invoke('probe:displays'),
  apply: (config: ProbeConfig) => ipcRenderer.invoke('probe:apply', config),
  showNow: () => ipcRenderer.invoke('probe:show'),
  quit: () => ipcRenderer.send('probe:quit'),
  onState: (cb) => {
    const listener = (_e: Electron.IpcRendererEvent, s: ProbeState): void => cb(s)
    ipcRenderer.on('probe:state', listener)
    return () => ipcRenderer.removeListener('probe:state', listener)
  }
}

contextBridge.exposeInMainWorld('probe', probe)
```

`src/preload/index.d.ts`:
```ts
import type { ProbeApi } from '../shared/probe'

declare global {
  interface Window {
    probe: ProbeApi
  }
}
```

- [ ] **Step 5: Renderer**

`src/renderer/src/env.d.ts`:
```ts
/// <reference types="vite/client" />
```

`src/renderer/probe.html`:
```html
<!doctype html>
<html>
  <head>
    <meta charset="UTF-8" />
    <title>CS2 Lineups - overlay test</title>
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:"
    />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/probe/main.tsx"></script>
  </body>
</html>
```

`src/renderer/src/probe/main.tsx`:
```tsx
import './probe.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ProbeControl } from './ProbeControl'
import { ProbeOverlay } from './ProbeOverlay'

const view = new URLSearchParams(window.location.search).get('view')
document.body.classList.add(view === 'overlay' ? 'overlay' : 'control')

createRoot(document.getElementById('root')!).render(
  <StrictMode>{view === 'overlay' ? <ProbeOverlay /> : <ProbeControl />}</StrictMode>
)
```

`src/renderer/src/probe/ProbeOverlay.tsx`:
```tsx
import { useEffect, useState } from 'react'
import type { ProbeState } from '@shared/probe'

export function ProbeOverlay(): React.JSX.Element {
  const [state, setState] = useState<ProbeState | null>(null)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 250)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    void window.probe.getState().then(setState)
    return window.probe.onState(setState)
  }, [])

  return (
    <div className="probe-panel">
      <h1>CS2 Lineups overlay test</h1>
      <div className="clock">{now.toLocaleTimeString()}</div>
      {state && (
        <dl>
          <dt>F6 presses</dt>
          <dd>{state.counts.f6}</dd>
          <dt>F7 presses</dt>
          <dd>{state.counts.f7}</dd>
          <dt>Num 1 presses</dt>
          <dd>{state.counts.num1}</dd>
          <dt>Panel has focus</dt>
          <dd className={state.overlayFocused ? 'bad' : 'good'}>
            {state.overlayFocused ? 'YES (bad)' : 'no (good)'}
          </dd>
          <dt>Mode</dt>
          <dd>{state.mode === 'overlay' ? 'Overlay' : 'Second monitor'}</dd>
        </dl>
      )}
      <p className="hint">The clock should keep ticking. F6 hides this panel.</p>
    </div>
  )
}
```

`src/renderer/src/probe/ProbeControl.tsx`:
```tsx
import { useEffect, useState } from 'react'
import type { DisplayInfo } from '@shared/displays'
import { CORNERS, type Corner } from '@shared/panel-bounds'
import type { ProbeMode, ProbeState } from '@shared/probe'

export function ProbeControl(): React.JSX.Element {
  const [state, setState] = useState<ProbeState | null>(null)
  const [displays, setDisplays] = useState<DisplayInfo[]>([])
  const [mode, setMode] = useState<ProbeMode>('overlay')
  const [displayId, setDisplayId] = useState<number | null>(null)
  const [corner, setCorner] = useState<Corner>('top-right')

  useEffect(() => {
    void window.probe.getState().then((s) => {
      setState(s)
      setMode(s.mode)
      setDisplayId(s.displayId)
      setCorner(s.corner)
    })
    void window.probe.displays().then(setDisplays)
    return window.probe.onState(setState)
  }, [])

  const ok = (v: boolean): string => (v ? 'registered' : 'FAILED')

  return (
    <main className="control-page">
      <h1>CS2 Lineups - overlay test</h1>
      <p>
        This only tests whether the panel can show over CS2 and whether hotkeys work in-game. It does
        not touch the game.
      </p>

      <section>
        <h2>1. Hotkeys</h2>
        {state && (
          <ul>
            <li>F6 (show/hide panel): {ok(state.registered.F6)}</li>
            <li>F7 (counter): {ok(state.registered.F7)}</li>
            <li>Num 1 (counter, needs Num Lock on): {ok(state.registered.num1)}</li>
          </ul>
        )}
      </section>

      <section>
        <h2>2. Placement</h2>
        <label>
          <input type="radio" checked={mode === 'overlay'} onChange={() => setMode('overlay')} />
          Overlay (on the game monitor, F6 shows/hides)
        </label>
        <label>
          <input
            type="radio"
            checked={mode === 'second-monitor'}
            onChange={() => setMode('second-monitor')}
          />
          Second monitor (always visible)
        </label>
        <label>
          Display{' '}
          <select
            value={displayId ?? ''}
            onChange={(e) => setDisplayId(e.target.value === '' ? null : Number(e.target.value))}
          >
            <option value="">Primary display</option>
            {displays.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label} ({d.width}x{d.height}){d.primary ? ' - primary' : ''}
              </option>
            ))}
          </select>
        </label>
        <label>
          Corner{' '}
          <select value={corner} onChange={(e) => setCorner(e.target.value as Corner)}>
            {CORNERS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <div className="buttons">
          <button onClick={() => void window.probe.apply({ mode, displayId, corner })}>Apply</button>
          <button onClick={() => void window.probe.showNow()}>Show panel now</button>
        </div>
      </section>

      <section>
        <h2>3. Test checklist</h2>
        <ol>
          <li>Pick Overlay, your game monitor, top-right. Click Apply.</li>
          <li>Start CS2 with display mode Fullscreen. Start a practice match with bots.</li>
          <li>Press F6. Does the panel appear over the game? Is the clock ticking?</li>
          <li>Keep playing: can you still move and aim? Did CS2 ever minimize?</li>
          <li>Press F7 and Num 1 a few times. Do the counters go up on the panel?</li>
          <li>Press F6 again to hide it.</li>
          <li>Repeat steps 3 to 6 with CS2 set to Fullscreen Windowed.</li>
          <li>Second monitor (if you have one): pick Second monitor and that display, Apply, play.</li>
          <li>Note any FPS drop or stutter while the panel is visible.</li>
        </ol>
      </section>

      <section>
        <h2>Results so far</h2>
        {state && (
          <ul>
            <li>F6 presses: {state.counts.f6}</li>
            <li>F7 presses: {state.counts.f7}</li>
            <li>Num 1 presses: {state.counts.num1}</li>
            <li>Panel ever took focus: {state.focusEverStolen ? 'YES (bad)' : 'no (good)'}</li>
          </ul>
        )}
      </section>

      <button className="quit" onClick={() => window.probe.quit()}>
        Quit test
      </button>
    </main>
  )
}
```

`src/renderer/src/probe/probe.css`:
```css
* {
  box-sizing: border-box;
}
html,
body {
  margin: 0;
  font-family: system-ui, 'Segoe UI', sans-serif;
}
body.overlay {
  background: transparent;
  overflow: hidden;
}
body.control {
  background: #f4f5f7;
  color: #1c2127;
}
.probe-panel {
  margin: 0;
  height: 100vh;
  padding: 18px 20px;
  border-radius: 10px;
  border: 1px solid #3b434b;
  background: rgba(15, 17, 20, 0.88);
  color: #e3e8ec;
}
.probe-panel h1 {
  margin: 0 0 6px;
  font-size: 18px;
}
.probe-panel .clock {
  font-size: 44px;
  font-variant-numeric: tabular-nums;
  margin-bottom: 10px;
}
.probe-panel dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 4px 16px;
  margin: 0;
  font-size: 15px;
}
.probe-panel dt {
  color: #8d98a3;
}
.probe-panel dd {
  margin: 0;
}
.probe-panel .good {
  color: #7fd18b;
}
.probe-panel .bad {
  color: #ff7a7a;
}
.probe-panel .hint {
  color: #8d98a3;
  font-size: 13px;
}
.control-page {
  max-width: 720px;
  margin: 0 auto;
  padding: 20px;
}
.control-page section {
  background: #fff;
  border: 1px solid #d9dee3;
  border-radius: 8px;
  padding: 12px 16px;
  margin-bottom: 12px;
}
.control-page h2 {
  font-size: 15px;
  margin: 0 0 8px;
}
.control-page label {
  display: block;
  margin: 6px 0;
}
.control-page .buttons {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}
.control-page button {
  padding: 6px 14px;
}
```

- [ ] **Step 6: Typecheck and build**

Run: `npm run build`
Expected: typecheck passes for both projects; `out/main/index.js`, `out/preload/index.js`, `out/renderer/probe.html` exist.

- [ ] **Step 7: Build the Windows test executable**

Run: `npx electron-builder --win -c.portable.artifactName=CS2-Lineups-overlay-test.exe`
Expected: `dist/CS2-Lineups-overlay-test.exe` exists (about 100 MB). Report its full path.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "Add overlay go/no-go test app"
```

---

### Task 3: Shared types, map names, slugs, guards

**Files:**
- Create: `src/shared/guards.ts`, `src/shared/types.ts`, `src/shared/maps.ts`, `src/shared/slug.ts`
- Test: `src/shared/maps.test.ts`, `src/shared/slug.test.ts`

- [ ] **Step 1: Write failing tests**

`src/shared/maps.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { isValidMapId, mapDisplayName } from './maps'

describe('mapDisplayName', () => {
  it('uses the known name table', () => {
    expect(mapDisplayName('de_mirage')).toBe('Mirage')
    expect(mapDisplayName('de_dust2')).toBe('Dust II')
  })
  it('falls back to stripping the prefix and capitalizing', () => {
    expect(mapDisplayName('de_thera')).toBe('Thera')
    expect(mapDisplayName('cs_office')).toBe('Office')
    expect(mapDisplayName('aim_map')).toBe('Aim_map')
  })
})

describe('isValidMapId', () => {
  it('accepts lowercase ids with digits and underscores', () => {
    expect(isValidMapId('de_dust2')).toBe(true)
  })
  it('rejects paths, uppercase and empty strings', () => {
    expect(isValidMapId('../x')).toBe(false)
    expect(isValidMapId('workshop/123/de_x')).toBe(false)
    expect(isValidMapId('De_Mirage')).toBe(false)
    expect(isValidMapId('')).toBe(false)
  })
})
```

`src/shared/slug.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { slugify, uniqueSlug } from './slug'

describe('slugify', () => {
  it('lowercases and joins words with dashes', () => {
    expect(slugify('Window from T spawn')).toBe('window-from-t-spawn')
  })
  it('strips accents and symbols', () => {
    expect(slugify('  Éco smoke (A) !! ')).toBe('eco-smoke-a')
  })
  it('caps length at 48 without a trailing dash', () => {
    const s = slugify('a'.repeat(47) + ' bbbb')
    expect(s.length).toBeLessThanOrEqual(48)
    expect(s.endsWith('-')).toBe(false)
  })
  it('falls back to "item" when nothing is left', () => {
    expect(slugify('!!!')).toBe('item')
  })
})

describe('uniqueSlug', () => {
  it('returns the base slug when free', () => {
    expect(uniqueSlug('Window', [])).toBe('window')
  })
  it('appends a counter when taken', () => {
    expect(uniqueSlug('Window', ['window', 'window-2'])).toBe('window-3')
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/shared/maps.test.ts src/shared/slug.test.ts`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement**

`src/shared/guards.ts`:
```ts
export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
```

`src/shared/types.ts`:
```ts
export type Side = 'T' | 'CT'
export const SIDES: readonly Side[] = ['T', 'CT']

export type UtilityType = 'smoke' | 'flash' | 'molly' | 'he'
export const UTILITY_TYPES: readonly UtilityType[] = ['smoke', 'flash', 'molly', 'he']

export type Movement = 'stand' | 'walk' | 'run' | 'crouch'
export const MOVEMENTS: readonly Movement[] = ['stand', 'walk', 'run', 'crouch']

export type Click = 'left' | 'right' | 'both'
export const CLICKS: readonly Click[] = ['left', 'right', 'both']

export const UTILITY_LABELS: Record<UtilityType, string> = {
  smoke: 'Smoke',
  flash: 'Flash',
  molly: 'Molly',
  he: 'HE'
}

export const MOVEMENT_LABELS: Record<Movement, string> = {
  stand: 'Standing',
  walk: 'Walking',
  run: 'Running',
  crouch: 'Crouching'
}

export const CLICK_LABELS: Record<Click, string> = {
  left: 'Left click',
  right: 'Right click',
  both: 'Left + right click'
}

export interface Spot {
  id: string
  name: string
  /** Fraction (0-1) of the radar image width. */
  x: number
  /** Fraction (0-1) of the radar image height. */
  y: number
}

export interface Lineup {
  schemaVersion: 1
  id: string
  title: string
  side: Side
  type: UtilityType
  spotId: string
  movement: Movement
  jump: boolean
  click: Click
  note: string
}

export interface LineupRecord extends Lineup {
  map: string
  /** Folder name under <map>/lineups/. */
  folder: string
  /** Newest mtimeMs of position.jpg and aim.jpg, used to bust the image cache. */
  imagesVersion: number
}

export interface MapData {
  map: string
  /** mtimeMs of radar.png, or null when the map has no radar. */
  radarVersion: number | null
  spots: Spot[]
  lineups: LineupRecord[]
}

export interface Problem {
  /** Path relative to the library root, using forward slashes. */
  path: string
  message: string
}

export interface LibrarySnapshot {
  maps: Record<string, MapData>
  problems: Problem[]
}

export const EMPTY_SNAPSHOT: LibrarySnapshot = { maps: {}, problems: [] }
```

`src/shared/maps.ts`:
```ts
const KNOWN_MAPS: Record<string, string> = {
  de_ancient: 'Ancient',
  de_anubis: 'Anubis',
  de_dust2: 'Dust II',
  de_inferno: 'Inferno',
  de_mirage: 'Mirage',
  de_nuke: 'Nuke',
  de_overpass: 'Overpass',
  de_train: 'Train',
  de_vertigo: 'Vertigo'
}

export const KNOWN_MAP_IDS: readonly string[] = Object.keys(KNOWN_MAPS)

const MAP_ID_PATTERN = /^[a-z0-9_]+$/

export function isValidMapId(map: string): boolean {
  return MAP_ID_PATTERN.test(map)
}

export function mapDisplayName(map: string): string {
  const known = KNOWN_MAPS[map]
  if (known) return known
  const stripped = map.replace(/^(de|cs)_/, '')
  return stripped.charAt(0).toUpperCase() + stripped.slice(1)
}
```

`src/shared/slug.ts`:
```ts
const MAX_SLUG = 48

export function slugify(text: string): string {
  const slug = text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SLUG)
    .replace(/-+$/, '')
  return slug || 'item'
}

export function uniqueSlug(text: string, taken: Iterable<string>): string {
  const base = slugify(text)
  const used = new Set(taken)
  if (!used.has(base)) return base
  for (let i = 2; ; i++) {
    const candidate = `${base}-${i}`
    if (!used.has(candidate)) return candidate
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/shared/maps.test.ts src/shared/slug.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Add shared lineup types, map names and slugs"
```

---

### Task 4: Pins and the overlay reducer

**Files:**
- Create: `src/shared/pins.ts`, `src/shared/overlay-state.ts`
- Test: `src/shared/pins.test.ts`, `src/shared/overlay-state.test.ts`
- Create: `src/shared/test-fixtures.ts` (test helpers, imported only by tests)

Rules (from the spec): pins are spots with at least one lineup for the current side and type, sorted by row band `min(5, floor(y * 6))` then `x` then name. Pages of 9. `Num n` opens the nth pin of the current page. Lineups for a spot are sorted by title. Nav events are ignored while hidden. Map/side change and type cycling reset to the radar view, page 0.

- [ ] **Step 1: Test fixtures**

`src/shared/test-fixtures.ts`:
```ts
import type { LibrarySnapshot, LineupRecord, MapData, Spot } from './types'

export function makeLineup(
  p: Partial<LineupRecord> & { id: string; spotId: string }
): LineupRecord {
  return {
    schemaVersion: 1,
    title: p.id,
    side: 'T',
    type: 'smoke',
    movement: 'stand',
    jump: false,
    click: 'left',
    note: '',
    map: 'de_mirage',
    folder: p.id,
    imagesVersion: 1,
    ...p
  }
}

export const MIRAGE_SPOTS: Spot[] = [
  { id: 'jungle', name: 'Jungle', x: 0.2, y: 0.1 },
  { id: 'ct', name: 'CT', x: 0.1, y: 0.3 },
  { id: 'window', name: 'Window', x: 0.5, y: 0.45 },
  { id: 'short', name: 'Short', x: 0.8, y: 0.8 }
]

export function mirage(overrides: Partial<MapData> = {}): MapData {
  return {
    map: 'de_mirage',
    radarVersion: 1,
    spots: MIRAGE_SPOTS,
    lineups: [
      makeLineup({ id: 'jungle-1', spotId: 'jungle', title: 'Jungle from ramp' }),
      makeLineup({ id: 'w2', spotId: 'window', title: 'Window from top mid' }),
      makeLineup({ id: 'w1', spotId: 'window', title: 'Window from spawn' }),
      makeLineup({ id: 'ct-flash', spotId: 'ct', type: 'flash', title: 'CT pop flash' }),
      makeLineup({ id: 'short-ct', spotId: 'short', side: 'CT', title: 'Short smoke' })
    ],
    ...overrides
  }
}

export function snapshotOf(...maps: MapData[]): LibrarySnapshot {
  return { maps: Object.fromEntries(maps.map((m) => [m.map, m])), problems: [] }
}
```

- [ ] **Step 2: Write failing tests**

`src/shared/pins.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { lineupsFor, pageCount, pinSpots, pinsOnPage } from './pins'
import { makeLineup, mirage } from './test-fixtures'
import type { Spot } from './types'

describe('lineupsFor', () => {
  it('filters by side, type and spot, sorted by title', () => {
    const titles = lineupsFor(mirage(), 'T', 'smoke', 'window').map((l) => l.title)
    expect(titles).toEqual(['Window from spawn', 'Window from top mid'])
  })
  it('returns an empty list for a missing map', () => {
    expect(lineupsFor(undefined, 'T', 'smoke')).toEqual([])
  })
})

describe('pinSpots', () => {
  it('keeps only spots with lineups for the side and type', () => {
    expect(pinSpots(mirage(), 'T', 'smoke').map((s) => s.id)).toEqual(['jungle', 'window'])
    expect(pinSpots(mirage(), 'CT', 'smoke').map((s) => s.id)).toEqual(['short'])
  })

  it('sorts in reading order by row band, then x', () => {
    const spots: Spot[] = [
      { id: 'a', name: 'A', x: 0.9, y: 0.05 },
      { id: 'b', name: 'B', x: 0.1, y: 0.12 },
      { id: 'c', name: 'C', x: 0.5, y: 0.5 },
      { id: 'd', name: 'D', x: 0.0, y: 1.0 }
    ]
    const map = mirage({
      spots,
      lineups: spots.map((s) => makeLineup({ id: s.id, spotId: s.id }))
    })
    expect(pinSpots(map, 'T', 'smoke').map((s) => s.id)).toEqual(['b', 'a', 'c', 'd'])
  })
})

describe('paging', () => {
  it('has at least one page', () => {
    expect(pageCount(0)).toBe(1)
    expect(pageCount(9)).toBe(1)
    expect(pageCount(10)).toBe(2)
  })
  it('slices pages of 9', () => {
    const spots = Array.from({ length: 11 }, (_, i) => ({ id: `s${i}`, name: `S${i}`, x: 0, y: 0 }))
    expect(pinsOnPage(spots, 0)).toHaveLength(9)
    expect(pinsOnPage(spots, 1).map((s) => s.id)).toEqual(['s9', 's10'])
  })
})
```

`src/shared/overlay-state.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { initialOverlayState, reduceOverlay, type OverlayState } from './overlay-state'
import { makeLineup, mirage, snapshotOf } from './test-fixtures'
import type { Spot } from './types'

const snap = snapshotOf(mirage())

function visibleOnMirage(overrides: Partial<OverlayState> = {}): OverlayState {
  return { ...initialOverlayState({ visible: true, map: 'de_mirage', side: 'T' }), ...overrides }
}

describe('reduceOverlay', () => {
  it('starts on the radar view with smokes', () => {
    const s = initialOverlayState({ visible: false, map: null, side: 'CT' })
    expect(s).toEqual({
      visible: false,
      map: null,
      side: 'CT',
      type: 'smoke',
      view: 'radar',
      page: 0,
      spotId: null,
      lineupIndex: 0
    })
  })

  it('toggles visibility without changing the view', () => {
    const s = visibleOnMirage({ view: 'lineup', spotId: 'window' })
    const hidden = reduceOverlay(s, { kind: 'toggle' }, snap)
    expect(hidden.visible).toBe(false)
    expect(hidden.view).toBe('lineup')
    expect(reduceOverlay(hidden, { kind: 'toggle' }, snap).view).toBe('lineup')
  })

  it('sets visibility explicitly', () => {
    const s = visibleOnMirage()
    expect(reduceOverlay(s, { kind: 'setVisible', visible: true }, snap)).toBe(s)
    expect(reduceOverlay(s, { kind: 'setVisible', visible: false }, snap).visible).toBe(false)
  })

  it('opens the nth pin on the current page', () => {
    const s = reduceOverlay(visibleOnMirage(), { kind: 'openPin', n: 2 }, snap)
    expect(s.view).toBe('lineup')
    expect(s.spotId).toBe('window')
    expect(s.lineupIndex).toBe(0)
  })

  it('ignores a pin number with no pin', () => {
    const s = visibleOnMirage()
    expect(reduceOverlay(s, { kind: 'openPin', n: 5 }, snap)).toBe(s)
  })

  it('cycles lineups at a spot in both directions with wrap-around', () => {
    let s = reduceOverlay(visibleOnMirage(), { kind: 'openPin', n: 2 }, snap)
    s = reduceOverlay(s, { kind: 'nextLineup' }, snap)
    expect(s.lineupIndex).toBe(1)
    s = reduceOverlay(s, { kind: 'nextLineup' }, snap)
    expect(s.lineupIndex).toBe(0)
    s = reduceOverlay(s, { kind: 'prevLineup' }, snap)
    expect(s.lineupIndex).toBe(1)
  })

  it('goes back to the radar and keeps the page', () => {
    const s = visibleOnMirage({ view: 'lineup', spotId: 'window', lineupIndex: 1, page: 0 })
    const back = reduceOverlay(s, { kind: 'back' }, snap)
    expect(back).toMatchObject({ view: 'radar', spotId: null, lineupIndex: 0, page: 0 })
  })

  it('pages through pins and wraps', () => {
    const spots: Spot[] = Array.from({ length: 11 }, (_, i) => ({
      id: `s${i}`,
      name: `S${i}`,
      x: i / 11,
      y: 0.1
    }))
    const big = snapshotOf(
      mirage({ spots, lineups: spots.map((sp) => makeLineup({ id: sp.id, spotId: sp.id })) })
    )
    let s = visibleOnMirage()
    s = reduceOverlay(s, { kind: 'nextPage' }, big)
    expect(s.page).toBe(1)
    const opened = reduceOverlay(s, { kind: 'openPin', n: 2 }, big)
    expect(opened.spotId).toBe('s10')
    s = reduceOverlay(s, { kind: 'nextPage' }, big)
    expect(s.page).toBe(0)
  })

  it('cycles the utility type, wraps, and resets to the radar', () => {
    let s = visibleOnMirage({ type: 'he', view: 'lineup', spotId: 'window', page: 1 })
    s = reduceOverlay(s, { kind: 'cycleType' }, snap)
    expect(s).toMatchObject({ type: 'smoke', view: 'radar', page: 0, spotId: null })
    s = reduceOverlay(s, { kind: 'cycleType' }, snap)
    expect(s.type).toBe('flash')
  })

  it('resets to the radar when the side changes and keeps the type', () => {
    const s = visibleOnMirage({ type: 'flash', view: 'lineup', spotId: 'ct' })
    const next = reduceOverlay(s, { kind: 'game', map: 'de_mirage', side: 'CT' }, snap)
    expect(next).toMatchObject({ side: 'CT', type: 'flash', view: 'radar', spotId: null, page: 0 })
  })

  it('returns the same state when map and side are unchanged', () => {
    const s = visibleOnMirage()
    expect(reduceOverlay(s, { kind: 'game', map: 'de_mirage', side: 'T' }, snap)).toBe(s)
  })

  it('keeps the previous map or side when the event has null', () => {
    const s = visibleOnMirage()
    expect(reduceOverlay(s, { kind: 'game', map: null, side: 'CT' }, snap).map).toBe('de_mirage')
    expect(reduceOverlay(s, { kind: 'game', map: 'de_nuke', side: null }, snap).side).toBe('T')
  })

  it('applies game changes while hidden', () => {
    const s = visibleOnMirage({ visible: false, view: 'lineup', spotId: 'window' })
    const next = reduceOverlay(s, { kind: 'game', map: 'de_nuke', side: null }, snap)
    expect(next).toMatchObject({ map: 'de_nuke', view: 'radar', visible: false })
  })

  it('ignores navigation while hidden', () => {
    const s = visibleOnMirage({ visible: false })
    for (const event of [
      { kind: 'openPin', n: 1 },
      { kind: 'cycleType' },
      { kind: 'nextPage' },
      { kind: 'nextLineup' },
      { kind: 'prevLineup' },
      { kind: 'back' }
    ] as const) {
      expect(reduceOverlay(s, event, snap)).toBe(s)
    }
  })
})
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npx vitest run src/shared/pins.test.ts src/shared/overlay-state.test.ts`
Expected: FAIL (modules not found).

- [ ] **Step 4: Implement**

`src/shared/pins.ts`:
```ts
import type { LineupRecord, MapData, Side, Spot, UtilityType } from './types'

export const PINS_PER_PAGE = 9
export const ROW_BANDS = 6

export function lineupsFor(
  map: MapData | undefined,
  side: Side,
  type: UtilityType,
  spotId?: string
): LineupRecord[] {
  if (!map) return []
  return map.lineups
    .filter((l) => l.side === side && l.type === type && (spotId === undefined || l.spotId === spotId))
    .sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id))
}

function rowBand(y: number): number {
  return Math.min(ROW_BANDS - 1, Math.max(0, Math.floor(y * ROW_BANDS)))
}

function byReadingOrder(a: Spot, b: Spot): number {
  return rowBand(a.y) - rowBand(b.y) || a.x - b.x || a.name.localeCompare(b.name)
}

export function pinSpots(map: MapData | undefined, side: Side, type: UtilityType): Spot[] {
  if (!map) return []
  const used = new Set(lineupsFor(map, side, type).map((l) => l.spotId))
  return map.spots.filter((s) => used.has(s.id)).sort(byReadingOrder)
}

export function pageCount(total: number): number {
  return Math.max(1, Math.ceil(total / PINS_PER_PAGE))
}

export function pinsOnPage(spots: Spot[], page: number): Spot[] {
  return spots.slice(page * PINS_PER_PAGE, page * PINS_PER_PAGE + PINS_PER_PAGE)
}
```

`src/shared/overlay-state.ts`:
```ts
import { lineupsFor, pageCount, pinSpots, pinsOnPage } from './pins'
import { UTILITY_TYPES, type LibrarySnapshot, type Side, type UtilityType } from './types'

export type OverlayView = 'radar' | 'lineup'

export interface OverlayState {
  visible: boolean
  map: string | null
  side: Side
  type: UtilityType
  view: OverlayView
  page: number
  spotId: string | null
  lineupIndex: number
}

export type OverlayEvent =
  | { kind: 'toggle' }
  | { kind: 'setVisible'; visible: boolean }
  | { kind: 'game'; map: string | null; side: Side | null }
  | { kind: 'cycleType' }
  | { kind: 'openPin'; n: number }
  | { kind: 'nextPage' }
  | { kind: 'nextLineup' }
  | { kind: 'prevLineup' }
  | { kind: 'back' }

export function initialOverlayState(opts: {
  visible: boolean
  map: string | null
  side: Side
}): OverlayState {
  return {
    visible: opts.visible,
    map: opts.map,
    side: opts.side,
    type: 'smoke',
    view: 'radar',
    page: 0,
    spotId: null,
    lineupIndex: 0
  }
}

function toRadar(state: OverlayState): OverlayState {
  return { ...state, view: 'radar', page: 0, spotId: null, lineupIndex: 0 }
}

export function reduceOverlay(
  state: OverlayState,
  event: OverlayEvent,
  snapshot: LibrarySnapshot
): OverlayState {
  switch (event.kind) {
    case 'toggle':
      return { ...state, visible: !state.visible }
    case 'setVisible':
      return state.visible === event.visible ? state : { ...state, visible: event.visible }
    case 'game': {
      const map = event.map ?? state.map
      const side = event.side ?? state.side
      if (map === state.map && side === state.side) return state
      return toRadar({ ...state, map, side })
    }
    default:
      break
  }

  if (!state.visible) return state
  const mapData = state.map ? snapshot.maps[state.map] : undefined

  switch (event.kind) {
    case 'cycleType': {
      const i = UTILITY_TYPES.indexOf(state.type)
      return toRadar({ ...state, type: UTILITY_TYPES[(i + 1) % UTILITY_TYPES.length] })
    }
    case 'nextPage': {
      if (state.view !== 'radar' || !mapData) return state
      const total = pinSpots(mapData, state.side, state.type).length
      return { ...state, page: (state.page + 1) % pageCount(total) }
    }
    case 'openPin': {
      if (state.view !== 'radar' || !mapData) return state
      const spot = pinsOnPage(pinSpots(mapData, state.side, state.type), state.page)[event.n - 1]
      if (!spot) return state
      return { ...state, view: 'lineup', spotId: spot.id, lineupIndex: 0 }
    }
    case 'nextLineup':
    case 'prevLineup': {
      if (state.view !== 'lineup' || !state.spotId) return state
      const total = lineupsFor(mapData, state.side, state.type, state.spotId).length
      if (total === 0) return state
      const step = event.kind === 'nextLineup' ? 1 : -1
      return { ...state, lineupIndex: (((state.lineupIndex + step) % total) + total) % total }
    }
    case 'back':
      return state.view === 'lineup' ? { ...state, view: 'radar', spotId: null, lineupIndex: 0 } : state
    default:
      return state
  }
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/shared/pins.test.ts src/shared/overlay-state.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "Add radar pins and overlay state reducer"
```

---

### Task 5: Hotkey helpers (shared) and URL builders

**Files:**
- Create: `src/shared/hotkeys.ts`, `src/shared/urls.ts`
- Test: `src/shared/hotkeys.test.ts`, `src/shared/urls.test.ts`

Electron accelerator names used: `F1`-`F24`, `num0`-`num9`, `numadd`, `numsub`, `nummult`, `numdiv`, `numdec`, letters `A`-`Z`, digits `0`-`9`, `Space`, `Backspace`, `Delete`, `Insert`, `Home`, `End`, `PageUp`, `PageDown`, `Up`, `Down`, `Left`, `Right`, punctuation `-`, `=`, `[`, `]`, `\`, `;`, `'`, `,`, `.`, `/`, `` ` ``; modifiers in the order `Control+Alt+Shift+Super+`.

- [ ] **Step 1: Write failing tests**

`src/shared/hotkeys.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import {
  acceleratorLabel,
  DEFAULT_HOTKEYS,
  HOTKEY_ACTIONS,
  hotkeyToEvent,
  keyEventToAccelerator
} from './hotkeys'

const key = (code: string, mods: Partial<Record<'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey', boolean>> = {}) => ({
  code,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  ...mods
})

describe('defaults', () => {
  it('binds every action to a distinct key', () => {
    const keys = HOTKEY_ACTIONS.map((a) => DEFAULT_HOTKEYS[a])
    expect(new Set(keys).size).toBe(HOTKEY_ACTIONS.length)
    expect(DEFAULT_HOTKEYS.toggle).toBe('F6')
    expect(DEFAULT_HOTKEYS.pin1).toBe('num1')
    expect(DEFAULT_HOTKEYS.back).toBe('numdec')
  })
})

describe('hotkeyToEvent', () => {
  it('maps pin actions to openPin with the number', () => {
    expect(hotkeyToEvent('pin7')).toEqual({ kind: 'openPin', n: 7 })
  })
  it('maps the other actions', () => {
    expect(hotkeyToEvent('toggle')).toEqual({ kind: 'toggle' })
    expect(hotkeyToEvent('cycleType')).toEqual({ kind: 'cycleType' })
    expect(hotkeyToEvent('nextPage')).toEqual({ kind: 'nextPage' })
    expect(hotkeyToEvent('nextLineup')).toEqual({ kind: 'nextLineup' })
    expect(hotkeyToEvent('prevLineup')).toEqual({ kind: 'prevLineup' })
    expect(hotkeyToEvent('back')).toEqual({ kind: 'back' })
  })
})

describe('keyEventToAccelerator', () => {
  it('maps numpad, function, letter and digit keys', () => {
    expect(keyEventToAccelerator(key('Numpad3'))).toBe('num3')
    expect(keyEventToAccelerator(key('NumpadAdd'))).toBe('numadd')
    expect(keyEventToAccelerator(key('NumpadSubtract'))).toBe('numsub')
    expect(keyEventToAccelerator(key('NumpadDecimal'))).toBe('numdec')
    expect(keyEventToAccelerator(key('F10'))).toBe('F10')
    expect(keyEventToAccelerator(key('KeyG'))).toBe('G')
    expect(keyEventToAccelerator(key('Digit4'))).toBe('4')
    expect(keyEventToAccelerator(key('ArrowUp'))).toBe('Up')
    expect(keyEventToAccelerator(key('BracketLeft'))).toBe('[')
  })
  it('prefixes modifiers in a fixed order', () => {
    expect(keyEventToAccelerator(key('KeyL', { shiftKey: true, ctrlKey: true, altKey: true }))).toBe(
      'Control+Alt+Shift+L'
    )
  })
  it('returns null for modifier-only presses, Escape and unknown keys', () => {
    expect(keyEventToAccelerator(key('ShiftLeft'))).toBeNull()
    expect(keyEventToAccelerator(key('Escape'))).toBeNull()
    expect(keyEventToAccelerator(key('IntlRo'))).toBeNull()
  })
})

describe('acceleratorLabel', () => {
  it('makes numpad names readable', () => {
    expect(acceleratorLabel('num1')).toBe('Num 1')
    expect(acceleratorLabel('numadd')).toBe('Num +')
    expect(acceleratorLabel('numsub')).toBe('Num -')
    expect(acceleratorLabel('numdec')).toBe('Num .')
    expect(acceleratorLabel('Control+num2')).toBe('Ctrl+Num 2')
    expect(acceleratorLabel('F6')).toBe('F6')
  })
})
```

`src/shared/urls.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { lineupImageUrl, radarUrl } from './urls'

describe('lineup urls', () => {
  it('builds a radar url with a version', () => {
    expect(radarUrl('de_mirage', 1700000000123.4)).toBe(
      'lineup://library/de_mirage/radar.png?v=1700000000123'
    )
  })
  it('builds an encoded lineup image url', () => {
    const l = { map: 'de_mirage', folder: 'window from-3f9a', imagesVersion: 5 }
    expect(lineupImageUrl(l, 'aim.jpg')).toBe(
      'lineup://library/de_mirage/lineups/window%20from-3f9a/aim.jpg?v=5'
    )
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/shared/hotkeys.test.ts src/shared/urls.test.ts`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement**

`src/shared/hotkeys.ts`:
```ts
import type { OverlayEvent } from './overlay-state'

export type PinAction = 'pin1' | 'pin2' | 'pin3' | 'pin4' | 'pin5' | 'pin6' | 'pin7' | 'pin8' | 'pin9'

export type HotkeyAction =
  | 'toggle'
  | 'cycleType'
  | PinAction
  | 'nextPage'
  | 'nextLineup'
  | 'prevLineup'
  | 'back'

export const HOTKEY_ACTIONS: readonly HotkeyAction[] = [
  'toggle',
  'cycleType',
  'pin1',
  'pin2',
  'pin3',
  'pin4',
  'pin5',
  'pin6',
  'pin7',
  'pin8',
  'pin9',
  'nextPage',
  'nextLineup',
  'prevLineup',
  'back'
]

export type HotkeyBindings = Record<HotkeyAction, string>

export const DEFAULT_HOTKEYS: HotkeyBindings = {
  toggle: 'F6',
  cycleType: 'F7',
  pin1: 'num1',
  pin2: 'num2',
  pin3: 'num3',
  pin4: 'num4',
  pin5: 'num5',
  pin6: 'num6',
  pin7: 'num7',
  pin8: 'num8',
  pin9: 'num9',
  nextPage: 'num0',
  nextLineup: 'numadd',
  prevLineup: 'numsub',
  back: 'numdec'
}

export const HOTKEY_LABELS: Record<HotkeyAction, string> = {
  toggle: 'Show / hide panel',
  cycleType: 'Cycle utility type',
  pin1: 'Open pin 1',
  pin2: 'Open pin 2',
  pin3: 'Open pin 3',
  pin4: 'Open pin 4',
  pin5: 'Open pin 5',
  pin6: 'Open pin 6',
  pin7: 'Open pin 7',
  pin8: 'Open pin 8',
  pin9: 'Open pin 9',
  nextPage: 'Next page of pins',
  nextLineup: 'Next lineup at spot',
  prevLineup: 'Previous lineup at spot',
  back: 'Back to radar'
}

export function hotkeyToEvent(action: HotkeyAction): OverlayEvent {
  if (action.startsWith('pin')) return { kind: 'openPin', n: Number(action.slice(3)) }
  switch (action) {
    case 'toggle':
      return { kind: 'toggle' }
    case 'cycleType':
      return { kind: 'cycleType' }
    case 'nextPage':
      return { kind: 'nextPage' }
    case 'nextLineup':
      return { kind: 'nextLineup' }
    case 'prevLineup':
      return { kind: 'prevLineup' }
    default:
      return { kind: 'back' }
  }
}

const NAMED_CODES: Record<string, string> = {
  NumpadAdd: 'numadd',
  NumpadSubtract: 'numsub',
  NumpadMultiply: 'nummult',
  NumpadDivide: 'numdiv',
  NumpadDecimal: 'numdec',
  Space: 'Space',
  Backspace: 'Backspace',
  Delete: 'Delete',
  Insert: 'Insert',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backquote: '`'
}

export interface KeyLike {
  code: string
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
  metaKey: boolean
}

function keyName(code: string): string | null {
  let m = /^Numpad([0-9])$/.exec(code)
  if (m) return `num${m[1]}`
  m = /^F([1-9]|1[0-9]|2[0-4])$/.exec(code)
  if (m) return code
  m = /^Key([A-Z])$/.exec(code)
  if (m) return m[1]
  m = /^Digit([0-9])$/.exec(code)
  if (m) return m[1]
  return NAMED_CODES[code] ?? null
}

export function keyEventToAccelerator(e: KeyLike): string | null {
  const name = keyName(e.code)
  if (!name) return null
  const mods = [
    e.ctrlKey ? 'Control' : null,
    e.altKey ? 'Alt' : null,
    e.shiftKey ? 'Shift' : null,
    e.metaKey ? 'Super' : null
  ].filter((m): m is string => m !== null)
  return [...mods, name].join('+')
}

const LABEL_PARTS: Record<string, string> = {
  numadd: 'Num +',
  numsub: 'Num -',
  nummult: 'Num *',
  numdiv: 'Num /',
  numdec: 'Num .',
  Control: 'Ctrl',
  Super: 'Win'
}

export function acceleratorLabel(accelerator: string): string {
  return accelerator
    .split('+')
    .map((part) => {
      const num = /^num([0-9])$/.exec(part)
      if (num) return `Num ${num[1]}`
      return LABEL_PARTS[part] ?? part
    })
    .join('+')
}
```

`src/shared/urls.ts`:
```ts
export const LINEUP_SCHEME = 'lineup'
const BASE = `${LINEUP_SCHEME}://library`

export function radarUrl(map: string, version: number): string {
  return `${BASE}/${encodeURIComponent(map)}/radar.png?v=${Math.floor(version)}`
}

export function lineupImageUrl(
  lineup: { map: string; folder: string; imagesVersion: number },
  file: 'position.jpg' | 'aim.jpg'
): string {
  return `${BASE}/${encodeURIComponent(lineup.map)}/lineups/${encodeURIComponent(lineup.folder)}/${file}?v=${Math.floor(lineup.imagesVersion)}`
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/shared/hotkeys.test.ts src/shared/urls.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Add hotkey helpers and lineup URL builders"
```

---

### Task 6: Overlay model builder, settings and status types

**Files:**
- Create: `src/shared/settings.ts`, `src/shared/status.ts`, `src/shared/overlay-model.ts`
- Test: `src/shared/overlay-model.test.ts`

The model is everything the overlay renderer needs; the renderer has no logic beyond layout.

- [ ] **Step 1: Types**

`src/shared/settings.ts`:
```ts
import type { HotkeyBindings } from './hotkeys'
import type { Corner } from './panel-bounds'
import type { Side } from './types'

export type PanelMode = 'overlay' | 'second-monitor'

export interface PanelSettings {
  mode: PanelMode
  /** Electron display id; null means the primary display. */
  displayId: number | null
  corner: Corner
  /** Panel width in px (320-1200). Height is derived. */
  width: number
  /** Panel background opacity (0.3-1). */
  opacity: number
}

export interface Settings {
  schemaVersion: 1
  libraryPath: string
  hotkeys: HotkeyBindings
  panel: PanelSettings
  extraScreenshotDirs: string[]
  gsi: { port: number; token: string }
  /** Set when the user picked the CS2 folder manually. */
  cs2Path: string | null
  /** Map and side used when no game data has arrived. */
  fallback: { map: string | null; side: Side }
}

export const PANEL_WIDTH_RANGE = { min: 320, max: 1200 } as const
export const PANEL_OPACITY_RANGE = { min: 0.3, max: 1 } as const
export const DEFAULT_GSI_PORT = 31982
```

`src/shared/status.ts`:
```ts
import type { HotkeyAction } from './hotkeys'
import type { Side } from './types'

export type GameStatus = 'never' | 'live' | 'stale'

export type GsiConfigStatus = 'no-cs2' | 'not-installed' | 'outdated' | 'installed'

export interface AppStatus {
  game: GameStatus
  map: string | null
  side: Side
  steamPath: string | null
  cs2Path: string | null
  gsiConfig: GsiConfigStatus
  gsiPort: number
  restartCs2Needed: boolean
  hotkeyFailures: HotkeyAction[]
  panelVisible: boolean
}
```

- [ ] **Step 2: Write failing tests**

`src/shared/overlay-model.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { DEFAULT_HOTKEYS } from './hotkeys'
import { buildOverlayModel, type OverlayDisplayPrefs } from './overlay-model'
import { initialOverlayState, type OverlayState } from './overlay-state'
import { mirage, snapshotOf } from './test-fixtures'

const prefs: OverlayDisplayPrefs = { opacity: 0.9, hotkeys: DEFAULT_HOTKEYS }
const snap = snapshotOf(mirage())

function onMirage(overrides: Partial<OverlayState> = {}): OverlayState {
  return { ...initialOverlayState({ visible: true, map: 'de_mirage', side: 'T' }), ...overrides }
}

describe('buildOverlayModel', () => {
  it('asks to wait for CS2 when no map is known', () => {
    const state = initialOverlayState({ visible: true, map: null, side: 'T' })
    const m = buildOverlayModel(state, snap, 'never', prefs)
    expect(m.mapName).toBeNull()
    expect(m.badge).toBe('no-game-data')
    expect(m.body).toEqual({
      kind: 'message',
      text: 'Waiting for CS2. You can also pick a map in the editor.'
    })
  })

  it('reports a missing radar', () => {
    const noRadar = snapshotOf(mirage({ radarVersion: null }))
    const m = buildOverlayModel(onMirage(), noRadar, 'live', prefs)
    expect(m.body).toEqual({ kind: 'message', text: 'No radar for Mirage. Add one in the editor.' })
  })

  it('reports a map that is not in the library as missing a radar', () => {
    const m = buildOverlayModel(onMirage({ map: 'de_nuke' }), snap, 'live', prefs)
    expect(m.body).toEqual({ kind: 'message', text: 'No radar for Nuke. Add one in the editor.' })
  })

  it('reports no lineups for the side and type', () => {
    const m = buildOverlayModel(onMirage({ type: 'he' }), snap, 'live', prefs)
    expect(m.body).toEqual({ kind: 'message', text: 'No lineups for Mirage - T - HE' })
  })

  it('builds the radar view with numbered pins', () => {
    const m = buildOverlayModel(onMirage(), snap, 'live', prefs)
    expect(m.badge).toBe('none')
    expect(m.mapName).toBe('Mirage')
    expect(m.body).toEqual({
      kind: 'radar',
      radarUrl: 'lineup://library/de_mirage/radar.png?v=1',
      pins: [
        { n: 1, name: 'Jungle', x: 0.2, y: 0.1 },
        { n: 2, name: 'Window', x: 0.5, y: 0.45 }
      ],
      page: 0,
      pageCount: 1
    })
  })

  it('clamps a page that no longer exists', () => {
    const m = buildOverlayModel(onMirage({ page: 3 }), snap, 'live', prefs)
    expect(m.body).toMatchObject({ kind: 'radar', page: 0 })
  })

  it('builds the lineup view', () => {
    const m = buildOverlayModel(onMirage({ view: 'lineup', spotId: 'window', lineupIndex: 1 }), snap, 'stale', prefs)
    expect(m.badge).toBe('stale')
    expect(m.body).toEqual({
      kind: 'lineup',
      index: 1,
      total: 2,
      lineup: {
        title: 'Window from top mid',
        spotName: 'Window',
        movement: 'stand',
        jump: false,
        click: 'left',
        note: '',
        positionUrl: 'lineup://library/de_mirage/lineups/w2/position.jpg?v=1',
        aimUrl: 'lineup://library/de_mirage/lineups/w2/aim.jpg?v=1'
      }
    })
  })

  it('falls back to the radar when the spot has no lineups anymore', () => {
    const m = buildOverlayModel(onMirage({ view: 'lineup', spotId: 'gone' }), snap, 'live', prefs)
    expect(m.body.kind).toBe('radar')
  })

  it('includes opacity and readable key hints', () => {
    const m = buildOverlayModel(onMirage(), snap, 'live', prefs)
    expect(m.opacity).toBe(0.9)
    expect(m.hints).toEqual({
      toggle: 'F6',
      cycleType: 'F7',
      pins: 'Num 1-Num 9',
      nextPage: 'Num 0',
      nextLineup: 'Num +',
      prevLineup: 'Num -',
      back: 'Num .'
    })
  })
})
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/shared/overlay-model.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 4: Implement**

`src/shared/overlay-model.ts`:
```ts
import { acceleratorLabel, type HotkeyBindings } from './hotkeys'
import { mapDisplayName } from './maps'
import type { OverlayState } from './overlay-state'
import { lineupsFor, pageCount, pinSpots, pinsOnPage } from './pins'
import type { GameStatus } from './status'
import { UTILITY_LABELS, type Click, type LibrarySnapshot, type Movement, type Side, type UtilityType } from './types'
import { lineupImageUrl, radarUrl } from './urls'

export interface PinView {
  n: number
  name: string
  x: number
  y: number
}

export interface LineupView {
  title: string
  spotName: string
  movement: Movement
  jump: boolean
  click: Click
  note: string
  positionUrl: string
  aimUrl: string
}

export type OverlayBody =
  | { kind: 'message'; text: string }
  | { kind: 'radar'; radarUrl: string; pins: PinView[]; page: number; pageCount: number }
  | { kind: 'lineup'; lineup: LineupView; index: number; total: number }

export interface KeyHints {
  toggle: string
  cycleType: string
  pins: string
  nextPage: string
  nextLineup: string
  prevLineup: string
  back: string
}

export interface OverlayModel {
  visible: boolean
  mapName: string | null
  side: Side
  type: UtilityType
  badge: 'none' | 'no-game-data' | 'stale'
  opacity: number
  hints: KeyHints
  body: OverlayBody
}

export interface OverlayDisplayPrefs {
  opacity: number
  hotkeys: HotkeyBindings
}

function keyHints(h: HotkeyBindings): KeyHints {
  return {
    toggle: acceleratorLabel(h.toggle),
    cycleType: acceleratorLabel(h.cycleType),
    pins: `${acceleratorLabel(h.pin1)}-${acceleratorLabel(h.pin9)}`,
    nextPage: acceleratorLabel(h.nextPage),
    nextLineup: acceleratorLabel(h.nextLineup),
    prevLineup: acceleratorLabel(h.prevLineup),
    back: acceleratorLabel(h.back)
  }
}

function buildBody(state: OverlayState, snapshot: LibrarySnapshot): OverlayBody {
  if (!state.map) {
    return { kind: 'message', text: 'Waiting for CS2. You can also pick a map in the editor.' }
  }
  const name = mapDisplayName(state.map)
  const map = snapshot.maps[state.map]
  if (!map || map.radarVersion === null) {
    return { kind: 'message', text: `No radar for ${name}. Add one in the editor.` }
  }

  if (state.view === 'lineup' && state.spotId) {
    const list = lineupsFor(map, state.side, state.type, state.spotId)
    if (list.length > 0) {
      const index = state.lineupIndex % list.length
      const l = list[index]
      return {
        kind: 'lineup',
        index,
        total: list.length,
        lineup: {
          title: l.title,
          spotName: map.spots.find((s) => s.id === l.spotId)?.name ?? l.spotId,
          movement: l.movement,
          jump: l.jump,
          click: l.click,
          note: l.note,
          positionUrl: lineupImageUrl(l, 'position.jpg'),
          aimUrl: lineupImageUrl(l, 'aim.jpg')
        }
      }
    }
  }

  const all = pinSpots(map, state.side, state.type)
  if (all.length === 0) {
    return {
      kind: 'message',
      text: `No lineups for ${name} - ${state.side} - ${UTILITY_LABELS[state.type]}`
    }
  }
  const pages = pageCount(all.length)
  const page = Math.min(state.page, pages - 1)
  return {
    kind: 'radar',
    radarUrl: radarUrl(state.map, map.radarVersion),
    pins: pinsOnPage(all, page).map((s, i) => ({ n: i + 1, name: s.name, x: s.x, y: s.y })),
    page,
    pageCount: pages
  }
}

export function buildOverlayModel(
  state: OverlayState,
  snapshot: LibrarySnapshot,
  status: GameStatus,
  prefs: OverlayDisplayPrefs
): OverlayModel {
  return {
    visible: state.visible,
    mapName: state.map ? mapDisplayName(state.map) : null,
    side: state.side,
    type: state.type,
    badge: status === 'never' ? 'no-game-data' : status === 'stale' ? 'stale' : 'none',
    opacity: prefs.opacity,
    hints: keyHints(prefs.hotkeys),
    body: buildBody(state, snapshot)
  }
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/shared/overlay-model.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "Add overlay model builder and settings/status types"
```

---

### Task 7: GSI parsing, tracker and config file

**Files:**
- Create: `src/main/fs-utils.ts`, `src/main/gsi/parse.ts`, `src/main/gsi/tracker.ts`, `src/main/gsi/config-file.ts`
- Test: `src/main/fs-utils.test.ts`, `src/main/gsi/parse.test.ts`, `src/main/gsi/tracker.test.ts`, `src/main/gsi/config-file.test.ts`

- [ ] **Step 1: Write failing tests**

`src/main/fs-utils.test.ts`:
```ts
import { mkdtemp, readdir, readFile, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { mtimeOrNull, writeFileAtomic } from './fs-utils'

describe('writeFileAtomic', () => {
  it('writes new files and replaces existing ones without leaving temp files', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cs2l-'))
    const file = join(dir, 'a.json')
    await writeFileAtomic(file, 'one')
    await writeFileAtomic(file, 'two')
    expect(await readFile(file, 'utf8')).toBe('two')
    expect(await readdir(dir)).toEqual(['a.json'])
  })
})

describe('mtimeOrNull', () => {
  it('returns null for missing files and a number otherwise', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cs2l-'))
    expect(await mtimeOrNull(join(dir, 'nope'))).toBeNull()
    await writeFile(join(dir, 'x'), 'x')
    expect(typeof (await mtimeOrNull(join(dir, 'x')))).toBe('number')
  })
})
```

`src/main/gsi/parse.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { parseGsiPayload } from './parse'

const TOKEN = 'abc123'
const ME = '76561198000000001'

function payload(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    provider: { name: 'Counter-Strike 2', appid: 730, steamid: ME },
    map: { name: 'de_mirage', phase: 'live' },
    player: { steamid: ME, team: 'T' },
    auth: { token: TOKEN },
    ...extra
  }
}

describe('parseGsiPayload', () => {
  it('reads map and own side', () => {
    expect(parseGsiPayload(payload(), TOKEN)).toEqual({ map: 'de_mirage', side: 'T' })
  })

  it('rejects a wrong or missing token', () => {
    expect(parseGsiPayload(payload({ auth: { token: 'nope' } }), TOKEN)).toBeNull()
    expect(parseGsiPayload(payload({ auth: undefined }), TOKEN)).toBeNull()
  })

  it('rejects non-objects', () => {
    expect(parseGsiPayload(null, TOKEN)).toBeNull()
    expect(parseGsiPayload('x', TOKEN)).toBeNull()
  })

  it('ignores the side of a spectated player', () => {
    const p = payload({ player: { steamid: '76561198000000999', team: 'CT' } })
    expect(parseGsiPayload(p, TOKEN)).toEqual({ map: 'de_mirage', side: null })
  })

  it('returns null map in the main menu', () => {
    const p = payload({ map: undefined, player: { steamid: ME } })
    expect(parseGsiPayload(p, TOKEN)).toEqual({ map: null, side: null })
  })

  it('ignores map names that are not plain ids', () => {
    const p = payload({ map: { name: 'workshop/123/de_x' } })
    expect(parseGsiPayload(p, TOKEN)).toEqual({ map: null, side: 'T' })
  })
})
```

`src/main/gsi/tracker.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { GameTracker, STALE_AFTER_MS } from './tracker'

describe('GameTracker', () => {
  it('starts with no data', () => {
    const t = new GameTracker()
    expect(t.status(0)).toBe('never')
    expect(t.map).toBeNull()
    expect(t.side).toBeNull()
  })

  it('reports changes and keeps previous values for nulls', () => {
    const t = new GameTracker()
    expect(t.update({ map: 'de_mirage', side: 'T' }, 1000)).toBe(true)
    expect(t.update({ map: null, side: null }, 2000)).toBe(false)
    expect(t.map).toBe('de_mirage')
    expect(t.side).toBe('T')
    expect(t.update({ map: 'de_mirage', side: 'CT' }, 3000)).toBe(true)
  })

  it('goes stale after two minutes without payloads', () => {
    const t = new GameTracker()
    t.update({ map: 'de_mirage', side: 'T' }, 1000)
    expect(t.status(1000 + STALE_AFTER_MS)).toBe('live')
    expect(t.status(1001 + STALE_AFTER_MS)).toBe('stale')
  })
})
```

`src/main/gsi/config-file.test.ts`:
```ts
import { mkdir, mkdtemp, readFile, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { gsiConfigPath, gsiConfigStatus, gsiConfigText, installGsiConfig } from './config-file'

async function fakeCs2(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'cs2-'))
  await mkdir(join(root, 'game', 'csgo', 'cfg'), { recursive: true })
  return root
}

describe('gsiConfigText', () => {
  it('points at the local server and requests map and player data', () => {
    const text = gsiConfigText(31982, 'tok')
    expect(text).toContain('"uri"       "http://127.0.0.1:31982/gsi"')
    expect(text).toContain('"token" "tok"')
    expect(text).toContain('"heartbeat" "10.0"')
    expect(text).toContain('"player_id" "1"')
    expect(text).toContain('\r\n')
  })
})

describe('gsi config status and install', () => {
  it('reports no-cs2 without a path', async () => {
    expect(await gsiConfigStatus(null, 1, 't')).toBe('no-cs2')
  })

  it('goes from not-installed to installed to outdated', async () => {
    const cs2 = await fakeCs2()
    expect(await gsiConfigStatus(cs2, 31982, 'tok')).toBe('not-installed')
    await installGsiConfig(cs2, 31982, 'tok')
    expect(await readFile(gsiConfigPath(cs2), 'utf8')).toBe(gsiConfigText(31982, 'tok'))
    expect(await gsiConfigStatus(cs2, 31982, 'tok')).toBe('installed')
    expect(await gsiConfigStatus(cs2, 40000, 'tok')).toBe('outdated')
  })

  it('refuses to install when the cfg folder is missing', async () => {
    const root = await mkdtemp(join(tmpdir(), 'cs2-'))
    await expect(installGsiConfig(root, 1, 't')).rejects.toThrow('CS2 cfg folder not found')
  })

  it('treats an edited file as outdated', async () => {
    const cs2 = await fakeCs2()
    await writeFile(gsiConfigPath(cs2), 'garbage')
    expect(await gsiConfigStatus(cs2, 31982, 'tok')).toBe('outdated')
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/main/fs-utils.test.ts src/main/gsi`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement**

`src/main/fs-utils.ts`:
```ts
import { randomBytes } from 'crypto'
import { rename, rm, stat, writeFile } from 'fs/promises'

export async function writeFileAtomic(file: string, data: string | Buffer): Promise<void> {
  const tmp = `${file}.${randomBytes(4).toString('hex')}.tmp`
  await writeFile(tmp, data)
  try {
    await rename(tmp, file)
  } catch (err) {
    await rm(tmp, { force: true })
    throw err
  }
}

export async function mtimeOrNull(file: string): Promise<number | null> {
  try {
    return (await stat(file)).mtimeMs
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw err
  }
}

export function isErrno(err: unknown, code: string): boolean {
  return (err as NodeJS.ErrnoException | undefined)?.code === code
}
```

`src/main/gsi/parse.ts`:
```ts
import { isObject } from '@shared/guards'
import { isValidMapId } from '@shared/maps'
import type { Side } from '@shared/types'

export interface GsiUpdate {
  map: string | null
  side: Side | null
}

export function parseGsiPayload(body: unknown, token: string): GsiUpdate | null {
  if (!isObject(body)) return null
  const auth = body.auth
  if (!isObject(auth) || auth.token !== token) return null

  const mapBlock = body.map
  const map =
    isObject(mapBlock) && typeof mapBlock.name === 'string' && isValidMapId(mapBlock.name)
      ? mapBlock.name
      : null

  let side: Side | null = null
  const provider = body.provider
  const player = body.player
  if (
    isObject(provider) &&
    isObject(player) &&
    typeof provider.steamid === 'string' &&
    player.steamid === provider.steamid &&
    (player.team === 'T' || player.team === 'CT')
  ) {
    side = player.team
  }

  return { map, side }
}
```

`src/main/gsi/tracker.ts`:
```ts
import type { GameStatus } from '@shared/status'
import type { Side } from '@shared/types'
import type { GsiUpdate } from './parse'

export const STALE_AFTER_MS = 120_000

export class GameTracker {
  map: string | null = null
  side: Side | null = null
  private lastAt: number | null = null

  /** Records a payload. Returns true when the map or side changed. */
  update(update: GsiUpdate, now: number): boolean {
    this.lastAt = now
    const map = update.map ?? this.map
    const side = update.side ?? this.side
    const changed = map !== this.map || side !== this.side
    this.map = map
    this.side = side
    return changed
  }

  status(now: number): GameStatus {
    if (this.lastAt === null) return 'never'
    return now - this.lastAt > STALE_AFTER_MS ? 'stale' : 'live'
  }
}
```

`src/main/gsi/config-file.ts`:
```ts
import { existsSync } from 'fs'
import { readFile } from 'fs/promises'
import { dirname, join } from 'path'
import type { GsiConfigStatus } from '@shared/status'
import { isErrno, writeFileAtomic } from '../fs-utils'

export const GSI_CONFIG_FILENAME = 'gamestate_integration_cs2lineups.cfg'

export function gsiConfigText(port: number, token: string): string {
  return [
    '"CS2 Lineups"',
    '{',
    `  "uri"       "http://127.0.0.1:${port}/gsi"`,
    '  "timeout"   "5.0"',
    '  "buffer"    "0.1"',
    '  "throttle"  "0.5"',
    '  "heartbeat" "10.0"',
    '  "auth"',
    '  {',
    `    "token" "${token}"`,
    '  }',
    '  "data"',
    '  {',
    '    "provider"  "1"',
    '    "map"       "1"',
    '    "player_id" "1"',
    '  }',
    '}',
    ''
  ].join('\r\n')
}

export function gsiConfigPath(cs2Path: string): string {
  return join(cs2Path, 'game', 'csgo', 'cfg', GSI_CONFIG_FILENAME)
}

export async function gsiConfigStatus(
  cs2Path: string | null,
  port: number,
  token: string
): Promise<GsiConfigStatus> {
  if (!cs2Path) return 'no-cs2'
  try {
    const text = await readFile(gsiConfigPath(cs2Path), 'utf8')
    return text === gsiConfigText(port, token) ? 'installed' : 'outdated'
  } catch (err) {
    if (isErrno(err, 'ENOENT')) return 'not-installed'
    throw err
  }
}

export async function installGsiConfig(cs2Path: string, port: number, token: string): Promise<void> {
  const file = gsiConfigPath(cs2Path)
  if (!existsSync(dirname(file))) throw new Error(`CS2 cfg folder not found: ${dirname(file)}`)
  await writeFileAtomic(file, gsiConfigText(port, token))
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/main/fs-utils.test.ts src/main/gsi`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Add GSI payload parsing, game tracker and config file"
```

---

### Task 8: GSI HTTP server

**Files:**
- Create: `src/main/gsi/server.ts`
- Test: `src/main/gsi/server.test.ts`

- [ ] **Step 1: Write failing test**

`src/main/gsi/server.test.ts`:
```ts
import { createServer, type Server } from 'http'
import type { AddressInfo } from 'net'
import { afterEach, describe, expect, it } from 'vitest'
import type { GsiUpdate } from './parse'
import { startGsiServer, type GsiServer } from './server'

const TOKEN = 'tok'
const ME = '1'
const servers: GsiServer[] = []
const blockers: Server[] = []

afterEach(async () => {
  await Promise.all(servers.splice(0).map((s) => s.close()))
  await Promise.all(blockers.splice(0).map((b) => new Promise((r) => b.close(() => r(null)))))
})

async function start(port = 0, fallbackToRandomPort = false) {
  const updates: GsiUpdate[] = []
  const server = await startGsiServer({ port, token: TOKEN, fallbackToRandomPort, onUpdate: (u) => updates.push(u) })
  servers.push(server)
  return { server, updates }
}

function post(port: number, body: string, path = '/gsi') {
  return fetch(`http://127.0.0.1:${port}${path}`, { method: 'POST', body, headers: { 'content-type': 'application/json' } })
}

const valid = JSON.stringify({
  provider: { steamid: ME },
  map: { name: 'de_mirage' },
  player: { steamid: ME, team: 'CT' },
  auth: { token: TOKEN }
})

describe('startGsiServer', () => {
  it('accepts a valid payload', async () => {
    const { server, updates } = await start()
    const res = await post(server.port, valid)
    expect(res.status).toBe(200)
    expect(updates).toEqual([{ map: 'de_mirage', side: 'CT' }])
  })

  it('rejects a bad token, bad JSON and other routes', async () => {
    const { server, updates } = await start()
    expect((await post(server.port, JSON.stringify({ auth: { token: 'x' } }))).status).toBe(401)
    expect((await post(server.port, '{not json')).status).toBe(400)
    expect((await post(server.port, valid, '/other')).status).toBe(404)
    expect((await fetch(`http://127.0.0.1:${server.port}/gsi`)).status).toBe(404)
    expect(updates).toEqual([])
  })

  it('falls back to a free port when the port is taken', async () => {
    const blocker = createServer()
    blockers.push(blocker)
    await new Promise<void>((r) => blocker.listen(0, '127.0.0.1', () => r()))
    const taken = (blocker.address() as AddressInfo).port
    await expect(startGsiServer({ port: taken, token: TOKEN, onUpdate: () => {} })).rejects.toThrow()
    const { server } = await start(taken, true)
    expect(server.port).not.toBe(taken)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/main/gsi/server.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement**

`src/main/gsi/server.ts`:
```ts
import { createServer, type Server } from 'http'
import type { AddressInfo } from 'net'
import { parseGsiPayload, type GsiUpdate } from './parse'

const MAX_BODY_BYTES = 1_000_000

export interface GsiServer {
  port: number
  close(): Promise<void>
}

export interface GsiServerOptions {
  port: number
  token: string
  onUpdate: (update: GsiUpdate) => void
  /** When the port is in use, listen on a random free port instead of failing. */
  fallbackToRandomPort?: boolean
}

function listen(server: Server, port: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const onError = (err: Error): void => {
      server.off('listening', onListening)
      reject(err)
    }
    const onListening = (): void => {
      server.off('error', onError)
      resolve((server.address() as AddressInfo).port)
    }
    server.once('error', onError)
    server.once('listening', onListening)
    server.listen(port, '127.0.0.1')
  })
}

export async function startGsiServer(opts: GsiServerOptions): Promise<GsiServer> {
  const server = createServer((req, res) => {
    if (req.method !== 'POST' || req.url !== '/gsi') {
      res.writeHead(404).end()
      return
    }
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        res.writeHead(413).end()
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      let body: unknown
      try {
        body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      } catch {
        res.writeHead(400).end()
        return
      }
      const update = parseGsiPayload(body, opts.token)
      if (!update) {
        console.warn('[gsi] ignored payload with a bad or missing token')
        res.writeHead(401).end()
        return
      }
      res.writeHead(200).end()
      opts.onUpdate(update)
    })
  })

  let port: number
  try {
    port = await listen(server, opts.port)
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'EADDRINUSE' || !opts.fallbackToRandomPort) throw err
    port = await listen(server, 0)
  }

  return {
    port,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve())
        server.closeAllConnections()
      })
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/main/gsi/server.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Add local GSI HTTP server"
```

---

### Task 9: Hotkey manager

**Files:**
- Create: `src/main/hotkeys.ts`
- Test: `src/main/hotkeys.test.ts`

Behavior: `apply(bindings, visible)` registers only what is needed (the toggle key always; navigation keys only while the panel is visible), unregisters keys no longer needed, and records failures for keys it attempted. `check(bindings)` tests every key not currently registered by registering and immediately unregistering it, to surface conflicts while the panel is hidden. A key bound to two actions fails for the later action.

- [ ] **Step 1: Write failing test**

`src/main/hotkeys.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { DEFAULT_HOTKEYS, type HotkeyAction } from '@shared/hotkeys'
import { HotkeyManager, type ShortcutRegistrar } from './hotkeys'

class FakeRegistrar implements ShortcutRegistrar {
  active = new Map<string, () => void>()
  ownedByOthers = new Set<string>()
  register(accelerator: string, cb: () => void): boolean {
    if (this.ownedByOthers.has(accelerator) || this.active.has(accelerator)) return false
    this.active.set(accelerator, cb)
    return true
  }
  unregister(accelerator: string): void {
    this.active.delete(accelerator)
  }
  press(accelerator: string): void {
    this.active.get(accelerator)?.()
  }
}

function setup() {
  const reg = new FakeRegistrar()
  const fired: HotkeyAction[] = []
  const mgr = new HotkeyManager(reg, (a) => fired.push(a))
  return { reg, fired, mgr }
}

describe('HotkeyManager', () => {
  it('registers only the toggle key while hidden', () => {
    const { reg, mgr } = setup()
    mgr.apply(DEFAULT_HOTKEYS, false)
    expect([...reg.active.keys()]).toEqual(['F6'])
  })

  it('registers all keys while visible and fires actions', () => {
    const { reg, fired, mgr } = setup()
    mgr.apply(DEFAULT_HOTKEYS, true)
    expect(reg.active.size).toBe(15)
    reg.press('num3')
    reg.press('F7')
    expect(fired).toEqual(['pin3', 'cycleType'])
  })

  it('releases navigation keys when hidden again', () => {
    const { reg, mgr } = setup()
    mgr.apply(DEFAULT_HOTKEYS, true)
    mgr.apply(DEFAULT_HOTKEYS, false)
    expect([...reg.active.keys()]).toEqual(['F6'])
  })

  it('records keys owned by another app', () => {
    const { reg, mgr } = setup()
    reg.ownedByOthers.add('num5')
    mgr.apply(DEFAULT_HOTKEYS, true)
    expect(mgr.failures()).toEqual(['pin5'])
    expect(reg.active.has('num5')).toBe(false)
  })

  it('fails the later action when two actions share a key', () => {
    const { mgr } = setup()
    mgr.apply({ ...DEFAULT_HOTKEYS, back: 'num1' }, true)
    expect(mgr.failures()).toEqual(['back'])
  })

  it('re-registers when a binding changes', () => {
    const { reg, fired, mgr } = setup()
    mgr.apply(DEFAULT_HOTKEYS, false)
    mgr.apply({ ...DEFAULT_HOTKEYS, toggle: 'F8' }, false)
    expect([...reg.active.keys()]).toEqual(['F8'])
    reg.press('F8')
    expect(fired).toEqual(['toggle'])
  })

  it('check() finds conflicts for keys that are not registered and leaves them unregistered', () => {
    const { reg, mgr } = setup()
    reg.ownedByOthers.add('num0')
    mgr.apply(DEFAULT_HOTKEYS, false)
    mgr.check(DEFAULT_HOTKEYS)
    expect(mgr.failures()).toEqual(['nextPage'])
    expect([...reg.active.keys()]).toEqual(['F6'])
  })

  it('clears a failure once the key registers', () => {
    const { reg, mgr } = setup()
    reg.ownedByOthers.add('num5')
    mgr.apply(DEFAULT_HOTKEYS, true)
    reg.ownedByOthers.clear()
    mgr.apply(DEFAULT_HOTKEYS, true)
    expect(mgr.failures()).toEqual([])
  })

  it('dispose() unregisters everything', () => {
    const { reg, mgr } = setup()
    mgr.apply(DEFAULT_HOTKEYS, true)
    mgr.dispose()
    expect(reg.active.size).toBe(0)
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/main/hotkeys.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement**

`src/main/hotkeys.ts`:
```ts
import { HOTKEY_ACTIONS, type HotkeyAction, type HotkeyBindings } from '@shared/hotkeys'

export interface ShortcutRegistrar {
  /** Returns false when the key could not be registered. */
  register(accelerator: string, cb: () => void): boolean
  unregister(accelerator: string): void
}

export class HotkeyManager {
  /** accelerator -> action, for keys currently registered by us */
  private registered = new Map<string, HotkeyAction>()
  private failed = new Set<HotkeyAction>()

  constructor(
    private readonly registrar: ShortcutRegistrar,
    private readonly onAction: (action: HotkeyAction) => void
  ) {}

  apply(bindings: HotkeyBindings, panelVisible: boolean): void {
    const wanted = new Map<string, HotkeyAction>()
    for (const action of HOTKEY_ACTIONS) {
      if (action !== 'toggle' && !panelVisible) continue
      const accelerator = bindings[action]
      if (!accelerator || wanted.has(accelerator)) {
        this.failed.add(action)
        continue
      }
      wanted.set(accelerator, action)
    }

    for (const [accelerator, action] of this.registered) {
      if (wanted.get(accelerator) !== action) {
        this.registrar.unregister(accelerator)
        this.registered.delete(accelerator)
      }
    }

    for (const [accelerator, action] of wanted) {
      if (this.registered.get(accelerator) === action) {
        this.failed.delete(action)
        continue
      }
      if (this.registrar.register(accelerator, () => this.onAction(action))) {
        this.registered.set(accelerator, action)
        this.failed.delete(action)
      } else {
        this.failed.add(action)
      }
    }
  }

  check(bindings: HotkeyBindings): void {
    const seen = new Set<string>()
    for (const action of HOTKEY_ACTIONS) {
      const accelerator = bindings[action]
      if (!accelerator || seen.has(accelerator)) {
        this.failed.add(action)
        continue
      }
      seen.add(accelerator)
      if (this.registered.get(accelerator) === action) continue
      if (this.registrar.register(accelerator, () => {})) {
        this.registrar.unregister(accelerator)
        this.failed.delete(action)
      } else {
        this.failed.add(action)
      }
    }
  }

  failures(): HotkeyAction[] {
    return HOTKEY_ACTIONS.filter((a) => this.failed.has(a))
  }

  dispose(): void {
    for (const accelerator of this.registered.keys()) this.registrar.unregister(accelerator)
    this.registered.clear()
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/main/hotkeys.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Add hotkey manager"
```

---

### Task 10: Library on disk

**Files:**
- Create: `src/main/library/validate.ts`, `src/main/library/library.ts`
- Test: `src/main/library/validate.test.ts`, `src/main/library/library.test.ts`

Layout (spec): `<root>/<map>/radar.png`, `<root>/<map>/spots.json`, `<root>/<map>/lineups/<folder>/{lineup.json,position.jpg,aim.jpg}`. Invalid `spots.json` → spots treated as empty plus a problem. A lineup is skipped (with a problem) when `lineup.json` is missing or invalid, an image is missing, or its spot does not exist. Directories whose names are not valid map ids are ignored.

- [ ] **Step 1: Write failing tests**

`src/main/library/validate.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { parseLineup, parseSpots } from './validate'

const good = {
  schemaVersion: 1,
  id: 'abc',
  title: 'Window from T spawn',
  side: 'T',
  type: 'smoke',
  spotId: 'window',
  movement: 'stand',
  jump: true,
  click: 'left',
  note: ''
}

describe('parseLineup', () => {
  it('accepts a valid lineup and drops unknown fields', () => {
    const r = parseLineup({ ...good, extra: 1 })
    expect(r).toEqual({ ok: true, value: good })
  })

  it.each([
    ['schemaVersion', 2, 'unsupported schemaVersion'],
    ['title', '  ', 'title must be a non-empty string'],
    ['side', 'X', 'side must be one of T, CT'],
    ['type', 'decoy', 'type must be one of smoke, flash, molly, he'],
    ['movement', 'fly', 'movement must be one of stand, walk, run, crouch'],
    ['click', 'middle', 'click must be one of left, right, both'],
    ['jump', 'yes', 'jump must be true or false'],
    ['note', 3, 'note must be a string'],
    ['spotId', '', 'spotId must be a non-empty string'],
    ['id', 5, 'id must be a non-empty string']
  ])('rejects a bad %s', (field, value, message) => {
    expect(parseLineup({ ...good, [field]: value })).toEqual({ ok: false, error: message })
  })

  it('rejects non-objects', () => {
    expect(parseLineup([])).toEqual({ ok: false, error: 'not a JSON object' })
  })
})

describe('parseSpots', () => {
  it('accepts a valid spots file', () => {
    const spots = [{ id: 'window', name: 'Window', x: 0.5, y: 0.25 }]
    expect(parseSpots({ schemaVersion: 1, spots })).toEqual({ ok: true, value: spots })
  })

  it('rejects out-of-range coordinates, duplicates and bad shapes', () => {
    expect(parseSpots({ schemaVersion: 1, spots: [{ id: 'a', name: 'A', x: 1.5, y: 0 }] })).toEqual({
      ok: false,
      error: 'spot 1: x must be a number from 0 to 1'
    })
    const dup = { id: 'a', name: 'A', x: 0, y: 0 }
    expect(parseSpots({ schemaVersion: 1, spots: [dup, dup] })).toEqual({
      ok: false,
      error: 'duplicate spot id "a"'
    })
    expect(parseSpots({ schemaVersion: 1, spots: 'x' })).toEqual({ ok: false, error: 'spots must be a list' })
  })
})
```

`src/main/library/library.test.ts`:
```ts
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  addSpot,
  deleteLineup,
  loadLibrary,
  saveLineup,
  saveRadar,
  saveSpots,
  type LineupInput
} from './library'

let root: string
const IMG = Buffer.from('fake-jpeg')

const input: LineupInput = {
  title: 'Window from T spawn',
  side: 'T',
  type: 'smoke',
  spotId: 'window',
  movement: 'stand',
  jump: true,
  click: 'left',
  note: 'Aim at the antenna'
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'cs2lib-'))
})

async function mirageWithWindow(): Promise<void> {
  await saveRadar(root, 'de_mirage', Buffer.from('png'))
  await saveSpots(root, 'de_mirage', [{ id: 'window', name: 'Window', x: 0.5, y: 0.4 }])
}

describe('loadLibrary', () => {
  it('returns an empty snapshot for a missing root', async () => {
    expect(await loadLibrary(join(root, 'missing'))).toEqual({ maps: {}, problems: [] })
  })

  it('ignores files and folders that are not map ids', async () => {
    await mkdir(join(root, 'My Stuff'))
    await writeFile(join(root, 'readme.txt'), 'x')
    expect(await loadLibrary(root)).toEqual({ maps: {}, problems: [] })
  })

  it('loads a map with radar, spots and lineups', async () => {
    await mirageWithWindow()
    const saved = await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    const snap = await loadLibrary(root)
    const map = snap.maps.de_mirage
    expect(map.radarVersion).toEqual(expect.any(Number))
    expect(map.spots).toEqual([{ id: 'window', name: 'Window', x: 0.5, y: 0.4 }])
    expect(map.lineups).toHaveLength(1)
    expect(map.lineups[0]).toMatchObject({ ...input, id: saved.id, map: 'de_mirage', folder: saved.folder })
    expect(snap.problems).toEqual([])
  })

  it('reports an invalid spots.json and treats spots as empty', async () => {
    await mkdir(join(root, 'de_nuke'))
    await writeFile(join(root, 'de_nuke', 'spots.json'), '{bad')
    const snap = await loadLibrary(root)
    expect(snap.maps.de_nuke.spots).toEqual([])
    expect(snap.problems).toEqual([{ path: 'de_nuke/spots.json', message: 'invalid JSON' }])
  })

  it('skips lineups with missing images, bad JSON or unknown spots', async () => {
    await mirageWithWindow()
    const a = await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    await rm(join(root, 'de_mirage', 'lineups', a.folder, 'aim.jpg'))
    await mkdir(join(root, 'de_mirage', 'lineups', 'broken'), { recursive: true })
    await writeFile(join(root, 'de_mirage', 'lineups', 'broken', 'lineup.json'), '{"schemaVersion":1}')
    const c = await saveLineup(root, 'de_mirage', { ...input, title: 'Other' }, { position: IMG, aim: IMG })
    const cFile = join(root, 'de_mirage', 'lineups', c.folder, 'lineup.json')
    const cJson = JSON.parse(await readFile(cFile, 'utf8'))
    await writeFile(cFile, JSON.stringify({ ...cJson, spotId: 'gone' }))

    const snap = await loadLibrary(root)
    expect(snap.maps.de_mirage.lineups).toEqual([])
    expect(snap.problems).toEqual(
      expect.arrayContaining([
        { path: `de_mirage/lineups/${a.folder}`, message: 'missing aim.jpg' },
        { path: 'de_mirage/lineups/broken/lineup.json', message: 'id must be a non-empty string' },
        { path: `de_mirage/lineups/${c.folder}`, message: 'landing spot "gone" not found' }
      ])
    )
  })
})

describe('saveLineup', () => {
  it('creates a folder named after the title and id', async () => {
    await mirageWithWindow()
    const saved = await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    expect(saved.folder).toBe(`window-from-t-spawn-${saved.id.slice(0, 4)}`)
    const files = await readdir(join(root, 'de_mirage', 'lineups', saved.folder))
    expect(files.sort()).toEqual(['aim.jpg', 'lineup.json', 'position.jpg'])
    const json = JSON.parse(await readFile(join(root, 'de_mirage', 'lineups', saved.folder, 'lineup.json'), 'utf8'))
    expect(json).toEqual({ schemaVersion: 1, id: saved.id, ...input })
  })

  it('requires both images for a new lineup', async () => {
    await mirageWithWindow()
    await expect(saveLineup(root, 'de_mirage', input, { position: IMG })).rejects.toThrow(
      'A new lineup needs both a position and an aim screenshot'
    )
  })

  it('rejects an unknown spot, a bad map id and invalid fields', async () => {
    await mirageWithWindow()
    await expect(
      saveLineup(root, 'de_mirage', { ...input, spotId: 'nope' }, { position: IMG, aim: IMG })
    ).rejects.toThrow('Landing spot "nope" does not exist on de_mirage')
    await expect(saveLineup(root, '../x', input, { position: IMG, aim: IMG })).rejects.toThrow('Invalid map id')
    await expect(
      saveLineup(root, 'de_mirage', { ...input, title: '' }, { position: IMG, aim: IMG })
    ).rejects.toThrow('title must be a non-empty string')
  })

  it('updates an existing lineup in place and keeps images when none are given', async () => {
    await mirageWithWindow()
    const saved = await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    const updated = await saveLineup(root, 'de_mirage', { ...input, title: 'Renamed' }, {}, saved.id)
    expect(updated.folder).toBe(saved.folder)
    expect(updated.title).toBe('Renamed')
    const snap = await loadLibrary(root)
    expect(snap.maps.de_mirage.lineups.map((l) => l.title)).toEqual(['Renamed'])
  })

  it('throws when updating an unknown id', async () => {
    await mirageWithWindow()
    await expect(saveLineup(root, 'de_mirage', input, {}, 'missing')).rejects.toThrow('Lineup not found')
  })
})

describe('deleteLineup', () => {
  it('removes the lineup folder', async () => {
    await mirageWithWindow()
    const saved = await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    await deleteLineup(root, 'de_mirage', saved.id)
    expect((await loadLibrary(root)).maps.de_mirage.lineups).toEqual([])
  })
})

describe('spots', () => {
  it('adds a spot with a unique id', async () => {
    await mirageWithWindow()
    const spot = await addSpot(root, 'de_mirage', { name: 'Window', x: 0.1, y: 0.2 })
    expect(spot).toEqual({ id: 'window-2', name: 'Window', x: 0.1, y: 0.2 })
  })

  it('refuses to remove a spot that still has lineups', async () => {
    await mirageWithWindow()
    await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    await expect(saveSpots(root, 'de_mirage', [])).rejects.toThrow(
      'Cannot delete "Window": 1 lineup still uses it'
    )
  })

  it('allows renaming and moving spots', async () => {
    await mirageWithWindow()
    await saveSpots(root, 'de_mirage', [{ id: 'window', name: 'Window (top)', x: 0.6, y: 0.4 }])
    expect((await loadLibrary(root)).maps.de_mirage.spots[0].name).toBe('Window (top)')
  })

  it('rejects invalid spots', async () => {
    await mirageWithWindow()
    await expect(saveSpots(root, 'de_mirage', [{ id: 'a', name: '', x: 0, y: 0 }])).rejects.toThrow(
      'spot 1: name must be a non-empty string'
    )
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/main/library`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement**

`src/main/library/validate.ts`:
```ts
import { isObject } from '@shared/guards'
import {
  CLICKS,
  MOVEMENTS,
  SIDES,
  UTILITY_TYPES,
  type Click,
  type Lineup,
  type Movement,
  type Side,
  type Spot,
  type UtilityType
} from '@shared/types'

export type Result<T> = { ok: true; value: T } | { ok: false; error: string }

const fail = <T>(error: string): Result<T> => ({ ok: false, error })

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0
}

function oneOf<T extends string>(v: unknown, options: readonly T[]): v is T {
  return typeof v === 'string' && (options as readonly string[]).includes(v)
}

export function parseLineup(data: unknown): Result<Lineup> {
  if (!isObject(data)) return fail('not a JSON object')
  if (data.schemaVersion !== 1) return fail('unsupported schemaVersion')
  if (!nonEmpty(data.id)) return fail('id must be a non-empty string')
  if (!nonEmpty(data.title)) return fail('title must be a non-empty string')
  if (!oneOf<Side>(data.side, SIDES)) return fail(`side must be one of ${SIDES.join(', ')}`)
  if (!oneOf<UtilityType>(data.type, UTILITY_TYPES))
    return fail(`type must be one of ${UTILITY_TYPES.join(', ')}`)
  if (!nonEmpty(data.spotId)) return fail('spotId must be a non-empty string')
  if (!oneOf<Movement>(data.movement, MOVEMENTS))
    return fail(`movement must be one of ${MOVEMENTS.join(', ')}`)
  if (typeof data.jump !== 'boolean') return fail('jump must be true or false')
  if (!oneOf<Click>(data.click, CLICKS)) return fail(`click must be one of ${CLICKS.join(', ')}`)
  if (typeof data.note !== 'string') return fail('note must be a string')
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      id: data.id,
      title: data.title,
      side: data.side,
      type: data.type,
      spotId: data.spotId,
      movement: data.movement,
      jump: data.jump,
      click: data.click,
      note: data.note
    }
  }
}

function inUnitRange(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1
}

export function parseSpotList(list: unknown): Result<Spot[]> {
  if (!Array.isArray(list)) return fail('spots must be a list')
  const spots: Spot[] = []
  const ids = new Set<string>()
  for (const [i, raw] of list.entries()) {
    const label = `spot ${i + 1}`
    if (!isObject(raw)) return fail(`${label}: not an object`)
    if (!nonEmpty(raw.id)) return fail(`${label}: id must be a non-empty string`)
    if (!nonEmpty(raw.name)) return fail(`${label}: name must be a non-empty string`)
    if (!inUnitRange(raw.x)) return fail(`${label}: x must be a number from 0 to 1`)
    if (!inUnitRange(raw.y)) return fail(`${label}: y must be a number from 0 to 1`)
    if (ids.has(raw.id)) return fail(`duplicate spot id "${raw.id}"`)
    ids.add(raw.id)
    spots.push({ id: raw.id, name: raw.name, x: raw.x, y: raw.y })
  }
  return { ok: true, value: spots }
}

export function parseSpots(data: unknown): Result<Spot[]> {
  if (!isObject(data)) return fail('not a JSON object')
  if (data.schemaVersion !== 1) return fail('unsupported schemaVersion')
  return parseSpotList(data.spots)
}
```

`src/main/library/library.ts`:
```ts
import { randomUUID } from 'crypto'
import { mkdir, readdir, readFile, rm } from 'fs/promises'
import { join } from 'path'
import { isValidMapId } from '@shared/maps'
import { slugify, uniqueSlug } from '@shared/slug'
import type {
  Lineup,
  LibrarySnapshot,
  LineupRecord,
  MapData,
  Problem,
  Spot
} from '@shared/types'
import { isErrno, mtimeOrNull, writeFileAtomic } from '../fs-utils'
import { parseLineup, parseSpotList, parseSpots } from './validate'

export type LineupInput = Omit<Lineup, 'schemaVersion' | 'id'>

export interface LineupImages {
  position?: Buffer
  aim?: Buffer
}

const LINEUP_FILE = 'lineup.json'
const SPOTS_FILE = 'spots.json'
const RADAR_FILE = 'radar.png'
const IMAGE_FILES = ['position.jpg', 'aim.jpg'] as const

function assertMap(map: string): void {
  if (!isValidMapId(map)) throw new Error(`Invalid map id: ${map}`)
}

async function readDirOrEmpty(dir: string) {
  try {
    return await readdir(dir, { withFileTypes: true })
  } catch (err) {
    if (isErrno(err, 'ENOENT')) return []
    throw err
  }
}

async function readJson(file: string): Promise<{ ok: true; data: unknown } | { ok: false; error: 'missing' | 'invalid JSON' }> {
  let text: string
  try {
    text = await readFile(file, 'utf8')
  } catch (err) {
    if (isErrno(err, 'ENOENT')) return { ok: false, error: 'missing' }
    throw err
  }
  try {
    return { ok: true, data: JSON.parse(text) }
  } catch {
    return { ok: false, error: 'invalid JSON' }
  }
}

async function readSpots(root: string, map: string, problems: Problem[]): Promise<Spot[]> {
  const res = await readJson(join(root, map, SPOTS_FILE))
  if (!res.ok) {
    if (res.error !== 'missing') problems.push({ path: `${map}/${SPOTS_FILE}`, message: res.error })
    return []
  }
  const parsed = parseSpots(res.data)
  if (!parsed.ok) {
    problems.push({ path: `${map}/${SPOTS_FILE}`, message: parsed.error })
    return []
  }
  return parsed.value
}

/** Reads every lineup folder of a map. Invalid ones become problems. */
async function readLineups(
  root: string,
  map: string,
  spots: Spot[],
  problems: Problem[]
): Promise<LineupRecord[]> {
  const spotIds = new Set(spots.map((s) => s.id))
  const lineups: LineupRecord[] = []
  for (const entry of await readDirOrEmpty(join(root, map, 'lineups'))) {
    if (!entry.isDirectory()) continue
    const folder = entry.name
    const dir = join(root, map, 'lineups', folder)
    const rel = `${map}/lineups/${folder}`
    const res = await readJson(join(dir, LINEUP_FILE))
    if (!res.ok) {
      problems.push({ path: `${rel}/${LINEUP_FILE}`, message: res.error === 'missing' ? 'missing lineup.json' : res.error })
      continue
    }
    const parsed = parseLineup(res.data)
    if (!parsed.ok) {
      problems.push({ path: `${rel}/${LINEUP_FILE}`, message: parsed.error })
      continue
    }
    let imagesVersion = 0
    let missing: string | null = null
    for (const file of IMAGE_FILES) {
      const mtime = await mtimeOrNull(join(dir, file))
      if (mtime === null) {
        missing = file
        break
      }
      imagesVersion = Math.max(imagesVersion, mtime)
    }
    if (missing) {
      problems.push({ path: rel, message: `missing ${missing}` })
      continue
    }
    if (!spotIds.has(parsed.value.spotId)) {
      problems.push({ path: rel, message: `landing spot "${parsed.value.spotId}" not found` })
      continue
    }
    lineups.push({ ...parsed.value, map, folder, imagesVersion })
  }
  return lineups.sort((a, b) => a.title.localeCompare(b.title))
}

export async function loadLibrary(root: string): Promise<LibrarySnapshot> {
  const maps: Record<string, MapData> = {}
  const problems: Problem[] = []
  for (const entry of await readDirOrEmpty(root)) {
    if (!entry.isDirectory() || !isValidMapId(entry.name)) continue
    const map = entry.name
    const spots = await readSpots(root, map, problems)
    maps[map] = {
      map,
      radarVersion: await mtimeOrNull(join(root, map, RADAR_FILE)),
      spots,
      lineups: await readLineups(root, map, spots, problems)
    }
  }
  return { maps, problems }
}

async function findLineupFolder(root: string, map: string, id: string): Promise<string | null> {
  for (const entry of await readDirOrEmpty(join(root, map, 'lineups'))) {
    if (!entry.isDirectory()) continue
    const res = await readJson(join(root, map, 'lineups', entry.name, LINEUP_FILE))
    if (res.ok && (res.data as { id?: unknown })?.id === id) return entry.name
  }
  return null
}

export async function saveLineup(
  root: string,
  map: string,
  input: LineupInput,
  images: LineupImages,
  id?: string
): Promise<LineupRecord> {
  assertMap(map)
  const lineupId = id ?? randomUUID()
  const parsed = parseLineup({ ...input, schemaVersion: 1, id: lineupId })
  if (!parsed.ok) throw new Error(parsed.error)
  const lineup = parsed.value

  const spots = await readSpots(root, map, [])
  if (!spots.some((s) => s.id === lineup.spotId)) {
    throw new Error(`Landing spot "${lineup.spotId}" does not exist on ${map}`)
  }

  let folder: string
  if (id) {
    const existing = await findLineupFolder(root, map, id)
    if (!existing) throw new Error(`Lineup not found: ${id}`)
    folder = existing
  } else {
    if (!images.position || !images.aim) {
      throw new Error('A new lineup needs both a position and an aim screenshot')
    }
    folder = `${slugify(lineup.title)}-${lineupId.slice(0, 4)}`
  }

  const dir = join(root, map, 'lineups', folder)
  await mkdir(dir, { recursive: true })
  if (images.position) await writeFileAtomic(join(dir, 'position.jpg'), images.position)
  if (images.aim) await writeFileAtomic(join(dir, 'aim.jpg'), images.aim)
  await writeFileAtomic(join(dir, LINEUP_FILE), JSON.stringify(lineup, null, 2) + '\n')

  let imagesVersion = 0
  for (const file of IMAGE_FILES) imagesVersion = Math.max(imagesVersion, (await mtimeOrNull(join(dir, file))) ?? 0)
  return { ...lineup, map, folder, imagesVersion }
}

export async function deleteLineup(root: string, map: string, id: string): Promise<void> {
  assertMap(map)
  const folder = await findLineupFolder(root, map, id)
  if (!folder) throw new Error(`Lineup not found: ${id}`)
  await rm(join(root, map, 'lineups', folder), { recursive: true, force: true })
}

export async function saveSpots(root: string, map: string, spots: Spot[]): Promise<void> {
  assertMap(map)
  const parsed = parseSpotList(spots)
  if (!parsed.ok) throw new Error(parsed.error)

  const current = await readSpots(root, map, [])
  const keep = new Set(parsed.value.map((s) => s.id))
  const removed = current.filter((s) => !keep.has(s.id))
  if (removed.length > 0) {
    const lineups = await readLineups(root, map, current, [])
    for (const spot of removed) {
      const n = lineups.filter((l) => l.spotId === spot.id).length
      if (n > 0) {
        throw new Error(`Cannot delete "${spot.name}": ${n} lineup${n === 1 ? '' : 's'} still use${n === 1 ? 's' : ''} it`)
      }
    }
  }

  await mkdir(join(root, map), { recursive: true })
  await writeFileAtomic(
    join(root, map, SPOTS_FILE),
    JSON.stringify({ schemaVersion: 1, spots: parsed.value }, null, 2) + '\n'
  )
}

export async function addSpot(
  root: string,
  map: string,
  spot: { name: string; x: number; y: number }
): Promise<Spot> {
  assertMap(map)
  const current = await readSpots(root, map, [])
  const created: Spot = {
    id: uniqueSlug(spot.name, current.map((s) => s.id)),
    name: spot.name.trim(),
    x: spot.x,
    y: spot.y
  }
  await saveSpots(root, map, [...current, created])
  return created
}

export async function saveRadar(root: string, map: string, png: Buffer): Promise<void> {
  assertMap(map)
  await mkdir(join(root, map), { recursive: true })
  await writeFileAtomic(join(root, map, RADAR_FILE), png)
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/main/library`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "Add lineup library storage and validation"
```

---

### Task 11: Settings, locator, screenshots, protocol paths

**Files:**
- Create: `src/main/settings.ts`, `src/main/locator/vdf.ts`, `src/main/locator/locate.ts`, `src/main/screenshots.ts`, `src/main/protocol-path.ts`
- Test: `src/main/settings.test.ts`, `src/main/locator/vdf.test.ts`, `src/main/locator/locate.test.ts`, `src/main/screenshots.test.ts`, `src/main/protocol-path.test.ts`

- [ ] **Step 1: Write failing tests**

`src/main/settings.test.ts`:
```ts
import { mkdtemp, readFile, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { DEFAULT_HOTKEYS } from '@shared/hotkeys'
import { defaultSettings, loadSettings, normalizeSettings, saveSettings } from './settings'

const defaults = defaultSettings({ documentsDir: '/docs', token: 'a'.repeat(32) })

describe('defaultSettings', () => {
  it('has the spec defaults', () => {
    expect(defaults).toEqual({
      schemaVersion: 1,
      libraryPath: join('/docs', 'CS2 Lineups'),
      hotkeys: DEFAULT_HOTKEYS,
      panel: { mode: 'overlay', displayId: null, corner: 'top-right', width: 520, opacity: 0.9 },
      extraScreenshotDirs: [],
      gsi: { port: 31982, token: 'a'.repeat(32) },
      cs2Path: null,
      fallback: { map: null, side: 'T' }
    })
  })
})

describe('normalizeSettings', () => {
  it('returns defaults for garbage', () => {
    expect(normalizeSettings('x', defaults)).toEqual(defaults)
  })

  it('keeps valid fields and replaces invalid ones field by field', () => {
    const raw = {
      libraryPath: 'D:\\Lineups',
      hotkeys: { toggle: 'F9', pin1: 42 },
      panel: { mode: 'second-monitor', displayId: 7, corner: 'middle', width: 5000, opacity: 0.5 },
      extraScreenshotDirs: ['C:\\Shots', 3],
      gsi: { port: 80, token: 'zz' },
      cs2Path: 'D:\\CS2',
      fallback: { map: 'de_nuke', side: 'CT' }
    }
    expect(normalizeSettings(raw, defaults)).toEqual({
      schemaVersion: 1,
      libraryPath: 'D:\\Lineups',
      hotkeys: { ...DEFAULT_HOTKEYS, toggle: 'F9' },
      panel: { mode: 'second-monitor', displayId: 7, corner: 'top-right', width: 1200, opacity: 0.5 },
      extraScreenshotDirs: ['C:\\Shots'],
      gsi: { port: 31982, token: 'a'.repeat(32) },
      cs2Path: 'D:\\CS2',
      fallback: { map: 'de_nuke', side: 'CT' }
    })
  })

  it('clamps opacity and width to their ranges', () => {
    const n = normalizeSettings({ panel: { width: 10, opacity: 0.05 } }, defaults)
    expect(n.panel.width).toBe(320)
    expect(n.panel.opacity).toBe(0.3)
  })
})

describe('load and save', () => {
  it('returns defaults when the file is missing or broken, and round-trips', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cs2set-'))
    const file = join(dir, 'settings.json')
    expect(await loadSettings(file, defaults)).toEqual(defaults)
    await writeFile(file, '{broken')
    expect(await loadSettings(file, defaults)).toEqual(defaults)
    const changed = { ...defaults, libraryPath: '/elsewhere' }
    await saveSettings(file, changed)
    expect(JSON.parse(await readFile(file, 'utf8'))).toEqual(changed)
    expect(await loadSettings(file, defaults)).toEqual(changed)
  })
})
```

`src/main/locator/vdf.test.ts`:
```ts
import { describe, expect, it } from 'vitest'
import { libraryPathsWithApp, parseVdf } from './vdf'

const LIBRARY_FOLDERS = `"libraryfolders"
{
\t"0"
\t{
\t\t"path"\t\t"C:\\\\Program Files (x86)\\\\Steam"
\t\t"label"\t\t""
\t\t"apps"
\t\t{
\t\t\t"228980"\t\t"123"
\t\t}
\t}
\t// a comment
\t"1"
\t{
\t\t"path"\t\t"D:\\\\SteamLibrary"
\t\t"apps"
\t\t{
\t\t\t"730"\t\t"456"
\t\t}
\t}
}
`

describe('parseVdf', () => {
  it('parses nested objects, escapes and comments', () => {
    const v = parseVdf(LIBRARY_FOLDERS)
    expect(v).toEqual({
      libraryfolders: {
        '0': { path: 'C:\\Program Files (x86)\\Steam', label: '', apps: { '228980': '123' } },
        '1': { path: 'D:\\SteamLibrary', apps: { '730': '456' } }
      }
    })
  })

  it('accepts unquoted tokens', () => {
    expect(parseVdf('root { key value }')).toEqual({ root: { key: 'value' } })
  })

  it('throws on unbalanced braces', () => {
    expect(() => parseVdf('"a" { "b" "c"')).toThrow()
  })
})

describe('libraryPathsWithApp', () => {
  it('returns the library folders that contain the app', () => {
    expect(libraryPathsWithApp(parseVdf(LIBRARY_FOLDERS), '730')).toEqual(['D:\\SteamLibrary'])
  })
})
```

`src/main/locator/locate.test.ts`:
```ts
import { mkdir, mkdtemp, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { findCs2Path, findSteamScreenshotDirs, parseRegQuerySteamPath } from './locate'

describe('parseRegQuerySteamPath', () => {
  it('reads SteamPath and normalizes slashes', () => {
    const out = '\r\nHKEY_CURRENT_USER\\Software\\Valve\\Steam\r\n    SteamPath    REG_SZ    c:/program files (x86)/steam\r\n\r\n'
    expect(parseRegQuerySteamPath(out)).toBe('c:\\program files (x86)\\steam')
  })
  it('returns null when the value is missing', () => {
    expect(parseRegQuerySteamPath('ERROR: The system was unable to find the specified registry key')).toBeNull()
  })
})

async function fakeSteam(): Promise<{ steam: string; lib: string }> {
  const steam = await mkdtemp(join(tmpdir(), 'steam-'))
  const lib = await mkdtemp(join(tmpdir(), 'lib-'))
  await mkdir(join(steam, 'steamapps'), { recursive: true })
  const vdf = `"libraryfolders"\n{\n "0" { "path" "${steam.replace(/\\/g, '\\\\')}" "apps" { "1" "1" } }\n "1" { "path" "${lib.replace(/\\/g, '\\\\')}" "apps" { "730" "1" } }\n}\n`
  await writeFile(join(steam, 'steamapps', 'libraryfolders.vdf'), vdf)
  return { steam, lib }
}

describe('findCs2Path', () => {
  it('finds CS2 in the library that has app 730', async () => {
    const { steam, lib } = await fakeSteam()
    const cs2 = join(lib, 'steamapps', 'common', 'Counter-Strike Global Offensive')
    await mkdir(cs2, { recursive: true })
    expect(await findCs2Path(steam)).toBe(cs2)
  })

  it('returns null when the folder does not exist', async () => {
    const { steam } = await fakeSteam()
    expect(await findCs2Path(steam)).toBeNull()
  })
})

describe('findSteamScreenshotDirs', () => {
  it('lists CS2 screenshot folders for every account', async () => {
    const steam = await mkdtemp(join(tmpdir(), 'steam-'))
    const a = join(steam, 'userdata', '111', '760', 'remote', '730', 'screenshots')
    const b = join(steam, 'userdata', '222', '760', 'remote', '730', 'screenshots')
    await mkdir(a, { recursive: true })
    await mkdir(b, { recursive: true })
    await mkdir(join(steam, 'userdata', '333', '760', 'remote', '440', 'screenshots'), { recursive: true })
    expect((await findSteamScreenshotDirs(steam)).sort()).toEqual([a, b].sort())
  })

  it('returns an empty list without a userdata folder', async () => {
    const steam = await mkdtemp(join(tmpdir(), 'steam-'))
    expect(await findSteamScreenshotDirs(steam)).toEqual([])
  })
})
```

`src/main/screenshots.test.ts`:
```ts
import { mkdir, mkdtemp, utimes, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { listRecentImages } from './screenshots'

describe('listRecentImages', () => {
  it('lists images from all folders, newest first, limited', async () => {
    const a = await mkdtemp(join(tmpdir(), 'shots-'))
    const b = await mkdtemp(join(tmpdir(), 'shots-'))
    const files = [
      [join(a, 'one.jpg'), 1000],
      [join(a, 'two.PNG'), 3000],
      [join(b, 'three.jpeg'), 2000],
      [join(b, 'notes.txt'), 4000]
    ] as const
    for (const [file, t] of files) {
      await writeFile(file, 'x')
      await utimes(file, t, t)
    }
    await mkdir(join(a, 'thumbnails'))
    const list = await listRecentImages([a, b, join(a, 'missing')], 2)
    expect(list.map((s) => s.path)).toEqual([join(a, 'two.PNG'), join(b, 'three.jpeg')])
    expect(list[0].mtimeMs).toBe(3_000_000)
  })

  it('ignores duplicate folders', async () => {
    const a = await mkdtemp(join(tmpdir(), 'shots-'))
    await writeFile(join(a, 'x.jpg'), 'x')
    expect(await listRecentImages([a, a])).toHaveLength(1)
  })
})
```

`src/main/protocol-path.test.ts`:
```ts
import { join, resolve } from 'path'
import { describe, expect, it } from 'vitest'
import { resolveLineupUrl } from './protocol-path'

const root = resolve('/lib/root')

describe('resolveLineupUrl', () => {
  it('maps a library url to a file inside the root', () => {
    expect(resolveLineupUrl(root, 'lineup://library/de_mirage/radar.png?v=1')).toBe(
      join(root, 'de_mirage', 'radar.png')
    )
    expect(resolveLineupUrl(root, 'lineup://library/de_mirage/lineups/a%20b/aim.jpg')).toBe(
      join(root, 'de_mirage', 'lineups', 'a b', 'aim.jpg')
    )
  })

  it('stays inside the root when the URL parser collapses dot segments', () => {
    expect(resolveLineupUrl(root, 'lineup://library/%2e%2e/secret')).toBe(join(root, 'secret'))
  })

  it('rejects other hosts, schemes, encoded traversal and empty paths', () => {
    expect(resolveLineupUrl(root, 'lineup://other/x.png')).toBeNull()
    expect(resolveLineupUrl(root, 'file:///etc/passwd')).toBeNull()
    expect(resolveLineupUrl(root, 'lineup://library/a%2F..%2F..%2Fx')).toBeNull()
    expect(resolveLineupUrl(root, 'lineup://library/a%5C..%5C..%5Cx')).toBeNull()
    expect(resolveLineupUrl(root, 'lineup://library/')).toBeNull()
    expect(resolveLineupUrl(root, 'not a url')).toBeNull()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/main/settings.test.ts src/main/locator src/main/screenshots.test.ts src/main/protocol-path.test.ts`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement**

`src/main/settings.ts`:
```ts
import { readFile } from 'fs/promises'
import { join } from 'path'
import { isObject } from '@shared/guards'
import { DEFAULT_HOTKEYS, HOTKEY_ACTIONS, type HotkeyBindings } from '@shared/hotkeys'
import { isValidMapId } from '@shared/maps'
import { CORNERS, type Corner } from '@shared/panel-bounds'
import {
  DEFAULT_GSI_PORT,
  PANEL_OPACITY_RANGE,
  PANEL_WIDTH_RANGE,
  type PanelSettings,
  type Settings
} from '@shared/settings'
import { isErrno, writeFileAtomic } from './fs-utils'

export function defaultSettings(env: { documentsDir: string; token: string }): Settings {
  return {
    schemaVersion: 1,
    libraryPath: join(env.documentsDir, 'CS2 Lineups'),
    hotkeys: { ...DEFAULT_HOTKEYS },
    panel: { mode: 'overlay', displayId: null, corner: 'top-right', width: 520, opacity: 0.9 },
    extraScreenshotDirs: [],
    gsi: { port: DEFAULT_GSI_PORT, token: env.token },
    cs2Path: null,
    fallback: { map: null, side: 'T' }
  }
}

const str = (v: unknown, d: string): string => (typeof v === 'string' && v.trim() !== '' ? v : d)
const clamp = (v: unknown, min: number, max: number, d: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d

function normalizeHotkeys(raw: unknown, d: HotkeyBindings): HotkeyBindings {
  const src = isObject(raw) ? raw : {}
  const out = { ...d }
  for (const action of HOTKEY_ACTIONS) out[action] = str(src[action], d[action])
  return out
}

function normalizePanel(raw: unknown, d: PanelSettings): PanelSettings {
  const src = isObject(raw) ? raw : {}
  return {
    mode: src.mode === 'overlay' || src.mode === 'second-monitor' ? src.mode : d.mode,
    displayId:
      typeof src.displayId === 'number' && Number.isInteger(src.displayId) ? src.displayId : src.displayId === null ? null : d.displayId,
    corner: CORNERS.includes(src.corner as Corner) ? (src.corner as Corner) : d.corner,
    width: Math.round(clamp(src.width, PANEL_WIDTH_RANGE.min, PANEL_WIDTH_RANGE.max, d.width)),
    opacity: clamp(src.opacity, PANEL_OPACITY_RANGE.min, PANEL_OPACITY_RANGE.max, d.opacity)
  }
}

export function normalizeSettings(raw: unknown, d: Settings): Settings {
  const src = isObject(raw) ? raw : {}
  const gsi = isObject(src.gsi) ? src.gsi : {}
  const fallback = isObject(src.fallback) ? src.fallback : {}
  const port =
    typeof gsi.port === 'number' && Number.isInteger(gsi.port) && gsi.port >= 1024 && gsi.port <= 65535
      ? gsi.port
      : d.gsi.port
  const token = typeof gsi.token === 'string' && /^[a-f0-9]{16,64}$/.test(gsi.token) ? gsi.token : d.gsi.token
  return {
    schemaVersion: 1,
    libraryPath: str(src.libraryPath, d.libraryPath),
    hotkeys: normalizeHotkeys(src.hotkeys, d.hotkeys),
    panel: normalizePanel(src.panel, d.panel),
    extraScreenshotDirs: Array.isArray(src.extraScreenshotDirs)
      ? src.extraScreenshotDirs.filter((x): x is string => typeof x === 'string' && x.trim() !== '')
      : d.extraScreenshotDirs,
    gsi: { port, token },
    cs2Path: typeof src.cs2Path === 'string' && src.cs2Path.trim() !== '' ? src.cs2Path : null,
    fallback: {
      map: typeof fallback.map === 'string' && isValidMapId(fallback.map) ? fallback.map : d.fallback.map,
      side: fallback.side === 'T' || fallback.side === 'CT' ? fallback.side : d.fallback.side
    }
  }
}

export async function loadSettings(file: string, defaults: Settings): Promise<Settings> {
  let text: string
  try {
    text = await readFile(file, 'utf8')
  } catch (err) {
    if (isErrno(err, 'ENOENT')) return defaults
    throw err
  }
  try {
    return normalizeSettings(JSON.parse(text), defaults)
  } catch {
    return defaults
  }
}

export async function saveSettings(file: string, settings: Settings): Promise<void> {
  await writeFileAtomic(file, JSON.stringify(settings, null, 2) + '\n')
}
```

Note on `normalizeSettings`: the test expects `gsi.port` 80 to fall back to the default (below 1024) and token `'zz'` to fall back.

`src/main/locator/vdf.ts`:
```ts
export type VdfValue = string | VdfObject
export interface VdfObject {
  [key: string]: VdfValue
}

type Token = { kind: 'open' } | { kind: 'close' } | { kind: 'string'; value: string }

function tokenize(text: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  while (i < text.length) {
    const c = text[i]
    if (/\s/.test(c)) {
      i++
    } else if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++
    } else if (c === '{') {
      tokens.push({ kind: 'open' })
      i++
    } else if (c === '}') {
      tokens.push({ kind: 'close' })
      i++
    } else if (c === '"') {
      let value = ''
      i++
      while (i < text.length && text[i] !== '"') {
        if (text[i] === '\\' && i + 1 < text.length) {
          const n = text[i + 1]
          value += n === 'n' ? '\n' : n === 't' ? '\t' : n
          i += 2
        } else {
          value += text[i++]
        }
      }
      if (i >= text.length) throw new Error('VDF: unterminated string')
      i++
      tokens.push({ kind: 'string', value })
    } else {
      let value = ''
      while (i < text.length && !/[\s{}"]/.test(text[i])) value += text[i++]
      tokens.push({ kind: 'string', value })
    }
  }
  return tokens
}

export function parseVdf(text: string): VdfObject {
  const tokens = tokenize(text)
  let pos = 0

  function parseObject(nested: boolean): VdfObject {
    const obj: VdfObject = {}
    while (pos < tokens.length) {
      const t = tokens[pos++]
      if (t.kind === 'close') {
        if (!nested) throw new Error('VDF: unexpected }')
        return obj
      }
      if (t.kind !== 'string') throw new Error('VDF: expected a key')
      const next = tokens[pos++]
      if (!next) throw new Error('VDF: missing value')
      if (next.kind === 'open') obj[t.value] = parseObject(true)
      else if (next.kind === 'string') obj[t.value] = next.value
      else throw new Error('VDF: unexpected }')
    }
    if (nested) throw new Error('VDF: missing }')
    return obj
  }

  return parseObject(false)
}

export function libraryPathsWithApp(vdf: VdfObject, appId: string): string[] {
  const root = vdf.libraryfolders
  if (!root || typeof root === 'string') return []
  const paths: string[] = []
  for (const entry of Object.values(root)) {
    if (typeof entry === 'string') continue
    const apps = entry.apps
    if (typeof entry.path === 'string' && apps && typeof apps !== 'string' && appId in apps) {
      paths.push(entry.path)
    }
  }
  return paths
}
```

`src/main/locator/locate.ts`:
```ts
import { execFile } from 'child_process'
import { existsSync } from 'fs'
import { readdir, readFile } from 'fs/promises'
import { join } from 'path'
import { promisify } from 'util'
import { isErrno } from '../fs-utils'
import { libraryPathsWithApp, parseVdf } from './vdf'

const run = promisify(execFile)
const CS2_APP_ID = '730'
const CS2_FOLDER = 'Counter-Strike Global Offensive'
const DEFAULT_STEAM = 'C:\\Program Files (x86)\\Steam'

export function parseRegQuerySteamPath(stdout: string): string | null {
  const m = /SteamPath\s+REG_SZ\s+(.+?)\s*$/m.exec(stdout)
  return m ? m[1].replace(/\//g, '\\') : null
}

export async function findSteamPath(platform: NodeJS.Platform = process.platform): Promise<string | null> {
  if (platform !== 'win32') return null
  try {
    const { stdout } = await run('reg', ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamPath'])
    const path = parseRegQuerySteamPath(stdout)
    if (path && existsSync(path)) return path
  } catch {
    // fall through to the default location
  }
  return existsSync(DEFAULT_STEAM) ? DEFAULT_STEAM : null
}

export async function findCs2Path(steamPath: string): Promise<string | null> {
  const candidates: string[] = []
  try {
    const text = await readFile(join(steamPath, 'steamapps', 'libraryfolders.vdf'), 'utf8')
    candidates.push(...libraryPathsWithApp(parseVdf(text), CS2_APP_ID))
  } catch {
    // missing or unreadable libraryfolders.vdf: only try the Steam folder itself
  }
  candidates.push(steamPath)
  for (const lib of candidates) {
    const cs2 = join(lib, 'steamapps', 'common', CS2_FOLDER)
    if (existsSync(cs2)) return cs2
  }
  return null
}

export async function findSteamScreenshotDirs(steamPath: string): Promise<string[]> {
  let accounts: string[]
  try {
    accounts = (await readdir(join(steamPath, 'userdata'), { withFileTypes: true }))
      .filter((e) => e.isDirectory() && /^\d+$/.test(e.name))
      .map((e) => e.name)
  } catch (err) {
    if (isErrno(err, 'ENOENT')) return []
    throw err
  }
  return accounts
    .map((id) => join(steamPath, 'userdata', id, '760', 'remote', CS2_APP_ID, 'screenshots'))
    .filter((dir) => existsSync(dir))
}
```

`src/main/screenshots.ts`:
```ts
import { readdir, stat } from 'fs/promises'
import { extname, join } from 'path'
import { isErrno } from './fs-utils'

export interface ScreenshotFile {
  path: string
  mtimeMs: number
}

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png'])

export async function listRecentImages(dirs: string[], limit = 20): Promise<ScreenshotFile[]> {
  const found: ScreenshotFile[] = []
  for (const dir of new Set(dirs)) {
    let entries
    try {
      entries = await readdir(dir, { withFileTypes: true })
    } catch (err) {
      if (isErrno(err, 'ENOENT') || isErrno(err, 'ENOTDIR')) continue
      throw err
    }
    for (const e of entries) {
      if (!e.isFile() || !IMAGE_EXTENSIONS.has(extname(e.name).toLowerCase())) continue
      const path = join(dir, e.name)
      found.push({ path, mtimeMs: (await stat(path)).mtimeMs })
    }
  }
  return found.sort((a, b) => b.mtimeMs - a.mtimeMs).slice(0, limit)
}
```

`src/main/protocol-path.ts`:
```ts
import { resolve, sep } from 'path'

/** Maps lineup://library/<path> to an absolute file inside root, or null if not allowed. */
export function resolveLineupUrl(root: string, rawUrl: string): string | null {
  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    return null
  }
  if (url.protocol !== 'lineup:' || url.hostname !== 'library') return null
  let parts: string[]
  try {
    parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent)
  } catch {
    return null
  }
  if (parts.length === 0) return null
  if (parts.some((p) => p === '.' || p === '..' || p.includes('/') || p.includes('\\'))) return null
  const base = resolve(root)
  const full = resolve(base, ...parts)
  return full.startsWith(base + sep) ? full : null
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/main/settings.test.ts src/main/locator src/main/screenshots.test.ts src/main/protocol-path.test.ts`
Expected: PASS. If the `utimes` expectation in `screenshots.test.ts` differs by sub-millisecond rounding, compare with `toBeCloseTo(3_000_000, -1)` instead.

- [ ] **Step 5: Run the whole suite**

Run: `npm test`
Expected: all test files PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "Add settings, Steam/CS2 locator, screenshot listing and protocol paths"
```

---

### Task 12: Wire the app: controller, overlay UI, tray, dev scripts

Replaces the probe with the real app shell. The editor window shows a status-only placeholder (Part B replaces it).

**Files:**
- Delete: `src/main/probe.ts`, `src/shared/probe.ts`, `src/renderer/probe.html`, `src/renderer/src/probe/`
- Note: `src/main/windows/overlay-window.ts` (updated by the overlay test fixes) exports `showOverlay(win, placement)` (re-places on every show) and `watchDisplayChanges(win, getPlacement)`; `DisplayInfo` has `scaleFactor` and physical width/height. The current `src/main/index.ts` contains probe-specific code; replace the whole file as below.
- Create: `src/main/protocol.ts`, `src/main/images.ts`, `src/main/windows/editor-window.ts`, `src/main/tray.ts`, `src/main/controller.ts`, `src/main/dev-capture.ts`
- Replace: `src/main/index.ts`, `src/preload/index.ts`, `src/preload/index.d.ts`
- Create: `src/shared/ipc.ts`
- Create: `src/renderer/overlay.html`, `src/renderer/editor.html`
- Create: `src/renderer/src/overlay/main.tsx`, `OverlayApp.tsx`, `RadarView.tsx`, `LineupView.tsx`, `overlay.css`
- Create: `src/renderer/src/editor/main.tsx`, `src/renderer/src/editor/EditorApp.tsx`, `src/renderer/src/editor/editor.css`
- Modify: `electron.vite.config.ts` (renderer inputs)
- Create: `scripts/fake-gsi.mjs`, `scripts/make-sample-library.mjs`

- [ ] **Step 1: Remove the probe and update renderer inputs**

```bash
git rm -r -q src/main/probe.ts src/shared/probe.ts src/renderer/probe.html src/renderer/src/probe
```

In `electron.vite.config.ts` replace the `input` block with:
```ts
        input: {
          overlay: resolve('src/renderer/overlay.html'),
          editor: resolve('src/renderer/editor.html')
        }
```

- [ ] **Step 2: IPC contract**

`src/shared/ipc.ts` (Part B extends `EditorApi`):
```ts
import type { OverlayModel } from './overlay-model'
import type { AppStatus } from './status'

export const IPC = {
  overlayModel: 'overlay:model',
  overlayReady: 'overlay:ready',
  statusGet: 'status:get',
  statusChanged: 'status:changed'
} as const

export interface OverlayApi {
  ready(): void
  onModel(cb: (model: OverlayModel) => void): () => void
}

export interface EditorApi {
  getStatus(): Promise<AppStatus>
  onStatus(cb: (status: AppStatus) => void): () => void
}
```

- [ ] **Step 3: Protocol and images (main)**

`src/main/protocol.ts`:
```ts
import { net, protocol } from 'electron'
import { pathToFileURL } from 'url'
import { LINEUP_SCHEME } from '@shared/urls'
import { resolveLineupUrl } from './protocol-path'

/** Must run before app 'ready'. */
export function registerLineupScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: LINEUP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }
  ])
}

export function handleLineupProtocol(getRoot: () => string): void {
  protocol.handle(LINEUP_SCHEME, (request) => {
    const file = resolveLineupUrl(getRoot(), request.url)
    if (!file) return new Response('Not found', { status: 404 })
    return net.fetch(pathToFileURL(file).toString())
  })
}
```

`src/main/images.ts`:
```ts
import { nativeImage, type NativeImage } from 'electron'

function load(path: string): NativeImage {
  const img = nativeImage.createFromPath(path)
  if (img.isEmpty()) throw new Error(`Not a readable image: ${path}`)
  return img
}

/** Re-encodes an image as JPEG, at most maxWidth wide. */
export function toJpegBuffer(path: string, maxWidth = 1600, quality = 85): Buffer {
  let img = load(path)
  if (img.getSize().width > maxWidth) img = img.resize({ width: maxWidth, quality: 'best' })
  return img.toJPEG(quality)
}

export function toPngBuffer(path: string): Buffer {
  return load(path).toPNG()
}

export function thumbnailDataUrl(path: string, width = 320): string {
  return load(path).resize({ width, quality: 'good' }).toDataURL()
}
```

- [ ] **Step 4: Editor window and tray**

`src/main/windows/editor-window.ts`:
```ts
import { app, BrowserWindow, shell } from 'electron'
import { loadPage, PRELOAD_PATH } from './load-page'

let quitting = false
app.on('before-quit', () => {
  quitting = true
})

export function createEditorWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1180,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    title: 'CS2 Lineups',
    webPreferences: { preload: PRELOAD_PATH, sandbox: false }
  })
  win.on('close', (e) => {
    if (!quitting) {
      e.preventDefault()
      win.hide()
    }
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url)
    return { action: 'deny' }
  })
  loadPage(win, 'editor')
  return win
}
```

`src/main/tray.ts`:
```ts
import { Menu, nativeImage, Tray } from 'electron'
import icon from '../../resources/icon.png?asset'

export interface TrayActions {
  onOpenEditor: () => void
  onTogglePanel: () => void
  onQuit: () => void
}

export function createTray(actions: TrayActions): Tray {
  const tray = new Tray(nativeImage.createFromPath(icon).resize({ width: 16, height: 16 }))
  tray.setToolTip('CS2 Lineups')
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Open editor', click: actions.onOpenEditor },
      { label: 'Show / hide panel', click: actions.onTogglePanel },
      { type: 'separator' },
      { label: 'Quit CS2 Lineups', click: actions.onQuit }
    ])
  )
  tray.on('click', actions.onOpenEditor)
  return tray
}
```

- [ ] **Step 5: Controller**

`src/main/controller.ts`:
```ts
import { app, BrowserWindow, globalShortcut, ipcMain, type Tray } from 'electron'
import { hotkeyToEvent } from '@shared/hotkeys'
import { IPC } from '@shared/ipc'
import { buildOverlayModel } from '@shared/overlay-model'
import { initialOverlayState, reduceOverlay, type OverlayEvent, type OverlayState } from '@shared/overlay-state'
import type { Settings } from '@shared/settings'
import type { AppStatus, GameStatus, GsiConfigStatus } from '@shared/status'
import { EMPTY_SNAPSHOT, type LibrarySnapshot } from '@shared/types'
import { gsiConfigStatus, installGsiConfig } from './gsi/config-file'
import type { GsiUpdate } from './gsi/parse'
import { startGsiServer, type GsiServer } from './gsi/server'
import { GameTracker } from './gsi/tracker'
import { HotkeyManager, type ShortcutRegistrar } from './hotkeys'
import { loadLibrary } from './library/library'
import { findCs2Path, findSteamPath, findSteamScreenshotDirs } from './locator/locate'
import { handleLineupProtocol } from './protocol'
import { saveSettings } from './settings'
import { createTray } from './tray'
import { createEditorWindow } from './windows/editor-window'
import {
  createOverlayWindow,
  placeOverlay,
  showOverlay,
  watchDisplayChanges,
  type PanelPlacement
} from './windows/overlay-window'

const electronRegistrar: ShortcutRegistrar = {
  register: (accelerator, cb) => {
    try {
      return globalShortcut.register(accelerator, cb)
    } catch {
      return false
    }
  },
  unregister: (accelerator) => {
    try {
      globalShortcut.unregister(accelerator)
    } catch {
      // invalid accelerators were never registered
    }
  }
}

export class AppController {
  private snapshot: LibrarySnapshot = EMPTY_SNAPSHOT
  private state: OverlayState
  private readonly tracker = new GameTracker()
  private readonly hotkeys: HotkeyManager
  private overlay: BrowserWindow | null = null
  private editor: BrowserWindow | null = null
  private tray: Tray | null = null
  private gsi: GsiServer | null = null
  private gameStatus: GameStatus = 'never'
  private steamPath: string | null = null
  private detectedCs2Path: string | null = null
  private screenshotDirs: string[] = []
  private gsiConfig: GsiConfigStatus = 'no-cs2'
  private restartCs2Needed = false

  constructor(
    private readonly settingsFile: string,
    private settings: Settings
  ) {
    this.state = initialOverlayState({
      visible: settings.panel.mode === 'second-monitor',
      map: settings.fallback.map,
      side: settings.fallback.side
    })
    this.hotkeys = new HotkeyManager(electronRegistrar, (action) => this.dispatch(hotkeyToEvent(action)))
  }

  get currentSettings(): Settings {
    return this.settings
  }

  get librarySnapshot(): LibrarySnapshot {
    return this.snapshot
  }

  get cs2Path(): string | null {
    return this.settings.cs2Path ?? this.detectedCs2Path
  }

  get screenshotFolders(): string[] {
    return [...this.screenshotDirs, ...this.settings.extraScreenshotDirs]
  }

  async start(): Promise<void> {
    handleLineupProtocol(() => this.settings.libraryPath)
    ipcMain.on(IPC.overlayReady, () => this.pushModel())
    ipcMain.handle(IPC.statusGet, () => this.status())

    this.overlay = createOverlayWindow('overlay')
    this.applyPlacement()
    watchDisplayChanges(this.overlay, () => this.placement())
    this.hotkeys.check(this.settings.hotkeys)
    this.hotkeys.apply(this.settings.hotkeys, this.state.visible)
    if (this.state.visible) showOverlay(this.overlay, this.placement())

    await this.reloadLibrary()
    await this.locate()
    await this.startGsi()
    setInterval(() => this.refreshGameStatus(), 15_000)

    this.editor = createEditorWindow()
    this.editor.once('ready-to-show', () => this.editor?.show())
    this.tray = createTray({
      onOpenEditor: () => this.openEditor(),
      onTogglePanel: () => this.dispatch({ kind: 'toggle' }),
      onQuit: () => app.quit()
    })
    app.on('will-quit', () => {
      this.hotkeys.dispose()
      this.tray?.destroy()
      void this.gsi?.close()
    })
  }

  openEditor(): void {
    if (!this.editor || this.editor.isDestroyed()) return
    if (this.editor.isMinimized()) this.editor.restore()
    this.editor.show()
    this.editor.focus()
  }

  dispatch(event: OverlayEvent): void {
    const prev = this.state
    this.state = reduceOverlay(prev, event, this.snapshot)
    if (prev === this.state) return
    if (prev.visible !== this.state.visible) {
      this.hotkeys.apply(this.settings.hotkeys, this.state.visible)
      if (this.overlay) {
        if (this.state.visible) showOverlay(this.overlay, this.placement())
        else this.overlay.hide()
      }
      this.pushStatus()
    }
    this.pushModel()
  }

  async reloadLibrary(): Promise<void> {
    this.snapshot = await loadLibrary(this.settings.libraryPath)
    // Drop views that no longer exist (deleted lineups, fewer pages) so hotkeys match the screen.
    this.dispatch({ kind: 'reconcile' })
    this.pushModel()
  }

  async updateSettings(next: Settings): Promise<void> {
    const prev = this.settings
    this.settings = next
    await saveSettings(this.settingsFile, next)
    if (prev.libraryPath !== next.libraryPath) await this.reloadLibrary()
    if (prev.cs2Path !== next.cs2Path) await this.refreshGsiConfig()
    if (prev.panel.mode !== next.panel.mode) {
      this.dispatch({ kind: 'setVisible', visible: next.panel.mode === 'second-monitor' })
    }
    this.applyPlacement()
    this.hotkeys.check(next.hotkeys)
    this.hotkeys.apply(next.hotkeys, this.state.visible)
    this.pushModel()
    this.pushStatus()
  }

  async installGsiConfig(): Promise<void> {
    const cs2 = this.cs2Path
    if (!cs2) throw new Error('CS2 folder not found. Pick it manually first.')
    await installGsiConfig(cs2, this.settings.gsi.port, this.settings.gsi.token)
    this.restartCs2Needed = true
    await this.refreshGsiConfig()
  }

  status(): AppStatus {
    return {
      game: this.gameStatus,
      map: this.state.map,
      side: this.state.side,
      steamPath: this.steamPath,
      cs2Path: this.cs2Path,
      gsiConfig: this.gsiConfig,
      gsiPort: this.settings.gsi.port,
      restartCs2Needed: this.restartCs2Needed,
      hotkeyFailures: this.hotkeys.failures(),
      panelVisible: this.state.visible
    }
  }

  private placement(): PanelPlacement {
    const { displayId, corner, width } = this.settings.panel
    return { displayId, corner, width }
  }

  private applyPlacement(): void {
    if (this.overlay) placeOverlay(this.overlay, this.placement())
  }

  private async locate(): Promise<void> {
    this.steamPath = await findSteamPath()
    if (this.steamPath) {
      this.detectedCs2Path = await findCs2Path(this.steamPath)
      this.screenshotDirs = await findSteamScreenshotDirs(this.steamPath)
    }
    await this.refreshGsiConfig()
  }

  private async refreshGsiConfig(): Promise<void> {
    this.gsiConfig = await gsiConfigStatus(this.cs2Path, this.settings.gsi.port, this.settings.gsi.token)
    this.pushStatus()
  }

  private async startGsi(): Promise<void> {
    this.gsi = await startGsiServer({
      port: this.settings.gsi.port,
      token: this.settings.gsi.token,
      fallbackToRandomPort: true,
      onUpdate: (u) => this.onGsi(u)
    })
    if (this.gsi.port !== this.settings.gsi.port) {
      console.warn(`[gsi] port ${this.settings.gsi.port} in use, using ${this.gsi.port}`)
      const wasInstalled = this.gsiConfig === 'installed'
      this.settings = { ...this.settings, gsi: { ...this.settings.gsi, port: this.gsi.port } }
      await saveSettings(this.settingsFile, this.settings)
      if (wasInstalled && this.cs2Path) {
        await installGsiConfig(this.cs2Path, this.gsi.port, this.settings.gsi.token)
        this.restartCs2Needed = true
      }
      await this.refreshGsiConfig()
    }
  }

  private onGsi(update: GsiUpdate): void {
    const changed = this.tracker.update(update, Date.now())
    if (this.restartCs2Needed) {
      this.restartCs2Needed = false
      this.pushStatus()
    }
    this.refreshGameStatus()
    if (changed) this.dispatch({ kind: 'game', map: this.tracker.map, side: this.tracker.side })
  }

  private refreshGameStatus(): void {
    const next = this.tracker.status(Date.now())
    if (next === this.gameStatus) return
    this.gameStatus = next
    this.pushModel()
    this.pushStatus()
  }

  pushModel(): void {
    if (!this.overlay || this.overlay.isDestroyed()) return
    const model = buildOverlayModel(this.state, this.snapshot, this.gameStatus, {
      opacity: this.settings.panel.opacity,
      hotkeys: this.settings.hotkeys
    })
    this.overlay.webContents.send(IPC.overlayModel, model)
  }

  pushStatus(): void {
    if (!this.editor || this.editor.isDestroyed()) return
    this.editor.webContents.send(IPC.statusChanged, this.status())
  }

  /** Test/dev hook used by dev-capture. */
  getOverlayWindow(): BrowserWindow | null {
    return this.overlay
  }

  getEditorWindow(): BrowserWindow | null {
    return this.editor
  }
}
```

- [ ] **Step 6: Dev capture hook**

Lets a developer (or an agent without a screen) render the overlay and editor to PNGs. Inactive unless `CS2L_CAPTURE_DIR` is set.

`src/main/dev-capture.ts`:
```ts
import { app } from 'electron'
import { mkdir, writeFile } from 'fs/promises'
import { join } from 'path'
import { hotkeyToEvent, HOTKEY_ACTIONS, type HotkeyAction } from '@shared/hotkeys'
import type { Side } from '@shared/types'
import type { AppController } from './controller'

/**
 * CS2L_CAPTURE_DIR=<dir>          enable; writes overlay.png and editor.png there, then quits
 * CS2L_CAPTURE_GAME=de_mirage:T   optional fake game state
 * CS2L_CAPTURE_ACTIONS=pin2,nextLineup   optional hotkey actions to run before capturing
 */
export function maybeRunDevCapture(controller: AppController): void {
  const dir = process.env['CS2L_CAPTURE_DIR']
  if (!dir) return
  setTimeout(async () => {
    try {
      controller.dispatch({ kind: 'setVisible', visible: true })
      const game = process.env['CS2L_CAPTURE_GAME']
      if (game) {
        const [map, side] = game.split(':')
        controller.dispatch({ kind: 'game', map, side: side === 'CT' ? 'CT' : ('T' as Side) })
      }
      for (const raw of (process.env['CS2L_CAPTURE_ACTIONS'] ?? '').split(',').filter(Boolean)) {
        if ((HOTKEY_ACTIONS as readonly string[]).includes(raw)) {
          controller.dispatch(hotkeyToEvent(raw as HotkeyAction))
        }
      }
      await new Promise((r) => setTimeout(r, 1500))
      await mkdir(dir, { recursive: true })
      const overlay = controller.getOverlayWindow()
      if (overlay) await writeFile(join(dir, 'overlay.png'), (await overlay.webContents.capturePage()).toPNG())
      const editor = controller.getEditorWindow()
      if (editor) await writeFile(join(dir, 'editor.png'), (await editor.webContents.capturePage()).toPNG())
    } catch (err) {
      console.error('[dev-capture]', err)
    } finally {
      app.quit()
    }
  }, 3000)
}
```

- [ ] **Step 7: App entry**

`src/main/index.ts`:
```ts
import { app } from 'electron'
import { randomBytes } from 'crypto'
import { join } from 'path'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { AppController } from './controller'
import { maybeRunDevCapture } from './dev-capture'
import { registerLineupScheme } from './protocol'
import { defaultSettings, loadSettings, saveSettings } from './settings'

app.setPath('userData', join(app.getPath('appData'), 'cs2-lineups'))
registerLineupScheme()

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  let controller: AppController | null = null
  app.on('second-instance', () => controller?.openEditor())

  app.whenReady().then(async () => {
    electronApp.setAppUserModelId('com.cs2lineups.app')
    app.on('browser-window-created', (_, w) => optimizer.watchWindowShortcuts(w))

    const settingsFile = join(app.getPath('userData'), 'settings.json')
    const defaults = defaultSettings({
      documentsDir: app.getPath('documents'),
      token: randomBytes(16).toString('hex')
    })
    const settings = await loadSettings(settingsFile, defaults)
    await saveSettings(settingsFile, settings)

    controller = new AppController(settingsFile, settings)
    await controller.start()
    maybeRunDevCapture(controller)
  })

  // Keep running in the tray when the editor is closed.
  app.on('window-all-closed', () => {})
}
```

- [ ] **Step 8: Preload**

`src/preload/index.ts`:
```ts
import { contextBridge, ipcRenderer } from 'electron'
import { IPC, type EditorApi, type OverlayApi } from '../shared/ipc'
import type { OverlayModel } from '../shared/overlay-model'
import type { AppStatus } from '../shared/status'

function subscribe<T>(channel: string, cb: (value: T) => void): () => void {
  const listener = (_e: Electron.IpcRendererEvent, value: T): void => cb(value)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const overlayApi: OverlayApi = {
  ready: () => ipcRenderer.send(IPC.overlayReady),
  onModel: (cb) => subscribe<OverlayModel>(IPC.overlayModel, cb)
}

const editorApi: EditorApi = {
  getStatus: () => ipcRenderer.invoke(IPC.statusGet),
  onStatus: (cb) => subscribe<AppStatus>(IPC.statusChanged, cb)
}

contextBridge.exposeInMainWorld('overlayApi', overlayApi)
contextBridge.exposeInMainWorld('api', editorApi)
```

`src/preload/index.d.ts`:
```ts
import type { EditorApi, OverlayApi } from '../shared/ipc'

declare global {
  interface Window {
    overlayApi: OverlayApi
    api: EditorApi
  }
}
```

- [ ] **Step 9: Overlay renderer**

`src/renderer/overlay.html`:
```html
<!doctype html>
<html>
  <head>
    <meta charset="UTF-8" />
    <title>CS2 Lineups overlay</title>
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: lineup:"
    />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/overlay/main.tsx"></script>
  </body>
</html>
```

`src/renderer/src/overlay/main.tsx`:
```tsx
import './overlay.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { OverlayApp } from './OverlayApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <OverlayApp />
  </StrictMode>
)
```

`src/renderer/src/overlay/OverlayApp.tsx`:
```tsx
import { useEffect, useState } from 'react'
import type { OverlayModel } from '@shared/overlay-model'
import { UTILITY_LABELS, UTILITY_TYPES } from '@shared/types'
import { LineupView } from './LineupView'
import { RadarView } from './RadarView'

const BADGE_TEXT = { 'no-game-data': 'no game data', stale: 'CS2 not sending data' } as const

export function OverlayApp(): React.JSX.Element | null {
  const [model, setModel] = useState<OverlayModel | null>(null)

  useEffect(() => {
    const off = window.overlayApi.onModel(setModel)
    window.overlayApi.ready()
    return off
  }, [])

  if (!model) return null
  const { body, hints } = model

  let right = ''
  if (model.badge !== 'none') right = BADGE_TEXT[model.badge]
  else if (body.kind === 'radar' && body.pageCount > 1) right = `page ${body.page + 1} of ${body.pageCount}`
  else if (body.kind === 'lineup') right = `${body.lineup.spotName} - ${body.index + 1} of ${body.total}`

  let keys = `${hints.cycleType} type - ${hints.toggle} hide`
  if (body.kind === 'radar') {
    keys = `${hints.cycleType} type - ${hints.pins} open${body.pageCount > 1 ? ` - ${hints.nextPage} more pins` : ''} - ${hints.toggle} hide`
  } else if (body.kind === 'lineup') {
    keys = `${body.total > 1 ? `${hints.nextLineup}/${hints.prevLineup} other lineups - ` : ''}${hints.back} back - ${hints.toggle} hide`
  }

  return (
    <div className="panel" style={{ '--panel-alpha': model.opacity } as React.CSSProperties}>
      <header className="head">
        <span>
          {model.mapName ?? 'No map'} - {model.side}
        </span>
        <span className={model.badge !== 'none' ? 'badge' : 'muted'}>{right}</span>
      </header>
      <nav className="types">
        {UTILITY_TYPES.map((t) => (
          <span key={t} className={t === model.type ? 'on' : ''}>
            {UTILITY_LABELS[t]}
          </span>
        ))}
      </nav>
      <main className="body">
        {body.kind === 'message' && <p className="message">{body.text}</p>}
        {body.kind === 'radar' && <RadarView radarUrl={body.radarUrl} pins={body.pins} />}
        {body.kind === 'lineup' && <LineupView lineup={body.lineup} />}
      </main>
      <footer className="keys">{keys}</footer>
    </div>
  )
}
```

`src/renderer/src/overlay/RadarView.tsx`:
```tsx
import type { PinView } from '@shared/overlay-model'

export function RadarView(props: { radarUrl: string; pins: PinView[] }): React.JSX.Element {
  return (
    <div className="radar-wrap">
      <div className="radar">
        <img src={props.radarUrl} alt="" />
        {props.pins.map((p) => (
          <div key={p.n} className="pin" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}>
            <span className="num">{p.n}</span>
            <span className="name">{p.name}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
```

`src/renderer/src/overlay/LineupView.tsx`:
```tsx
import type { LineupView as LineupModel } from '@shared/overlay-model'
import { CLICK_LABELS, MOVEMENT_LABELS } from '@shared/types'

export function LineupView({ lineup }: { lineup: LineupModel }): React.JSX.Element {
  return (
    <div className="lineup">
      <h1 className="title">{lineup.title}</h1>
      <div className="shots">
        <figure>
          <img src={lineup.positionUrl} alt="" />
          <figcaption>Stand here</figcaption>
        </figure>
        <figure>
          <img src={lineup.aimUrl} alt="" />
          <figcaption>Aim here</figcaption>
        </figure>
      </div>
      <div className="chips">
        {lineup.jump && <span className="chip">Jump throw</span>}
        <span className="chip">{MOVEMENT_LABELS[lineup.movement]}</span>
        <span className="chip">{CLICK_LABELS[lineup.click]}</span>
      </div>
      {lineup.note && <p className="note">{lineup.note}</p>}
    </div>
  )
}
```

`src/renderer/src/overlay/overlay.css`:
```css
* {
  box-sizing: border-box;
}
html,
body,
#root {
  margin: 0;
  height: 100%;
  background: transparent;
  overflow: hidden;
  font-family: system-ui, 'Segoe UI', sans-serif;
}
.panel {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid #3b434b;
  background: rgba(15, 17, 20, var(--panel-alpha, 0.9));
  color: #e3e8ec;
  font-size: 13px;
}
.head {
  display: flex;
  justify-content: space-between;
  font-weight: 600;
}
.muted {
  color: #8d98a3;
  font-weight: 400;
}
.badge {
  color: #f2c14e;
  font-weight: 600;
}
.types {
  display: flex;
  gap: 6px;
}
.types span {
  padding: 1px 10px;
  border: 1px solid #3b434b;
  border-radius: 10px;
  color: #8d98a3;
  font-size: 12px;
}
.types span.on {
  background: #e3e8ec;
  border-color: #e3e8ec;
  color: #14171b;
}
.body {
  flex: 1;
  min-height: 0;
  display: flex;
}
.message {
  margin: auto;
  color: #b9c2ca;
  text-align: center;
  padding: 0 12px;
}
.radar-wrap {
  flex: 1;
  min-height: 0;
  display: flex;
  justify-content: center;
}
.radar {
  position: relative;
  height: 100%;
  aspect-ratio: 1;
  max-width: 100%;
}
.radar img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}
.pin {
  position: absolute;
  transform: translate(-50%, -50%);
  display: flex;
  align-items: center;
  gap: 4px;
  pointer-events: none;
}
.pin .num {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #e3e8ec;
  color: #14171b;
  font-weight: 700;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.6);
}
.pin .name {
  font-size: 11px;
  text-shadow: 0 1px 2px #000;
}
.lineup {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  min-height: 0;
}
.title {
  font-size: 15px;
  margin: 0;
}
.shots {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.shots figure {
  margin: 0;
}
.shots img {
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: 4px;
  display: block;
  background: #2b3138;
}
.shots figcaption {
  font-size: 11px;
  color: #8d98a3;
  margin-top: 3px;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.chip {
  background: #262c33;
  border: 1px solid #3b434b;
  border-radius: 10px;
  padding: 1px 9px;
  font-size: 12px;
}
.note {
  margin: 0;
  color: #b9c2ca;
}
.keys {
  color: #8d98a3;
  font-size: 11px;
  border-top: 1px solid #2b3138;
  padding-top: 6px;
}
```

- [ ] **Step 10: Editor placeholder renderer**

`src/renderer/editor.html`:
```html
<!doctype html>
<html>
  <head>
    <meta charset="UTF-8" />
    <title>CS2 Lineups</title>
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: lineup:"
    />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/editor/main.tsx"></script>
  </body>
</html>
```

`src/renderer/src/editor/main.tsx`:
```tsx
import './editor.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { EditorApp } from './EditorApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <EditorApp />
  </StrictMode>
)
```

`src/renderer/src/editor/EditorApp.tsx`:
```tsx
import { useEffect, useState } from 'react'
import { mapDisplayName } from '@shared/maps'
import type { AppStatus } from '@shared/status'

const GAME_TEXT = { never: 'No game data yet', live: 'Receiving game data', stale: 'CS2 not sending data' } as const

export function EditorApp(): React.JSX.Element {
  const [status, setStatus] = useState<AppStatus | null>(null)

  useEffect(() => {
    void window.api.getStatus().then(setStatus)
    return window.api.onStatus(setStatus)
  }, [])

  return (
    <main className="placeholder">
      <h1>CS2 Lineups</h1>
      {status && (
        <dl>
          <dt>Game</dt>
          <dd>{GAME_TEXT[status.game]}</dd>
          <dt>Map / side</dt>
          <dd>
            {status.map ? mapDisplayName(status.map) : 'none'} - {status.side}
          </dd>
          <dt>CS2 folder</dt>
          <dd>{status.cs2Path ?? 'not found'}</dd>
          <dt>Game data config</dt>
          <dd>{status.gsiConfig}</dd>
          <dt>Hotkey problems</dt>
          <dd>{status.hotkeyFailures.length ? status.hotkeyFailures.join(', ') : 'none'}</dd>
        </dl>
      )}
      <p>The lineup editor arrives in the next build.</p>
    </main>
  )
}
```

`src/renderer/src/editor/editor.css`:
```css
* {
  box-sizing: border-box;
}
body {
  margin: 0;
  font-family: system-ui, 'Segoe UI', sans-serif;
  background: #f4f5f7;
  color: #1c2127;
}
.placeholder {
  max-width: 640px;
  margin: 40px auto;
}
.placeholder dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 6px 16px;
}
.placeholder dt {
  color: #5c6670;
}
.placeholder dd {
  margin: 0;
}
```

- [ ] **Step 11: Dev scripts**

`scripts/fake-gsi.mjs`:
```js
// Usage: npm run fake-gsi -- <map> <T|CT> [--spectating]
// Posts one fake CS2 Game State Integration payload to the running app.
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

function userDataDir() {
  if (process.platform === 'win32') return join(process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'), 'cs2-lineups')
  if (process.platform === 'darwin') return join(homedir(), 'Library', 'Application Support', 'cs2-lineups')
  return join(process.env.XDG_CONFIG_HOME ?? join(homedir(), '.config'), 'cs2-lineups')
}

const [map = 'de_mirage', side = 'T'] = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const spectating = process.argv.includes('--spectating')
const settings = JSON.parse(readFileSync(join(userDataDir(), 'settings.json'), 'utf8'))
const me = '76561198000000001'

const payload = {
  provider: { name: 'Counter-Strike 2', appid: 730, steamid: me },
  map: { name: map, phase: 'live' },
  player: { steamid: spectating ? '76561198000000999' : me, team: side },
  auth: { token: settings.gsi.token }
}

const res = await fetch(`http://127.0.0.1:${settings.gsi.port}/gsi`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(payload)
})
console.log(`POST ${map} ${side}${spectating ? ' (spectating)' : ''} -> ${res.status}`)
```

`scripts/make-sample-library.mjs`:
```js
// Usage: npm run sample-library -- [--use]
// Writes a sample library (Mirage, generated images) to <userData>/sample-library.
// --use also points settings.json at it. Images are PNG data saved with .jpg names;
// browsers and Electron sniff the real format, which is fine for development.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { deflateSync, crc32 } from 'node:zlib'

function userDataDir() {
  if (process.platform === 'win32') return join(process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'), 'cs2-lineups')
  if (process.platform === 'darwin') return join(homedir(), 'Library', 'Application Support', 'cs2-lineups')
  return join(process.env.XDG_CONFIG_HOME ?? join(homedir(), '.config'), 'cs2-lineups')
}

function png(width, height, pixel) {
  const raw = Buffer.alloc((width * 3 + 1) * height)
  let o = 0
  for (let y = 0; y < height; y++) {
    raw[o++] = 0
    for (let x = 0; x < width; x++) {
      const [r, g, b] = pixel(x, y)
      raw[o++] = r
      raw[o++] = g
      raw[o++] = b
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(td) >>> 0)
    return Buffer.concat([len, td, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 2
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ])
}

const radar = png(512, 512, (x, y) => {
  const grid = x % 64 === 0 || y % 64 === 0
  const shade = 40 + Math.round((x + y) / 32)
  return grid ? [90, 98, 106] : [shade, shade + 6, shade + 12]
})
const shot = (r, g, b) => png(320, 180, (x, y) => (Math.abs(x - 160) < 2 || Math.abs(y - 90) < 2 ? [255, 255, 255] : [r, g, b]))

const spots = [
  { id: 'jungle', name: 'Jungle', x: 0.22, y: 0.18 },
  { id: 'ct', name: 'CT', x: 0.12, y: 0.32 },
  { id: 'stairs', name: 'Stairs', x: 0.4, y: 0.2 },
  { id: 'window', name: 'Window', x: 0.5, y: 0.45 },
  { id: 'short', name: 'Short', x: 0.62, y: 0.6 },
  { id: 'market', name: 'Market', x: 0.78, y: 0.82 },
  { id: 'kitchen', name: 'Kitchen', x: 0.86, y: 0.7 },
  { id: 'arches', name: 'Arches', x: 0.75, y: 0.5 },
  { id: 'connector', name: 'Connector', x: 0.35, y: 0.38 },
  { id: 'top-mid', name: 'Top mid', x: 0.6, y: 0.3 },
  { id: 'palace', name: 'Palace', x: 0.3, y: 0.05 }
]

const lineups = [
  ...spots.map((s, i) => ({ spotId: s.id, title: `${s.name} smoke`, side: 'T', type: 'smoke', color: [60 + i * 15, 80, 120] })),
  { spotId: 'window', title: 'Window from top mid', side: 'T', type: 'smoke', color: [140, 70, 70] },
  { spotId: 'ct', title: 'CT pop flash', side: 'T', type: 'flash', color: [150, 150, 60] },
  { spotId: 'short', title: 'Short molly', side: 'CT', type: 'molly', color: [170, 90, 40] }
]

const root = join(userDataDir(), 'sample-library')
const mapDir = join(root, 'de_mirage')
mkdirSync(join(mapDir, 'lineups'), { recursive: true })
writeFileSync(join(mapDir, 'radar.png'), radar)
writeFileSync(join(mapDir, 'spots.json'), JSON.stringify({ schemaVersion: 1, spots }, null, 2) + '\n')

lineups.forEach((l, i) => {
  const id = `sample-${String(i).padStart(4, '0')}-0000-0000-000000000000`
  const folder = `${l.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${id.slice(0, 4)}`
  const dir = join(mapDir, 'lineups', folder)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'position.jpg'), shot(...l.color))
  writeFileSync(join(dir, 'aim.jpg'), shot(l.color[2], l.color[1], l.color[0]))
  const lineup = {
    schemaVersion: 1,
    id,
    title: l.title,
    side: l.side,
    type: l.type,
    spotId: l.spotId,
    movement: 'stand',
    jump: i % 2 === 0,
    click: 'left',
    note: i % 3 === 0 ? 'Sample note: line the crosshair up with the corner.' : ''
  }
  writeFileSync(join(dir, 'lineup.json'), JSON.stringify(lineup, null, 2) + '\n')
})

console.log(`Sample library written to ${root}`)

if (process.argv.includes('--use')) {
  const file = join(userDataDir(), 'settings.json')
  if (!existsSync(file)) {
    console.log('Run the app once first so settings.json exists, then re-run with --use.')
    process.exit(1)
  }
  const settings = JSON.parse(readFileSync(file, 'utf8'))
  settings.libraryPath = root
  writeFileSync(file, JSON.stringify(settings, null, 2) + '\n')
  console.log('settings.json now points at the sample library. Restart the app.')
}
```

- [ ] **Step 12: Typecheck, test, build**

Run: `npm test && npm run build`
Expected: all tests pass; typecheck passes; `out/renderer/overlay.html` and `out/renderer/editor.html` exist.

- [ ] **Step 13: Visual check with the capture hook (macOS)**

```bash
env -u ELECTRON_RUN_AS_NODE CS2L_CAPTURE_DIR=<scratchpad>/captures/cap1 npx electron-vite preview &   # first run creates settings.json, then quits
wait
npm run sample-library -- --use
env -u ELECTRON_RUN_AS_NODE CS2L_CAPTURE_DIR=<scratchpad>/captures/cap2 CS2L_CAPTURE_GAME=de_mirage:T npx electron-vite preview; true
env -u ELECTRON_RUN_AS_NODE CS2L_CAPTURE_DIR=<scratchpad>/captures/cap3 CS2L_CAPTURE_GAME=de_mirage:T CS2L_CAPTURE_ACTIONS=pin5 npx electron-vite preview; true
env -u ELECTRON_RUN_AS_NODE CS2L_CAPTURE_DIR=<scratchpad>/captures/cap4 CS2L_CAPTURE_GAME=de_mirage:T CS2L_CAPTURE_ACTIONS=nextPage npx electron-vite preview; true
```
Expected: `<scratchpad>/captures/cap2/overlay.png` shows the Mirage radar with pins 1-9 and "page 1 of 2"; `<scratchpad>/captures/cap3/overlay.png` shows a lineup view ("Window" spot, "1 of 2" if pin 5 is Window; otherwise any lineup view) with two images and chips; `<scratchpad>/captures/cap4/overlay.png` shows pins 1-2 on page 2. `editor.png` shows the status placeholder. Report the PNG paths so the controller can look at them. If `electron-vite preview` does not exit on its own after the app quits, stop it with Ctrl+C / kill. If capture produces blank images because the window is transparent and unshown, note it and move on (do not change product code to work around it).

- [ ] **Step 14: Commit**

```bash
git add -A
git commit -m "Wire controller, overlay UI, tray and dev scripts"
```

---

## Self-review notes (Part A)

- Spec coverage in Part A: architecture modules (Tasks 4-12), data model (Tasks 3, 10), game state rules (Task 7, 12), overlay views and rules (Tasks 4, 6, 12), hotkey rules (Tasks 5, 9, 12), placement (Tasks 1, 2, 12), error handling for GSI port/token, hotkeys, invalid files, missing radar (Tasks 6-12), dev fake-gsi (Task 12), go/no-go build (Task 2).
- Deferred to Part B: editor UI (add/edit lineups, screenshot picker, spot picker, spots management, radar import, problems list), setup page, settings page (hotkey rebinding, panel options, folders, library path), first-run guidance texts (Fullscreen Windowed, Steam overlay for F12, Num Lock), README and final packaging.
- Spec deviation: an invalid `spots.json` makes the map's spots empty (overlay then shows "No lineups ..."), instead of the no-radar message. Update the spec's error table in Part B.
