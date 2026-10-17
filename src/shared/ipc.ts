import type { OverlayModel } from './overlay-model'
import type { AppStatus } from './status'

export const IPC = {
  overlayModel: 'overlay:model',
  overlayReady: 'overlay:ready',
  statusGet: 'status:get',
  statusChanged: 'status:changed'
} as const

export interface OverlayApi {
  ready(): void
  onModel(cb: (model: OverlayModel) => void): () => void
}

export interface EditorApi {
  getStatus(): Promise<AppStatus>
  onStatus(cb: (status: AppStatus) => void): () => void
}

export type SpotChoice =
  { kind: 'existing'; id: string } | { kind: 'new'; name: string; x: number; y: number }
