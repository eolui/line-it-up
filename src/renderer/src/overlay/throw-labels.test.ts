import { describe, expect, it } from 'vitest'
import { LABEL_GAP, placeThrowLabels, type LabelInput } from './throw-labels'

const LINE = 14
const label = (cx: number, cy: number, w = 80, h = LINE, chipW = 22): LabelInput => ({
  cx,
  cy,
  chipW,
  w,
  h
})

describe('placeThrowLabels', () => {
  it('returns nothing for no labels', () => {
    expect(placeThrowLabels([], 300, LINE)).toEqual([])
  })

  it('puts a lone label to the right, or to the left near the right edge', () => {
    expect(placeThrowLabels([label(100, 150)], 300, LINE)).toEqual([
      { side: 'right', dy: 0, maxWidth: 80 }
    ])
    expect(placeThrowLabels([label(250, 150)], 300, LINE)).toEqual([
      { side: 'left', dy: 0, maxWidth: 80 }
    ])
  })

  it('switches sides when the text only fits on the other side', () => {
    // Right of x 180 there are 300 - 180 - 11 - 4 = 105 px; left there are 165.
    expect(placeThrowLabels([label(180, 150, 150)], 300, LINE)).toEqual([
      { side: 'left', dy: 0, maxWidth: 150 }
    ])
  })

  it('shortens a label that fits nowhere, on the side with more room', () => {
    const room = 180 - 11 - LABEL_GAP
    expect(placeThrowLabels([label(180, 150, 400)], 300, LINE)).toEqual([
      { side: 'left', dy: 0, maxWidth: room }
    ])
  })

  it('moves a label off one placed before it', () => {
    const [a, b] = placeThrowLabels([label(100, 100), label(100, 110)], 300, LINE)
    expect(a).toEqual({ side: 'right', dy: 0, maxWidth: 80 })
    expect(b).toEqual({ side: 'left', dy: 0, maxWidth: 80 })
  })

  it('does not cover another chip', () => {
    // A label right of the first chip would run over the second chip 40 px away.
    const [a, b] = placeThrowLabels([label(100, 100), label(140, 100)], 300, LINE)
    expect(a.side).toBe('left')
    expect(b).toEqual({ side: 'right', dy: 0, maxWidth: 80 })
  })

  it('shifts by a line when both sides are taken', () => {
    // Chips at the far left and right edges leave no room beside the middle chip's label.
    const placed = placeThrowLabels(
      [label(150, 100, 60), label(60, 100, 60), label(240, 100, 60), label(150, 104, 60)],
      300,
      LINE
    )
    expect(placed[3].dy).not.toBe(0)
  })

  it('keeps a label inside the radar vertically', () => {
    const [p] = placeThrowLabels([label(100, 4, 80, 2 * LINE)], 300, LINE)
    expect(p).toEqual({ side: 'right', dy: LINE, maxWidth: 80 })
  })

  it('avoids extra obstacles such as the landing target', () => {
    const target = { x: 120, y: 90, w: 20, h: 20 }
    const [p] = placeThrowLabels([label(100, 100)], 300, LINE, [target])
    expect(p).toEqual({ side: 'left', dy: 0, maxWidth: 80 })
  })

  it('accounts for wider chips with several numbers', () => {
    // A 40 px chip at x 200 leaves 300 - 200 - 20 - 4 = 76 px on the right.
    const [p] = placeThrowLabels([label(200, 150, 70, LINE, 40)], 300, LINE)
    expect(p).toEqual({ side: 'right', dy: 0, maxWidth: 70 })
    const [q] = placeThrowLabels([label(200, 150, 80, LINE, 40)], 300, LINE)
    expect(q).toEqual({ side: 'left', dy: 0, maxWidth: 80 })
  })
})
