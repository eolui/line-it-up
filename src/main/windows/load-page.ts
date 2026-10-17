import { BrowserWindow, shell } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'

export const PRELOAD_PATH = join(__dirname, '../preload/index.js')

export function loadPage(
  win: BrowserWindow,
  page: string,
  query: Record<string, string> = {}
): void {
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (is.dev && devUrl) {
    const qs = new URLSearchParams(query).toString()
    void win.loadURL(`${devUrl}/${page}.html${qs ? `?${qs}` : ''}`)
  } else {
    void win.loadFile(join(__dirname, `../renderer/${page}.html`), { query })
  }
}

/** Renderer windows never navigate away; only https links open, in the system browser. */
export function lockNavigation(win: BrowserWindow): void {
  win.webContents.on('will-navigate', (e, url) => {
    // Reloads (dev HMR) navigate to the current URL and must pass.
    if (url !== win.webContents.getURL()) e.preventDefault()
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https:')) void shell.openExternal(url)
    return { action: 'deny' }
  })
}

/** Value of --cs2l-window=<name>, read by the preload to expose only the matching API. */
export const windowArg = (name: 'overlay' | 'editor'): string => `--cs2l-window=${name}`
