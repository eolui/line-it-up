import { describe, expect, it } from 'vitest'
import { mirage } from './test-fixtures'
import { calloutsUrl, lineupImageUrl, mapCalloutsUrl, mapRadarUrl, radarUrl } from './urls'

describe('lineup urls', () => {
  it('builds a radar url with a version', () => {
    expect(radarUrl('de_mirage', 1700000000123.4)).toBe(
      'lineup://library/de_mirage/radar.png?v=1700000000123'
    )
  })
  it('builds a built-in radar url', () => {
    expect(radarUrl('de_cache', 5.9, true)).toBe('lineup://builtin/radars/de_cache.png?v=5')
    expect(radarUrl('de_cache', 5.9, false)).toBe('lineup://library/de_cache/radar.png?v=5')
  })
  it('picks the radar url from the map data', () => {
    expect(mapRadarUrl(mirage({ radarBuiltIn: true, radarVersion: 7 }))).toBe(
      'lineup://builtin/radars/de_mirage.png?v=7'
    )
    expect(mapRadarUrl(mirage())).toBe('lineup://library/de_mirage/radar.png?v=1')
    expect(mapRadarUrl(mirage({ radarVersion: null }))).toBe(
      'lineup://library/de_mirage/radar.png?v=0'
    )
  })
  it('builds a callouts url with a version', () => {
    expect(calloutsUrl('de_mirage', 1700000000123.4)).toBe(
      'lineup://library/de_mirage/callouts.png?v=1700000000123'
    )
  })
  it('builds a built-in callouts url', () => {
    expect(calloutsUrl('de_cache', 7.9, true)).toBe('lineup://builtin/callouts/de_cache.png?v=7')
    expect(calloutsUrl('de_cache', 7.9, false)).toBe('lineup://library/de_cache/callouts.png?v=7')
  })
  it('picks the callouts url from the map data', () => {
    expect(mapCalloutsUrl(mirage({ calloutsVersion: 9, calloutsBuiltIn: true }))).toBe(
      'lineup://builtin/callouts/de_mirage.png?v=9'
    )
    expect(mapCalloutsUrl(mirage({ calloutsVersion: 3 }))).toBe(
      'lineup://library/de_mirage/callouts.png?v=3'
    )
  })
  it('builds an encoded lineup image url', () => {
    const l = { map: 'de_mirage', folder: 'window from-3f9a', imagesVersion: 5 }
    expect(lineupImageUrl(l, 'aim.jpg')).toBe(
      'lineup://library/de_mirage/lineups/window%20from-3f9a/aim.jpg?v=5'
    )
  })
})
