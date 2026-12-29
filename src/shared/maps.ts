const KNOWN_MAPS: Record<string, string> = {
  de_ancient: 'Ancient',
  de_anubis: 'Anubis',
  de_cache: 'Cache',
  de_cbble: 'Cobblestone',
  de_dust2: 'Dust II',
  de_inferno: 'Inferno',
  de_mirage: 'Mirage',
  de_nuke: 'Nuke',
  de_overpass: 'Overpass',
  de_train: 'Train',
  de_vertigo: 'Vertigo'
}

export const KNOWN_MAP_IDS: readonly string[] = Object.keys(KNOWN_MAPS)

const MAP_ID_PATTERN = /^[a-z0-9_]+$/

const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/

export function isValidMapId(map: string): boolean {
  return (
    MAP_ID_PATTERN.test(map) &&
    !Object.prototype.hasOwnProperty.call(Object.prototype, map) &&
    !WINDOWS_RESERVED.test(map)
  )
}

export function mapDisplayName(map: string): string {
  const known = Object.hasOwn(KNOWN_MAPS, map) ? KNOWN_MAPS[map] : undefined
  if (known) return known
  const stripped = map.replace(/^(de|cs)_/, '')
  return stripped.charAt(0).toUpperCase() + stripped.slice(1)
}
