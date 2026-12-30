import { describe, expect, it } from 'vitest'
import { en } from '@shared/i18n/en'
import { makeLineup, mirage, threeAtWindow } from '@shared/test-fixtures'
import type { Spot } from '@shared/types'
import { landingPoint, needsThrowPoint, throwPins } from './throw-point'

const spots: Spot[] = [
  { id: 'window', name: 'Window', x: 0.5, y: 0.45 },
  { id: 'jungle', name: 'Jungle', x: 0.2, y: 0.1 }
]

describe('landingPoint', () => {
  it('is empty until a landing spot is chosen', () => {
    expect(landingPoint(null, spots)).toBeNull()
  })

  it('uses an existing spot', () => {
    expect(landingPoint({ kind: 'existing', id: 'jungle' }, spots)).toEqual({
      name: 'Jungle',
      x: 0.2,
      y: 0.1
    })
  })

  it('uses a new spot that is being placed, even before it has a name', () => {
    expect(landingPoint({ kind: 'new', name: '', x: 0.7, y: 0.3 }, spots)).toEqual({
      name: '',
      x: 0.7,
      y: 0.3
    })
  })

  it('is empty for a spot that no longer exists', () => {
    expect(landingPoint({ kind: 'existing', id: 'gone' }, spots)).toBeNull()
  })
})

describe('throwPins', () => {
  it('shows nothing with neither point', () => {
    expect(throwPins(en, null, null)).toEqual([])
  })

  it('shows the landing spot, named or with a fallback name', () => {
    expect(throwPins(en, { name: 'Window', x: 0.5, y: 0.45 }, null)).toEqual([
      { id: 'landing', label: 'Window', x: 0.5, y: 0.45 }
    ])
    expect(throwPins(en, { name: '  ', x: 0.5, y: 0.45 }, null)[0].label).toBe('Landing spot')
  })

  it('shows the throw point as the selected pin, on top of the landing spot', () => {
    expect(throwPins(en, { name: 'Window', x: 0.5, y: 0.45 }, { x: 0.6, y: 0.3 })).toEqual([
      { id: 'landing', label: 'Window', x: 0.5, y: 0.45 },
      { id: 'from', label: 'Thrown from', x: 0.6, y: 0.3, selected: true }
    ])
    expect(throwPins(en, null, { x: 0.6, y: 0.3 })).toEqual([
      { id: 'from', label: 'Thrown from', x: 0.6, y: 0.3, selected: true }
    ])
  })
})

describe('needsThrowPoint', () => {
  it('asks only where the throw view shows: a spot with several lineups', () => {
    const map = threeAtWindow()
    const byId = (id: string) => map.lineups.find((l) => l.id === id)!
    // Window: w1 and w2 have points, w3 has none. Jungle has a single lineup.
    expect(needsThrowPoint(byId('w3'), map)).toBe(true)
    expect(needsThrowPoint(byId('w1'), map)).toBe(false)
    expect(needsThrowPoint(byId('j1'), map)).toBe(false)
  })

  it('counts only lineups of the same side and type', () => {
    const map = mirage({
      lineups: [
        makeLineup({ id: 'a', spotId: 'window' }),
        makeLineup({ id: 'b', spotId: 'window', type: 'flash' }),
        makeLineup({ id: 'c', spotId: 'window', side: 'CT' })
      ]
    })
    for (const l of map.lineups) expect(needsThrowPoint(l, map)).toBe(false)
  })
})
