/** A box in px, from the top-left corner of the radar. */
export interface Box {
  x: number
  y: number
  w: number
  h: number
}

export interface LabelInput {
  /** Chip centre in px. */
  cx: number
  cy: number
  /** Chip width in px; wider when it holds several numbers. */
  chipW: number
  /** Natural label size in px. */
  w: number
  h: number
}

export interface LabelPlacement {
  side: 'right' | 'left'
  /** Vertical shift of the label centre from the chip centre, in px. */
  dy: number
  /** Width the label may use; longer text ends in an ellipsis. */
  maxWidth: number
}

export const CHIP_H = 22
/** Space between a chip's edge and its label. */
export const LABEL_GAP = 4
/** Labels right of this fraction of the radar prefer the left side, like landing pins. */
const LEFT_FROM = 0.7

/** Overlap area; boxes that only touch (within half a pixel) do not overlap. */
function overlap(a: Box, b: Box): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
  return w > 0.5 && h > 0.5 ? w * h : 0
}

/** Area of the box outside the square radar. */
function outside(b: Box, size: number): number {
  return b.w * b.h - overlap(b, { x: 0, y: 0, w: size, h: size })
}

/**
 * Places each chip's label beside it, in chip order, so labels stay inside the radar and do not
 * cover chips, obstacles (the landing target) or labels placed before them. Tries the preferred
 * side, then the other side, then shifts of one and two lines; takes the first spot that is
 * clear and not shortened, else the spot with the least overlap and shortening.
 */
export function placeThrowLabels(
  labels: LabelInput[],
  size: number,
  lineH: number,
  obstacles: Box[] = []
): LabelPlacement[] {
  const chipBoxes = labels.map((l) => ({
    x: l.cx - l.chipW / 2,
    y: l.cy - CHIP_H / 2,
    w: l.chipW,
    h: CHIP_H
  }))
  const placed: Box[] = []
  const levels = [[0], [lineH, -lineH], [2 * lineH, -2 * lineH]]
  return labels.map((l) => {
    const off = l.chipW / 2 + LABEL_GAP
    const sides =
      l.cx > size * LEFT_FROM ? (['left', 'right'] as const) : (['right', 'left'] as const)
    let best: { p: LabelPlacement; box: Box; cost: number } | null = null
    for (const dys of levels) {
      for (const side of sides) {
        for (const dy of dys) {
          const room = side === 'right' ? size - (l.cx + off) : l.cx - off
          const w = Math.max(0, Math.min(l.w, room))
          const box = {
            x: side === 'right' ? l.cx + off : l.cx - off - w,
            y: l.cy + dy - l.h / 2,
            w,
            h: l.h
          }
          let cost = (l.w - w) * l.h + outside(box, size)
          for (const o of [...chipBoxes, ...obstacles, ...placed]) cost += overlap(box, o)
          if (!best || cost < best.cost) best = { p: { side, dy, maxWidth: w }, box, cost }
          if (cost === 0) break
        }
        if (best?.cost === 0) break
      }
      if (best?.cost === 0) break
    }
    // The loops always try at least one spot, so best is set.
    placed.push(best!.box)
    return best!.p
  })
}
