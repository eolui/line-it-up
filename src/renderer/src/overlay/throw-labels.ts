/** A box in px, from the top-left corner of the radar. */
export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export interface LabelInput {
  /** Chip centre in px (already kept inside the radar, see clampChip). */
  cx: number
  cy: number
  /** Chip width in px; wider when it holds several numbers. */
  chipW: number
  /** Natural label size in px. */
  w: number
  h: number
}

export type LabelSide = 'right' | 'left' | 'above' | 'below'

/** A dashed line from a chip to the landing target, in px. */
export interface Segment {
  x1: number
  y1: number
  x2: number
  y2: number
}

export interface LabelPlacement {
  side: LabelSide
  /** Where the label goes; a box narrower than the label's text means it ends in an ellipsis. */
  box: Box
}

/** A chip's height, and its width with a single number (it is round then); see .pin-dot. */
export const CHIP_PX = 22
/** Space between a chip's edge and its label. */
export const LABEL_GAP = 4
/** Labels right of this fraction of the radar prefer the left side, like landing pins. */
const LEFT_FROM = 0.7
/** A label cut shorter than this is not worth showing. */
const MIN_LABEL_PX = 40
/** Text across a dashed line costs as much as cutting this many px off the label: a little. */
const LINE_COST_PX = 4

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))

/** Moves a chip's centre so the whole chip stays inside the radar. */
export function clampChip(
  cx: number,
  cy: number,
  chipW: number,
  size: number
): { cx: number; cy: number } {
  const hw = Math.min(chipW / 2, size / 2)
  const hh = Math.min(CHIP_PX / 2, size / 2)
  return { cx: clamp(cx, hw, size - hw), cy: clamp(cy, hh, size - hh) }
}

/** Overlap area; boxes that only touch (within half a pixel) do not overlap. */
function overlap(a: Box, b: Box): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
  return w > 0.5 && h > 0.5 ? w * h : 0
}

/** Whether the segment passes through the box (shrunk by a pixel, so grazing an edge is fine). */
export function crosses(s: Segment, b: Box): boolean {
  const x0 = b.x + 1
  const y0 = b.y + 1
  const x1 = b.x + b.w - 1
  const y1 = b.y + b.h - 1
  if (x1 <= x0 || y1 <= y0) return false
  // Liang-Barsky: clip the segment's parameter range to the box.
  const dx = s.x2 - s.x1
  const dy = s.y2 - s.y1
  let t0 = 0
  let t1 = 1
  for (const [p, q] of [
    [-dx, s.x1 - x0],
    [dx, x1 - s.x1],
    [-dy, s.y1 - y0],
    [dy, y1 - s.y1]
  ]) {
    if (p === 0) {
      if (q < 0) return false
    } else {
      const t = q / p
      if (p < 0) t0 = Math.max(t0, t)
      else t1 = Math.min(t1, t)
      if (t0 > t1) return false
    }
  }
  return true
}

/** Area under this (px²) is float rounding, not real overlap. */
const AREA_EPSILON = 0.5

/** Area of the box outside the square radar. */
function outside(b: Box, size: number): number {
  const area = b.w * b.h - overlap(b, { x: 0, y: 0, w: size, h: size })
  return area < AREA_EPSILON ? 0 : area
}

/**
 * The same label beside its chip, cut short of the first box in its way (a chip, the target or a
 * label placed before it), or null when that leaves too little or nothing is in the way.
 */
function trimmed(p: LabelPlacement, blockers: Box[]): LabelPlacement | null {
  const { box } = p
  const inRow = blockers.filter(
    (o) => Math.min(box.y + box.h, o.y + o.h) - Math.max(box.y, o.y) > 0.5
  )
  if (p.side === 'right') {
    const start = box.x
    if (inRow.some((o) => o.x <= start && o.x + o.w > start)) return null
    const end = Math.min(box.x + box.w, ...inRow.filter((o) => o.x > start).map((o) => o.x - 2))
    const w = end - start
    return w >= MIN_LABEL_PX && w < box.w ? { side: 'right', box: { ...box, w } } : null
  }
  if (p.side === 'left') {
    const end = box.x + box.w
    if (inRow.some((o) => o.x < end && o.x + o.w >= end)) return null
    const start = Math.max(box.x, ...inRow.filter((o) => o.x + o.w < end).map((o) => o.x + o.w + 2))
    const w = end - start
    return w >= MIN_LABEL_PX && w < box.w ? { side: 'left', box: { ...box, x: start, w } } : null
  }
  return null
}

/** The spots tried for one label, in order of preference. */
function candidates(l: LabelInput, size: number, lineH: number): LabelPlacement[] {
  const off = l.chipW / 2 + LABEL_GAP
  const [pref, other] = l.cx > size * LEFT_FROM ? ['left', 'right'] : ['right', 'left']
  const beside = (side: string, dy: number): LabelPlacement => {
    const room = side === 'right' ? size - (l.cx + off) : l.cx - off
    const w = clamp(l.w, 0, Math.max(0, room))
    // Beside the chip, the label slides up or down to stay inside the radar.
    const y = l.h >= size ? 0 : clamp(l.cy + dy - l.h / 2, 0, size - l.h)
    const x = side === 'right' ? l.cx + off : l.cx - off - w
    return { side: side as LabelSide, box: { x, y, w, h: l.h } }
  }
  const stacked = (side: 'above' | 'below'): LabelPlacement => {
    const w = Math.min(l.w, size)
    const x = clamp(l.cx - w / 2, 0, size - w)
    const y =
      side === 'above' ? l.cy - CHIP_PX / 2 - LABEL_GAP - l.h : l.cy + CHIP_PX / 2 + LABEL_GAP
    return { side, box: { x, y, w, h: l.h } }
  }
  const shifted = (n: number): LabelPlacement[] => [
    beside(pref, n * lineH),
    beside(pref, -n * lineH),
    beside(other, n * lineH),
    beside(other, -n * lineH)
  ]
  return [
    beside(pref, 0),
    beside(other, 0),
    ...shifted(1),
    stacked('above'),
    stacked('below'),
    ...shifted(2)
  ]
}

/**
 * Places each chip's label, in chip order, beside the chip (sliding up or down to stay inside the
 * radar), then shifted by one line, then above or below it, then shifted by two lines; beside the
 * chip it may also be cut short of what is in its way. Takes the first spot that is clear, not
 * shortened and off the dashed `lines`, otherwise the clear one that is least shortened (crossing
 * a line counts as a few px of shortening). A label with no clear spot of at least
 * MIN_LABEL_PX is left out (null): covering a chip, the landing target or another label, or
 * running off the radar, would mislead more than the number alone.
 */
export function placeThrowLabels(
  labels: LabelInput[],
  size: number,
  lineH: number,
  obstacles: Box[] = [],
  lines: Segment[] = []
): (LabelPlacement | null)[] {
  const covers = [
    ...labels.map((l) => ({
      x: l.cx - l.chipW / 2,
      y: l.cy - CHIP_PX / 2,
      w: l.chipW,
      h: CHIP_PX
    })),
    ...obstacles
  ]
  const placed: Box[] = []
  return labels.map((l) => {
    const blockers = [...covers, ...placed]
    let best: { p: LabelPlacement; cost: number } | null = null
    for (const p of candidates(l, size, lineH).flatMap((c) => [c, trimmed(c, blockers)])) {
      if (!p) continue
      const stub = p.box.w < Math.min(l.w, MIN_LABEL_PX)
      let cover = outside(p.box, size)
      for (const o of blockers) cover += overlap(p.box, o)
      if (cover >= AREA_EPSILON || stub) continue
      let cost = (l.w - p.box.w) * l.h
      // Crossing a dashed line only ranks a spot lower; it never rules one out.
      for (const s of lines) if (crosses(s, p.box)) cost += LINE_COST_PX * l.h
      if (!best || cost < best.cost) best = { p, cost }
      if (cost === 0) break
    }
    if (!best) return null
    placed.push(best.p.box)
    return best.p
  })
}
