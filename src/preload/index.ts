import { contextBridge, ipcRenderer } from 'electron'
import type { ProbeApi, ProbeConfig, ProbeState } from '../shared/probe'

const probe: ProbeApi = {
  getState: () => ipcRenderer.invoke('probe:get-state'),
  displays: () => ipcRenderer.invoke('probe:displays'),
  apply: (config: ProbeConfig) => ipcRenderer.invoke('probe:apply', config),
  showNow: () => ipcRenderer.invoke('probe:show'),
  quit: () => ipcRenderer.send('probe:quit'),
  onState: (cb) => {
    const listener = (_e: Electron.IpcRendererEvent, s: ProbeState): void => cb(s)
    ipcRenderer.on('probe:state', listener)
    return () => ipcRenderer.removeListener('probe:state', listener)
  }
}

contextBridge.exposeInMainWorld('probe', probe)
