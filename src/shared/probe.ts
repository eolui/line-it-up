import type { Corner } from './panel-bounds'
import type { DisplayInfo } from './displays'

export type ProbeMode = 'overlay' | 'second-monitor'

export interface ProbeConfig {
  mode: ProbeMode
  displayId: number | null
  corner: Corner
}

export type ProbeKey = 'f6' | 'f7' | 'num1' | 'ctrlF6' | 'shiftF6' | 'ctrlNum1' | 'shiftNum1'

export const PROBE_KEYS: { key: ProbeKey; accelerator: string; label: string }[] = [
  { key: 'f6', accelerator: 'F6', label: 'F6 (show/hide panel)' },
  { key: 'f7', accelerator: 'F7', label: 'F7' },
  { key: 'num1', accelerator: 'num1', label: 'Num 1 (Num Lock on)' },
  { key: 'ctrlF6', accelerator: 'Control+F6', label: 'F6 while holding Ctrl (crouch)' },
  { key: 'shiftF6', accelerator: 'Shift+F6', label: 'F6 while holding Shift (walk)' },
  { key: 'ctrlNum1', accelerator: 'Control+num1', label: 'Num 1 while holding Ctrl (crouch)' },
  { key: 'shiftNum1', accelerator: 'Shift+num1', label: 'Num 1 while holding Shift (expected 0: Windows sends End instead)' }
]

export interface ProbeState extends ProbeConfig {
  visible: boolean
  counts: Record<ProbeKey, number>
  registered: Record<ProbeKey, boolean>
  errors: string[]
}

export interface ProbeApi {
  getState(): Promise<ProbeState>
  displays(): Promise<DisplayInfo[]>
  apply(config: ProbeConfig): Promise<void>
  showNow(): Promise<void>
  quit(): void
  onState(cb: (state: ProbeState) => void): () => void
}
