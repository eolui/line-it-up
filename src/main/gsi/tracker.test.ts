import { describe, expect, it } from 'vitest'
import { GameTracker, STALE_AFTER_MS } from './tracker'

describe('GameTracker', () => {
  it('starts with no data', () => {
    const t = new GameTracker()
    expect(t.status(0)).toBe('never')
    expect(t.map).toBeNull()
    expect(t.side).toBeNull()
  })

  it('reports changes and keeps previous values for nulls', () => {
    const t = new GameTracker()
    expect(t.update({ map: 'de_mirage', side: 'T' }, 1000)).toBe(true)
    expect(t.update({ map: null, side: null }, 2000)).toBe(false)
    expect(t.map).toBe('de_mirage')
    expect(t.side).toBe('T')
    expect(t.update({ map: 'de_mirage', side: 'CT' }, 3000)).toBe(true)
  })

  it('returns false for an identical update', () => {
    const t = new GameTracker()
    t.update({ map: 'de_mirage', side: 'T' }, 1000)
    expect(t.update({ map: 'de_mirage', side: 'T' }, 2000)).toBe(false)
  })

  it('goes stale after two minutes without payloads', () => {
    const t = new GameTracker()
    t.update({ map: 'de_mirage', side: 'T' }, 1000)
    expect(t.status(1000 + STALE_AFTER_MS)).toBe('live')
    expect(t.status(1001 + STALE_AFTER_MS)).toBe('stale')
  })
})
