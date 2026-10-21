export type Side = 'T' | 'CT'
export const SIDES: readonly Side[] = ['T', 'CT']

export type UtilityType = 'smoke' | 'flash' | 'molly' | 'he'
export const UTILITY_TYPES: readonly UtilityType[] = ['smoke', 'flash', 'molly', 'he']

export type Movement = 'stand' | 'walk' | 'run' | 'crouch'
export const MOVEMENTS: readonly Movement[] = ['stand', 'walk', 'run', 'crouch']

export type Click = 'left' | 'right' | 'both'
export const CLICKS: readonly Click[] = ['left', 'right', 'both']

export const UTILITY_LABELS: Record<UtilityType, string> = {
  smoke: 'Smoke',
  flash: 'Flash',
  molly: 'Molly',
  he: 'HE'
}

export const MOVEMENT_LABELS: Record<Movement, string> = {
  stand: 'Standing',
  walk: 'Walking',
  run: 'Running',
  crouch: 'Crouching'
}

export const CLICK_LABELS: Record<Click, string> = {
  left: 'Left click',
  right: 'Right click',
  both: 'Left + right click'
}

export interface Spot {
  id: string
  name: string
  /** Fraction (0-1) of the radar image width. */
  x: number
  /** Fraction (0-1) of the radar image height. */
  y: number
}

/** A point on the radar, as fractions (0-1) of the image width and height. */
export interface ThrowPoint {
  x: number
  y: number
}

export interface Lineup {
  schemaVersion: 1
  id: string
  title: string
  side: Side
  type: UtilityType
  spotId: string
  movement: Movement
  jump: boolean
  click: Click
  note: string
  /** Where the player stands to throw; absent when not set. */
  from?: ThrowPoint
}

export interface LineupRecord extends Lineup {
  map: string
  /** Folder name under <map>/lineups/. */
  folder: string
  /** Newest mtimeMs of position.jpg and aim.jpg, used to bust the image cache. */
  imagesVersion: number
}

export interface MapData {
  map: string
  /** mtimeMs of the radar image (radar.png, or the built-in one), or null when there is none. */
  radarVersion: number | null
  /** True when radarVersion belongs to the app's built-in radar, not the library's radar.png. */
  radarBuiltIn: boolean
  /** mtimeMs of the callout image (callouts.png, or the built-in one), or null when there is none. */
  calloutsVersion: number | null
  /** True when calloutsVersion belongs to the app's built-in callout map, not callouts.png. */
  calloutsBuiltIn: boolean
  spots: Spot[]
  lineups: LineupRecord[]
}

export interface Problem {
  /** Path relative to the library root, using forward slashes. */
  path: string
  message: string
}

export interface LibrarySnapshot {
  maps: Record<string, MapData>
  problems: Problem[]
}

export const EMPTY_SNAPSHOT: LibrarySnapshot = { maps: {}, problems: [] }
