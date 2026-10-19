import { describe, expect, it } from 'vitest'
import type { ThrowsBody } from '@shared/overlay-model'
import {
  LIST_ROW_GAP_PX,
  LIST_ROW_PX,
  LIST_TOP_PX,
  MIN_RADAR_PX,
  RADAR_LIST_COLUMN_PX,
  RADAR_PAD_PX,
  TEXT_LIST_COLUMN_PX,
  listColumns,
  throwEntries,
  throwsLayout
} from './throws-layout'

describe('listColumns', () => {
  it('fits columns of at least the given width', () => {
    expect(listColumns(0, 130)).toBe(1)
    expect(listColumns(200, 130)).toBe(1)
    expect(listColumns(290, 130)).toBe(2)
    expect(listColumns(492, 130)).toBe(3)
    expect(listColumns(492, 190)).toBe(2)
    expect(listColumns(372, 190)).toBe(1)
  })
})

describe('throwsLayout', () => {
  it('shows the radar and every unplaced entry when there is room', () => {
    expect(throwsLayout(492, 360, { placed: 3, unplaced: 1 })).toEqual({
      compact: false,
      columns: 1,
      shown: 1,
      more: 0
    })
    expect(throwsLayout(492, 360, { placed: 0, unplaced: 9 })).toEqual({
      compact: false,
      columns: 2,
      shown: 9,
      more: 0
    })
  })

  it('uses the fewest columns that keep the list as short', () => {
    // Three entries need two rows in up to two columns.
    expect(throwsLayout(492, 360, { placed: 0, unplaced: 3 }).columns).toBe(2)
    expect(throwsLayout(492, 360, { placed: 0, unplaced: 1 }).columns).toBe(1)
    // The text list stays one column while the entries fit under each other.
    expect(throwsLayout(292, 180, { placed: 3, unplaced: 6 }).columns).toBe(1)
    // The text list may use narrower columns than the list under the radar.
    expect(listColumns(292, TEXT_LIST_COLUMN_PX)).toBe(2)
    expect(throwsLayout(292, 100, { placed: 4, unplaced: 5 })).toEqual({
      compact: true,
      columns: 2,
      shown: 9,
      more: 0
    })
  })

  it('switches to the text list when the radar would be too small', () => {
    // The minimum panel's body, with no room left for a radar next to the list.
    expect(throwsLayout(292, 180, { placed: 3, unplaced: 6 })).toEqual({
      compact: true,
      columns: 1,
      shown: 9,
      more: 0
    })
    expect(throwsLayout(292, 180, { placed: 0, unplaced: 9 }).compact).toBe(true)
    // The radar alone is too small: the text list, even with nothing unplaced.
    expect(throwsLayout(292, 120, { placed: 2, unplaced: 0 })).toEqual({
      compact: true,
      columns: 1,
      shown: 2,
      more: 0
    })
  })

  it('keeps the radar at least the minimum size when it is shown', () => {
    for (const [w, h] of [
      [292, 180],
      [372, 250],
      [492, 360]
    ]) {
      for (let unplaced = 0; unplaced <= 9; unplaced++) {
        const l = throwsLayout(w, h, { placed: 9 - unplaced, unplaced })
        if (l.compact) continue
        const rows = Math.ceil(unplaced / listColumns(w, RADAR_LIST_COLUMN_PX))
        const list =
          rows === 0 ? 0 : LIST_TOP_PX + rows * LIST_ROW_PX + (rows - 1) * LIST_ROW_GAP_PX
        expect(Math.min(w, h - list) - RADAR_PAD_PX).toBeGreaterThanOrEqual(MIN_RADAR_PX)
        expect(l.shown).toBe(unplaced)
      }
    }
  })

  it('ends a list that does not fit with a "+N more" line', () => {
    // Three rows of one column: two entries and the "+N more" line.
    const h = 3 * LIST_ROW_PX + 2 * LIST_ROW_GAP_PX
    expect(throwsLayout(120, h, { placed: 4, unplaced: 5 })).toEqual({
      compact: true,
      columns: 1,
      shown: 2,
      more: 7
    })
  })

  it('shows nothing but the count before it is measured', () => {
    expect(throwsLayout(0, 0, { placed: 1, unplaced: 2 })).toEqual({
      compact: true,
      columns: 1,
      shown: 0,
      more: 3
    })
  })
})

describe('throwEntries', () => {
  it('lists the page in number order, marking the ones without a position', () => {
    const body: ThrowsBody = {
      kind: 'throws',
      radarUrl: '',
      spot: { name: 'Window', x: 0.5, y: 0.45 },
      markers: [
        { n: 1, label: 'From top mid', x: 0.6, y: 0.3 },
        { n: 2, label: 'From spawn', x: 0.5, y: 0.9 }
      ],
      unplaced: [{ n: 3, label: 'Mid smoke' }],
      page: 0,
      pageCount: 1,
      total: 3
    }
    expect(throwEntries(body)).toEqual([
      { n: 1, label: 'From top mid', placed: true },
      { n: 2, label: 'From spawn', placed: true },
      { n: 3, label: 'Mid smoke', placed: false }
    ])
  })
})
