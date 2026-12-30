import type { Messages } from '@shared/i18n'
import { mapDisplayName } from '@shared/maps'
import type { MapData } from '@shared/types'

/** library: the map has a radar.png (its own, or a pinned copy of the built-in one). */
export type RadarStatus = 'library' | 'builtin' | 'none'

export function radarStatus(map: MapData | undefined): RadarStatus {
  if (!map || map.radarVersion === null) return 'none'
  return map.radarBuiltIn ? 'builtin' : 'library'
}

/** "A, B and C". */
export function joinNames(t: Messages, names: readonly string[]): string {
  if (names.length <= 1) return names.join('')
  return t.listOfNames(names.slice(0, -1).join(', '), names[names.length - 1])
}

/** Map display names in display order. */
const names = (maps: readonly string[]): string[] =>
  maps.map(mapDisplayName).sort((a, b) => a.localeCompare(b))

/** The Setup page's line naming the maps the app draws its own callout map for. */
export function drawnCalloutsLine(t: Messages, maps: readonly string[]): string {
  return t.setup.drawnCallouts(joinNames(t, names(maps)))
}

/**
 * The Setup page's line naming the maps with a callout image bundled in a private build, or null
 * when there are none (builds from a public checkout have none).
 */
export function builtInCalloutsLine(t: Messages, maps: readonly string[]): string | null {
  if (maps.length === 0) return null
  return t.setup.builtInCallouts(joinNames(t, names(maps)))
}

/**
 * The Setup page's line naming the maps whose radar the app found at startup, or null when it
 * found none (then the page explains how to export them instead).
 */
export function builtInRadarsLine(t: Messages, maps: readonly string[]): string | null {
  if (maps.length === 0) return null
  return t.setup.builtInRadars(joinNames(t, names(maps)))
}
