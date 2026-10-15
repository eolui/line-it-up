import { describe, expect, it } from 'vitest'
import { initialOverlayState, reduceOverlay, type OverlayState } from './overlay-state'
import { makeLineup, mirage, snapshotOf } from './test-fixtures'
import type { Spot } from './types'

const snap = snapshotOf(mirage())

function visibleOnMirage(overrides: Partial<OverlayState> = {}): OverlayState {
  return { ...initialOverlayState({ visible: true, map: 'de_mirage', side: 'T' }), ...overrides }
}

describe('reduceOverlay', () => {
  it('starts on the radar view with smokes', () => {
    const s = initialOverlayState({ visible: false, map: null, side: 'CT' })
    expect(s).toEqual({
      visible: false,
      map: null,
      side: 'CT',
      type: 'smoke',
      view: 'radar',
      page: 0,
      spotId: null,
      lineupIndex: 0
    })
  })

  it('toggles visibility without changing the view', () => {
    const s = visibleOnMirage({ view: 'lineup', spotId: 'window' })
    const hidden = reduceOverlay(s, { kind: 'toggle' }, snap)
    expect(hidden.visible).toBe(false)
    expect(hidden.view).toBe('lineup')
    expect(reduceOverlay(hidden, { kind: 'toggle' }, snap).view).toBe('lineup')
  })

  it('sets visibility explicitly', () => {
    const s = visibleOnMirage()
    expect(reduceOverlay(s, { kind: 'setVisible', visible: true }, snap)).toBe(s)
    expect(reduceOverlay(s, { kind: 'setVisible', visible: false }, snap).visible).toBe(false)
  })

  it('opens the nth pin on the current page', () => {
    const s = reduceOverlay(visibleOnMirage(), { kind: 'openPin', n: 2 }, snap)
    expect(s.view).toBe('lineup')
    expect(s.spotId).toBe('window')
    expect(s.lineupIndex).toBe(0)
  })

  it('ignores a pin number with no pin', () => {
    const s = visibleOnMirage()
    expect(reduceOverlay(s, { kind: 'openPin', n: 5 }, snap)).toBe(s)
  })

  it('cycles lineups at a spot in both directions with wrap-around', () => {
    let s = reduceOverlay(visibleOnMirage(), { kind: 'openPin', n: 2 }, snap)
    s = reduceOverlay(s, { kind: 'nextLineup' }, snap)
    expect(s.lineupIndex).toBe(1)
    s = reduceOverlay(s, { kind: 'nextLineup' }, snap)
    expect(s.lineupIndex).toBe(0)
    s = reduceOverlay(s, { kind: 'prevLineup' }, snap)
    expect(s.lineupIndex).toBe(1)
  })

  it('goes back to the radar and keeps the page', () => {
    const s = visibleOnMirage({ view: 'lineup', spotId: 'window', lineupIndex: 1, page: 0 })
    const back = reduceOverlay(s, { kind: 'back' }, snap)
    expect(back).toMatchObject({ view: 'radar', spotId: null, lineupIndex: 0, page: 0 })
  })

  it('pages through pins and wraps', () => {
    const spots: Spot[] = Array.from({ length: 11 }, (_, i) => ({
      id: `s${i}`,
      name: `S${i}`,
      x: i / 11,
      y: 0.1
    }))
    const big = snapshotOf(
      mirage({ spots, lineups: spots.map((sp) => makeLineup({ id: sp.id, spotId: sp.id })) })
    )
    let s = visibleOnMirage()
    s = reduceOverlay(s, { kind: 'nextPage' }, big)
    expect(s.page).toBe(1)
    const opened = reduceOverlay(s, { kind: 'openPin', n: 2 }, big)
    expect(opened.spotId).toBe('s10')
    s = reduceOverlay(s, { kind: 'nextPage' }, big)
    expect(s.page).toBe(0)
  })

  it('cycles the utility type, wraps, and resets to the radar', () => {
    let s = visibleOnMirage({ type: 'he', view: 'lineup', spotId: 'window', page: 1 })
    s = reduceOverlay(s, { kind: 'cycleType' }, snap)
    expect(s).toMatchObject({ type: 'smoke', view: 'radar', page: 0, spotId: null })
    s = reduceOverlay(s, { kind: 'cycleType' }, snap)
    expect(s.type).toBe('flash')
  })

  it('resets to the radar when the side changes and keeps the type', () => {
    const s = visibleOnMirage({ type: 'flash', view: 'lineup', spotId: 'ct' })
    const next = reduceOverlay(s, { kind: 'game', map: 'de_mirage', side: 'CT' }, snap)
    expect(next).toMatchObject({ side: 'CT', type: 'flash', view: 'radar', spotId: null, page: 0 })
  })

  it('returns the same state when map and side are unchanged', () => {
    const s = visibleOnMirage()
    expect(reduceOverlay(s, { kind: 'game', map: 'de_mirage', side: 'T' }, snap)).toBe(s)
  })

  it('keeps the previous map or side when the event has null', () => {
    const s = visibleOnMirage()
    expect(reduceOverlay(s, { kind: 'game', map: null, side: 'CT' }, snap).map).toBe('de_mirage')
    expect(reduceOverlay(s, { kind: 'game', map: 'de_nuke', side: null }, snap).side).toBe('T')
  })

  it('applies game changes while hidden', () => {
    const s = visibleOnMirage({ visible: false, view: 'lineup', spotId: 'window' })
    const next = reduceOverlay(s, { kind: 'game', map: 'de_nuke', side: null }, snap)
    expect(next).toMatchObject({ map: 'de_nuke', view: 'radar', visible: false })
  })

  it('ignores navigation while hidden', () => {
    const s = visibleOnMirage({ visible: false })
    for (const event of [
      { kind: 'openPin', n: 1 },
      { kind: 'cycleType' },
      { kind: 'nextPage' },
      { kind: 'nextLineup' },
      { kind: 'prevLineup' },
      { kind: 'back' }
    ] as const) {
      expect(reduceOverlay(s, event, snap)).toBe(s)
    }
  })
})
