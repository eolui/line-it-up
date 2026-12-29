import type { Callout, CalloutArea, CalloutSize } from './types'

/** Label height in radar percent, with a floor in px so names stay readable in a small panel. */
const FONT: Record<CalloutSize, { units: number; min: number }> = {
  area: { units: 2.1, min: 11 },
  place: { units: 1.6, min: 10 },
  spot: { units: 1.25, min: 9 }
}
const SIZE_ORDER: readonly CalloutSize[] = ['area', 'place', 'spot']
/** Line height as a multiple of the font size. */
export const LINE_HEIGHT = 1.1

export interface PlacedCallout {
  callout: Callout
  /** Centre in px from the top left of the shown area. */
  x: number
  y: number
  fontPx: number
}

interface Box {
  cx: number
  cy: number
  /** Half width and half height before rotation. */
  hw: number
  hh: number
  angle: number
}

const project = (b: Box, ax: number, ay: number): number => {
  const c = Math.cos(b.angle)
  const s = Math.sin(b.angle)
  return b.hw * Math.abs(c * ax + s * ay) + b.hh * Math.abs(-s * ax + c * ay)
}

/** Whether two rotated boxes overlap (separating axis test). */
function overlaps(a: Box, b: Box): boolean {
  for (const angle of [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2]) {
    const ax = Math.cos(angle)
    const ay = Math.sin(angle)
    const gap = Math.abs((b.cx - a.cx) * ax + (b.cy - a.cy) * ay)
    if (gap >= project(a, ax, ay) + project(b, ax, ay)) return false
  }
  return true
}

/**
 * Places a level's callouts for a given zoom. Bigger callouts go first, and one that would cover
 * another is left out, so a small panel shows fewer names instead of an unreadable pile.
 */
export function layoutCallouts(
  callouts: readonly Callout[],
  area: CalloutArea,
  pxPerUnit: number,
  textWidth: (text: string, fontPx: number, size: CalloutSize) => number
): PlacedCallout[] {
  const width = area.w * pxPerUnit
  const height = area.h * pxPerUnit
  const placed: PlacedCallout[] = []
  const boxes: Box[] = []
  for (const size of SIZE_ORDER) {
    for (const callout of callouts) {
      if (callout.size !== size) continue
      const fontPx = Math.max(FONT[size].min, FONT[size].units * pxPerUnit)
      const lines = callout.name.split('\n')
      const box: Box = {
        cx: (callout.x - area.x) * pxPerUnit,
        cy: (callout.y - area.y) * pxPerUnit,
        hw: Math.max(...lines.map((l) => textWidth(l, fontPx, size))) / 2 + 1,
        // Letters fill less than the line height.
        hh: (lines.length * fontPx * LINE_HEIGHT) / 2 - fontPx * 0.12,
        angle: (callout.rotate * Math.PI) / 180
      }
      // Keep the whole name inside the shown area.
      const ex = project(box, 1, 0)
      const ey = project(box, 0, 1)
      box.cx = Math.max(ex, Math.min(width - ex, box.cx))
      box.cy = Math.max(ey, Math.min(height - ey, box.cy))
      if (boxes.some((b) => overlaps(b, box))) continue
      boxes.push(box)
      placed.push({ callout, x: box.cx, y: box.cy, fontPx })
    }
  }
  return placed
}

export interface LevelsFit {
  direction: 'row' | 'column'
  pxPerUnit: number
}

/** The largest zoom that fits every level in the box, side by side or stacked. */
export function fitLevels(
  areas: readonly CalloutArea[],
  boxW: number,
  boxH: number,
  gap: number
): LevelsFit {
  const gaps = gap * (areas.length - 1)
  const sum = (pick: (a: CalloutArea) => number): number => areas.reduce((n, a) => n + pick(a), 0)
  const maxW = Math.max(...areas.map((a) => a.w))
  const maxH = Math.max(...areas.map((a) => a.h))
  const row = Math.min((boxW - gaps) / sum((a) => a.w), boxH / maxH)
  const column = Math.min(boxW / maxW, (boxH - gaps) / sum((a) => a.h))
  return column > row
    ? { direction: 'column', pxPerUnit: Math.max(0, column) }
    : { direction: 'row', pxPerUnit: Math.max(0, row) }
}
