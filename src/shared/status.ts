import type { HotkeyAction } from './hotkeys'
import type { Language } from './i18n'
import type { Side } from './types'

export type GameStatus = 'never' | 'live' | 'stale'

export type GsiConfigStatus = 'no-cs2' | 'not-installed' | 'outdated' | 'installed'

export interface AppStatus {
  /** The language used when the setting follows Windows. */
  systemLanguage: Language
  game: GameStatus
  map: string | null
  side: Side
  steamPath: string | null
  cs2Path: string | null
  /** CS2 screenshot folders found in the Steam install. */
  screenshotDirs: string[]
  gsiConfig: GsiConfigStatus
  gsiPort: number
  gsiError: string | null
  restartCs2Needed: boolean
  hotkeyFailures: HotkeyAction[]
  panelVisible: boolean
  /** True once the startup library load and locate steps have finished. */
  startupComplete: boolean
  /** Whether Windows starts the app at sign-in; null when this build can't be started that way. */
  startWithWindows: boolean | null
  /** Maps whose radar image ships with the app, as found at startup (empty if none were). */
  builtinRadarMaps: string[]
  /** Maps whose callout map ships with this build (private builds only; usually empty). */
  builtinCalloutMaps: string[]
}
