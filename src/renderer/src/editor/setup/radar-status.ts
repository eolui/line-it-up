import { mapDisplayName } from '@shared/maps'
import type { MapData } from '@shared/types'

/** library: the map has a radar.png (its own, or a pinned copy of the built-in one). */
export type RadarStatus = 'library' | 'builtin' | 'none'

export const RADAR_STATUS_TEXT: Record<RadarStatus, string> = {
  library: 'radar added',
  builtin: 'built-in radar',
  none: 'no radar'
}

export function radarStatus(map: MapData | undefined): RadarStatus {
  if (!map || map.radarVersion === null) return 'none'
  return map.radarBuiltIn ? 'builtin' : 'library'
}

/** "A, B and C". */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/**
 * The Setup page's line naming the maps whose radar the app found at startup, or null when it
 * found none (then the page explains how to export them instead).
 */
export function builtInRadarsLine(maps: readonly string[]): string | null {
  if (maps.length === 0) return null
  const names = maps.map(mapDisplayName).sort((a, b) => a.localeCompare(b))
  return `Radars for ${joinNames(names)} are built in, so you can add lineups right away.`
}
