import type { HotkeyBindings } from './hotkeys'
import type { Corner } from './panel-bounds'
import type { Side } from './types'

export type PanelMode = 'overlay' | 'second-monitor'

export interface PanelSettings {
  mode: PanelMode
  /** Electron display id; null means the primary display. */
  displayId: number | null
  corner: Corner
  /** Panel width in px (320-1200). Height is derived. */
  width: number
  /** Panel background opacity (0.3-1). */
  opacity: number
}

export interface Settings {
  schemaVersion: 1
  libraryPath: string
  hotkeys: HotkeyBindings
  panel: PanelSettings
  extraScreenshotDirs: string[]
  gsi: { port: number; token: string }
  /** Set when the user picked the CS2 folder manually. */
  cs2Path: string | null
  /** Map and side used when no game data has arrived. */
  fallback: { map: string | null; side: Side }
}

export const PANEL_WIDTH_RANGE = { min: 320, max: 1200 } as const
export const PANEL_OPACITY_RANGE = { min: 0.3, max: 1 } as const
export const DEFAULT_GSI_PORT = 31982
