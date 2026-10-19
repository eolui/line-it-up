import type { SpotChoice } from '@shared/ipc'
import type { Spot, ThrowPoint } from '@shared/types'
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
export function throwPins(landing: LandingPoint | null, from: ThrowPoint | null): RadarPin[] {
  const pins: RadarPin[] = []
  if (landing) {
    pins.push({
      id: 'landing',
      label: landing.name.trim() || 'Landing spot',
      x: landing.x,
      y: landing.y
    })
  }
  if (from) pins.push({ id: 'from', label: 'Thrown from', x: from.x, y: from.y, selected: true })
  return pins
}
