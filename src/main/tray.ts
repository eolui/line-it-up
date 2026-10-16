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
