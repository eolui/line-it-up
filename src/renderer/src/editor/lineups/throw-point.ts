import type { Messages } from '@shared/i18n'
import type { SpotChoice } from '@shared/ipc'
import { spotLineups } from '@shared/throws'
import type { LineupRecord, MapData, Spot, ThrowPoint } from '@shared/types'
import type { RadarPin } from '../components/RadarCanvas'

export interface LandingPoint {
  name: string
  x: number
  y: number
}

/** Where the chosen landing spot is: an existing spot, or the new one being placed. */
export function landingPoint(spot: SpotChoice | null, spots: Spot[]): LandingPoint | null {
  if (!spot) return null
  if (spot.kind === 'new') return { name: spot.name, x: spot.x, y: spot.y }
  const found = spots.find((s) => s.id === spot.id)
  return found ? { name: found.name, x: found.x, y: found.y } : null
}

/** Pins for the throw step: the landing spot, then the throw point drawn on top as selected. */
export function throwPins(
  t: Messages,
  landing: LandingPoint | null,
  from: ThrowPoint | null
): RadarPin[] {
  const pins: RadarPin[] = []
  if (landing) {
    pins.push({
      id: 'landing',
      label: landing.name.trim() || t.form.landingSpot,
      x: landing.x,
      y: landing.y
    })
  }
  if (from)
    pins.push({ id: 'from', label: t.form.thrownFrom, x: from.x, y: from.y, selected: true })
  return pins
}

/**
 * Whether the lineup list should flag a missing throw point: only where the overlay shows the
 * throw view, a spot with 2 or more lineups for the lineup's side and type.
 */
export function needsThrowPoint(lineup: LineupRecord, map: MapData): boolean {
  return !lineup.from && spotLineups(map, lineup.side, lineup.type, lineup.spotId).length >= 2
}
