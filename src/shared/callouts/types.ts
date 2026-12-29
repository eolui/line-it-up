/** How prominent a callout is: a main area, a named place, or a small spot (one box, one corner). */
export type CalloutSize = 'area' | 'place' | 'spot'

export interface Callout {
  /** The name shown; a line break splits it over two lines. */
  name: string
  size: CalloutSize
  /** Centre of the label, in percent (0-100) of the radar image. */
  x: number
  y: number
  /** Degrees, clockwise. */
  rotate: number
}

/** The part of a radar image worth showing, in percent of the image. */
export interface CalloutArea {
  x: number
  y: number
  w: number
  h: number
}

export interface CalloutLevel {
  /** The built-in radar image (resources/radars/<radar>.png) the callouts are placed on. */
  radar: string
  /** Shown when the map has more than one level. */
  label: string
  area: CalloutArea
  callouts: readonly Callout[]
}

type Make = (name: string, x: number, y: number, rotate?: number) => Callout
const make =
  (size: CalloutSize): Make =>
  (name, x, y, rotate = 0) => ({ name, size, x, y, rotate })

export const area = make('area')
export const place = make('place')
export const spot = make('spot')

/** An area from its left, top, right and bottom edges. */
export const crop = (left: number, top: number, right: number, bottom: number): CalloutArea => ({
  x: left,
  y: top,
  w: right - left,
  h: bottom - top
})
