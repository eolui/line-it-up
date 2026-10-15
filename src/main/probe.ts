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
