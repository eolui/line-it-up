import { lineupsFor, rowBand } from './pins'
import type { LineupRecord, MapData, Side, UtilityType } from './types'

/** One numbered throw position on a page of the throw view. */
export interface ThrowMarker {
  /** 1-9 within the page. */
  n: number
  label: string
  x: number
  y: number
}

/** One or more markers drawn as a single numbered chip at the first marker's point. */
export interface ThrowChip {
  ns: number[]
  labels: string[]
  x: number
  y: number
}

/** Markers closer than this (in radar fractions) share one chip. */
export const CHIP_GAP = 0.03

/** Lineups with a throw point first, in radar reading order; then the rest; ties by title, id. */
function byThrowOrder(a: LineupRecord, b: LineupRecord): number {
  if (a.from && !b.from) return -1
  if (!a.from && b.from) return 1
  if (a.from && b.from) {
    const d = rowBand(a.from.y) - rowBand(b.from.y) || a.from.x - b.from.x
    if (d !== 0) return d
  }
  return a.title.localeCompare(b.title) || a.id.localeCompare(b.id)
}

/**
 * The lineups of one landing spot for a side and type, in the one order used everywhere:
 * throw-view numbering, the lineup view's "N of M", and next/previous lineup.
 */
export function spotLineups(
  map: MapData | undefined,
  side: Side,
  type: UtilityType,
  spotId: string
): LineupRecord[] {
  return lineupsFor(map, side, type)
    .filter((l) => l.spotId === spotId)
    .sort(byThrowOrder)
}

/** Groups markers so numbers never cover each other; chips form in marker order. */
export function throwChips(markers: ThrowMarker[], gap = CHIP_GAP): ThrowChip[] {
  const chips: ThrowChip[] = []
  for (const m of markers) {
    const near = chips.find((c) => Math.hypot(c.x - m.x, c.y - m.y) < gap)
    if (near) {
      near.ns.push(m.n)
      near.labels.push(m.label)
    } else {
      chips.push({ ns: [m.n], labels: [m.label], x: m.x, y: m.y })
    }
  }
  return chips
}
