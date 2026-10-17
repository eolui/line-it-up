import { describe, expect, it } from 'vitest'
import { assignShot, EMPTY_SHOTS, nextSlot, preassignShots } from './screenshot-assign'

const shot = (path: string) => ({ path })

describe('preassignShots', () => {
  it('uses the older of the two newest as position and the newest as aim', () => {
    expect(preassignShots([shot('new'), shot('old'), shot('older')])).toEqual({
      position: 'old',
      aim: 'new'
    })
  })
  it('assigns a single shot to position', () => {
    expect(preassignShots([shot('only')])).toEqual({ position: 'only', aim: null })
  })
  it('returns empty slots for no shots', () => {
    expect(preassignShots([])).toEqual(EMPTY_SHOTS)
  })
})

describe('assignShot', () => {
  it('fills a slot', () => {
    expect(assignShot(EMPTY_SHOTS, 'aim', 'a')).toEqual({ position: null, aim: 'a' })
  })
  it('swaps when the shot is already in the other slot', () => {
    expect(assignShot({ position: 'p', aim: 'a' }, 'position', 'a')).toEqual({
      position: 'a',
      aim: 'p'
    })
  })
  it('replaces the slot otherwise', () => {
    expect(assignShot({ position: 'p', aim: 'a' }, 'position', 'x')).toEqual({
      position: 'x',
      aim: 'a'
    })
  })
})

describe('nextSlot', () => {
  it('moves to the other slot when it is empty', () => {
    expect(nextSlot({ position: 'p', aim: null }, 'position')).toBe('aim')
  })
  it('stays when the other slot is filled', () => {
    expect(nextSlot({ position: 'p', aim: 'a' }, 'position')).toBe('position')
  })
})
