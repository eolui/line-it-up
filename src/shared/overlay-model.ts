import { acceleratorLabel, type HotkeyBindings } from './hotkeys'
import { mapDisplayName } from './maps'
import type { OverlayState } from './overlay-state'
import { lineupsFor, pageCount, pinSpots, pinsOnPage } from './pins'
import type { GameStatus } from './status'
import {
  UTILITY_LABELS,
  type Click,
  type LibrarySnapshot,
  type Movement,
  type Side,
  type UtilityType
} from './types'
import { lineupImageUrl, radarUrl } from './urls'

export interface PinView {
  n: number
  name: string
  x: number
  y: number
}

export interface LineupView {
  title: string
  spotName: string
  movement: Movement
  jump: boolean
  click: Click
  note: string
  positionUrl: string
  aimUrl: string
}

export type OverlayBody =
  | { kind: 'message'; text: string }
  | { kind: 'radar'; radarUrl: string; pins: PinView[]; page: number; pageCount: number }
  | { kind: 'lineup'; lineup: LineupView; index: number; total: number }

export interface KeyHints {
  toggle: string
  cycleType: string
  pins: string
  nextPage: string
  nextLineup: string
  prevLineup: string
  back: string
}

export interface OverlayModel {
  visible: boolean
  mapName: string | null
  side: Side
  type: UtilityType
  badge: 'none' | 'no-game-data' | 'stale'
  opacity: number
  hints: KeyHints
  body: OverlayBody
}

export interface OverlayDisplayPrefs {
  opacity: number
  hotkeys: HotkeyBindings
}

function keyHints(h: HotkeyBindings): KeyHints {
  return {
    toggle: acceleratorLabel(h.toggle),
    cycleType: acceleratorLabel(h.cycleType),
    pins: `${acceleratorLabel(h.pin1)}-${acceleratorLabel(h.pin9)}`,
    nextPage: acceleratorLabel(h.nextPage),
    nextLineup: acceleratorLabel(h.nextLineup),
    prevLineup: acceleratorLabel(h.prevLineup),
    back: acceleratorLabel(h.back)
  }
}

function buildBody(state: OverlayState, snapshot: LibrarySnapshot): OverlayBody {
  if (!state.map) {
    return { kind: 'message', text: 'Waiting for CS2. You can also pick a map in the editor.' }
  }
  const name = mapDisplayName(state.map)
  const map = snapshot.maps[state.map]
  if (!map || map.radarVersion === null) {
    return { kind: 'message', text: `No radar for ${name}. Add one in the editor.` }
  }

  if (state.view === 'lineup' && state.spotId) {
    const list = lineupsFor(map, state.side, state.type, state.spotId)
    if (list.length > 0) {
      const index = state.lineupIndex % list.length
      const l = list[index]
      return {
        kind: 'lineup',
        index,
        total: list.length,
        lineup: {
          title: l.title,
          spotName: map.spots.find((s) => s.id === l.spotId)?.name ?? l.spotId,
          movement: l.movement,
          jump: l.jump,
          click: l.click,
          note: l.note,
          positionUrl: lineupImageUrl(l, 'position.jpg'),
          aimUrl: lineupImageUrl(l, 'aim.jpg')
        }
      }
    }
  }

  const all = pinSpots(map, state.side, state.type)
  if (all.length === 0) {
    return {
      kind: 'message',
      text: `No lineups for ${name} - ${state.side} - ${UTILITY_LABELS[state.type]}`
    }
  }
  const pages = pageCount(all.length)
  const page = Math.min(state.page, pages - 1)
  return {
    kind: 'radar',
    radarUrl: radarUrl(state.map, map.radarVersion),
    pins: pinsOnPage(all, page).map((s, i) => ({ n: i + 1, name: s.name, x: s.x, y: s.y })),
    page,
    pageCount: pages
  }
}

export function buildOverlayModel(
  state: OverlayState,
  snapshot: LibrarySnapshot,
  status: GameStatus,
  prefs: OverlayDisplayPrefs
): OverlayModel {
  return {
    visible: state.visible,
    mapName: state.map ? mapDisplayName(state.map) : null,
    side: state.side,
    type: state.type,
    badge: status === 'never' ? 'no-game-data' : status === 'stale' ? 'stale' : 'none',
    opacity: prefs.opacity,
    hints: keyHints(prefs.hotkeys),
    body: buildBody(state, snapshot)
  }
}
