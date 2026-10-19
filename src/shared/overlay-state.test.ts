import { describe, expect, it } from 'vitest'
import {
  initialOverlayState,
  reconcileOverlay,
  reduceOverlay,
  type OverlayState
} from './overlay-state'
import { makeLineup, MIRAGE_SPOTS, mirage, snapshotOf, threeAtWindow } from './test-fixtures'
import { spotLineups } from './throws'
import type { LibrarySnapshot, MapData, Spot } from './types'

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

// Window's spot order: w2, w1, w3 (see threeAtWindow).
const threeSnap = snapshotOf(threeAtWindow())

// Eleven lineups at Window (the only pin), in title order w00..w10: two throw pages.
const elevenWindowLineups = Array.from({ length: 11 }, (_, i) => {
  const k = String(i).padStart(2, '0')
  return makeLineup({ id: `w${k}`, spotId: 'window', title: `W ${k}` })
})
const elevenWindow = snapshotOf(mirage({ lineups: elevenWindowLineups }))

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
      lineupId: null,
      throwPage: 0,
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
    const s = reduceOverlay(visibleOnMirage(), { kind: 'openPin', n: 1 }, snap)
    expect(s.view).toBe('lineup')
    expect(s.spotId).toBe('jungle')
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
    expect(s).toMatchObject({ view: 'throws', spotId: 'window' })
    s = reduceOverlay(s, { kind: 'openPin', n: 1 }, three)
    expect(s).toMatchObject({ view: 'lineup', lineupIndex: 0 })
    s = reduceOverlay(s, { kind: 'prevLineup' }, three)
    expect(s.lineupIndex).toBe(2)
    s = reduceOverlay(s, { kind: 'nextLineup' }, three)
    expect(s.lineupIndex).toBe(0)
    s = reduceOverlay(s, { kind: 'nextLineup' }, three)
    expect(s.lineupIndex).toBe(1)
  })

  it('keeps the same object for next/prev lineup with a single lineup', () => {
    const s = visibleOnMirage({ view: 'lineup', spotId: 'jungle', lineupId: 'jungle-1' })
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
    const s = visibleOnMirage({ view: 'lineup', spotId: 'window', lineupId: 'w1' })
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

  describe('throw view', () => {
    it('opens a spot with one lineup directly', () => {
      const s = reduceOverlay(visibleOnMirage(), { kind: 'openPin', n: 1 }, threeSnap)
      expect(s).toMatchObject({ view: 'lineup', spotId: 'jungle', lineupIndex: 0, throwPage: 0 })
    })

    it('opens the throw view for a spot with several lineups', () => {
      const s = reduceOverlay(visibleOnMirage(), { kind: 'openPin', n: 2 }, threeSnap)
      expect(s).toMatchObject({ view: 'throws', spotId: 'window', lineupIndex: 0, throwPage: 0 })
    })

    it('opens a lineup from the throw view in spot order', () => {
      const throws = visibleOnMirage({ view: 'throws', spotId: 'window' })
      expect(reduceOverlay(throws, { kind: 'openPin', n: 1 }, threeSnap)).toMatchObject({
        view: 'lineup',
        spotId: 'window',
        lineupIndex: 0
      })
      expect(reduceOverlay(throws, { kind: 'openPin', n: 3 }, threeSnap)).toMatchObject({
        view: 'lineup',
        spotId: 'window',
        lineupIndex: 2
      })
    })

    it('ignores a throw number with no entry', () => {
      const throws = visibleOnMirage({ view: 'throws', spotId: 'window' })
      for (const n of [0, 4, 9, 10]) {
        expect(reduceOverlay(throws, { kind: 'openPin', n }, threeSnap)).toBe(throws)
      }
      // On page 2 of 11 entries only 1 and 2 exist; 0 must not reach back to page 1.
      const page2 = visibleOnMirage({ view: 'throws', spotId: 'window', throwPage: 1 })
      for (const n of [0, 3, 9]) {
        expect(reduceOverlay(page2, { kind: 'openPin', n }, elevenWindow)).toBe(page2)
      }
    })

    it('pages throw entries and wraps', () => {
      let s = visibleOnMirage({ view: 'throws', spotId: 'window' })
      s = reduceOverlay(s, { kind: 'nextPage' }, elevenWindow)
      expect(s).toMatchObject({ view: 'throws', throwPage: 1, page: 0 })
      s = reduceOverlay(s, { kind: 'nextPage' }, elevenWindow)
      expect(s).toMatchObject({ view: 'throws', throwPage: 0, page: 0 })
    })

    it('keeps the same object for nextPage with a single throw page', () => {
      const s = visibleOnMirage({ view: 'throws', spotId: 'window' })
      expect(reduceOverlay(s, { kind: 'nextPage' }, threeSnap)).toBe(s)
    })

    it('opens an entry on the second throw page', () => {
      const s = visibleOnMirage({ view: 'throws', spotId: 'window', throwPage: 1 })
      expect(reduceOverlay(s, { kind: 'openPin', n: 1 }, elevenWindow)).toMatchObject({
        view: 'lineup',
        lineupIndex: 9,
        lineupId: 'w09',
        throwPage: 0
      })
      const opened = reduceOverlay(s, { kind: 'openPin', n: 2 }, elevenWindow)
      expect(opened).toMatchObject({
        view: 'lineup',
        lineupIndex: 10,
        lineupId: 'w10',
        throwPage: 0
      })
      // Back still finds page 2 from the lineup's position.
      expect(reduceOverlay(opened, { kind: 'back' }, elevenWindow)).toMatchObject({
        view: 'throws',
        throwPage: 1,
        lineupId: null
      })
    })

    it('keeps throwPage and lineupId to their own views through a walk of keys', () => {
      const events = [
        { kind: 'openPin', n: 1 },
        { kind: 'nextPage' },
        { kind: 'openPin', n: 2 },
        { kind: 'nextLineup' },
        { kind: 'prevLineup' },
        { kind: 'prevLineup' },
        { kind: 'back' },
        { kind: 'nextPage' },
        { kind: 'openPin', n: 9 },
        { kind: 'nextLineup' },
        { kind: 'nextLineup' },
        { kind: 'back' },
        { kind: 'back' },
        { kind: 'openPin', n: 1 },
        { kind: 'openPin', n: 3 },
        { kind: 'cycleType' }
      ] as const
      let s = visibleOnMirage()
      const seen = new Set<string>()
      for (const event of events) {
        s = reduceOverlay(s, event, elevenWindow)
        seen.add(s.view)
        if (s.view !== 'throws') expect(s.throwPage).toBe(0)
        if (s.view !== 'lineup') expect(s.lineupId).toBeNull()
        else {
          const list = spotLineups(elevenWindow.maps.de_mirage, s.side, s.type, s.spotId!)
          expect(s.lineupId).toBe(list[s.lineupIndex].id)
        }
      }
      expect([...seen].sort()).toEqual(['lineup', 'radar', 'throws'])
    })

    it('ignores next and previous lineup in the throw view', () => {
      const s = visibleOnMirage({ view: 'throws', spotId: 'window' })
      expect(reduceOverlay(s, { kind: 'nextLineup' }, threeSnap)).toBe(s)
      expect(reduceOverlay(s, { kind: 'prevLineup' }, threeSnap)).toBe(s)
    })

    it('back goes lineup -> throws -> radar', () => {
      const lineup = visibleOnMirage({ view: 'lineup', spotId: 'window', lineupIndex: 2 })
      const throws = reduceOverlay(lineup, { kind: 'back' }, threeSnap)
      expect(throws).toMatchObject({
        view: 'throws',
        spotId: 'window',
        throwPage: 0,
        lineupIndex: 0
      })
      expect(reduceOverlay(throws, { kind: 'back' }, threeSnap)).toMatchObject({
        view: 'radar',
        spotId: null,
        lineupIndex: 0,
        throwPage: 0,
        page: 0
      })
    })

    it('keeps the radar page through the throw and lineup views', () => {
      // s10 is pin 2 on radar page 2 and has two lineups.
      const twoAtS10 = snapshotOf(
        mirage({
          spots: elevenSpots,
          lineups: [
            ...elevenSpots.map((sp) => makeLineup({ id: sp.id, spotId: sp.id })),
            makeLineup({ id: 's10b', spotId: 's10' })
          ]
        })
      )
      let s = reduceOverlay(visibleOnMirage({ page: 1 }), { kind: 'openPin', n: 2 }, twoAtS10)
      expect(s).toMatchObject({ view: 'throws', spotId: 's10', page: 1, throwPage: 0 })
      s = reduceOverlay(s, { kind: 'openPin', n: 2 }, twoAtS10)
      expect(s).toMatchObject({ view: 'lineup', spotId: 's10', lineupIndex: 1, page: 1 })
      s = reduceOverlay(s, { kind: 'back' }, twoAtS10)
      expect(s).toMatchObject({ view: 'throws', spotId: 's10', page: 1 })
      s = reduceOverlay(s, { kind: 'back' }, twoAtS10)
      expect(s).toMatchObject({ view: 'radar', spotId: null, page: 1 })
    })

    it('back from the lineup view returns to the throw page that holds it', () => {
      const s = visibleOnMirage({ view: 'lineup', spotId: 'window', lineupIndex: 10 })
      expect(reduceOverlay(s, { kind: 'back' }, elevenWindow)).toMatchObject({
        view: 'throws',
        throwPage: 1,
        lineupIndex: 0
      })
      const first = visibleOnMirage({ view: 'lineup', spotId: 'window', lineupIndex: 8 })
      expect(reduceOverlay(first, { kind: 'back' }, elevenWindow)).toMatchObject({
        view: 'throws',
        throwPage: 0
      })
    })

    it('back from a one-lineup spot goes to the radar', () => {
      const lineup = visibleOnMirage({ view: 'lineup', spotId: 'jungle' })
      expect(reduceOverlay(lineup, { kind: 'back' }, threeSnap)).toMatchObject({
        view: 'radar',
        spotId: null
      })
    })

    it('cycleType and map or side changes go to the radar and reset the throw page', () => {
      const s = visibleOnMirage({ view: 'throws', spotId: 'window', throwPage: 1 })
      expect(reduceOverlay(s, { kind: 'cycleType' }, elevenWindow)).toMatchObject({
        type: 'flash',
        view: 'radar',
        spotId: null,
        throwPage: 0,
        page: 0
      })
      for (const event of [
        { kind: 'game', map: 'de_nuke', side: null },
        { kind: 'game', map: null, side: 'CT' }
      ] as const) {
        expect(reduceOverlay(s, event, elevenWindow)).toMatchObject({
          view: 'radar',
          spotId: null,
          throwPage: 0,
          page: 0
        })
      }
    })

    it('reconcile shows the last lineup directly when only one is left', () => {
      const onlyW1 = snapshotOf(
        mirage({ lineups: [makeLineup({ id: 'w1', spotId: 'window', title: 'From spawn' })] })
      )
      const s = visibleOnMirage({ view: 'throws', spotId: 'window', throwPage: 1 })
      expect(reconcileOverlay(s, onlyW1)).toMatchObject({
        view: 'lineup',
        spotId: 'window',
        lineupIndex: 0,
        throwPage: 0
      })
    })

    it('reconcile goes to the radar when the spot has no lineups left', () => {
      const s = visibleOnMirage({ view: 'throws', spotId: 'window', throwPage: 1 })
      const noWindow = snapshotOf(
        mirage({ lineups: [makeLineup({ id: 'j1', spotId: 'jungle', title: 'Jungle' })] })
      )
      expect(reconcileOverlay(s, noWindow)).toMatchObject({
        view: 'radar',
        spotId: null,
        lineupIndex: 0,
        throwPage: 0
      })
      expect(
        reconcileOverlay(visibleOnMirage({ view: 'throws', spotId: null }), snap)
      ).toMatchObject({ view: 'radar', spotId: null })
    })

    it('reconcile clamps the throw page', () => {
      const s = visibleOnMirage({ view: 'throws', spotId: 'window', throwPage: 5 })
      expect(reconcileOverlay(s, elevenWindow)).toMatchObject({ view: 'throws', throwPage: 1 })
      expect(reconcileOverlay(s, threeSnap)).toMatchObject({ view: 'throws', throwPage: 0 })
    })

    it('reconcile leaves the throw view when the map has no radar', () => {
      const noRadar = snapshotOf(mirage({ radarVersion: null }))
      const s = visibleOnMirage({ view: 'throws', spotId: 'window', throwPage: 1 })
      expect(reconcileOverlay(s, noRadar)).toMatchObject({
        view: 'radar',
        spotId: null,
        throwPage: 0
      })
    })

    it('toggling the callout map keeps the throw view underneath', () => {
      const start = visibleOnMirage({ view: 'throws', spotId: 'window', throwPage: 1 })
      let s = reduceOverlay(start, { kind: 'toggleCallouts' }, elevenWindow)
      s = reduceOverlay(s, { kind: 'toggleCallouts' }, elevenWindow)
      expect(s).toEqual(start)
    })
  })

  describe('open lineup tracking', () => {
    const shownAt = (state: OverlayState, s: LibrarySnapshot): string => {
      const list = spotLineups(s.maps.de_mirage, state.side, state.type, state.spotId!)
      return list[state.lineupIndex].id
    }

    it('sets the open lineup when the lineup view opens or moves', () => {
      let s = reduceOverlay(visibleOnMirage(), { kind: 'openPin', n: 1 }, threeSnap)
      expect(s).toMatchObject({ view: 'lineup', spotId: 'jungle', lineupId: 'j1' })
      s = reduceOverlay(visibleOnMirage(), { kind: 'openPin', n: 2 }, threeSnap)
      expect(s).toMatchObject({ view: 'throws', lineupId: null })
      s = reduceOverlay(s, { kind: 'openPin', n: 2 }, threeSnap)
      expect(s).toMatchObject({ view: 'lineup', lineupIndex: 1, lineupId: 'w1' })
      s = reduceOverlay(s, { kind: 'nextLineup' }, threeSnap)
      expect(s).toMatchObject({ lineupIndex: 2, lineupId: 'w3' })
      s = reduceOverlay(s, { kind: 'nextLineup' }, threeSnap)
      expect(s).toMatchObject({ lineupIndex: 0, lineupId: 'w2' })
      s = reduceOverlay(s, { kind: 'prevLineup' }, threeSnap)
      expect(s).toMatchObject({ lineupIndex: 2, lineupId: 'w3' })
    })

    it('keeps showing the open lineup when an edit adds a throw point and reorders the spot', () => {
      // mirage(): Window shows w1 "Window from spawn" then w2 "Window from top mid".
      const s = visibleOnMirage({
        view: 'lineup',
        spotId: 'window',
        lineupIndex: 1,
        lineupId: 'w2'
      })
      const edited = snapshotOf(
        mirage({
          lineups: mirage().lineups.map((l) =>
            l.id === 'w2' ? { ...l, from: { x: 0.4, y: 0.4 } } : l
          )
        })
      )
      const next = reconcileOverlay(s, edited)
      expect(next).toMatchObject({ view: 'lineup', lineupIndex: 0, lineupId: 'w2' })
      expect(shownAt(next, edited)).toBe('w2')
    })

    it('keeps showing the open lineup when another lineup is renamed past it', () => {
      const s = visibleOnMirage({
        view: 'lineup',
        spotId: 'window',
        lineupIndex: 1,
        lineupId: 'w2'
      })
      const renamed = snapshotOf(
        mirage({
          lineups: mirage().lineups.map((l) => (l.id === 'w1' ? { ...l, title: 'Zz last' } : l))
        })
      )
      expect(reconcileOverlay(s, renamed)).toMatchObject({ lineupIndex: 0, lineupId: 'w2' })
    })

    it('falls back as before when the open lineup is deleted', () => {
      const without = (id: string): LibrarySnapshot =>
        snapshotOf({
          ...threeAtWindow(),
          lineups: threeAtWindow().lineups.filter((l) => l.id !== id)
        })
      // Order w2, w1, w3. Deleting w1 at index 1 shows what is now at index 1: w3.
      const middle = visibleOnMirage({
        view: 'lineup',
        spotId: 'window',
        lineupIndex: 1,
        lineupId: 'w1'
      })
      expect(reconcileOverlay(middle, without('w1'))).toMatchObject({
        view: 'lineup',
        lineupIndex: 1,
        lineupId: 'w3'
      })
      // Deleting the last one wraps the index, as before.
      const last = visibleOnMirage({
        view: 'lineup',
        spotId: 'window',
        lineupIndex: 2,
        lineupId: 'w3'
      })
      expect(reconcileOverlay(last, without('w3'))).toMatchObject({
        view: 'lineup',
        lineupIndex: 0,
        lineupId: 'w2'
      })
    })

    it('returns the same object when the open lineup is where it was', () => {
      const s = visibleOnMirage({
        view: 'lineup',
        spotId: 'window',
        lineupIndex: 1,
        lineupId: 'w1'
      })
      expect(reconcileOverlay(s, threeSnap)).toBe(s)
      expect(reduceOverlay(s, { kind: 'reconcile' }, threeSnap)).toBe(s)
    })

    it('fills in the open lineup for a lineup view that has none', () => {
      const s = visibleOnMirage({ view: 'lineup', spotId: 'window', lineupIndex: 2 })
      expect(reconcileOverlay(s, threeSnap)).toMatchObject({ lineupIndex: 2, lineupId: 'w3' })
    })

    it('clears the open lineup outside the lineup view', () => {
      const radar = visibleOnMirage({ lineupId: 'w1' })
      expect(reconcileOverlay(radar, threeSnap).lineupId).toBeNull()
      const throws = visibleOnMirage({ view: 'throws', spotId: 'window', lineupId: 'w1' })
      expect(reconcileOverlay(throws, threeSnap)).toMatchObject({ view: 'throws', lineupId: null })
    })
  })

  describe('reconcile with a spot missing from the map', () => {
    // Hand-built: lineups still point at Window, but Window is not in the map's spots.
    const noWindowSpot = snapshotOf(
      mirage({ spots: MIRAGE_SPOTS.filter((s) => s.id !== 'window') })
    )

    it('sends the throw view to the radar', () => {
      const s = visibleOnMirage({ view: 'throws', spotId: 'window', throwPage: 1 })
      expect(reconcileOverlay(s, noWindowSpot)).toMatchObject({
        view: 'radar',
        spotId: null,
        throwPage: 0,
        lineupId: null
      })
    })

    it('sends the lineup view to the radar', () => {
      const s = visibleOnMirage({
        view: 'lineup',
        spotId: 'window',
        lineupIndex: 1,
        lineupId: 'w2'
      })
      expect(reconcileOverlay(s, noWindowSpot)).toMatchObject({
        view: 'radar',
        spotId: null,
        lineupIndex: 0,
        lineupId: null
      })
    })

    it('ignores the keys of that spot', () => {
      const s = visibleOnMirage({ view: 'lineup', spotId: 'window', lineupId: 'w1' })
      expect(reduceOverlay(s, { kind: 'nextLineup' }, noWindowSpot).view).toBe('radar')
    })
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
      expect(opened).toMatchObject({ view: 'throws', spotId: 'window', throwPage: 0 })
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
      const s = visibleOnMirage({
        view: 'lineup',
        spotId: 'window',
        lineupIndex: 1,
        lineupId: 'w2'
      })
      expect(reduceOverlay(s, { kind: 'reconcile' }, snap)).toBe(s)
      const r = visibleOnMirage()
      expect(reduceOverlay(r, { kind: 'reconcile' }, snap)).toBe(r)
      const t = visibleOnMirage({ view: 'throws', spotId: 'window' })
      expect(reduceOverlay(t, { kind: 'reconcile' }, snap)).toBe(t)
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
      visibleOnMirage({ visible: false, view: 'lineup', spotId: 'gone' }),
      visibleOnMirage({ visible: false, view: 'throws', spotId: 'window', throwPage: 1 })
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
    const inThrows = visibleOnMirage({ callouts: true, view: 'throws', spotId: 'window' })
    for (const event of [
      { kind: 'openPin', n: 1 },
      { kind: 'nextPage' },
      { kind: 'back' },
      { kind: 'cycleType' }
    ] as const) {
      expect(reduceOverlay(inThrows, event, elevenWindow)).toBe(inThrows)
      expect(reduceOverlay(inThrows, event, threeSnap)).toBe(inThrows)
    }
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
