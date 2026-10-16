import type { EditorApi, OverlayApi } from '../shared/ipc'

declare global {
  interface Window {
    overlayApi: OverlayApi
    api: EditorApi
  }
}
