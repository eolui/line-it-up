import { describe, expect, it } from 'vitest'
import { DEFAULT_HOTKEYS } from './hotkeys'
import { buildOverlayModel, type OverlayDisplayPrefs } from './overlay-model'
import { initialOverlayState, type OverlayState } from './overlay-state'
import { mirage, snapshotOf } from './test-fixtures'

const prefs: OverlayDisplayPrefs = { opacity: 0.9, hotkeys: DEFAULT_HOTKEYS }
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
    expect(m.body).toEqual({ kind: 'message', text: 'No lineups for Mirage - T - HE' })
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
      pins: 'Num 1-Num 9',
      nextPage: 'Num 0',
      nextLineup: 'Num +',
      prevLineup: 'Num -',
      back: 'Num .'
    })
  })
})
