import { app, BrowserWindow } from 'electron'
import { loadPage, lockNavigation, PRELOAD_PATH, windowArg } from './load-page'

let quitting = false
app.on('before-quit', () => {
  quitting = true
})

export function createEditorWindow(query: Record<string, string> = {}): BrowserWindow {
  const win = new BrowserWindow({
    width: 1180,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    title: 'CS2 Lineups',
    webPreferences: {
      preload: PRELOAD_PATH,
      sandbox: true,
      additionalArguments: [windowArg('editor')]
    }
  })
  // Windows logoff/shutdown: without this the hide-on-close handler would block it.
  win.on('session-end', () => {
    quitting = true
  })
  win.on('close', (e) => {
    if (!quitting) {
      e.preventDefault()
      win.hide()
    }
  })
  lockNavigation(win)
  loadPage(win, 'editor', query)
  return win
}
