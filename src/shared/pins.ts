import type { LineupRecord, MapData, Side, Spot, UtilityType } from './types'

export const PINS_PER_PAGE = 9
export const ROW_BANDS = 6

export function lineupsFor(
  map: MapData | undefined,
  side: Side,
  type: UtilityType,
  spotId?: string
): LineupRecord[] {
  if (!map) return []
  return map.lineups
    .filter(
      (l) => l.side === side && l.type === type && (spotId === undefined || l.spotId === spotId)
    )
    .sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id))
}

/** The row band (0 to ROW_BANDS - 1) of a radar y fraction, for reading order. */
export function rowBand(y: number): number {
  return Math.min(ROW_BANDS - 1, Math.max(0, Math.floor(y * ROW_BANDS)))
}

function byReadingOrder(a: Spot, b: Spot): number {
  return (
    rowBand(a.y) - rowBand(b.y) ||
    a.x - b.x ||
    a.name.localeCompare(b.name) ||
    a.id.localeCompare(b.id)
  )
}

export function pinSpots(map: MapData | undefined, side: Side, type: UtilityType): Spot[] {
  if (!map) return []
  const used = new Set(lineupsFor(map, side, type).map((l) => l.spotId))
  return map.spots.filter((s) => used.has(s.id)).sort(byReadingOrder)
}

export function pageCount(total: number): number {
  return Math.max(1, Math.ceil(total / PINS_PER_PAGE))
}

/** The items of one page of PINS_PER_PAGE: landing pins on the radar, or throw entries. */
export function pinsOnPage<T>(items: T[], page: number): T[] {
  return items.slice(page * PINS_PER_PAGE, page * PINS_PER_PAGE + PINS_PER_PAGE)
}
