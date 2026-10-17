import { describe, expect, it } from 'vitest'
import { lineupFormErrors } from './lineup-form'

const complete = {
  title: 'Window',
  spot: { kind: 'existing' as const, id: 'window' },
  shots: { position: 'p.jpg', aim: 'a.jpg' },
  isNew: true
}

describe('lineupFormErrors', () => {
  it('accepts a complete new lineup', () => {
    expect(lineupFormErrors(complete)).toEqual([])
  })
  it('lists everything missing for a new lineup', () => {
    expect(
      lineupFormErrors({
        title: ' ',
        spot: null,
        shots: { position: null, aim: null },
        isNew: true
      })
    ).toEqual([
      'Add a title.',
      'Pick a landing spot on the radar.',
      'Pick a position screenshot.',
      'Pick an aim screenshot.'
    ])
  })
  it('requires a name for a new spot', () => {
    expect(lineupFormErrors({ ...complete, spot: { kind: 'new', name: '', x: 0, y: 0 } })).toEqual([
      'Name the new landing spot.'
    ])
  })
  it('does not require screenshots when editing', () => {
    expect(
      lineupFormErrors({ ...complete, shots: { position: null, aim: null }, isNew: false })
    ).toEqual([])
  })
})
