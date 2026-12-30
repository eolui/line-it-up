import { app, dialog, Menu } from 'electron'
import { randomBytes } from 'crypto'
import { existsSync } from 'fs'
import { join } from 'path'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { messages } from '@shared/i18n'
import { AppController } from './controller'
import { maybeRunDevCapture } from './dev-capture'
import { systemLanguage } from './language'
import { registerLineupScheme } from './protocol'
import { defaultSettings, loadSettings, saveSettings } from './settings'
import { HIDDEN_ARG } from './start-with-windows'

// Pinned to the folder from before the rename to Line It Up, so settings carry over.
app.setPath('userData', join(app.getPath('appData'), 'cs2-lineups'))
registerLineupScheme()
// No File/Edit/View menu (Alt would reveal reload and dev tools). macOS keeps the default menu,
// which provides copy and paste there.
if (process.platform !== 'darwin') Menu.setApplicationMenu(null)

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  let controller: AppController | null = null
  app.on('second-instance', (_, argv) => {
    if (!argv.includes(HIDDEN_ARG)) controller?.openEditor()
  })

  app
    .whenReady()
    .then(async () => {
      electronApp.setAppUserModelId('com.lineitup.app')
      app.on('browser-window-created', (_, w) => optimizer.watchWindowShortcuts(w))

      const settingsFile = join(app.getPath('userData'), 'settings.json')
      const defaults = defaultSettings({
        documentsDir: app.getPath('documents'),
        token: randomBytes(16).toString('hex'),
        exists: existsSync
      })
      const settings = await loadSettings(settingsFile, defaults)
      await saveSettings(settingsFile, settings)

      controller = new AppController(settingsFile, settings, process.argv.includes(HIDDEN_ARG))
      await controller.start()
      maybeRunDevCapture(controller)
    })
    .catch((err) => {
      dialog.showErrorBox(messages(systemLanguage()).dialogs.startFailed, String(err))
      app.quit()
    })

  // Keep running in the tray when the editor is closed.
  app.on('window-all-closed', () => {})
}
