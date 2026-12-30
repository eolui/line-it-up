import { describe, expect, it } from 'vitest'
import { en } from '@shared/i18n/en'
import { mirage } from '@shared/test-fixtures'
import { KNOWN_MAP_IDS } from '@shared/maps'
import {
  builtInCalloutsLine,
  builtInRadarsLine,
  drawnCalloutsLine,
  joinNames,
  radarStatus
} from './radar-status'

describe('radarStatus', () => {
  it('tells a radar in the library, a built-in one and none apart', () => {
    // A pinned copy of the built-in radar is in the library too, so it is not called "your" radar.
    expect(radarStatus(mirage())).toBe('library')
    expect(radarStatus(mirage({ radarBuiltIn: true, radarVersion: 5 }))).toBe('builtin')
    expect(radarStatus(mirage({ radarVersion: null }))).toBe('none')
    expect(radarStatus(undefined)).toBe('none')
  })
})

describe('joinNames', () => {
  it('joins with commas and a final "and"', () => {
    expect(joinNames(en, [])).toBe('')
    expect(joinNames(en, ['A'])).toBe('A')
    expect(joinNames(en, ['A', 'B'])).toBe('A and B')
    expect(joinNames(en, ['A', 'B', 'C'])).toBe('A, B and C')
  })
})

describe('builtInRadarsLine', () => {
  it('names the maps whose radar was found, in display order', () => {
    expect(builtInRadarsLine(en, [...KNOWN_MAP_IDS].reverse())).toBe(
      'Radars for Ancient, Anubis, Cache, Cobblestone, Dust II, Inferno, Mirage, Nuke, Overpass, Train and Vertigo are built in, so you can add lineups right away.'
    )
    expect(builtInRadarsLine(en, ['de_mirage', 'de_cache'])).toBe(
      'Radars for Cache and Mirage are built in, so you can add lineups right away.'
    )
  })

  it('has nothing to say when no built-in radar was found', () => {
    expect(builtInRadarsLine(en, [])).toBeNull()
  })
})

describe('drawnCalloutsLine', () => {
  it('names the maps', () => {
    expect(drawnCalloutsLine(en, ['de_mirage', 'de_cbble'])).toBe(
      'Callout maps are built in for Cobblestone and Mirage. You can use your own image for any map on the Lineups page (Callout map tab).'
    )
  })
})

describe('builtInCalloutsLine', () => {
  it('names the maps with a built-in callout map and who made them', () => {
    expect(builtInCalloutsLine(en, ['de_mirage', 'de_cache'])).toBe(
      'Callout maps by CSNADES.gg are built in for Cache and Mirage. You can add your own for any map on the Lineups page (Callout map tab).'
    )
  })

  it('has nothing to say when none were found', () => {
    expect(builtInCalloutsLine(en, [])).toBeNull()
  })
})
