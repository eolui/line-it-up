import { Menu, nativeImage, Tray } from 'electron'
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

export function createTray(actions: TrayActions): Tray {
  const tray = new Tray(trayImage())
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
