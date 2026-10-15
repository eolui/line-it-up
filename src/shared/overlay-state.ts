import { lineupsFor, pageCount, pinSpots, pinsOnPage } from './pins'
import { UTILITY_TYPES, type LibrarySnapshot, type Side, type UtilityType } from './types'

export type OverlayView = 'radar' | 'lineup'

export interface OverlayState {
  visible: boolean
  map: string | null
  side: Side
  type: UtilityType
  view: OverlayView
  page: number
  spotId: string | null
  lineupIndex: number
}

export type OverlayEvent =
  | { kind: 'toggle' }
  | { kind: 'setVisible'; visible: boolean }
  | { kind: 'game'; map: string | null; side: Side | null }
  | { kind: 'cycleType' }
  | { kind: 'openPin'; n: number }
  | { kind: 'nextPage' }
  | { kind: 'nextLineup' }
  | { kind: 'prevLineup' }
  | { kind: 'back' }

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
    lineupIndex: 0
  }
}

function toRadar(state: OverlayState): OverlayState {
  return { ...state, view: 'radar', page: 0, spotId: null, lineupIndex: 0 }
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
    default:
      break
  }

  if (!state.visible) return state
  const mapData = state.map ? snapshot.maps[state.map] : undefined

  switch (event.kind) {
    case 'cycleType': {
      const i = UTILITY_TYPES.indexOf(state.type)
      return toRadar({ ...state, type: UTILITY_TYPES[(i + 1) % UTILITY_TYPES.length] })
    }
    case 'nextPage': {
      if (state.view !== 'radar' || !mapData) return state
      const total = pinSpots(mapData, state.side, state.type).length
      return { ...state, page: (state.page + 1) % pageCount(total) }
    }
    case 'openPin': {
      if (state.view !== 'radar' || !mapData) return state
      const spot = pinsOnPage(pinSpots(mapData, state.side, state.type), state.page)[event.n - 1]
      if (!spot) return state
      return { ...state, view: 'lineup', spotId: spot.id, lineupIndex: 0 }
    }
    case 'nextLineup':
    case 'prevLineup': {
      if (state.view !== 'lineup' || !state.spotId) return state
      const total = lineupsFor(mapData, state.side, state.type, state.spotId).length
      if (total === 0) return state
      const step = event.kind === 'nextLineup' ? 1 : -1
      return { ...state, lineupIndex: (((state.lineupIndex + step) % total) + total) % total }
    }
    case 'back':
      return state.view === 'lineup' ? { ...state, view: 'radar', spotId: null, lineupIndex: 0 } : state
    default:
      return state
  }
}
