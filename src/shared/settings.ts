import type { HotkeyBindings } from './hotkeys'
import type { Language } from './i18n'
import type { Corner } from './panel-bounds'
import type { Side } from './types'

export const AIM_ZOOMS = [2, 3, 4, 5] as const
export type AimZoom = (typeof AIM_ZOOMS)[number]

export const THEMES = ['system', 'light', 'dark'] as const
/** The editor's colors; system follows Windows. */
export type Theme = (typeof THEMES)[number]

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
  /** Magnification of the aim screenshot in the overlay and editor preview. */
  aimZoom: AimZoom
  /** Draw a marker on the aim point; off shows only the crosshair in the screenshot. */
  aimMarker: boolean
}

export interface Settings {
  schemaVersion: 1
  theme: Theme
  /** system follows Windows. */
  language: Language | 'system'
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
