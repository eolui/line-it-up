import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { IPC, type EditorApi, type OverlayApi } from '../shared/ipc'
import type { OverlayModel } from '../shared/overlay-model'
import type { Settings } from '../shared/settings'
import type { AppStatus } from '../shared/status'
import type { LibrarySnapshot } from '../shared/types'

function subscribe<T>(channel: string, cb: (value: T) => void): () => void {
  const listener = (_e: Electron.IpcRendererEvent, value: T): void => cb(value)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const overlayApi: OverlayApi = {
  ready: () => ipcRenderer.send(IPC.overlayReady),
  onModel: (cb) => subscribe<OverlayModel>(IPC.overlayModel, cb)
}

const editorApi: EditorApi = {
  getStatus: () => ipcRenderer.invoke(IPC.statusGet),
  onStatus: (cb) => subscribe<AppStatus>(IPC.statusChanged, cb),
  getLibrary: () => ipcRenderer.invoke(IPC.libraryGet),
  onLibrary: (cb) => subscribe<LibrarySnapshot>(IPC.libraryChanged, cb),
  getSettings: () => ipcRenderer.invoke(IPC.settingsGet),
  onSettings: (cb) => subscribe<Settings>(IPC.settingsChanged, cb),
  saveSettings: (settings) => ipcRenderer.invoke(IPC.settingsSave, settings),
  saveLineup: (request) => ipcRenderer.invoke(IPC.lineupSave, request),
  deleteLineup: (map, id) => ipcRenderer.invoke(IPC.lineupDelete, map, id),
  saveSpots: (map, spots) => ipcRenderer.invoke(IPC.spotsSave, map, spots),
  importRadar: (map, filePath) => ipcRenderer.invoke(IPC.radarImport, map, filePath),
  importCallouts: (map, filePath) => ipcRenderer.invoke(IPC.calloutsImport, map, filePath),
  removeCallouts: (map) => ipcRenderer.invoke(IPC.calloutsRemove, map),
  recentScreenshots: () => ipcRenderer.invoke(IPC.screenshotsRecent),
  thumbnail: (filePath) => ipcRenderer.invoke(IPC.imageThumbnail, filePath),
  installGsiConfig: () => ipcRenderer.invoke(IPC.gsiInstall),
  pickFolder: (title) => ipcRenderer.invoke(IPC.pickFolder, title),
  pickImage: () => ipcRenderer.invoke(IPC.pickImage),
  listDisplays: () => ipcRenderer.invoke(IPC.displaysList),
  setFallback: (map, side) => ipcRenderer.invoke(IPC.fallbackSet, map, side),
  setHotkeysSuspended: (suspended) => ipcRenderer.invoke(IPC.hotkeysSuspend, suspended),
  previewPanel: () => ipcRenderer.invoke(IPC.panelPreview),
  setStartWithWindows: (on) => ipcRenderer.invoke(IPC.startWithWindowsSet, on),
  getPathForFile: (file) => webUtils.getPathForFile(file)
}

// Each window only gets its own API (see windowArg in main/windows/load-page.ts).
if (process.argv.includes('--cs2l-window=overlay')) {
  contextBridge.exposeInMainWorld('overlayApi', overlayApi)
} else if (process.argv.includes('--cs2l-window=editor')) {
  contextBridge.exposeInMainWorld('api', editorApi)
}
