import type { MapData } from './types'

export const LINEUP_SCHEME = 'lineup'
const BASE = `${LINEUP_SCHEME}://library`
/** The app's own images (resources/radars/<map>.png, resources/callouts/<map>.png). */
const BUILTIN = `${LINEUP_SCHEME}://builtin`

export function radarUrl(map: string, version: number, builtIn = false): string {
  const v = Math.floor(version)
  return builtIn
    ? `${BUILTIN}/radars/${encodeURIComponent(map)}.png?v=${v}`
    : `${BASE}/${encodeURIComponent(map)}/radar.png?v=${v}`
}

/** The radar a map shows: its own radar.png, or the built-in one. */
export function mapRadarUrl(data: MapData): string {
  return radarUrl(data.map, data.radarVersion ?? 0, data.radarBuiltIn)
}

export function calloutsUrl(map: string, version: number, builtIn = false): string {
  const v = Math.floor(version)
  return builtIn
    ? `${BUILTIN}/callouts/${encodeURIComponent(map)}.png?v=${v}`
    : `${BASE}/${encodeURIComponent(map)}/callouts.png?v=${v}`
}

/** The callout map a map shows: its own callouts.png, or the built-in one. */
export function mapCalloutsUrl(data: MapData): string {
  return calloutsUrl(data.map, data.calloutsVersion ?? 0, data.calloutsBuiltIn)
}

export function lineupImageUrl(
  lineup: { map: string; folder: string; imagesVersion: number },
  file: 'position.jpg' | 'aim.jpg'
): string {
  return `${BASE}/${encodeURIComponent(lineup.map)}/lineups/${encodeURIComponent(lineup.folder)}/${file}?v=${Math.floor(lineup.imagesVersion)}`
}
