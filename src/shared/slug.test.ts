import { describe, expect, it } from 'vitest'
import { slugify, uniqueSlug } from './slug'

describe('slugify', () => {
  it('lowercases and joins words with dashes', () => {
    expect(slugify('Window from T spawn')).toBe('window-from-t-spawn')
  })
  it('strips accents and symbols', () => {
    expect(slugify('  Éco smoke (A) !! ')).toBe('eco-smoke-a')
  })
  it('strips combining accents', () => {
    expect(slugify('Crème brûlée')).toBe('creme-brulee')
  })
  it('caps length at 48 without a trailing dash', () => {
    const s = slugify('a'.repeat(47) + ' bbbb')
    expect(s.length).toBeLessThanOrEqual(48)
    expect(s.endsWith('-')).toBe(false)
  })
  it('falls back to "item" when nothing is left', () => {
    expect(slugify('!!!')).toBe('item')
  })
})

describe('uniqueSlug', () => {
  it('returns the base slug when free', () => {
    expect(uniqueSlug('Window', [])).toBe('window')
  })
  it('appends a counter when taken', () => {
    expect(uniqueSlug('Window', ['window', 'window-2'])).toBe('window-3')
  })
})
