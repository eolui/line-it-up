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

/** Map display names in display order. */
const names = (maps: readonly string[]): string[] =>
  maps.map(mapDisplayName).sort((a, b) => a.localeCompare(b))

/** The Setup page's line naming the maps the app draws its own callout map for. */
export function drawnCalloutsLine(maps: readonly string[]): string {
  return `Callout maps are built in for ${joinNames(names(maps))}. You can use your own image for any map on the Lineups page (Callout map tab).`
}

/**
 * The Setup page's line naming the maps with a callout image bundled in a private build, or null
 * when there are none (builds from a public checkout have none).
 */
export function builtInCalloutsLine(maps: readonly string[]): string | null {
  if (maps.length === 0) return null
  return `Callout maps by CSNADES.gg are built in for ${joinNames(names(maps))}. You can add your own for any map on the Lineups page (Callout map tab).`
}

/**
 * The Setup page's line naming the maps whose radar the app found at startup, or null when it
 * found none (then the page explains how to export them instead).
 */
export function builtInRadarsLine(maps: readonly string[]): string | null {
  if (maps.length === 0) return null
  return `Radars for ${joinNames(names(maps))} are built in, so you can add lineups right away.`
}
