import { describe, expect, it } from 'vitest'
import { mirage } from '@shared/test-fixtures'
import { calloutPanelView } from './callout-panel'

describe('calloutPanelView', () => {
  it('offers only an import when the map has no callout map', () => {
    expect(calloutPanelView(undefined)).toEqual({ kind: 'none', credit: null, canRemove: false })
    expect(calloutPanelView(mirage({ calloutsVersion: null }))).toEqual({
      kind: 'none',
      credit: null,
      canRemove: false
    })
  })

  it('credits a built-in callout map and has no Remove for it', () => {
    expect(calloutPanelView(mirage({ calloutsVersion: 5, calloutsBuiltIn: true }))).toEqual({
      kind: 'builtin',
      credit: 'Callout map by CSNADES.gg',
      canRemove: false
    })
  })

  it('lets an own callout map be removed, with no credit', () => {
    expect(calloutPanelView(mirage({ calloutsVersion: 5 }))).toEqual({
      kind: 'own',
      credit: null,
      canRemove: true
    })
  })

  it('shows the built-in again once the own one is removed', () => {
    // After Remove the library reloads: the map has the built-in image again, or nothing.
    const own = mirage({ calloutsVersion: 5 })
    const afterRemove = { ...own, calloutsVersion: 9, calloutsBuiltIn: true }
    expect(calloutPanelView(own).kind).toBe('own')
    expect(calloutPanelView(afterRemove).kind).toBe('builtin')
    expect(calloutPanelView({ ...own, calloutsVersion: null }).kind).toBe('none')
  })
})
