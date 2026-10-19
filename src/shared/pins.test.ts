import { describe, expect, it } from 'vitest'
import { lineupsFor, pageCount, pinSpots, pinsOnPage } from './pins'
import { makeLineup, mirage } from './test-fixtures'
import type { Spot } from './types'

describe('lineupsFor', () => {
  it('filters by side and type and keeps library order (spotLineups orders a spot)', () => {
    expect(lineupsFor(mirage(), 'T', 'smoke').map((l) => l.id)).toEqual(['jungle-1', 'w2', 'w1'])
    expect(lineupsFor(mirage(), 'T', 'flash').map((l) => l.id)).toEqual(['ct-flash'])
    expect(lineupsFor(mirage(), 'CT', 'smoke').map((l) => l.id)).toEqual(['short-ct'])
  })
  it('returns an empty list for a missing map', () => {
    expect(lineupsFor(undefined, 'T', 'smoke')).toEqual([])
  })
})

describe('pinSpots', () => {
  it('keeps only spots with lineups for the side and type', () => {
    expect(pinSpots(mirage(), 'T', 'smoke').map((s) => s.id)).toEqual(['jungle', 'window'])
    expect(pinSpots(mirage(), 'CT', 'smoke').map((s) => s.id)).toEqual(['short'])
  })

  it('sorts in reading order by row band, then x', () => {
    const spots: Spot[] = [
      { id: 'a', name: 'A', x: 0.9, y: 0.05 },
      { id: 'b', name: 'B', x: 0.1, y: 0.12 },
      { id: 'c', name: 'C', x: 0.5, y: 0.5 },
      { id: 'e', name: 'E', x: 0.5, y: 0.9 },
      { id: 'd', name: 'D', x: 0.0, y: 1.0 },
      { id: 'n', name: 'N', x: 0.95, y: -0.2 }
    ]
    const map = mirage({
      spots,
      lineups: spots.map((s) => makeLineup({ id: s.id, spotId: s.id }))
    })
    expect(pinSpots(map, 'T', 'smoke').map((s) => s.id)).toEqual(['b', 'a', 'n', 'c', 'd', 'e'])
  })
})

describe('pinSpots tiebreak', () => {
  it('sorts spots with the same name and position by id', () => {
    const spots: Spot[] = [
      { id: 'z', name: 'Same', x: 0.3, y: 0.3 },
      { id: 'a', name: 'Same', x: 0.3, y: 0.3 }
    ]
    const map = mirage({
      spots,
      lineups: spots.map((s) => makeLineup({ id: s.id, spotId: s.id }))
    })
    expect(pinSpots(map, 'T', 'smoke').map((s) => s.id)).toEqual(['a', 'z'])
  })
})

describe('paging', () => {
  it('has at least one page', () => {
    expect(pageCount(0)).toBe(1)
    expect(pageCount(9)).toBe(1)
    expect(pageCount(10)).toBe(2)
  })
  it('slices pages of 9', () => {
    const spots = Array.from({ length: 11 }, (_, i) => ({ id: `s${i}`, name: `S${i}`, x: 0, y: 0 }))
    expect(pinsOnPage(spots, 0)).toHaveLength(9)
    expect(pinsOnPage(spots, 1).map((s) => s.id)).toEqual(['s9', 's10'])
  })
})
