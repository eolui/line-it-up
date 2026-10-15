import type { GameStatus } from '@shared/status'
import type { Side } from '@shared/types'
import type { GsiUpdate } from './parse'

export const STALE_AFTER_MS = 120_000

export class GameTracker {
  map: string | null = null
  side: Side | null = null
  private lastAt: number | null = null

  /** Records a payload. Returns true when the map or side changed. */
  update(update: GsiUpdate, now: number): boolean {
    this.lastAt = now
    const map = update.map ?? this.map
    const side = update.side ?? this.side
    const changed = map !== this.map || side !== this.side
    this.map = map
    this.side = side
    return changed
  }

  status(now: number): GameStatus {
    if (this.lastAt === null) return 'never'
    return now - this.lastAt > STALE_AFTER_MS ? 'stale' : 'live'
  }
}
