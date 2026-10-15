export interface DisplayInfo {
  id: number
  label: string
  /** Physical pixels (DIP size multiplied by scaleFactor). */
  width: number
  /** Physical pixels (DIP size multiplied by scaleFactor). */
  height: number
  /** Windows display scaling, e.g. 1.5 for 150%. */
  scaleFactor: number
  primary: boolean
}
