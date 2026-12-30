import type { Messages } from './i18n'

export interface DisplayInfo {
  id: number
  label: string
  /** Physical pixels (DIP size multiplied by scaleFactor). */
  width: number
  /** Physical pixels (DIP size multiplied by scaleFactor). */
  height: number
  /** Windows display scaling, e.g. 1.5 for 150%. */
  scaleFactor: number
  /** Top-left corner of the display bounds in the virtual desktop. */
  x: number
  y: number
  primary: boolean
}

type Position = keyof Messages['settings']['positions']
const AXIS_NAMES: Record<number, Position[]> = {
  2: ['left', 'right'],
  3: ['left', 'center', 'right']
}
const STACK_NAMES: Record<number, Position[]> = {
  2: ['top', 'bottom'],
  3: ['top', 'middle', 'bottom']
}

/**
 * Position names ("Left", "Right", "Top", ...) by display id, for two or three displays. With
 * four or more, labels stand alone; only displays sharing a label get a number ("Display 2").
 */
export function displayPositionNames(
  t: Messages,
  displays: readonly DisplayInfo[]
): Map<number, string> {
  const names = new Map<number, string>()
  if (displays.length < 2) return names
  const spread = (key: 'x' | 'y'): number => {
    const v = displays.map((d) => d[key])
    return Math.max(...v) - Math.min(...v)
  }
  const stacked = spread('y') > spread('x')
  const sorted = [...displays].sort((a, b) =>
    stacked ? a.y - b.y || a.x - b.x : a.x - b.x || a.y - b.y
  )
  const list = (stacked ? STACK_NAMES : AXIS_NAMES)[displays.length]
  const shared = (d: DisplayInfo): boolean =>
    displays.some((o) => o.id !== d.id && o.label === d.label)
  sorted.forEach((d, i) => {
    if (list) names.set(d.id, t.settings.positions[list[i]])
    else if (shared(d)) names.set(d.id, t.settings.displayNumber(i + 1))
  })
  return names
}
