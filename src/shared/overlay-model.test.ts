import { describe, expect, it } from 'vitest'
import { DEFAULT_HOTKEYS, NUMPAD_HOTKEYS } from './hotkeys'
import { buildOverlayModel, pinsHint, type OverlayDisplayPrefs } from './overlay-model'
import type { Spot } from './types'
import { initialOverlayState, type OverlayState } from './overlay-state'
import { makeLineup, mirage, snapshotOf } from './test-fixtures'

const prefs: OverlayDisplayPrefs = {
  opacity: 0.9,
  aimZoom: 3,
  aimMarker: true,
  hotkeys: DEFAULT_HOTKEYS
}
const snap = snapshotOf(mirage())

function onMirage(overrides: Partial<OverlayState> = {}): OverlayState {
  return { ...initialOverlayState({ visible: true, map: 'de_mirage', side: 'T' }), ...overrides }
}

describe('buildOverlayModel', () => {
  it('asks to wait for CS2 when no map is known', () => {
    const state = initialOverlayState({ visible: true, map: null, side: 'T' })
    const m = buildOverlayModel(state, snap, 'never', prefs)
    expect(m.mapName).toBeNull()
    expect(m.badge).toBe('no-game-data')
    expect(m.body).toEqual({
      kind: 'message',
      text: 'Waiting for CS2. You can also pick a map in the editor.'
    })
  })

  it('reports a missing radar', () => {
    const noRadar = snapshotOf(mirage({ radarVersion: null }))
    const m = buildOverlayModel(onMirage(), noRadar, 'live', prefs)
    expect(m.body).toEqual({ kind: 'message', text: 'No radar for Mirage. Add one in the editor.' })
  })

  it('reports a map that is not in the library as missing a radar', () => {
    const m = buildOverlayModel(onMirage({ map: 'de_nuke' }), snap, 'live', prefs)
    expect(m.body).toEqual({ kind: 'message', text: 'No radar for Nuke. Add one in the editor.' })
  })

  it('reports no lineups for the side and type', () => {
    const m = buildOverlayModel(onMirage({ type: 'he' }), snap, 'live', prefs)
    expect(m.body).toEqual({ kind: 'message', text: 'No lineups for Mirage \u00b7 T \u00b7 HE' })
  })

  it('builds the radar view with numbered pins', () => {
    const m = buildOverlayModel(onMirage(), snap, 'live', prefs)
    expect(m.badge).toBe('none')
    expect(m.mapName).toBe('Mirage')
    expect(m.body).toEqual({
      kind: 'radar',
      radarUrl: 'lineup://library/de_mirage/radar.png?v=1',
      pins: [
        { n: 1, name: 'Jungle', x: 0.2, y: 0.1 },
        { n: 2, name: 'Window', x: 0.5, y: 0.45 }
      ],
      page: 0,
      pageCount: 1
    })
  })

  it('clamps a page that no longer exists', () => {
    const m = buildOverlayModel(onMirage({ page: 3 }), snap, 'live', prefs)
    expect(m.body).toMatchObject({ kind: 'radar', page: 0 })
  })

  it('builds the lineup view', () => {
    const m = buildOverlayModel(
      onMirage({ view: 'lineup', spotId: 'window', lineupIndex: 1 }),
      snap,
      'stale',
      prefs
    )
    expect(m.badge).toBe('stale')
    expect(m.body).toEqual({
      kind: 'lineup',
      index: 1,
      total: 2,
      lineup: {
        title: 'Window from top mid',
        spotName: 'Window',
        movement: 'stand',
        jump: false,
        click: 'left',
        note: '',
        positionUrl: 'lineup://library/de_mirage/lineups/w2/position.jpg?v=1',
        aimUrl: 'lineup://library/de_mirage/lineups/w2/aim.jpg?v=1'
      }
    })
  })

  it('falls back to the radar when the spot has no lineups anymore', () => {
    const m = buildOverlayModel(onMirage({ view: 'lineup', spotId: 'gone' }), snap, 'live', prefs)
    expect(m.body.kind).toBe('radar')
  })

  it('includes opacity and readable key hints', () => {
    const m = buildOverlayModel(onMirage(), snap, 'live', prefs)
    expect(m.opacity).toBe(0.9)
    expect(m.hints).toEqual({
      toggle: 'F6',
      cycleType: 'F7',
      callouts: 'F8',
      pins: 'Alt+1-9',
      nextPage: 'Alt+0',
      nextLineup: 'Alt+=',
      prevLineup: 'Alt+-',
      back: 'Alt+Backspace'
    })
  })

  it('shows numpad hints for the numpad preset', () => {
    const numpad = { opacity: 0.9, aimZoom: 3 as const, aimMarker: true, hotkeys: NUMPAD_HOTKEYS }
    expect(buildOverlayModel(onMirage(), snap, 'live', numpad).hints.pins).toBe('Num 1-9')
  })

  it('passes the aim zoom through', () => {
    expect(buildOverlayModel(onMirage(), snap, 'live', { ...prefs, aimZoom: 4 }).aimZoom).toBe(4)
    expect(buildOverlayModel(onMirage(), snap, 'live', { ...prefs, aimZoom: 5 }).aimZoom).toBe(5)
    expect(
      buildOverlayModel(onMirage(), snap, 'live', { ...prefs, aimMarker: false }).aimMarker
    ).toBe(false)
  })

  it('uses the rebound keys in the pins hint', () => {
    const rebound = {
      opacity: 0.9,
      aimZoom: 3 as const,
      aimMarker: true,
      hotkeys: { ...DEFAULT_HOTKEYS, pin1: 'F1', pin9: 'F9' }
    }
    expect(buildOverlayModel(onMirage(), snap, 'live', rebound).hints.pins).toBe('F1-F9')
  })

  it('falls back to full labels when a pin key is not a Num digit', () => {
    const odd = {
      opacity: 0.9,
      aimZoom: 3 as const,
      aimMarker: true,
      hotkeys: { ...DEFAULT_HOTKEYS, pin9: 'numadd' }
    }
    expect(buildOverlayModel(onMirage(), snap, 'live', odd).hints.pins).toBe('Alt+1-Num +')
  })

  it('shows the second page of many pins, numbered from 1', () => {
    const spots: Spot[] = Array.from({ length: 11 }, (_, i) => ({
      id: `s${i}`,
      name: `S${i}`,
      x: i / 11,
      y: 0.1
    }))
    const big = snapshotOf(
      mirage({ spots, lineups: spots.map((sp) => makeLineup({ id: sp.id, spotId: sp.id })) })
    )
    const m = buildOverlayModel(onMirage({ page: 1 }), big, 'live', prefs)
    expect(m.body).toMatchObject({ kind: 'radar', page: 1, pageCount: 2 })
    if (m.body.kind !== 'radar') throw new Error('expected radar')
    expect(m.body.pins.map((p) => [p.n, p.name])).toEqual([
      [1, 'S9'],
      [2, 'S10']
    ])
  })

  it('wraps a stale lineup index', () => {
    const m = buildOverlayModel(
      onMirage({ view: 'lineup', spotId: 'window', lineupIndex: 5 }),
      snap,
      'live',
      prefs
    )
    expect(m.body).toMatchObject({ kind: 'lineup', index: 1, total: 2 })
  })

  it('shows the callout image', () => {
    const withCallouts = snapshotOf(mirage({ calloutsVersion: 7 }))
    const m = buildOverlayModel(onMirage({ callouts: true }), withCallouts, 'live', prefs)
    expect(m.callouts).toBe(true)
    expect(m.body).toEqual({
      kind: 'callouts',
      imageUrl: 'lineup://library/de_mirage/callouts.png?v=7'
    })
  })

  it('asks for a callout image when the map has none', () => {
    const m = buildOverlayModel(onMirage({ callouts: true }), snap, 'live', prefs)
    expect(m.body).toEqual({
      kind: 'message',
      text: 'No callout map for Mirage. Add one in the editor.'
    })
  })

  it('shows callouts even without a radar', () => {
    const s2 = snapshotOf(mirage({ radarVersion: null, calloutsVersion: 3 }))
    expect(buildOverlayModel(onMirage({ callouts: true }), s2, 'live', prefs).body.kind).toBe(
      'callouts'
    )
  })

  it('waits for CS2 with the callout map on and no map known', () => {
    const state = initialOverlayState({ visible: true, map: null, side: 'T' })
    const m = buildOverlayModel({ ...state, callouts: true }, snap, 'never', prefs)
    expect(m.body).toEqual({
      kind: 'message',
      text: 'Waiting for CS2. You can also pick a map in the editor.'
    })
  })
})

describe('pinsHint', () => {
  it('skips blank pin keys', () => {
    expect(pinsHint({ ...DEFAULT_HOTKEYS, pin9: '' })).toBe('Alt+1')
    expect(pinsHint({ ...DEFAULT_HOTKEYS, pin1: '' })).toBe('Alt+9')
    expect(pinsHint({ ...DEFAULT_HOTKEYS, pin1: '', pin9: '' })).toBe('')
  })
})
