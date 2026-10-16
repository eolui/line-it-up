import { app, BrowserWindow, globalShortcut, ipcMain, type Tray } from 'electron'
import { hotkeyToEvent } from '@shared/hotkeys'
import { IPC } from '@shared/ipc'
import { buildOverlayModel } from '@shared/overlay-model'
import {
  initialOverlayState,
  reduceOverlay,
  type OverlayEvent,
  type OverlayState
} from '@shared/overlay-state'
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
    this.hotkeys = new HotkeyManager(electronRegistrar, (action) =>
      this.dispatch(hotkeyToEvent(action))
    )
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
    this.gsiConfig = await gsiConfigStatus(
      this.cs2Path,
      this.settings.gsi.port,
      this.settings.gsi.token
    )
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
