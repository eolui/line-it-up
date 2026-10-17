import { describe, expect, it } from 'vitest'
import { displayPositionNames, type DisplayInfo } from './displays'

const d = (id: number, x: number, y: number): DisplayInfo => ({
  id,
  label: `D${id}`,
  width: 1920,
  height: 1080,
  scaleFactor: 1,
  x,
  y,
  primary: id === 1
})

describe('displayPositionNames', () => {
  it('names nothing for one display', () => {
    expect(displayPositionNames([d(1, 0, 0)]).size).toBe(0)
  })
  it('names two side by side', () => {
    const n = displayPositionNames([d(1, 1920, 0), d(2, 0, 0)])
    expect(n.get(1)).toBe('Right')
    expect(n.get(2)).toBe('Left')
  })
  it('names three in a row', () => {
    const n = displayPositionNames([d(1, 0, 0), d(2, 1920, 0), d(3, 3840, 0)])
    expect([n.get(1), n.get(2), n.get(3)]).toEqual(['Left', 'Center', 'Right'])
  })
  it('names stacked displays top and bottom', () => {
    const n = displayPositionNames([d(1, 0, 0), d(2, 0, -1080)])
    expect(n.get(1)).toBe('Bottom')
    expect(n.get(2)).toBe('Top')
  })
  it('falls back to numbers for four displays', () => {
    const n = displayPositionNames([d(1, 0, 0), d(2, 1, 0), d(3, 2, 0), d(4, 3, 0)])
    expect(n.get(4)).toBe('Display 4')
  })
})
