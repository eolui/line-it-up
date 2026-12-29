import { existsSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { KNOWN_MAP_IDS } from '../maps'
import { CALLOUT_MAP_IDS, calloutLevels } from './index'
import { fitLevels, layoutCallouts } from './layout'
import { area, crop, place, spot } from './types'

const estimate = (text: string, px: number): number => text.length * px * 0.56

describe('callout maps', () => {
  it('cover every known map', () => {
    expect([...CALLOUT_MAP_IDS].sort()).toEqual([...KNOWN_MAP_IDS].sort())
    expect(calloutLevels('de_thera')).toBeNull()
    expect(calloutLevels('constructor')).toBeNull()
  })

  it.each(CALLOUT_MAP_IDS)('%s has valid levels', (map) => {
    const levels = calloutLevels(map)!
    expect(levels[0].radar).toBe(map)
    for (const level of levels) {
      expect(existsSync(join(process.cwd(), 'resources', 'radars', `${level.radar}.png`))).toBe(
        true
      )
      const a = level.area
      expect(Math.min(a.x, a.y)).toBeGreaterThanOrEqual(0)
      expect(Math.max(a.x + a.w, a.y + a.h)).toBeLessThanOrEqual(100)
      for (const c of level.callouts) {
        expect(c.name.trim()).toBe(c.name)
        expect(c.x > a.x && c.x < a.x + a.w && c.y > a.y && c.y < a.y + a.h, c.name).toBe(true)
      }
      const keys = level.callouts.map((c) => `${c.name}:${c.x}:${c.y}`)
      expect(new Set(keys).size).toBe(keys.length)
    }
  })

  it.each(CALLOUT_MAP_IDS)('%s shows every callout at a large size', (map) => {
    for (const level of calloutLevels(map)!) {
      const placed = layoutCallouts(level.callouts, level.area, 12, estimate).map((p) => p.callout)
      expect(level.callouts.filter((c) => !placed.includes(c)).map((c) => c.name)).toEqual([])
    }
  })
})

describe('layoutCallouts', () => {
  const whole = crop(0, 0, 100, 100)

  it('keeps the bigger callout when two overlap, whatever the order', () => {
    const list = [spot('Box', 50, 50), area('Mid', 50, 50), place('Far', 80, 80)]
    const names = layoutCallouts(list, whole, 5, estimate).map((p) => p.callout.name)
    expect(names).toEqual(['Mid', 'Far'])
  })

  it('shows more names when zoomed in', () => {
    const list = [area('Mid', 50, 50), spot('Box', 50, 52)]
    expect(layoutCallouts(list, whole, 3, estimate)).toHaveLength(1)
    expect(layoutCallouts(list, whole, 12, estimate)).toHaveLength(2)
  })

  it('keeps a name at the edge inside the area', () => {
    const [p] = layoutCallouts([area('Long name', 1, 1)], whole, 5, estimate)
    expect(p.x - estimate('Long name', p.fontPx) / 2).toBeGreaterThanOrEqual(0)
  })

  it('uses the rotated box, so parallel vertical names fit side by side', () => {
    const list = [place('Catwalk', 50, 50, -90), place('Underpass', 53, 50, -90)]
    expect(layoutCallouts(list, whole, 8, estimate)).toHaveLength(2)
  })
})

describe('fitLevels', () => {
  it('puts tall levels side by side and wide ones on top of each other', () => {
    expect(fitLevels([crop(0, 0, 40, 100), crop(0, 0, 40, 100)], 800, 800, 0)).toEqual({
      direction: 'row',
      pxPerUnit: 8
    })
    expect(fitLevels([crop(0, 0, 100, 40), crop(0, 0, 100, 40)], 800, 800, 0)).toEqual({
      direction: 'column',
      pxPerUnit: 8
    })
  })

  it('never returns a negative zoom', () => {
    expect(fitLevels([crop(0, 0, 100, 100), crop(0, 0, 100, 100)], 5, 5, 12).pxPerUnit).toBe(0)
  })
})
