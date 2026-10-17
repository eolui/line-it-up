import { describe, expect, it } from 'vitest'
import { clientToRadar } from './radar-coords'

const rect = { left: 100, top: 50, width: 400, height: 400 }

describe('clientToRadar', () => {
  it('converts a client point to fractions of the radar', () => {
    expect(clientToRadar(300, 150, rect)).toEqual({ x: 0.5, y: 0.25 })
  })
  it('clamps to 0-1 and rounds to 4 decimals', () => {
    expect(clientToRadar(0, 1000, rect)).toEqual({ x: 0, y: 1 })
    expect(clientToRadar(100 + 400 / 3, 50, rect)).toEqual({ x: 0.3333, y: 0 })
  })
  it('returns null for a zero-size rect', () => {
    expect(clientToRadar(5, 5, { left: 0, top: 0, width: 0, height: 10 })).toBeNull()
    expect(clientToRadar(5, 5, { left: 0, top: 0, width: 10, height: 0 })).toBeNull()
  })
  it('returns null for non-finite results', () => {
    expect(clientToRadar(NaN, 5, rect)).toBeNull()
  })
})
