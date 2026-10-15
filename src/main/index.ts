import { app } from 'electron'
import { electronApp } from '@electron-toolkit/utils'
import { startProbe, type ProbeHandle } from './probe'

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  let probe: ProbeHandle | null = null

  app.on('second-instance', () => probe?.focusControl())

  app.whenReady().then(() => {
    electronApp.setAppUserModelId('com.cs2lineups.app')
    probe = startProbe()
  })

  app.on('window-all-closed', () => app.quit())
}
