import { describe, expect, it } from 'vitest'
import { parseLineup, parseSpots } from './validate'

const good = {
  schemaVersion: 1,
  id: 'abc',
  title: 'Window from T spawn',
  side: 'T',
  type: 'smoke',
  spotId: 'window',
  movement: 'stand',
  jump: true,
  click: 'left',
  note: ''
}

describe('parseLineup', () => {
  it('accepts a valid lineup and drops unknown fields', () => {
    const r = parseLineup({ ...good, extra: 1 })
    expect(r).toEqual({ ok: true, value: good })
  })

  it.each([
    ['schemaVersion', 2, 'unsupported schemaVersion'],
    ['title', '  ', 'title must be a non-empty string'],
    ['side', 'X', 'side must be one of T, CT'],
    ['type', 'decoy', 'type must be one of smoke, flash, molly, he'],
    ['movement', 'fly', 'movement must be one of stand, walk, run, crouch'],
    ['click', 'middle', 'click must be one of left, right, both'],
    ['jump', 'yes', 'jump must be true or false'],
    ['note', 3, 'note must be a string'],
    ['spotId', '', 'spotId must be a non-empty string'],
    ['id', 5, 'id must be a non-empty string']
  ])('rejects a bad %s', (field, value, message) => {
    expect(parseLineup({ ...good, [field]: value })).toEqual({ ok: false, error: message })
  })

  it('treats a missing note as empty', () => {
    const { note: _n, ...withoutNote } = good
    void _n
    expect(parseLineup(withoutNote)).toEqual({ ok: true, value: good })
  })

  it('rejects non-objects', () => {
    expect(parseLineup([])).toEqual({ ok: false, error: 'not a JSON object' })
  })
})

describe('parseSpots', () => {
  it('accepts a valid spots file', () => {
    const spots = [{ id: 'window', name: 'Window', x: 0.5, y: 0.25 }]
    expect(parseSpots({ schemaVersion: 1, spots })).toEqual({ ok: true, value: spots })
  })

  it('rejects out-of-range coordinates, duplicates and bad shapes', () => {
    expect(parseSpots({ schemaVersion: 1, spots: [{ id: 'a', name: 'A', x: 1.5, y: 0 }] })).toEqual(
      {
        ok: false,
        error: 'spot 1: x must be a number from 0 to 1'
      }
    )
    const dup = { id: 'a', name: 'A', x: 0, y: 0 }
    expect(parseSpots({ schemaVersion: 1, spots: [dup, dup] })).toEqual({
      ok: false,
      error: 'duplicate spot id "a"'
    })
    expect(
      parseSpots({ schemaVersion: 1, spots: [{ id: 'a', name: 'A', x: 0, y: -0.1 }] })
    ).toEqual({
      ok: false,
      error: 'spot 1: y must be a number from 0 to 1'
    })
    expect(parseSpots({ schemaVersion: 1, spots: [{ id: 'a', name: 'A', x: NaN, y: 0 }] })).toEqual(
      {
        ok: false,
        error: 'spot 1: x must be a number from 0 to 1'
      }
    )
    expect(parseSpots({ schemaVersion: 1, spots: [5] })).toEqual({
      ok: false,
      error: 'spot 1: not an object'
    })
    expect(parseSpots({ schemaVersion: 1, spots: 'x' })).toEqual({
      ok: false,
      error: 'spots must be a list'
    })
  })
})
