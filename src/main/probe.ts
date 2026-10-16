import { app, BrowserWindow, globalShortcut, ipcMain } from 'electron'
import { PROBE_KEYS, type ProbeConfig, type ProbeKey, type ProbeState } from '@shared/probe'
import { listDisplays } from './displays'
import { loadPage, PRELOAD_PATH } from './windows/load-page'
import {
  createOverlayWindow,
  showOverlay,
  watchDisplayChanges,
  type PanelPlacement
} from './windows/overlay-window'

const PANEL_WIDTH = 520
const TOGGLE_DEBOUNCE_MS = 150
const TOGGLE_KEYS: ProbeKey[] = ['f6', 'ctrlF6', 'shiftF6']

export interface ProbeHandle {
  focusControl(): void
}

export function startProbe(): ProbeHandle {
  const zero = (): Record<ProbeKey, number> =>
    Object.fromEntries(PROBE_KEYS.map((k) => [k.key, 0])) as Record<ProbeKey, number>
  const none = (): Record<ProbeKey, boolean> =>
    Object.fromEntries(PROBE_KEYS.map((k) => [k.key, false])) as Record<ProbeKey, boolean>

  const state: ProbeState = {
    mode: 'overlay',
    displayId: null,
    corner: 'top-right',
    visible: false,
    counts: zero(),
    registered: none(),
    errors: []
  }

  const placement = (): PanelPlacement => ({
    displayId: state.displayId,
    corner: state.corner,
    width: PANEL_WIDTH
  })

  const overlay = createOverlayWindow('probe', { view: 'overlay' })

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

  const addError = (message: string): void => {
    state.errors.push(message)
    broadcast()
  }

  for (const [name, w] of [
    ['panel', overlay],
    ['control window', control]
  ] as const) {
    w.webContents.on('did-fail-load', (_e, code, desc, url) =>
      addError(`The ${name} failed to load (${code} ${desc}) ${url}`)
    )
    w.webContents.on('render-process-gone', (_e, details) =>
      addError(`The ${name} renderer stopped (${details.reason})`)
    )
  }

  const syncVisible = (): void => {
    state.visible = !overlay.isDestroyed() && overlay.isVisible()
  }

  const setVisible = (visible: boolean): void => {
    if (visible) showOverlay(overlay, placement())
    else overlay.hide()
    syncVisible()
    broadcast()
  }

  let lastToggle = 0
  const toggle = (): void => {
    const now = Date.now()
    if (now - lastToggle < TOGGLE_DEBOUNCE_MS) {
      broadcast()
      return
    }
    lastToggle = now
    setVisible(!overlay.isVisible())
  }

  for (const { key, accelerator } of PROBE_KEYS) {
    try {
      state.registered[key] = globalShortcut.register(accelerator, () => {
        state.counts[key]++
        if (TOGGLE_KEYS.includes(key)) toggle()
        else broadcast()
      })
    } catch (err) {
      state.registered[key] = false
      addError(`Registering ${accelerator} threw: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  watchDisplayChanges(overlay, placement)

  ipcMain.handle('probe:get-state', () => state)
  ipcMain.handle('probe:displays', () => listDisplays())
  ipcMain.handle('probe:apply', (_e, config: ProbeConfig) => {
    state.mode = config.mode
    state.displayId = config.displayId
    state.corner = config.corner
    setVisible(config.mode === 'second-monitor')
  })
  ipcMain.handle('probe:show', () => setVisible(true))
  ipcMain.on('probe:quit', () => app.quit())

  app.on('will-quit', () => globalShortcut.unregisterAll())

  return {
    focusControl: () => {
      if (control.isDestroyed()) return
      if (control.isMinimized()) control.restore()
      control.show()
      control.focus()
    }
  }
}
