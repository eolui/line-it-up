import { KNOWN_MAP_IDS, mapDisplayName } from '@shared/maps'
import type { MapData } from '@shared/types'

export type RadarStatus = 'own' | 'builtin' | 'none'

/** own: the library's radar.png; builtin: the app's radar; none: the map has no radar yet. */
export function radarStatus(map: MapData | undefined): RadarStatus {
  if (!map || map.radarVersion === null) return 'none'
  return map.radarBuiltIn ? 'builtin' : 'own'
}

/** "A, B and C". */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/** The Setup page's line naming the maps whose radars ship with the app. */
export function builtInRadarsLine(): string {
  const names = KNOWN_MAP_IDS.map(mapDisplayName).sort((a, b) => a.localeCompare(b))
  return `Radars for ${joinNames(names)} are built in, so you can add lineups right away.`
}
