import { Menu, nativeImage, Tray } from 'electron'
import type { Messages } from '@shared/i18n'
import pngIcon from '../../resources/icon.png?asset'
import icoIcon from '../../build/icon.ico?asset'

export interface TrayActions {
  onOpenEditor: () => void
  onTogglePanel: () => void
  onQuit: () => void
}

function trayImage(): Electron.NativeImage {
  if (process.platform === 'win32') {
    const ico = nativeImage.createFromPath(icoIcon)
    if (!ico.isEmpty()) return ico
  }
  return nativeImage.createFromPath(pngIcon).resize({ width: 16, height: 16 })
}

/** Builds the menu; again after a language change. */
export function setTrayMenu(tray: Tray, t: Messages, actions: TrayActions): void {
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: t.tray.openEditor, click: actions.onOpenEditor },
      { label: t.tray.togglePanel, click: actions.onTogglePanel },
      { type: 'separator' },
      { label: t.tray.quit, click: actions.onQuit }
    ])
  )
}

export function createTray(t: Messages, actions: TrayActions): Tray {
  const tray = new Tray(trayImage())
  tray.setToolTip('Line It Up')
  setTrayMenu(tray, t, actions)
  tray.on('click', actions.onOpenEditor)
  return tray
}
