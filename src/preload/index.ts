import { contextBridge, ipcRenderer } from 'electron'
import { IPC, type EditorApi, type OverlayApi } from '../shared/ipc'
import type { OverlayModel } from '../shared/overlay-model'
import type { AppStatus } from '../shared/status'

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
  onStatus: (cb) => subscribe<AppStatus>(IPC.statusChanged, cb)
}

contextBridge.exposeInMainWorld('overlayApi', overlayApi)
contextBridge.exposeInMainWorld('api', editorApi)
