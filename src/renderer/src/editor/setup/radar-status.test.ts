import { describe, expect, it } from 'vitest'
import { mirage } from '@shared/test-fixtures'
import { builtInRadarsLine, joinNames, radarStatus } from './radar-status'

describe('radarStatus', () => {
  it('tells an own radar, a built-in one and none apart', () => {
    expect(radarStatus(mirage())).toBe('own')
    expect(radarStatus(mirage({ radarBuiltIn: true, radarVersion: 5 }))).toBe('builtin')
    expect(radarStatus(mirage({ radarVersion: null }))).toBe('none')
    expect(radarStatus(undefined)).toBe('none')
  })
})

describe('joinNames', () => {
  it('joins with commas and a final "and"', () => {
    expect(joinNames([])).toBe('')
    expect(joinNames(['A'])).toBe('A')
    expect(joinNames(['A', 'B'])).toBe('A and B')
    expect(joinNames(['A', 'B', 'C'])).toBe('A, B and C')
  })
})

describe('builtInRadarsLine', () => {
  it('names every known map in display order', () => {
    expect(builtInRadarsLine()).toBe(
      'Radars for Ancient, Anubis, Cache, Dust II, Inferno, Mirage, Nuke, Overpass, Train and Vertigo are built in, so you can add lineups right away.'
    )
  })
})
