import { app } from 'electron'
import { electronApp } from '@electron-toolkit/utils'
import { startProbe } from './probe'

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.cs2lineups.app')
  startProbe()
})

app.on('window-all-closed', () => app.quit())
