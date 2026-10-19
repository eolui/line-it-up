export const LINEUP_SCHEME = 'lineup'
const BASE = `${LINEUP_SCHEME}://library`

export function radarUrl(map: string, version: number): string {
  return `${BASE}/${encodeURIComponent(map)}/radar.png?v=${Math.floor(version)}`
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
