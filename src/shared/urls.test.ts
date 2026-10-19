import { describe, expect, it } from 'vitest'
import { calloutsUrl, lineupImageUrl, radarUrl } from './urls'

describe('lineup urls', () => {
  it('builds a radar url with a version', () => {
    expect(radarUrl('de_mirage', 1700000000123.4)).toBe(
      'lineup://library/de_mirage/radar.png?v=1700000000123'
    )
  })
  it('builds a callouts url with a version', () => {
    expect(calloutsUrl('de_mirage', 1700000000123.4)).toBe(
      'lineup://library/de_mirage/callouts.png?v=1700000000123'
    )
  })
  it('builds an encoded lineup image url', () => {
    const l = { map: 'de_mirage', folder: 'window from-3f9a', imagesVersion: 5 }
    expect(lineupImageUrl(l, 'aim.jpg')).toBe(
      'lineup://library/de_mirage/lineups/window%20from-3f9a/aim.jpg?v=5'
    )
  })
})
