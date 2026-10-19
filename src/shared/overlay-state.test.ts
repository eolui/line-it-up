import { describe, expect, it } from 'vitest'
import {
  initialOverlayState,
  reconcileOverlay,
  reduceOverlay,
  type OverlayState
} from './overlay-state'
import { makeLineup, mirage, snapshotOf } from './test-fixtures'
import type { MapData, Spot } from './types'

const snap = snapshotOf(mirage())

const elevenSpots: Spot[] = Array.from({ length: 11 }, (_, i) => ({
  id: `s${i}`,
  name: `S${i}`,
  x: i / 11,
  y: 0.1
}))
function elevenMap(): Partial<MapData> {
  return {
    spots: elevenSpots,
    lineups: elevenSpots.map((sp) => makeLineup({ id: sp.id, spotId: sp.id }))
  }
}
const elevenPins = snapshotOf(mirage(elevenMap()))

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
      lineupIndex: 0,
      callouts: false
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
    const three = snapshotOf(
      mirage({
        lineups: ['a', 'b', 'c'].map((id) => makeLineup({ id, spotId: 'window' }))
      })
    )
    let s = reduceOverlay(visibleOnMirage(), { kind: 'openPin', n: 1 }, three)
    expect(s.spotId).toBe('window')
    s = reduceOverlay(s, { kind: 'prevLineup' }, three)
    expect(s.lineupIndex).toBe(2)
    s = reduceOverlay(s, { kind: 'nextLineup' }, three)
    expect(s.lineupIndex).toBe(0)
    s = reduceOverlay(s, { kind: 'nextLineup' }, three)
    expect(s.lineupIndex).toBe(1)
  })

  it('keeps the same object for next/prev lineup with a single lineup', () => {
    const s = visibleOnMirage({ view: 'lineup', spotId: 'jungle' })
    expect(reduceOverlay(s, { kind: 'nextLineup' }, snap)).toBe(s)
    expect(reduceOverlay(s, { kind: 'prevLineup' }, snap)).toBe(s)
  })

  it('keeps the same object for nextPage with a single page', () => {
    const s = visibleOnMirage()
    expect(reduceOverlay(s, { kind: 'nextPage' }, snap)).toBe(s)
  })

  it('goes back to the radar and keeps the page', () => {
    const s = visibleOnMirage({ view: 'lineup', spotId: 's10', lineupIndex: 0, page: 1 })
    const back = reduceOverlay(s, { kind: 'back' }, elevenPins)
    expect(back).toMatchObject({ view: 'radar', spotId: null, lineupIndex: 0, page: 1 })
  })

  it('ignores openPin and nextPage in the lineup view', () => {
    const s = visibleOnMirage({ view: 'lineup', spotId: 'window' })
    expect(reduceOverlay(s, { kind: 'openPin', n: 1 }, snap)).toBe(s)
    expect(reduceOverlay(s, { kind: 'nextPage' }, snap)).toBe(s)
  })

  it('ignores navigation with no map or a map missing from the library', () => {
    for (const map of [null, 'de_nuke']) {
      const s = visibleOnMirage({ map })
      for (const event of [
        { kind: 'openPin', n: 1 },
        { kind: 'nextPage' },
        { kind: 'nextLineup' },
        { kind: 'prevLineup' },
        { kind: 'back' }
      ] as const) {
        expect(reduceOverlay(s, event, snap)).toBe(s)
      }
    }
  })

  describe('reconcile', () => {
    it('clamps a stale page so openPin matches the screen', () => {
      const stale = visibleOnMirage({ page: 1 })
      expect(reconcileOverlay(stale, snap).page).toBe(0)
      const opened = reduceOverlay(stale, { kind: 'openPin', n: 1 }, snap)
      expect(opened).toMatchObject({ view: 'lineup', spotId: 'jungle', page: 0 })
    })

    it('leaves the lineup view when the spot is gone, then openPin works', () => {
      const stale = visibleOnMirage({ view: 'lineup', spotId: 'gone', lineupIndex: 3 })
      expect(reconcileOverlay(stale, snap)).toMatchObject({
        view: 'radar',
        spotId: null,
        lineupIndex: 0
      })
      const opened = reduceOverlay(stale, { kind: 'openPin', n: 2 }, snap)
      expect(opened).toMatchObject({ view: 'lineup', spotId: 'window' })
    })

    it('wraps a stale lineup index', () => {
      const stale = visibleOnMirage({ view: 'lineup', spotId: 'window', lineupIndex: 5 })
      expect(reconcileOverlay(stale, snap).lineupIndex).toBe(1)
    })

    it('does not open pins or page when the map has no radar', () => {
      const noRadar = snapshotOf(mirage({ ...elevenMap(), radarVersion: null }))
      const s = visibleOnMirage()
      expect(reduceOverlay(s, { kind: 'openPin', n: 1 }, noRadar)).toBe(s)
      expect(reduceOverlay(s, { kind: 'nextPage' }, noRadar)).toBe(s)
      const inLineup = visibleOnMirage({ view: 'lineup', spotId: 'window' })
      expect(reduceOverlay(inLineup, { kind: 'reconcile' }, noRadar).view).toBe('radar')
    })

    it('returns the same object when nothing is stale', () => {
      const s = visibleOnMirage({ view: 'lineup', spotId: 'window', lineupIndex: 1 })
      expect(reduceOverlay(s, { kind: 'reconcile' }, snap)).toBe(s)
      const r = visibleOnMirage()
      expect(reduceOverlay(r, { kind: 'reconcile' }, snap)).toBe(r)
    })

    it('applies while hidden', () => {
      const s = visibleOnMirage({ visible: false, view: 'lineup', spotId: 'gone' })
      const next = reduceOverlay(s, { kind: 'reconcile' }, snap)
      expect(next).toMatchObject({ visible: false, view: 'radar', spotId: null })
    })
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

  it('ignores navigation while hidden, without reconciling', () => {
    const events = [
      { kind: 'openPin', n: 1 },
      { kind: 'cycleType' },
      { kind: 'nextPage' },
      { kind: 'nextLineup' },
      { kind: 'prevLineup' },
      { kind: 'back' }
    ] as const
    const hiddenStates = [
      visibleOnMirage({ visible: false }),
      visibleOnMirage({ visible: false, view: 'lineup', spotId: 'window' }),
      visibleOnMirage({ visible: false, page: 1 }),
      visibleOnMirage({ visible: false, view: 'lineup', spotId: 'gone' })
    ]
    for (const s of hiddenStates) {
      for (const event of events) {
        expect(reduceOverlay(s, event, snap)).toBe(s)
        expect(reduceOverlay(s, event, elevenPins)).toBe(s)
      }
    }
  })

  it('toggles the callout map and restores the exact view underneath', () => {
    const start = visibleOnMirage({ view: 'lineup', spotId: 'window', lineupIndex: 1, page: 1 })
    let s = reduceOverlay(start, { kind: 'toggleCallouts' }, snap)
    expect(s.callouts).toBe(true)
    s = reduceOverlay(s, { kind: 'toggleCallouts' }, snap)
    expect(s).toEqual({ ...start, callouts: false })
    const radar = visibleOnMirage({ page: 1 })
    let r = reduceOverlay(radar, { kind: 'toggleCallouts' }, elevenPins)
    r = reduceOverlay(r, { kind: 'toggleCallouts' }, elevenPins)
    expect(r).toEqual(radar)
  })

  it('ignores the callout toggle while hidden', () => {
    const s = visibleOnMirage({ visible: false })
    expect(reduceOverlay(s, { kind: 'toggleCallouts' }, snap)).toBe(s)
  })

  it('ignores navigation while the callout map shows', () => {
    const inLineup = visibleOnMirage({ callouts: true, view: 'lineup', spotId: 'window' })
    for (const event of [
      { kind: 'cycleType' },
      { kind: 'nextLineup' },
      { kind: 'prevLineup' },
      { kind: 'back' },
      { kind: 'openPin', n: 1 }
    ] as const)
      expect(reduceOverlay(inLineup, event, snap)).toBe(inLineup)
    const onRadar = visibleOnMirage({ callouts: true })
    for (const event of [{ kind: 'nextPage' }, { kind: 'openPin', n: 1 }] as const)
      expect(reduceOverlay(onRadar, event, elevenPins)).toBe(onRadar)
  })

  it('keeps the callout map across hide/show, setVisible, reconcile and map changes', () => {
    let s = visibleOnMirage({ callouts: true, view: 'lineup', spotId: 'window', page: 1 })
    s = reduceOverlay(s, { kind: 'toggle' }, snap)
    s = reduceOverlay(s, { kind: 'toggle' }, snap)
    expect(s.callouts).toBe(true)
    s = reduceOverlay(s, { kind: 'setVisible', visible: false }, snap)
    s = reduceOverlay(s, { kind: 'setVisible', visible: true }, snap)
    expect(s.callouts).toBe(true)
    s = reduceOverlay(s, { kind: 'reconcile' }, snap)
    expect(s.callouts).toBe(true)
    s = reduceOverlay(s, { kind: 'game', map: 'de_nuke', side: null }, snap)
    expect(s).toMatchObject({
      callouts: true,
      map: 'de_nuke',
      view: 'radar',
      spotId: null,
      page: 0
    })
  })
})
