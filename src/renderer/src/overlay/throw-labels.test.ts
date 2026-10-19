import { describe, expect, it } from 'vitest'
import {
  CHIP_PX,
  clampChip,
  crosses,
  LABEL_GAP,
  placeThrowLabels,
  type Box,
  type LabelInput,
  type LabelPlacement,
  type Segment
} from './throw-labels'

const LINE = 14
const label = (cx: number, cy: number, w = 80, h = LINE, chipW = 22): LabelInput => ({
  cx,
  cy,
  chipW,
  w,
  h
})

const overlaps = (a: Box, b: Box): boolean =>
  Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.5 &&
  Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.5

const inside = (b: Box, size: number): boolean =>
  b.x >= -0.01 && b.y >= -0.01 && b.x + b.w <= size + 0.01 && b.y + b.h <= size + 0.01

/** Right of the chip at (cx, cy), vertically centred. */
const rightOf = (l: LabelInput, w = l.w): LabelPlacement => ({
  side: 'right',
  box: { x: l.cx + l.chipW / 2 + LABEL_GAP, y: l.cy - l.h / 2, w, h: l.h }
})
const leftOf = (l: LabelInput, w = l.w): LabelPlacement => ({
  side: 'left',
  box: { x: l.cx - l.chipW / 2 - LABEL_GAP - w, y: l.cy - l.h / 2, w, h: l.h }
})

describe('placeThrowLabels', () => {
  it('returns nothing for no labels', () => {
    expect(placeThrowLabels([], 300, LINE)).toEqual([])
  })

  it('puts a lone label to the right, or to the left near the right edge', () => {
    const a = label(100, 150)
    expect(placeThrowLabels([a], 300, LINE)).toEqual([rightOf(a)])
    const b = label(250, 150)
    expect(placeThrowLabels([b], 300, LINE)).toEqual([leftOf(b)])
  })

  it('switches sides when the text only fits on the other side', () => {
    // Right of x 180 there are 300 - 180 - 11 - 4 = 105 px; left there are 165.
    const a = label(180, 150, 150)
    expect(placeThrowLabels([a], 300, LINE)).toEqual([leftOf(a)])
  })

  it('shortens a label that fits nowhere, using the widest spot', () => {
    // Above or below the chip a label can use the whole radar width.
    const [p] = placeThrowLabels([label(180, 150, 400)], 300, LINE)
    expect(p!.side).toBe('above')
    expect(p!.box).toEqual({ x: 0, y: 150 - CHIP_PX / 2 - LABEL_GAP - LINE, w: 300, h: LINE })
  })

  it('moves a label off one placed before it', () => {
    const a = label(100, 100)
    const b = label(100, 110)
    expect(placeThrowLabels([a, b], 300, LINE)).toEqual([rightOf(a), leftOf(b)])
  })

  it('does not cover another chip', () => {
    // A label right of the first chip would run over the second chip 40 px away.
    const a = label(100, 100)
    const b = label(140, 100)
    const [pa, pb] = placeThrowLabels([a, b], 300, LINE)
    expect(pa).toEqual(leftOf(a))
    expect(pb).toEqual(rightOf(b))
  })

  it('moves a label when both sides are taken', () => {
    const placed = placeThrowLabels(
      [label(150, 100, 60), label(60, 100, 60), label(240, 100, 60), label(150, 104, 60)],
      300,
      LINE
    )
    const boxes = placed.map((p) => p!.box)
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) expect(overlaps(boxes[i], boxes[j])).toBe(false)
    }
  })

  it('keeps a label beside its chip inside the radar vertically', () => {
    const [top] = placeThrowLabels([label(100, 4, 80, 2 * LINE)], 300, LINE)
    expect(top).toEqual({ side: 'right', box: { x: 115, y: 0, w: 80, h: 2 * LINE } })
    // A nine-line label next to a chip in the top-right corner.
    const [corner] = placeThrowLabels([label(280, 11, 120, 9 * LINE, 40)], 300, LINE)
    expect(corner!.side).toBe('left')
    expect(inside(corner!.box, 300)).toBe(true)
  })

  it('shortens or moves a label rather than cover the target', () => {
    // Right fits but covers the target; left only fits shortened by 10 px; above is clear.
    const target = { x: 120, y: 90, w: 20, h: 20 }
    const [p] = placeThrowLabels([label(100, 100, 95)], 300, LINE, [target])
    expect(overlaps(p!.box, target)).toBe(false)
  })

  it('never covers the landing target when a clear spot exists', () => {
    const size = 300
    const target = { x: 139, y: 139, w: 22, h: 22 }
    for (let cx = 15; cx <= 285; cx += 10) {
      for (let cy = 15; cy <= 285; cy += 10) {
        const chip = { x: cx - 11, y: cy - CHIP_PX / 2, w: 22, h: CHIP_PX }
        if (overlaps(chip, target)) continue
        const [p] = placeThrowLabels([label(cx, cy, 100)], size, LINE, [target])
        expect(p, `chip at ${cx},${cy}`).not.toBeNull()
        expect(overlaps(p!.box, target), `chip at ${cx},${cy}`).toBe(false)
        expect(inside(p!.box, size), `chip at ${cx},${cy}`).toBe(true)
      }
    }
  })

  it('keeps the sample labels off the target and each other', () => {
    // The sample's Window at the default panel: a "1 2" chip, a "3" chip, the target below them.
    const size = 325
    const target = { x: 151.5, y: 135.25, w: 22, h: 22 }
    const placed = placeThrowLabels(
      [label(201.5, 104, 125, 2 * LINE, 30), label(276.25, 117, 100)],
      size,
      LINE,
      [target]
    )
    for (const p of placed) expect(overlaps(p!.box, target)).toBe(false)
    expect(overlaps(placed[0]!.box, placed[1]!.box)).toBe(false)
  })

  it('trims a label short of what is in its way rather than cut it to a stub', () => {
    // The sample's Window on a 400 px panel (a 213 px radar): no spot is fully clear for "3".
    const size = 213
    const target = { x: 0.5 * size - 11, y: 0.45 * size - 11, w: 22, h: 22 }
    const inputs = [
      label(0.62 * size, 0.32 * size, 123, 2 * LINE, 29),
      label(0.85 * size, 0.36 * size, 107, LINE, 22)
    ]
    const placed = placeThrowLabels(inputs, size, LINE, [target])
    const chips = inputs.map((l) => ({
      x: l.cx - l.chipW / 2,
      y: l.cy - CHIP_PX / 2,
      w: l.chipW,
      h: CHIP_PX
    }))
    expect(placed[1]!.box.w).toBeGreaterThanOrEqual(40)
    for (const q of placed) {
      const p = q!
      expect(overlaps(p.box, target)).toBe(false)
      expect(chips.some((c) => overlaps(p.box, c))).toBe(false)
      expect(inside(p.box, size)).toBe(true)
    }
    expect(overlaps(placed[0]!.box, placed[1]!.box)).toBe(false)
  })

  it('leaves out a label that could only cover something or be cut to a stub', () => {
    // A 60 px radar: the chip in the middle, the target right of it, a second chip left of it.
    const target = { x: 38, y: 19, w: 22, h: 22 }
    const placed = placeThrowLabels(
      [label(30, 30, 120, 3 * LINE), label(8, 30, 120, 3 * LINE)],
      60,
      LINE,
      [target]
    )
    expect(placed).toEqual([null, null])
  })

  it('does not let a left-out label push others around', () => {
    const [hidden, shown] = placeThrowLabels(
      [label(30, 30, 400, 30 * LINE), label(200, 150)],
      300,
      LINE
    )
    expect(hidden).toBeNull()
    expect(shown).toEqual(rightOf(label(200, 150)))
  })

  it('takes a full spot flush with the radar edge despite rounding', () => {
    // The sample's Window on a 286 px radar: below "3", flush with the right edge, is clear.
    const size = 286
    const target = { x: 0.5 * size - 15, y: 0.45 * size - 15, w: 30, h: 30 }
    const placed = placeThrowLabels(
      [
        label(0.62 * size, 0.32 * size, 123, 2 * LINE, 29),
        label(0.85 * size, 0.36 * size, 107, LINE, 22)
      ],
      size,
      LINE,
      [target]
    )
    expect(placed[1]).toMatchObject({ side: 'below', box: { w: 107 } })
    expect(placed[1]!.box.x + placed[1]!.box.w).toBeCloseTo(size)
  })

  it('prefers a spot off the dashed lines when there is one', () => {
    // The chip's line runs right, through where its label would go first.
    const a = label(100, 100)
    const line: Segment = { x1: 100, y1: 100, x2: 250, y2: 100 }
    expect(placeThrowLabels([a], 300, LINE)).toEqual([rightOf(a)])
    expect(placeThrowLabels([a], 300, LINE, [], [line])).toEqual([leftOf(a)])
  })

  it('still places a label that can only sit on a line', () => {
    // Lines across every spot the label could take: it is placed anyway, beside its chip.
    const lines: Segment[] = []
    for (let v = 0; v <= 300; v += 6) {
      lines.push({ x1: 0, y1: v, x2: 300, y2: v }, { x1: v, y1: 0, x2: v, y2: 300 })
    }
    const [p] = placeThrowLabels([label(100, 100)], 300, LINE, [], lines)
    expect(p).not.toBeNull()
    expect(p!.box.w).toBe(80)
  })

  it('weighs a line less than shortening a label', () => {
    // Every full-width spot crosses a line; on the left the label only fits 40 of 80 px.
    const a = label(55, 150)
    const lines: Segment[] = [122, 136, 150, 164, 178].map((y) => ({
      x1: 60,
      y1: y,
      x2: 300,
      y2: y
    }))
    const [p] = placeThrowLabels([a], 300, LINE, [], lines)
    expect(p).toEqual(rightOf(a))
  })

  it('accounts for wider chips with several numbers', () => {
    // A 40 px chip at x 200 leaves 300 - 200 - 20 - 4 = 76 px on the right.
    const a = label(200, 150, 70, LINE, 40)
    expect(placeThrowLabels([a], 300, LINE)).toEqual([rightOf(a)])
    const b = label(200, 150, 80, LINE, 40)
    expect(placeThrowLabels([b], 300, LINE)).toEqual([leftOf(b)])
  })
})

describe('crosses', () => {
  const box = { x: 100, y: 100, w: 50, h: 20 }
  it('tells a line through the box from one that passes by or only grazes it', () => {
    expect(crosses({ x1: 0, y1: 110, x2: 300, y2: 110 }, box)).toBe(true)
    expect(crosses({ x1: 120, y1: 0, x2: 130, y2: 300 }, box)).toBe(true)
    expect(crosses({ x1: 110, y1: 105, x2: 115, y2: 108 }, box)).toBe(true)
    expect(crosses({ x1: 0, y1: 90, x2: 300, y2: 90 }, box)).toBe(false)
    expect(crosses({ x1: 0, y1: 0, x2: 90, y2: 200 }, box)).toBe(false)
    expect(crosses({ x1: 0, y1: 100, x2: 300, y2: 100 }, box)).toBe(false)
  })
})

describe('clampChip', () => {
  it('leaves a chip inside the radar alone', () => {
    expect(clampChip(100, 120, 22, 300)).toEqual({ cx: 100, cy: 120 })
  })

  it('keeps a wide chip at an edge or corner inside the radar', () => {
    expect(clampChip(299, 1, 60, 300)).toEqual({ cx: 270, cy: CHIP_PX / 2 })
    expect(clampChip(0, 300, 40, 300)).toEqual({ cx: 20, cy: 300 - CHIP_PX / 2 })
  })

  it('centres a chip wider than the radar', () => {
    expect(clampChip(10, 10, 80, 60)).toEqual({ cx: 30, cy: CHIP_PX / 2 })
  })
})
