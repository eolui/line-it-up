import { describe, expect, it } from 'vitest'
import { en } from './i18n/en'
import { displayPositionNames, type DisplayInfo } from './displays'

const d = (id: number, x: number, y: number, label = `D${id}`): DisplayInfo => ({
  id,
  label,
  width: 1920,
  height: 1080,
  scaleFactor: 1,
  x,
  y,
  primary: id === 1
})

describe('displayPositionNames', () => {
  it('names nothing for one display', () => {
    expect(displayPositionNames(en, [d(1, 0, 0)]).size).toBe(0)
  })
  it('names two side by side', () => {
    const n = displayPositionNames(en, [d(1, 1920, 0), d(2, 0, 0)])
    expect(n.get(1)).toBe('Right')
    expect(n.get(2)).toBe('Left')
  })
  it('names three in a row', () => {
    const n = displayPositionNames(en, [d(1, 0, 0), d(2, 1920, 0), d(3, 3840, 0)])
    expect([n.get(1), n.get(2), n.get(3)]).toEqual(['Left', 'Center', 'Right'])
  })
  it('names stacked displays top and bottom', () => {
    const n = displayPositionNames(en, [d(1, 0, 0), d(2, 0, -1080)])
    expect(n.get(1)).toBe('Bottom')
    expect(n.get(2)).toBe('Top')
  })
  it('names nothing for four displays with distinct labels', () => {
    const n = displayPositionNames(en, [d(1, 0, 0), d(2, 1, 0), d(3, 2, 0), d(4, 3, 0)])
    expect(n.size).toBe(0)
  })
  it('numbers only the displays that share a label when there are four or more', () => {
    const n = displayPositionNames(en, [
      d(1, 0, 0, 'DELL U2415'),
      d(2, 3, 0, 'DELL U2415'),
      d(3, 1, 0),
      d(4, 2, 0)
    ])
    expect([...n.entries()].sort()).toEqual([
      [1, 'Display 1'],
      [2, 'Display 4']
    ])
  })
})
