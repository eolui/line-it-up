import { describe, expect, it } from 'vitest'
import { makeLineup, mirage } from './test-fixtures'
import { CHIP_GAP, spotLineups, throwChips } from './throws'

const W = (id: string, title: string, from?: { x: number; y: number }) =>
  makeLineup({ id, spotId: 'window', title, ...(from ? { from } : {}) })

describe('spotLineups', () => {
  it('puts lineups with a point first in reading order, then the rest by title', () => {
    const map = mirage({
      lineups: [
        W('a', 'Alpha'),
        W('b', 'Bravo', { x: 0.8, y: 0.1 }),
        W('c', 'Charlie', { x: 0.2, y: 0.12 }),
        W('d', 'Delta', { x: 0.1, y: 0.9 }),
        W('e', 'Aardvark')
      ]
    })
    expect(spotLineups(map, 'T', 'smoke', 'window').map((l) => l.id)).toEqual([
      'c',
      'b',
      'd',
      'e',
      'a'
    ])
  })

  it('uses the same row bands as the landing pins', () => {
    // y 0.16 and 0.17 straddle the band edge at 1/6, so the lower one comes second.
    const map = mirage({
      lineups: [W('low', 'Low', { x: 0.1, y: 0.17 }), W('high', 'High', { x: 0.9, y: 0.16 })]
    })
    expect(spotLineups(map, 'T', 'smoke', 'window').map((l) => l.id)).toEqual(['high', 'low'])
  })

  it('filters by side, type and spot', () => {
    const map = mirage()
    // No throw points: by title, and "Window from spawn" sorts before "Window from top mid".
    expect(spotLineups(map, 'T', 'smoke', 'window').map((l) => l.id)).toEqual(['w1', 'w2'])
    expect(spotLineups(map, 'CT', 'smoke', 'window')).toEqual([])
    expect(spotLineups(map, 'T', 'flash', 'window')).toEqual([])
    expect(spotLineups(map, 'T', 'smoke', 'jungle').map((l) => l.id)).toEqual(['jungle-1'])
    expect(spotLineups(undefined, 'T', 'smoke', 'window')).toEqual([])
  })

  it('breaks ties on title, then id', () => {
    const map = mirage({
      lineups: [
        W('z', 'Same', { x: 0.5, y: 0.5 }),
        W('y', 'Same', { x: 0.5, y: 0.5 }),
        W('x', 'Earlier', { x: 0.5, y: 0.5 }),
        W('n2', 'None'),
        W('n1', 'None')
      ]
    })
    expect(spotLineups(map, 'T', 'smoke', 'window').map((l) => l.id)).toEqual([
      'x',
      'y',
      'z',
      'n1',
      'n2'
    ])
  })

  it('does not reorder the map data', () => {
    const map = mirage({ lineups: [W('b', 'B'), W('a', 'A', { x: 0.1, y: 0.1 })] })
    spotLineups(map, 'T', 'smoke', 'window')
    expect(map.lineups.map((l) => l.id)).toEqual(['b', 'a'])
  })
})

describe('throwChips', () => {
  it('groups markers closer than the gap into the first one', () => {
    const chips = throwChips([
      { n: 1, label: 'A', x: 0.5, y: 0.5 },
      { n: 2, label: 'B', x: 0.51, y: 0.51 },
      { n: 3, label: 'C', x: 0.9, y: 0.1 }
    ])
    expect(chips).toEqual([
      { ns: [1, 2], labels: ['A', 'B'], x: 0.5, y: 0.5 },
      { ns: [3], labels: ['C'], x: 0.9, y: 0.1 }
    ])
  })

  it('keeps markers at or beyond the gap apart', () => {
    expect(CHIP_GAP).toBe(0.03)
    expect(
      throwChips([
        { n: 1, label: 'A', x: 0.1, y: 0.1 },
        { n: 2, label: 'B', x: 0.13, y: 0.1 }
      ])
    ).toHaveLength(2)
  })

  it('forms chips in marker order', () => {
    const chips = throwChips([
      { n: 1, label: 'A', x: 0.2, y: 0.2 },
      { n: 2, label: 'B', x: 0.8, y: 0.8 },
      { n: 3, label: 'C', x: 0.21, y: 0.2 },
      { n: 4, label: 'D', x: 0.8, y: 0.81 }
    ])
    expect(chips.map((c) => c.ns)).toEqual([
      [1, 3],
      [2, 4]
    ])
    expect(chips.map((c) => [c.x, c.y])).toEqual([
      [0.2, 0.2],
      [0.8, 0.8]
    ])
  })

  it('joins a chip only within the gap of its first point, not of a later member', () => {
    // 0.52 is 0.02 from the chip at 0.50 and joins it; 0.54 is 0.02 from 0.52 but 0.04 from 0.50.
    const chips = throwChips([
      { n: 1, label: 'A', x: 0.5, y: 0.5 },
      { n: 2, label: 'B', x: 0.52, y: 0.5 },
      { n: 3, label: 'C', x: 0.54, y: 0.5 }
    ])
    expect(chips.map((c) => c.ns)).toEqual([[1, 2], [3]])
    expect(chips.map((c) => c.x)).toEqual([0.5, 0.54])
  })

  it('returns no chips for no markers', () => {
    expect(throwChips([])).toEqual([])
  })
})
