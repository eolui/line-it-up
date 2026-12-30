import { calloutLevels } from './callouts'
import { acceleratorLabel, type HotkeyBindings } from './hotkeys'
import { messages, type Language, type Messages } from './i18n'
import { mapDisplayName } from './maps'
import { reconcileOverlay, type OverlayState } from './overlay-state'
import { pageCount, pinSpots, pinsOnPage } from './pins'
import type { AimZoom } from './settings'
import type { GameStatus } from './status'
import { spotLineups, type ThrowMarker } from './throws'
import {
  type Click,
  type LibrarySnapshot,
  type Movement,
  type Side,
  type UtilityType
} from './types'
import { lineupImageUrl, mapCalloutsUrl, mapRadarUrl } from './urls'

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

/** The throw positions of one landing spot with 2 or more lineups, one page at a time. */
export interface ThrowsBody {
  kind: 'throws'
  radarUrl: string
  /** The landing spot the lines lead to. */
  spot: { name: string; x: number; y: number }
  /** Entries on this page that have a throw point; n is 1-9 within the page. */
  markers: ThrowMarker[]
  /** Entries on this page without a throw point, listed under the radar. */
  unplaced: { n: number; label: string }[]
  page: number
  pageCount: number
  /** Lineups at the spot across all pages. */
  total: number
}

export type OverlayBody =
  | { kind: 'message'; text: string }
  | { kind: 'radar'; radarUrl: string; pins: PinView[]; page: number; pageCount: number }
  /** An image: the user's own callout map, or one bundled with a private build. */
  | { kind: 'callouts'; imageUrl: string }
  /** The app's own callout map, drawn from its data. */
  | { kind: 'calloutMap'; map: string }
  | ThrowsBody
  | { kind: 'lineup'; lineup: LineupView; index: number; total: number }

export interface KeyHints {
  toggle: string
  cycleType: string
  callouts: string
  pins: string
  nextPage: string
  nextLineup: string
  prevLineup: string
  back: string
}

export interface OverlayModel {
  language: Language
  /** The callout map is on (even when the body is a message). */
  callouts: boolean
  visible: boolean
  mapName: string | null
  side: Side
  type: UtilityType
  badge: 'none' | 'no-game-data' | 'stale'
  opacity: number
  aimZoom: AimZoom
  aimMarker: boolean
  hints: KeyHints
  body: OverlayBody
}

export interface OverlayDisplayPrefs {
  language: Language
  opacity: number
  aimZoom: AimZoom
  aimMarker: boolean
  hotkeys: HotkeyBindings
}

export function pinsHint(h: HotkeyBindings): string {
  const a = acceleratorLabel(h.pin1)
  const b = acceleratorLabel(h.pin9)
  if (a === '' || b === '') return a || b
  if (/^Num \d$/.test(a) && /^Num \d$/.test(b)) return `Num ${a.slice(4)}-${b.slice(4)}`
  // Same modifiers and a single key each: "Alt+1-9" reads better than "Alt+1-Alt+9".
  const pa = a.split('+')
  const pb = b.split('+')
  if (
    pa.length > 1 &&
    pa.length === pb.length &&
    pa.slice(0, -1).join('+') === pb.slice(0, -1).join('+')
  )
    return `${a}-${pb[pb.length - 1]}`
  return `${a}-${b}`
}

function keyHints(h: HotkeyBindings): KeyHints {
  return {
    toggle: acceleratorLabel(h.toggle),
    cycleType: acceleratorLabel(h.cycleType),
    callouts: acceleratorLabel(h.toggleCallouts),
    pins: pinsHint(h),
    nextPage: acceleratorLabel(h.nextPage),
    nextLineup: acceleratorLabel(h.nextLineup),
    prevLineup: acceleratorLabel(h.prevLineup),
    back: acceleratorLabel(h.back)
  }
}

function buildBody(t: Messages, state: OverlayState, snapshot: LibrarySnapshot): OverlayBody {
  if (!state.map) {
    return { kind: 'message', text: t.overlay.waiting }
  }
  const name = mapDisplayName(state.map)
  const map = snapshot.maps[state.map]
  if (state.callouts) {
    if (map && map.calloutsVersion !== null) {
      return { kind: 'callouts', imageUrl: mapCalloutsUrl(map) }
    }
    if (calloutLevels(state.map)) return { kind: 'calloutMap', map: state.map }
    return { kind: 'message', text: t.overlay.noCalloutMap(name) }
  }
  if (!map || map.radarVersion === null) {
    return { kind: 'message', text: t.overlay.noRadar(name) }
  }

  if (state.view === 'throws' && state.spotId) {
    const list = spotLineups(map, state.side, state.type, state.spotId)
    const spot = map.spots.find((s) => s.id === state.spotId)
    if (list.length >= 2 && spot) {
      const markers: ThrowMarker[] = []
      const unplaced: { n: number; label: string }[] = []
      pinsOnPage(list, state.throwPage).forEach((l, i) => {
        if (l.from) markers.push({ n: i + 1, label: l.title, x: l.from.x, y: l.from.y })
        else unplaced.push({ n: i + 1, label: l.title })
      })
      return {
        kind: 'throws',
        radarUrl: mapRadarUrl(map),
        spot: { name: spot.name, x: spot.x, y: spot.y },
        markers,
        unplaced,
        page: state.throwPage,
        pageCount: pageCount(list.length),
        total: list.length
      }
    }
  }

  if (state.view === 'lineup' && state.spotId) {
    const list = spotLineups(map, state.side, state.type, state.spotId)
    if (list.length > 0) {
      const index = state.lineupIndex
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
      text: t.overlay.noLineups(name, state.side, t.utility[state.type])
    }
  }
  const pages = pageCount(all.length)
  const page = state.page
  return {
    kind: 'radar',
    radarUrl: mapRadarUrl(map),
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
  const s = reconcileOverlay(state, snapshot)
  return {
    language: prefs.language,
    callouts: s.callouts,
    visible: s.visible,
    mapName: s.map ? mapDisplayName(s.map) : null,
    side: s.side,
    type: s.type,
    badge: status === 'never' ? 'no-game-data' : status === 'stale' ? 'stale' : 'none',
    opacity: prefs.opacity,
    aimZoom: prefs.aimZoom,
    aimMarker: prefs.aimMarker,
    hints: keyHints(prefs.hotkeys),
    body: buildBody(messages(prefs.language), s, snapshot)
  }
}
