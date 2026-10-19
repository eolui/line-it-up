import { describe, expect, it } from 'vitest'
import type { Spot } from '@shared/types'
import { landingPoint, throwPins } from './throw-point'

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
    expect(throwPins(null, null)).toEqual([])
  })

  it('shows the landing spot, named or with a fallback name', () => {
    expect(throwPins({ name: 'Window', x: 0.5, y: 0.45 }, null)).toEqual([
      { id: 'landing', label: 'Window', x: 0.5, y: 0.45 }
    ])
    expect(throwPins({ name: '  ', x: 0.5, y: 0.45 }, null)[0].label).toBe('Landing spot')
  })

  it('shows the throw point as the selected pin, on top of the landing spot', () => {
    expect(throwPins({ name: 'Window', x: 0.5, y: 0.45 }, { x: 0.6, y: 0.3 })).toEqual([
      { id: 'landing', label: 'Window', x: 0.5, y: 0.45 },
      { id: 'from', label: 'Thrown from', x: 0.6, y: 0.3, selected: true }
    ])
    expect(throwPins(null, { x: 0.6, y: 0.3 })).toEqual([
      { id: 'from', label: 'Thrown from', x: 0.6, y: 0.3, selected: true }
    ])
  })
})
