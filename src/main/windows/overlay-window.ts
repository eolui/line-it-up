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

export function showOverlay(win: BrowserWindow, placement: PanelPlacement): void {
  placeOverlay(win, placement)
  win.showInactive()
  // Place again after showing so a mixed-DPI setup settles on the right size.
  placeOverlay(win, placement)
  win.setAlwaysOnTop(true, 'screen-saver')
}

export function watchDisplayChanges(win: BrowserWindow, getPlacement: () => PanelPlacement): void {
  const replace = (): void => {
    if (!win.isDestroyed() && win.isVisible()) placeOverlay(win, getPlacement())
  }
  screen.on('display-metrics-changed', replace)
  screen.on('display-added', replace)
  screen.on('display-removed', replace)
}
