import type { ThrowsBody } from '@shared/overlay-model'

// These must match .radar-wrap, .throw-list and .throw-list li in overlay.css.
/** Padding around the radar (room for chips on its edge), both sides together. */
export const RADAR_PAD_PX = 22
/** Space above the "no position" list under the radar. */
export const LIST_TOP_PX = 4
export const LIST_ROW_PX = 17
export const LIST_ROW_GAP_PX = 1
/** Narrowest column of the list under the radar, wide enough for "Title · no position". */
export const RADAR_LIST_COLUMN_PX = 190
/** Narrowest column of the text list, which has the whole view to itself. */
export const TEXT_LIST_COLUMN_PX = 130
const LIST_COL_GAP_PX = 12
/** Left plus right padding of the list. */
const LIST_PAD_PX = 8

/** Below this the radar is not worth showing; the throw view becomes a numbered text list. */
export const MIN_RADAR_PX = 180

export interface ThrowsLayout {
  /** Show the numbered text list of every entry instead of the radar. */
  compact: boolean
  /** Columns of the list: the fewest that keep it as short as it can be. */
  columns: number
  /** Entries of the list that fit (the "no position" ones, or all in the text list). */
  shown: number
  /** Entries left out; a "+N more" line takes the last slot. */
  more: number
}

/** The most columns at least `min` px wide that fit the throw view's width. */
export function listColumns(width: number, min: number): number {
  return Math.max(1, Math.floor((width - LIST_PAD_PX + LIST_COL_GAP_PX) / (min + LIST_COL_GAP_PX)))
}

const rowsHeight = (rows: number): number =>
  rows === 0 ? 0 : rows * LIST_ROW_PX + (rows - 1) * LIST_ROW_GAP_PX

/**
 * Decides, for the throw view's size in px, between the radar with its "no position" list under
 * it and the text list of every entry, and how many list entries fit.
 */
export function throwsLayout(
  width: number,
  height: number,
  entries: { placed: number; unplaced: number }
): ThrowsLayout {
  const unplacedRows = Math.ceil(entries.unplaced / listColumns(width, RADAR_LIST_COLUMN_PX))
  const list = unplacedRows === 0 ? 0 : LIST_TOP_PX + rowsHeight(unplacedRows)
  const radar = Math.min(width, height - list) - RADAR_PAD_PX
  if (radar >= MIN_RADAR_PX) {
    const columns = unplacedRows === 0 ? 1 : Math.ceil(entries.unplaced / unplacedRows)
    return { compact: false, columns, shown: entries.unplaced, more: 0 }
  }
  const total = entries.placed + entries.unplaced
  const rows = Math.max(0, Math.floor((height + LIST_ROW_GAP_PX) / (LIST_ROW_PX + LIST_ROW_GAP_PX)))
  const maxColumns = listColumns(width, TEXT_LIST_COLUMN_PX)
  const columns = rows === 0 ? 1 : Math.min(maxColumns, Math.max(1, Math.ceil(total / rows)))
  const capacity = rows * columns
  if (total <= capacity) return { compact: true, columns, shown: total, more: 0 }
  const shown = Math.max(0, capacity - 1)
  return { compact: true, columns, shown, more: total - shown }
}

export interface ThrowEntry {
  n: number
  label: string
  /** Has a throw position on the radar. */
  placed: boolean
}

/** Every entry of the page in number order, for the text list. */
export function throwEntries(body: ThrowsBody): ThrowEntry[] {
  return [
    ...body.markers.map((m) => ({ n: m.n, label: m.label, placed: true })),
    ...body.unplaced.map((u) => ({ n: u.n, label: u.label, placed: false }))
  ].sort((a, b) => a.n - b.n)
}
