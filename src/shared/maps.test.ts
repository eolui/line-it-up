import { describe, expect, it } from 'vitest'
import { isValidMapId, KNOWN_MAP_IDS, mapDisplayName } from './maps'

describe('KNOWN_MAP_IDS', () => {
  it('lists the maps with built-in radars', () => {
    expect([...KNOWN_MAP_IDS].sort()).toEqual([
      'de_ancient',
      'de_anubis',
      'de_cache',
      'de_cbble',
      'de_dust2',
      'de_inferno',
      'de_mirage',
      'de_nuke',
      'de_overpass',
      'de_train',
      'de_vertigo'
    ])
    expect(mapDisplayName('de_cache')).toBe('Cache')
    expect(mapDisplayName('de_cbble')).toBe('Cobblestone')
  })
})

describe('mapDisplayName', () => {
  it('uses the known name table', () => {
    expect(mapDisplayName('de_mirage')).toBe('Mirage')
    expect(mapDisplayName('de_dust2')).toBe('Dust II')
  })
  it('falls back to stripping the prefix and capitalizing', () => {
    expect(mapDisplayName('de_thera')).toBe('Thera')
    expect(mapDisplayName('constructor')).toBe('Constructor')
    expect(mapDisplayName('cs_office')).toBe('Office')
    expect(mapDisplayName('aim_map')).toBe('Aim_map')
  })
})

describe('isValidMapId', () => {
  it('accepts lowercase ids with digits and underscores', () => {
    expect(isValidMapId('de_dust2')).toBe(true)
  })
  it('rejects paths, uppercase and empty strings', () => {
    expect(isValidMapId('../x')).toBe(false)
    expect(isValidMapId('workshop/123/de_x')).toBe(false)
    expect(isValidMapId('De_Mirage')).toBe(false)
    expect(isValidMapId('')).toBe(false)
    expect(isValidMapId('constructor')).toBe(false)
    expect(isValidMapId('__proto__')).toBe(false)
  })
  it('rejects Windows reserved device names', () => {
    for (const name of ['con', 'prn', 'aux', 'nul', 'com1', 'com9', 'lpt1', 'lpt9']) {
      expect(isValidMapId(name)).toBe(false)
    }
    expect(isValidMapId('com10')).toBe(true)
  })
})
