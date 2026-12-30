import { join } from 'path'
import { app, BrowserWindow, globalShortcut, ipcMain, nativeTheme, type Tray } from 'electron'
import { hotkeyToEvent } from '@shared/hotkeys'
import { messages, resolveLanguage, type Language, type Messages } from '@shared/i18n'
import { IPC } from '@shared/ipc'
import { isValidMapId, KNOWN_MAP_IDS } from '@shared/maps'
import { buildOverlayModel } from '@shared/overlay-model'
import {
  initialOverlayState,
  reduceOverlay,
  type OverlayEvent,
  type OverlayState
} from '@shared/overlay-state'
import type { Settings } from '@shared/settings'
import type { AppStatus, GameStatus, GsiConfigStatus } from '@shared/status'
import { EMPTY_SNAPSHOT, type LibrarySnapshot, type Side } from '@shared/types'
import { gsiConfigStatus, installGsiConfig } from './gsi/config-file'
import type { GsiUpdate } from './gsi/parse'
import { startGsiServer, type GsiServer } from './gsi/server'
import { GameTracker } from './gsi/tracker'
import { AutoPanel } from './auto-panel'
import { registerEditorIpc } from './editor-ipc'
import { HotkeyManager, type ShortcutRegistrar } from './hotkeys'
import { systemLanguage } from './language'
import { findBuiltinImages, type BuiltinImage, type BuiltinImages } from './library/builtin-radars'
import { loadLibrary } from './library/library'
import { findCs2Path, findSteamPath, findSteamScreenshotDirs } from './locator/locate'
import { handleLineupProtocol } from './protocol'
import { resourcesDir } from './resources-dir'
import { saveSettings } from './settings'
import { StartWithWindows } from './start-with-windows'
import { createTray, setTrayMenu, type TrayActions } from './tray'
import { createEditorWindow } from './windows/editor-window'
import {
  createOverlayWindow,
  placeOverlay,
  replaceVisible,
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
  private readonly trayActions: TrayActions = {
    onOpenEditor: () => this.openEditor(),
    onTogglePanel: () => this.dispatch({ kind: 'toggle' }),
    onQuit: () => app.quit()
  }
  private readonly systemLanguage = systemLanguage()
  private gsi: GsiServer | null = null
  private gameStatus: GameStatus = 'never'
  private steamPath: string | null = null
  private detectedCs2Path: string | null = null
  private screenshotDirs: string[] = []
  private gsiConfig: GsiConfigStatus = 'no-cs2'
  private restartCs2Needed = false
  private gsiError: string | null = null
  private startupComplete = false
  private loadGeneration = 0
  private settingsQueue: Promise<void> = Promise.resolve()
  private refreshTimer: ReturnType<typeof setInterval> | null = null
  private hotkeysSuspended = false
  private previewTimer: ReturnType<typeof setTimeout> | null = null
  private previewRestoreHidden = false
  private readonly resources = resourcesDir(app.getAppPath())
  /** The app's radar images, found at startup; empty when the folder is missing. */
  private builtinRadars: BuiltinImages = {}
  /** The build's callout maps (resources/callouts, private builds only), found at startup. */
  private builtinCallouts: BuiltinImages = {}

  /** Null outside the packaged Windows app, which has no exe to start. */
  private readonly startup =
    process.platform === 'win32' && app.isPackaged ? new StartWithWindows(process.execPath) : null
  private startWithWindows: boolean | null = null
  /** Set when Windows started the app, which then waits in the tray for a match. */
  private readonly autoPanel: AutoPanel | null

  constructor(
    private readonly settingsFile: string,
    private settings: Settings,
    private readonly startHidden = false
  ) {
    this.autoPanel = startHidden ? new AutoPanel() : null
    this.state = initialOverlayState({
      visible: !startHidden && settings.panel.mode === 'second-monitor',
      map: settings.fallback.map,
      side: settings.fallback.side
    })
    this.hotkeys = new HotkeyManager(electronRegistrar, (action) =>
      this.dispatch(hotkeyToEvent(action))
    )
  }

  get currentSettings(): Settings {
    return this.settings
  }

  private get language(): Language {
    return resolveLanguage(this.settings.language, this.systemLanguage)
  }

  /** The app's texts in the chosen language. */
  get messages(): Messages {
    return messages(this.language)
  }

  get librarySnapshot(): LibrarySnapshot {
    return this.snapshot
  }

  builtinRadar(map: string): BuiltinImage | undefined {
    return Object.hasOwn(this.builtinRadars, map) ? this.builtinRadars[map] : undefined
  }

  get cs2Path(): string | null {
    return this.settings.cs2Path ?? this.detectedCs2Path
  }

  get screenshotFolders(): string[] {
    return [...this.screenshotDirs, ...this.settings.extraScreenshotDirs]
  }

  async start(): Promise<void> {
    handleLineupProtocol(() => ({ library: this.settings.libraryPath, builtin: this.resources }))
    ipcMain.on(IPC.overlayReady, () => this.pushModel())
    registerEditorIpc(this)

    nativeTheme.themeSource = this.settings.theme
    // Synchronous setup first, so the tray and editor exist even if a later step fails.
    this.overlay = createOverlayWindow('overlay')
    this.applyPlacement()
    watchDisplayChanges(this.overlay, () => this.placement())
    this.hotkeys.check(this.settings.hotkeys)
    this.applyHotkeys()
    const capturePage = app.isPackaged ? undefined : process.env['CS2L_CAPTURE_EDITOR_PAGE']
    this.editor = createEditorWindow(capturePage ? { page: capturePage } : {})
    if (!this.startHidden) this.editor.once('ready-to-show', () => this.editor?.show())
    // Picks up a change made in Task Manager.
    this.editor.on('focus', () => void this.refreshStartup())
    // Resume hotkeys if the editor loses focus while capturing a new one.
    this.editor.on('blur', () => this.setHotkeysSuspended(false))
    this.editor.webContents.on('render-process-gone', () => this.setHotkeysSuspended(false))
    this.editor.webContents.on('did-start-loading', () => this.setHotkeysSuspended(false))
    this.tray = createTray(this.messages, this.trayActions)
    app.on('will-quit', () => {
      if (this.refreshTimer) clearInterval(this.refreshTimer)
      this.cancelPreview()
      this.hotkeys.dispose()
      this.tray?.destroy()
      void this.gsi?.close()
    })

    // Load the library before the first show so the panel does not flash "No radar".
    await this.step('radars', async () => {
      this.builtinRadars = await findBuiltinImages(join(this.resources, 'radars'), KNOWN_MAP_IDS)
      this.builtinCallouts = await findBuiltinImages(
        join(this.resources, 'callouts'),
        KNOWN_MAP_IDS
      )
      this.pushStatus()
    })
    await this.step('library', () => this.reloadLibrary())
    if (this.state.visible) showOverlay(this.overlay, this.placement())
    await this.step('locate', () => this.locate())
    await this.step('start with Windows', async () => {
      await this.startup?.repair()
      await this.refreshStartup()
    })
    this.startupComplete = true
    this.pushStatus()
    await this.step('gsi', () => this.startGsi())
    this.refreshTimer = setInterval(() => this.refreshGameStatus(), 15_000)
  }

  private async step(name: string, fn: () => Promise<void>): Promise<void> {
    try {
      await fn()
    } catch (err) {
      console.error(`[startup] ${name} failed`, err)
    }
  }

  openEditor(): void {
    if (!this.editor || this.editor.isDestroyed()) return
    if (this.editor.isMinimized()) this.editor.restore()
    this.editor.show()
    this.editor.focus()
  }

  dispatch(event: OverlayEvent): void {
    // The user's own toggle wins over a pending panel preview.
    if (event.kind === 'toggle') {
      this.cancelPreview()
      this.autoPanel?.onUserToggle()
    }
    const prev = this.state
    this.state = reduceOverlay(prev, event, this.snapshot)
    if (prev === this.state) return
    if (prev.visible !== this.state.visible) {
      this.applyHotkeys()
      if (this.overlay) {
        if (this.state.visible) showOverlay(this.overlay, this.placement())
        else this.overlay.hide()
      }
    }
    if (
      prev.visible !== this.state.visible ||
      prev.map !== this.state.map ||
      prev.side !== this.state.side
    ) {
      this.pushStatus()
    }
    this.pushModel()
  }

  async reloadLibrary(): Promise<void> {
    const generation = ++this.loadGeneration
    const snapshot = await loadLibrary(
      this.settings.libraryPath,
      this.builtinRadars,
      this.builtinCallouts
    )
    if (generation !== this.loadGeneration) return // a newer load superseded this one
    this.snapshot = snapshot
    // Drop views that no longer exist (deleted lineups, fewer pages) so hotkeys match the screen.
    this.dispatch({ kind: 'reconcile' })
    this.pushModel()
    this.pushLibrary()
  }

  /** Calls are serialized so overlapping saves cannot interleave. */
  updateSettings(next: Settings | ((cur: Settings) => Settings)): Promise<void> {
    const run = this.settingsQueue.then(() =>
      this.applySettings(typeof next === 'function' ? next(this.settings) : next)
    )
    this.settingsQueue = run.catch(() => {})
    return run
  }

  /** Records a fallback GSI port through the settings queue so it stays ordered with saves. */
  private setGsiPort(port: number): Promise<void> {
    const run = this.settingsQueue.then(() =>
      this.applySettings({ ...this.settings, gsi: { ...this.settings.gsi, port } }, true)
    )
    this.settingsQueue = run.catch(() => {})
    return run
  }

  private async applySettings(next: Settings, keepGsi = false): Promise<void> {
    const prev = this.settings
    // The GSI port is controller-owned (it may have fallen back); never take it from callers.
    if (!keepGsi) next = { ...next, gsi: prev.gsi }
    try {
      // Commit only after the file is written, so a failed save leaves the old settings live.
      await saveSettings(this.settingsFile, next)
      this.settings = next
      nativeTheme.themeSource = next.theme
      if (prev.language !== next.language && this.tray)
        setTrayMenu(this.tray, this.messages, this.trayActions)
      if (prev.libraryPath !== next.libraryPath) await this.reloadLibrary()
      if (prev.cs2Path !== next.cs2Path) await this.refreshGsiConfig()
      if (prev.panel.mode !== next.panel.mode) {
        this.cancelPreview()
        this.dispatch({ kind: 'setVisible', visible: next.panel.mode === 'second-monitor' })
      }
      this.applyPlacement()
      this.hotkeys.check(next.hotkeys)
      this.applyHotkeys()
      this.pushModel()
      this.pushStatus()
    } finally {
      this.pushSettings()
    }
  }

  async installGsiConfig(): Promise<void> {
    const cs2 = this.cs2Path
    if (!cs2) throw new Error('CS2 folder not found. Pick it manually first.')
    await installGsiConfig(cs2, this.settings.gsi.port, this.settings.gsi.token)
    this.restartCs2Needed = true
    await this.refreshGsiConfig()
  }

  private async refreshStartup(): Promise<void> {
    if (!this.startup) return
    const on = await this.startup.isOn()
    if (on === this.startWithWindows) return
    this.startWithWindows = on
    this.pushStatus()
  }

  async setStartWithWindows(on: boolean): Promise<void> {
    if (!this.startup) throw new Error('Only the installed Windows app can start with Windows.')
    try {
      await this.startup.set(on)
    } finally {
      await this.refreshStartup()
    }
  }

  status(): AppStatus {
    return {
      systemLanguage: this.systemLanguage,
      game: this.gameStatus,
      map: this.state.map,
      side: this.state.side,
      steamPath: this.steamPath,
      cs2Path: this.cs2Path,
      screenshotDirs: this.screenshotDirs,
      gsiConfig: this.gsiConfig,
      gsiPort: this.settings.gsi.port,
      gsiError: this.gsiError,
      restartCs2Needed: this.restartCs2Needed,
      hotkeyFailures: this.hotkeys.failures(),
      panelVisible: this.state.visible,
      startupComplete: this.startupComplete,
      startWithWindows: this.startWithWindows,
      builtinRadarMaps: Object.keys(this.builtinRadars),
      builtinCalloutMaps: Object.keys(this.builtinCallouts)
    }
  }

  private placement(): PanelPlacement {
    const { displayId, corner, width } = this.settings.panel
    return { displayId, corner, width }
  }

  private applyPlacement(): void {
    if (!this.overlay) return
    if (this.overlay.isVisible()) replaceVisible(this.overlay, this.placement())
    else placeOverlay(this.overlay, this.placement())
  }

  private async locate(): Promise<void> {
    this.steamPath = await findSteamPath()
    if (this.steamPath) {
      this.detectedCs2Path = await findCs2Path(this.steamPath)
      this.screenshotDirs = await findSteamScreenshotDirs(this.steamPath)
    }
    await this.refreshGsiConfig()
  }

  /** Looks for Steam accounts again (new logins since startup), publishing any change. */
  async refreshScreenshotDirs(): Promise<void> {
    if (!this.steamPath) return
    const dirs = await findSteamScreenshotDirs(this.steamPath)
    if (dirs.join('\n') === this.screenshotDirs.join('\n')) return
    this.screenshotDirs = dirs
    this.pushStatus()
  }

  private async refreshGsiConfig(): Promise<void> {
    this.gsiConfig = await gsiConfigStatus(
      this.cs2Path,
      this.settings.gsi.port,
      this.settings.gsi.token
    )
    this.pushStatus()
  }

  private async startGsi(): Promise<void> {
    try {
      this.gsi = await startGsiServer({
        port: this.settings.gsi.port,
        token: this.settings.gsi.token,
        fallbackToRandomPort: true,
        onUpdate: (u) => this.onGsi(u)
      })
      this.gsiError = null
    } catch (err) {
      this.gsiError = err instanceof Error ? err.message : String(err)
      this.pushStatus()
      throw err
    }
    if (this.gsi.port !== this.settings.gsi.port) {
      console.warn(`[gsi] port ${this.settings.gsi.port} in use, using ${this.gsi.port}`)
      const wasInstalled = this.gsiConfig === 'installed'
      try {
        await this.setGsiPort(this.gsi.port)
        if (wasInstalled && this.cs2Path) {
          await installGsiConfig(this.cs2Path, this.gsi.port, this.settings.gsi.token)
          this.restartCs2Needed = true
        }
      } finally {
        await this.refreshGsiConfig()
      }
    }
  }

  private onGsi(update: GsiUpdate): void {
    this.tracker.update(update, Date.now())
    // Dispatch on every payload; the reducer returns the same state when nothing changed.
    this.dispatch({ kind: 'game', map: this.tracker.map, side: this.tracker.side })
    this.refreshGameStatus()
    if (this.autoPanel?.onGame(update.map, this.state.visible)) {
      this.dispatch({ kind: 'setVisible', visible: true })
    }
    if (this.restartCs2Needed) {
      this.restartCs2Needed = false
      this.pushStatus()
    }
  }

  /** Dev/test hook: feeds an update through the same path as a real GSI payload. */
  simulateGsi(update: GsiUpdate): void {
    this.onGsi(update)
  }

  private refreshGameStatus(): void {
    const next = this.tracker.status(Date.now())
    if (next === this.gameStatus) return
    this.gameStatus = next
    if (next === 'stale' && this.autoPanel?.onGameGone()) {
      this.dispatch({ kind: 'setVisible', visible: false })
    }
    this.pushModel()
    this.pushStatus()
  }

  pushModel(): void {
    if (!this.overlay || this.overlay.isDestroyed()) return
    const model = buildOverlayModel(this.state, this.snapshot, this.gameStatus, {
      language: this.language,
      opacity: this.settings.panel.opacity,
      aimZoom: this.settings.panel.aimZoom,
      aimMarker: this.settings.panel.aimMarker,
      hotkeys: this.settings.hotkeys
    })
    this.overlay.webContents.send(IPC.overlayModel, model)
  }

  pushStatus(): void {
    if (!this.editor || this.editor.isDestroyed()) return
    this.editor.webContents.send(IPC.statusChanged, this.status())
  }

  private pushLibrary(): void {
    if (!this.editor || this.editor.isDestroyed()) return
    this.editor.webContents.send(IPC.libraryChanged, this.snapshot)
  }

  private pushSettings(): void {
    if (!this.editor || this.editor.isDestroyed()) return
    this.editor.webContents.send(IPC.settingsChanged, this.settings)
  }

  private applyHotkeys(): void {
    if (!this.hotkeysSuspended) this.hotkeys.apply(this.settings.hotkeys, this.state.visible)
  }

  async setFallback(map: string, side: Side): Promise<void> {
    if (typeof map !== 'string' || !isValidMapId(map)) throw new Error(`Invalid map id: ${map}`)
    if (side !== 'T' && side !== 'CT') throw new Error(`Invalid side: ${String(side)}`)
    await this.updateSettings((cur) => ({ ...cur, fallback: { map, side } }))
    if (this.gameStatus !== 'live') this.dispatch({ kind: 'game', map, side })
  }

  /** While the editor captures a new hotkey, release all global shortcuts so the key reaches it. */
  setHotkeysSuspended(suspended: boolean): void {
    if (this.hotkeysSuspended === suspended) return
    this.hotkeysSuspended = suspended
    if (suspended) {
      this.hotkeys.releaseAll()
    } else {
      this.hotkeys.check(this.settings.hotkeys)
      this.applyHotkeys()
      this.pushStatus()
    }
  }

  private cancelPreview(): void {
    if (this.previewTimer) clearTimeout(this.previewTimer)
    this.previewTimer = null
    this.previewRestoreHidden = false
  }

  /** Shows the panel for 5 seconds so placement can be checked. */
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

  /** Test/dev hook used by dev-capture. */
  getOverlayWindow(): BrowserWindow | null {
    return this.overlay
  }

  getEditorWindow(): BrowserWindow | null {
    return this.editor
  }
}
