import { BrowserWindow } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'

export const PRELOAD_PATH = join(__dirname, '../preload/index.js')

export function loadPage(win: BrowserWindow, page: string, query: Record<string, string> = {}): void {
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (is.dev && devUrl) {
    const qs = new URLSearchParams(query).toString()
    void win.loadURL(`${devUrl}/${page}.html${qs ? `?${qs}` : ''}`)
  } else {
    void win.loadFile(join(__dirname, `../renderer/${page}.html`), { query })
  }
}
