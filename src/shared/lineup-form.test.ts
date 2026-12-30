import { describe, expect, it } from 'vitest'
import { en } from './i18n/en'
import { lineupFormErrors } from './lineup-form'

const complete = {
  title: 'Window',
  spot: { kind: 'existing' as const, id: 'window' },
  shots: { position: 'p.jpg', aim: 'a.jpg' },
  isNew: true
}

describe('lineupFormErrors', () => {
  it('accepts a complete new lineup', () => {
    expect(lineupFormErrors(en, complete)).toEqual([])
  })
  it('lists everything missing for a new lineup', () => {
    expect(
      lineupFormErrors(en, {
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
    expect(
      lineupFormErrors(en, { ...complete, spot: { kind: 'new', name: '', x: 0, y: 0 } })
    ).toEqual(['Name the new landing spot.'])
  })
  it('does not require screenshots when editing', () => {
    expect(
      lineupFormErrors(en, { ...complete, shots: { position: null, aim: null }, isNew: false })
    ).toEqual([])
  })
  it('rejects a whitespace-only new spot name', () => {
    expect(
      lineupFormErrors(en, { ...complete, spot: { kind: 'new', name: '   ', x: 0, y: 0 } })
    ).toEqual(['Name the new landing spot.'])
  })
  it('validates a new spot while editing', () => {
    expect(
      lineupFormErrors(en, {
        ...complete,
        isNew: false,
        spot: { kind: 'new', name: '', x: 0.1, y: 0.2 }
      })
    ).toEqual(['Name the new landing spot.'])
  })
})
