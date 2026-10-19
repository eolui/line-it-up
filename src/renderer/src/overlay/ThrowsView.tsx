import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ThrowsBody } from '@shared/overlay-model'
import { throwChips, type ThrowChip } from '@shared/throws'
import { LABEL_GAP, placeThrowLabels, type LabelPlacement } from './throw-labels'

/** Must match .throw-label in overlay.css. */
const LABEL_FONT_PX = 11
const LABEL_LINE_PX = 14
/** Must match .pin-dot and .pin-dot.throw-chip in overlay.css. */
const CHIP_FONT_PX = 12
const CHIP_PAD_PX = 6
const CHIP_MIN_PX = 22
/** The landing target ring plus its shadow. */
const TARGET_PX = 22

const at = (p: { x: number; y: number }): React.CSSProperties => ({
  left: `${p.x * 100}%`,
  top: `${p.y * 100}%`
})

const pct = (v: number): string => `${v * 100}%`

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

/** A label placement plus the px gap from the chip centre to the label's near edge. */
type Placed = LabelPlacement & { off: number }

/** Measures the radar and places the labels so they stay inside it and clear of each other. */
function useLabelPlacements(
  chips: ThrowChip[],
  spot: { x: number; y: number }
): { ref: React.RefObject<HTMLDivElement | null>; placed: Placed[] | null } {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(0)
  const [family, setFamily] = useState('sans-serif')

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setFamily(getComputedStyle(el).fontFamily || 'sans-serif')
    const observer = new ResizeObserver(([entry]) => setSize(entry.contentRect.width))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const placed = useMemo(() => {
    if (size <= 0) return null
    const chipWidths = chips.map((c) =>
      Math.max(
        CHIP_MIN_PX,
        Math.ceil(textWidth(c.ns.join(' '), `700 ${CHIP_FONT_PX}px ${family}`)) + 2 * CHIP_PAD_PX
      )
    )
    const inputs = chips.map((c, i) => {
      const lines = labelLines(c)
      const w = Math.max(...lines.map((t) => textWidth(t, `${LABEL_FONT_PX}px ${family}`)))
      return {
        cx: c.x * size,
        cy: c.y * size,
        chipW: chipWidths[i],
        w: Math.ceil(w) + 1,
        h: lines.length * LABEL_LINE_PX
      }
    })
    const target = {
      x: spot.x * size - TARGET_PX / 2,
      y: spot.y * size - TARGET_PX / 2,
      w: TARGET_PX,
      h: TARGET_PX
    }
    const placements = placeThrowLabels(inputs, size, LABEL_LINE_PX, [target])
    return placements.map((p, i) => ({ ...p, off: chipWidths[i] / 2 + LABEL_GAP }))
  }, [chips, spot.x, spot.y, size, family])

  return { ref, placed }
}

function labelStyle(c: ThrowChip, p: Placed): React.CSSProperties {
  const x = p.side === 'right' ? `${p.off}px` : `calc(-100% - ${p.off}px)`
  return {
    ...at(c),
    transform: `translate(${x}, calc(-50% + ${p.dy}px))`,
    maxWidth: `${p.maxWidth}px`
  }
}

/**
 * The landing spot, numbered throw positions with lines to it, and entries without a position.
 * Layers from the bottom: radar, lines, labels, target, chips, so nothing covers a number.
 */
export function ThrowsView({ body }: { body: ThrowsBody }): React.JSX.Element {
  const chips = useMemo(() => throwChips(body.markers), [body.markers])
  const { ref, placed } = useLabelPlacements(chips, body.spot)
  return (
    <div className="throws">
      <div className="radar-wrap">
        <div className="radar" ref={ref}>
          <img src={body.radarUrl} alt="" />
          <svg className="throw-lines" aria-hidden="true">
            {chips.map((c) => (
              <line
                key={c.ns[0]}
                x1={pct(c.x)}
                y1={pct(c.y)}
                x2={pct(body.spot.x)}
                y2={pct(body.spot.y)}
              />
            ))}
          </svg>
          {placed && (
            <div className="pin-layer">
              {chips.map((c, i) => (
                <span
                  key={c.ns[0]}
                  className="pin-label throw-label"
                  style={labelStyle(c, placed[i])}
                >
                  {labelLines(c).map((line) => (
                    <span key={line}>{line}</span>
                  ))}
                </span>
              ))}
            </div>
          )}
          <div className="pin-layer">
            <span className="throw-target" style={at(body.spot)} />
          </div>
          <div className="pin-layer">
            {chips.map((c) => (
              <span key={c.ns[0]} className="pin-dot throw-chip" style={at(c)}>
                {c.ns.join(' ')}
              </span>
            ))}
          </div>
        </div>
      </div>
      {body.unplaced.length > 0 && (
        <ul className="unplaced">
          {body.unplaced.map((u) => (
            <li key={u.n}>
              <span className="pin-dot inline">{u.n}</span>
              <span className="unplaced-label">{u.label}</span>
              <span className="muted">{'·'} no position</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
