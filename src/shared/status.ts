import type { HotkeyAction } from './hotkeys'
import type { Side } from './types'

export type GameStatus = 'never' | 'live' | 'stale'

export type GsiConfigStatus = 'no-cs2' | 'not-installed' | 'outdated' | 'installed'

export interface AppStatus {
  game: GameStatus
  map: string | null
  side: Side
  steamPath: string | null
  cs2Path: string | null
  gsiConfig: GsiConfigStatus
  gsiPort: number
  restartCs2Needed: boolean
  hotkeyFailures: HotkeyAction[]
  panelVisible: boolean
}
