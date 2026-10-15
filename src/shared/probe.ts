import type { Corner } from './panel-bounds'
import type { DisplayInfo } from './displays'

export type ProbeMode = 'overlay' | 'second-monitor'

export interface ProbeConfig {
  mode: ProbeMode
  displayId: number | null
  corner: Corner
}

export interface ProbeState extends ProbeConfig {
  visible: boolean
  counts: { f6: number; f7: number; num1: number }
  registered: { F6: boolean; F7: boolean; num1: boolean }
  overlayFocused: boolean
  focusEverStolen: boolean
}

export interface ProbeApi {
  getState(): Promise<ProbeState>
  displays(): Promise<DisplayInfo[]>
  apply(config: ProbeConfig): Promise<void>
  showNow(): Promise<void>
  quit(): void
  onState(cb: (state: ProbeState) => void): () => void
}
