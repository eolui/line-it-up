import { pageCount, pinSpots, pinsOnPage, PINS_PER_PAGE } from './pins'
import { spotLineups } from './throws'
import { UTILITY_TYPES, type LibrarySnapshot, type Side, type UtilityType } from './types'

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
  /** Page of the throw view; the radar `page` is kept separately. */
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
    throwPage: 0,
    callouts: false
  }
}

function toRadar(state: OverlayState): OverlayState {
  return { ...state, view: 'radar', page: 0, spotId: null, lineupIndex: 0, throwPage: 0 }
}

/** Back to the radar on the page it was on (reconcile clamps the page if needed). */
function toRadarKeepPage(state: OverlayState): OverlayState {
  return { ...state, view: 'radar', spotId: null, lineupIndex: 0, throwPage: 0 }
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
      state.throwPage === 0
    ) {
      return state
    }
    return toRadar(state)
  }

  let next = state
  if (next.view === 'throws') {
    const total = next.spotId ? spotLineups(map, next.side, next.type, next.spotId).length : 0
    const lastThrowPage = pageCount(total) - 1
    if (total === 0) next = toRadarKeepPage(next)
    else if (total === 1) next = { ...next, view: 'lineup', lineupIndex: 0, throwPage: 0 }
    else if (next.throwPage > lastThrowPage) next = { ...next, throwPage: lastThrowPage }
  }
  if (next.view === 'lineup') {
    const total = next.spotId ? spotLineups(map, next.side, next.type, next.spotId).length : 0
    if (total === 0) {
      next = toRadarKeepPage(next)
    } else if (next.lineupIndex >= total) {
      next = { ...next, lineupIndex: next.lineupIndex % total }
    }
  }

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
      if (s.view === 'throws' && s.spotId) {
        const pages = pageCount(spotLineups(mapData, s.side, s.type, s.spotId).length)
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
        // One lineup opens directly; several show their throw positions to pick from.
        const total = spotLineups(mapData, s.side, s.type, spot.id).length
        return total >= 2
          ? { ...s, view: 'throws', spotId: spot.id, lineupIndex: 0, throwPage: 0 }
          : { ...s, view: 'lineup', spotId: spot.id, lineupIndex: 0 }
      }
      if (s.view === 'throws' && s.spotId) {
        const list = spotLineups(mapData, s.side, s.type, s.spotId)
        if (!pinsOnPage(list, s.throwPage)[event.n - 1]) return s
        return { ...s, view: 'lineup', lineupIndex: s.throwPage * PINS_PER_PAGE + event.n - 1 }
      }
      return s
    }
    case 'nextLineup':
    case 'prevLineup': {
      if (s.view !== 'lineup' || !s.spotId) return s
      const total = spotLineups(mapData, s.side, s.type, s.spotId).length
      if (total <= 1) return s
      const step = event.kind === 'nextLineup' ? 1 : -1
      return { ...s, lineupIndex: (((s.lineupIndex + step) % total) + total) % total }
    }
    case 'back': {
      if (s.view === 'throws') return toRadarKeepPage(s)
      if (s.view !== 'lineup') return s
      const total = s.spotId ? spotLineups(mapData, s.side, s.type, s.spotId).length : 0
      if (total < 2) return toRadarKeepPage(s)
      // Back to the throw page that holds the lineup that was showing.
      return {
        ...s,
        view: 'throws',
        lineupIndex: 0,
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
