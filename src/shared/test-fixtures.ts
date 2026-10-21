import type { LibrarySnapshot, LineupRecord, MapData, Spot } from './types'

export function makeLineup(
  p: Partial<LineupRecord> & { id: string; spotId: string }
): LineupRecord {
  return {
    schemaVersion: 1,
    title: p.id,
    side: 'T',
    type: 'smoke',
    movement: 'stand',
    jump: false,
    click: 'left',
    note: '',
    map: 'de_mirage',
    folder: p.id,
    imagesVersion: 1,
    ...p
  }
}

export const MIRAGE_SPOTS: Spot[] = [
  { id: 'jungle', name: 'Jungle', x: 0.2, y: 0.1 },
  { id: 'ct', name: 'CT', x: 0.1, y: 0.3 },
  { id: 'window', name: 'Window', x: 0.5, y: 0.45 },
  { id: 'short', name: 'Short', x: 0.8, y: 0.8 }
]

export function mirage(overrides: Partial<MapData> = {}): MapData {
  return {
    map: 'de_mirage',
    radarVersion: 1,
    radarBuiltIn: false,
    calloutsVersion: null,
    calloutsBuiltIn: false,
    spots: MIRAGE_SPOTS,
    lineups: [
      makeLineup({ id: 'jungle-1', spotId: 'jungle', title: 'Jungle from ramp' }),
      makeLineup({ id: 'w2', spotId: 'window', title: 'Window from top mid' }),
      makeLineup({ id: 'w1', spotId: 'window', title: 'Window from spawn' }),
      makeLineup({ id: 'ct-flash', spotId: 'ct', type: 'flash', title: 'CT pop flash' }),
      makeLineup({ id: 'short-ct', spotId: 'short', side: 'CT', title: 'Short smoke' })
    ],
    ...overrides
  }
}

/**
 * Mirage with three T smokes at Window (two with throw points, one without) and one at Jungle.
 * Pins in reading order: 1 Jungle, 2 Window. Window's spot order: w2, w1, w3.
 */
export function threeAtWindow(): MapData {
  return mirage({
    lineups: [
      makeLineup({ id: 'w1', spotId: 'window', title: 'From spawn', from: { x: 0.5, y: 0.9 } }),
      makeLineup({ id: 'w2', spotId: 'window', title: 'From top mid', from: { x: 0.6, y: 0.3 } }),
      makeLineup({ id: 'w3', spotId: 'window', title: 'Mid smoke' }),
      makeLineup({ id: 'j1', spotId: 'jungle', title: 'Jungle' })
    ]
  })
}

export function snapshotOf(...maps: MapData[]): LibrarySnapshot {
  return { maps: Object.fromEntries(maps.map((m) => [m.map, m])), problems: [] }
}
