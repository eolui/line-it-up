import { pageCount, pinSpots, pinsOnPage, PINS_PER_PAGE } from './pins'
import { spotLineups } from './throws'
import {
  UTILITY_TYPES,
  type LibrarySnapshot,
  type LineupRecord,
  type MapData,
  type Side,
  type UtilityType
} from './types'

/** radar: landing pins; throws: throw positions of one spot (2+ lineups); lineup: one lineup. */
export type OverlayView = 'radar' | 'throws' | 'lineup'

export interface OverlayState {
  visible: boolean
  map: string | null
  side: Side
  type: UtilityType
  view: OverlayView
  page: number
  spotId: string | null
  /** Index into the spot's lineups in spotLineups order. */
  lineupIndex: number
  /**
   * The lineup the lineup view shows, so an edit that reorders the spot keeps showing it.
   * Null outside the lineup view.
   */
  lineupId: string | null
  /** Page of the throw view, 0 in the other views; the radar `page` is kept separately. */
  throwPage: number
  /** The callout-map image is showing instead of the radar or a lineup. */
  callouts: boolean
}

export type OverlayEvent =
  | { kind: 'toggle' }
  | { kind: 'setVisible'; visible: boolean }
  | { kind: 'game'; map: string | null; side: Side | null }
  | { kind: 'cycleType' }
  | { kind: 'toggleCallouts' }
  | { kind: 'openPin'; n: number }
  | { kind: 'nextPage' }
  | { kind: 'nextLineup' }
  | { kind: 'prevLineup' }
  | { kind: 'back' }
  | { kind: 'reconcile' }

export function initialOverlayState(opts: {
  visible: boolean
  map: string | null
  side: Side
}): OverlayState {
  return {
    visible: opts.visible,
    map: opts.map,
    side: opts.side,
    type: 'smoke',
    view: 'radar',
    page: 0,
    spotId: null,
    lineupIndex: 0,
    lineupId: null,
    throwPage: 0,
    callouts: false
  }
}

/** Back to the radar on the page it was on (reconcile clamps the page if needed). */
function toRadarKeepPage(state: OverlayState): OverlayState {
  return { ...state, view: 'radar', spotId: null, lineupIndex: 0, lineupId: null, throwPage: 0 }
}

function toRadar(state: OverlayState): OverlayState {
  return { ...toRadarKeepPage(state), page: 0 }
}

/** The lineup view showing entry `index` of the spot's lineups. */
function toLineup(state: OverlayState, list: LineupRecord[], index: number): OverlayState {
  return { ...state, view: 'lineup', lineupIndex: index, lineupId: list[index].id, throwPage: 0 }
}

/** The lineups of the state's spot in spot order; a spot that is not on the map has none. */
function lineupsAtSpot(map: MapData | undefined, state: OverlayState): LineupRecord[] {
  const spotId = state.spotId
  if (!map || spotId === null || !map.spots.some((s) => s.id === spotId)) return []
  return spotLineups(map, state.side, state.type, spotId)
}

/**
 * Makes the state match what can actually be shown for the given library.
 * Returns the same object when nothing needs to change.
 */
export function reconcileOverlay(state: OverlayState, snapshot: LibrarySnapshot): OverlayState {
  const map = state.map ? snapshot.maps[state.map] : undefined
  if (!map || map.radarVersion === null) {
    if (
      state.view === 'radar' &&
      state.page === 0 &&
      state.spotId === null &&
      state.lineupIndex === 0 &&
      state.lineupId === null &&
      state.throwPage === 0
    ) {
      return state
    }
    return toRadar(state)
  }

  let next = state
  if (next.view === 'throws') {
    const list = lineupsAtSpot(map, next)
    const lastThrowPage = pageCount(list.length) - 1
    if (list.length === 0) next = toRadarKeepPage(next)
    else if (list.length === 1) next = toLineup(next, list, 0)
    else if (next.throwPage > lastThrowPage) next = { ...next, throwPage: lastThrowPage }
  }
  if (next.view === 'lineup') {
    const list = lineupsAtSpot(map, next)
    const at = list.findIndex((l) => l.id === next.lineupId)
    if (list.length === 0) {
      next = toRadarKeepPage(next)
    } else if (at >= 0) {
      // The open lineup moved (an edit reordered the spot): follow it.
      if (at !== next.lineupIndex) next = { ...next, lineupIndex: at }
    } else {
      // The open lineup is gone: show what is now at its position, wrapped.
      const index = next.lineupIndex % list.length
      next = { ...next, lineupIndex: index, lineupId: list[index].id }
    }
  }
  // throwPage belongs to the throw view and lineupId to the lineup view.
  if (next.view !== 'throws' && next.throwPage !== 0) next = { ...next, throwPage: 0 }
  if (next.view !== 'lineup' && next.lineupId !== null) next = { ...next, lineupId: null }

  const lastPage = pageCount(pinSpots(map, next.side, next.type).length) - 1
  if (next.page > lastPage) next = { ...next, page: lastPage }
  return next
}

export function reduceOverlay(
  state: OverlayState,
  event: OverlayEvent,
  snapshot: LibrarySnapshot
): OverlayState {
  switch (event.kind) {
    case 'toggle':
      return { ...state, visible: !state.visible }
    case 'setVisible':
      return state.visible === event.visible ? state : { ...state, visible: event.visible }
    case 'game': {
      const map = event.map ?? state.map
      const side = event.side ?? state.side
      if (map === state.map && side === state.side) return state
      return toRadar({ ...state, map, side })
    }
    case 'reconcile':
      return reconcileOverlay(state, snapshot)
    default:
      break
  }

  if (!state.visible) return state
  if (event.kind === 'toggleCallouts') return { ...state, callouts: !state.callouts }
  // The callout map covers the panel, so navigation keys do nothing until F8 turns it off.
  if (state.callouts) return state
  const s = reconcileOverlay(state, snapshot)
  const found = s.map ? snapshot.maps[s.map] : undefined
  const mapData = found && found.radarVersion !== null ? found : undefined

  switch (event.kind) {
    case 'cycleType': {
      const i = UTILITY_TYPES.indexOf(s.type)
      return toRadar({ ...s, type: UTILITY_TYPES[(i + 1) % UTILITY_TYPES.length] })
    }
    case 'nextPage': {
      if (!mapData) return s
      if (s.view === 'radar') {
        const pages = pageCount(pinSpots(mapData, s.side, s.type).length)
        if (pages <= 1) return s
        return { ...s, page: (s.page + 1) % pages }
      }
      if (s.view === 'throws') {
        const pages = pageCount(lineupsAtSpot(mapData, s).length)
        if (pages <= 1) return s
        return { ...s, throwPage: (s.throwPage + 1) % pages }
      }
      return s
    }
    case 'openPin': {
      if (!mapData) return s
      if (s.view === 'radar') {
        const spot = pinsOnPage(pinSpots(mapData, s.side, s.type), s.page)[event.n - 1]
        if (!spot) return s
        const list = spotLineups(mapData, s.side, s.type, spot.id)
        if (list.length === 0) return s
        // One lineup opens directly; several show their throw positions to pick from.
        if (list.length === 1) return toLineup({ ...s, spotId: spot.id }, list, 0)
        return {
          ...s,
          view: 'throws',
          spotId: spot.id,
          lineupIndex: 0,
          lineupId: null,
          throwPage: 0
        }
      }
      if (s.view === 'throws') {
        const list = lineupsAtSpot(mapData, s)
        if (!pinsOnPage(list, s.throwPage)[event.n - 1]) return s
        return toLineup(s, list, s.throwPage * PINS_PER_PAGE + event.n - 1)
      }
      return s
    }
    case 'nextLineup':
    case 'prevLineup': {
      if (s.view !== 'lineup') return s
      const list = lineupsAtSpot(mapData, s)
      const total = list.length
      if (total <= 1) return s
      const step = event.kind === 'nextLineup' ? 1 : -1
      return toLineup(s, list, (((s.lineupIndex + step) % total) + total) % total)
    }
    case 'back': {
      if (s.view === 'throws') return toRadarKeepPage(s)
      if (s.view !== 'lineup') return s
      if (lineupsAtSpot(mapData, s).length < 2) return toRadarKeepPage(s)
      // Back to the throw page that holds the lineup that was showing.
      return {
        ...s,
        view: 'throws',
        lineupIndex: 0,
        lineupId: null,
        throwPage: Math.floor(s.lineupIndex / PINS_PER_PAGE)
      }
    }
    default: {
      const unhandled: never = event
      void unhandled
      return state
    }
  }
}
