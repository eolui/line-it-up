export type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

export const CORNERS: readonly Corner[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right']

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export const PANEL_MARGIN = 24

export function panelHeight(width: number): number {
  return Math.round(width * 0.9)
}

export function panelBounds(workArea: Rect, corner: Corner, width: number, margin = PANEL_MARGIN): Rect {
  const w = Math.min(width, workArea.width - margin * 2)
  const h = Math.min(panelHeight(width), workArea.height - margin * 2)
  const left = workArea.x + margin
  const right = workArea.x + workArea.width - margin - w
  const top = workArea.y + margin
  const bottom = workArea.y + workArea.height - margin - h
  return {
    x: corner.endsWith('left') ? left : right,
    y: corner.startsWith('top') ? top : bottom,
    width: w,
    height: h
  }
}
