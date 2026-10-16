import { app, BrowserWindow, shell } from 'electron'
import { loadPage, PRELOAD_PATH } from './load-page'

let quitting = false
app.on('before-quit', () => {
  quitting = true
})

export function createEditorWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1180,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    title: 'CS2 Lineups',
    webPreferences: { preload: PRELOAD_PATH, sandbox: false }
  })
  win.on('close', (e) => {
    if (!quitting) {
      e.preventDefault()
      win.hide()
    }
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url)
    return { action: 'deny' }
  })
  loadPage(win, 'editor')
  return win
}
