import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ThrowsBody } from '@shared/overlay-model'
import { throwChips, type ThrowChip } from '@shared/throws'
import { clampChip, placeThrowLabels, type LabelPlacement } from './throw-labels'
import { throwEntries, throwsLayout, type ThrowEntry } from './throws-layout'

/** Must match .throw-label in overlay.css. */
const LABEL_FONT_PX = 11
const LABEL_LINE_PX = 14
/** Must match .pin-dot and .pin-dot.throw-chip in overlay.css. */
const CHIP_FONT_PX = 12
const CHIP_PAD_PX = 6
const CHIP_MIN_PX = 22
/** The landing target ring and its shadow, plus clearance so no label reads as the target's. */
const TARGET_PX = 30

interface Size {
  w: number
  h: number
}

/** An element's size, measured before the first paint and again whenever it changes. */
function useSize(ref: React.RefObject<HTMLElement | null>, remount: unknown): Size {
  const [size, setSize] = useState<Size>({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    const update = (): void => {
      const r = el?.getBoundingClientRect()
      const next = { w: r?.width ?? 0, h: r?.height ?? 0 }
      setSize((s) => (s.w === next.w && s.h === next.h ? s : next))
    }
    update()
    if (!el) return
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
    // remount: the element is created again when the view switches between radar and list.
  }, [ref, remount])
  return size
}

let canvas: CanvasRenderingContext2D | null | undefined
function textWidth(text: string, font: string): number {
  if (canvas === undefined) canvas = document.createElement('canvas').getContext('2d')
  if (!canvas) return text.length * 0.6 * LABEL_FONT_PX
  canvas.font = font
  return canvas.measureText(text).width
}

/** One line per title; a shared chip numbers its lines so each title matches its number. */
const labelLines = (c: ThrowChip): string[] =>
  c.ns.length === 1 ? [c.labels[0]] : c.labels.map((label, i) => `${c.ns[i]} ${label}`)

interface PlacedChip {
  chip: ThrowChip
  /** Centre in px, kept inside the radar. */
  cx: number
  cy: number
  /** Null when no clear spot was found: the chip shows its number only. */
  label: LabelPlacement | null
}

/** Chip positions and label placements for a radar `size` px square. */
function placeChips(
  chips: ThrowChip[],
  spot: { x: number; y: number },
  size: number,
  family: string
): PlacedChip[] {
  const centres = chips.map((c) => {
    const text = textWidth(c.ns.join(' '), `700 ${CHIP_FONT_PX}px ${family}`)
    const chipW = Math.max(CHIP_MIN_PX, Math.ceil(text) + 2 * CHIP_PAD_PX)
    return { chipW, ...clampChip(c.x * size, c.y * size, chipW, size) }
  })
  const inputs = chips.map((c, i) => {
    const lines = labelLines(c)
    const w = Math.max(...lines.map((t) => textWidth(t, `${LABEL_FONT_PX}px ${family}`)))
    return { ...centres[i], w: Math.ceil(w) + 1, h: lines.length * LABEL_LINE_PX }
  })
  const target = {
    x: spot.x * size - TARGET_PX / 2,
    y: spot.y * size - TARGET_PX / 2,
    w: TARGET_PX,
    h: TARGET_PX
  }
  const lines = centres.map((c) => ({
    x1: c.cx,
    y1: c.cy,
    x2: spot.x * size,
    y2: spot.y * size
  }))
  const labels = placeThrowLabels(inputs, size, LABEL_LINE_PX, [target], lines)
  return chips.map((chip, i) => ({ chip, cx: centres[i].cx, cy: centres[i].cy, label: labels[i] }))
}

function labelStyle({ side, box }: LabelPlacement, size: number): React.CSSProperties {
  const common = { top: `${box.y}px`, maxWidth: `${box.w}px`, transform: 'none' }
  if (side === 'right') return { ...common, left: `${box.x}px` }
  // Anchored at the edge next to the chip, so a narrower rendered text keeps its distance.
  if (side === 'left') return { ...common, right: `${size - box.x - box.w}px` }
  return {
    ...common,
    left: `${box.x + box.w / 2}px`,
    transform: 'translateX(-50%)',
    alignItems: 'center',
    textAlign: 'center'
  }
}

function EntryList(props: {
  entries: ThrowEntry[]
  columns: number
  shown: number
  more: number
  compact: boolean
}): React.JSX.Element | null {
  if (props.shown === 0 && props.more === 0) return null
  return (
    <ul
      className={props.compact ? 'throw-list compact' : 'throw-list'}
      style={{ gridTemplateColumns: `repeat(${props.columns}, minmax(0, 1fr))` }}
    >
      {props.entries.slice(0, props.shown).map((e) => (
        <li key={e.n}>
          <span className="pin-dot inline">{e.n}</span>
          <span className="entry-label">{e.label}</span>
          {!e.placed && <span className="muted no-position">{'·'} no position</span>}
        </li>
      ))}
      {props.more > 0 && <li className="muted">+{props.more} more</li>}
    </ul>
  )
}

/**
 * The landing spot, numbered throw positions with lines to it, and entries without a position
 * listed under it. Layers from the bottom: radar, lines, labels, target, chips, so nothing covers
 * a number. When the panel is too small for a usable radar, a numbered list of every entry.
 */
export function ThrowsView({ body }: { body: ThrowsBody }): React.JSX.Element {
  const boxRef = useRef<HTMLDivElement>(null)
  const radarRef = useRef<HTMLDivElement>(null)
  const box = useSize(boxRef, null)
  const layout = throwsLayout(box.w, box.h, {
    placed: body.markers.length,
    unplaced: body.unplaced.length
  })
  const radar = useSize(radarRef, layout.compact)
  const [family, setFamily] = useState('sans-serif')
  useLayoutEffect(() => {
    if (boxRef.current) setFamily(getComputedStyle(boxRef.current).fontFamily || 'sans-serif')
  }, [])

  const chips = useMemo(() => throwChips(body.markers), [body.markers])
  const size = radar.w
  const placed = useMemo(
    () => (size > 0 ? placeChips(chips, body.spot, size, family) : []),
    [chips, body.spot, size, family]
  )
  const entries = throwEntries(body)

  if (layout.compact) {
    return (
      <div className="throws" ref={boxRef}>
        <EntryList
          entries={entries}
          columns={layout.columns}
          shown={layout.shown}
          more={layout.more}
          compact
        />
      </div>
    )
  }
  const spot = { x: body.spot.x * size, y: body.spot.y * size }
  return (
    <div className="throws" ref={boxRef}>
      <div className="radar-wrap">
        <div className="radar" ref={radarRef}>
          <img src={body.radarUrl} alt="" />
          {size > 0 && (
            <>
              <svg className="throw-lines" aria-hidden="true">
                {placed.map((p) => (
                  <line key={p.chip.ns[0]} x1={p.cx} y1={p.cy} x2={spot.x} y2={spot.y} />
                ))}
              </svg>
              <div className="pin-layer">
                {placed.map(
                  (p) =>
                    p.label && (
                      <span
                        key={p.chip.ns[0]}
                        className="pin-label throw-label"
                        style={labelStyle(p.label, size)}
                      >
                        {labelLines(p.chip).map((line) => (
                          <span key={line}>{line}</span>
                        ))}
                      </span>
                    )
                )}
              </div>
              <div className="pin-layer">
                <span className="throw-target" style={{ left: spot.x, top: spot.y }} />
              </div>
              <div className="pin-layer">
                {placed.map((p) => (
                  <span
                    key={p.chip.ns[0]}
                    className="pin-dot throw-chip"
                    style={{ left: p.cx, top: p.cy }}
                  >
                    {p.chip.ns.join(' ')}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      <EntryList
        entries={entries.filter((e) => !e.placed)}
        columns={layout.columns}
        shown={layout.shown}
        more={layout.more}
        compact={false}
      />
    </div>
  )
}
