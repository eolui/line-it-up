import { app, BrowserWindow, nativeTheme, screen } from 'electron'
import { loadPage, lockNavigation, PRELOAD_PATH, windowArg } from './load-page'

let quitting = false
app.on('before-quit', () => {
  quitting = true
})

export function createEditorWindow(query: Record<string, string> = {}): BrowserWindow {
  const { workArea } = screen.getPrimaryDisplay()
  const win = new BrowserWindow({
    width: Math.min(1320, workArea.width - 40),
    height: Math.min(880, workArea.height - 40),
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    title: 'Line It Up',
    // --bg in editor.css, so resizing does not flash white.
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#16191d' : '#f4f5f7',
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
