import type { MapData } from './types'

export const LINEUP_SCHEME = 'lineup'
const BASE = `${LINEUP_SCHEME}://library`
/** The app's own radar images (resources/radars/<map>.png). */
const BUILTIN_RADARS = `${LINEUP_SCHEME}://builtin/radars`

export function radarUrl(map: string, version: number, builtIn = false): string {
  const v = Math.floor(version)
  return builtIn
    ? `${BUILTIN_RADARS}/${encodeURIComponent(map)}.png?v=${v}`
    : `${BASE}/${encodeURIComponent(map)}/radar.png?v=${v}`
}

/** The radar a map shows: its own radar.png, or the built-in one. */
export function mapRadarUrl(data: MapData): string {
  return radarUrl(data.map, data.radarVersion ?? 0, data.radarBuiltIn)
}

export function calloutsUrl(map: string, version: number): string {
  return `${BASE}/${encodeURIComponent(map)}/callouts.png?v=${Math.floor(version)}`
}

export function lineupImageUrl(
  lineup: { map: string; folder: string; imagesVersion: number },
  file: 'position.jpg' | 'aim.jpg'
): string {
  return `${BASE}/${encodeURIComponent(lineup.map)}/lineups/${encodeURIComponent(lineup.folder)}/${file}?v=${Math.floor(lineup.imagesVersion)}`
}
