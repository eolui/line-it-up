import { useLayoutEffect, useRef, useState } from 'react'
import { CalloutOverlay } from '../../shared/CalloutMap'
import { useShowCallouts } from './CalloutsToggle'
import { clientToRadar } from '@shared/radar-coords'

export interface RadarPin {
  id: string
  label: string
  x: number
  y: number
  selected?: boolean
  pending?: boolean
}

interface Props {
  /** The map, for its callout names when they are turned on. */
  map: string
  radarUrl: string
  pins: RadarPin[]
  onPinClick?: (id: string) => void
  onEmptyClick?: (pos: { x: number; y: number }) => void
  /** Enables dragging pins; called once on drop with the new position. */
  onPinDrag?: (id: string, pos: { x: number; y: number }) => void
  /** A dashed line under the pins, for example from a throw point to its landing spot. */
  line?: { from: { x: number; y: number }; to: { x: number; y: number } }
  /**
   * Pins and labels only show: a click on one counts as a click on the radar at that point, so
   * onEmptyClick can place something on or right next to a pin.
   */
  passivePins?: boolean
}

const pct = (v: number): string => `${v * 100}%`

interface Drag {
  id: string
  pointerId: number
  startX: number
  startY: number
  /** Pin center minus pointer, in radar fractions, at press time. */
  offX: number
  offY: number
  x: number
  y: number
  moved: boolean
}

const DRAG_THRESHOLD_PX = 3
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v))

export function RadarCanvas(props: Props): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const showCallouts = useShowCallouts()
  const dragRef = useRef<Drag | null>(null)
  const justDragged = useRef(false)
  const onPinDragRef = useRef(props.onPinDrag)
  useLayoutEffect(() => {
    onPinDragRef.current = props.onPinDrag
  })
  const [drag, setDrag] = useState<Drag | null>(null)

  const pointerPos = (
    e: React.PointerEvent | React.MouseEvent
  ): { x: number; y: number } | null => {
    const rect = box.current?.getBoundingClientRect()
    return rect ? clientToRadar(e.clientX, e.clientY, rect) : null
  }

  const endDrag = (save: boolean): void => {
    const d = dragRef.current
    dragRef.current = null
    setDrag(null)
    if (save && d?.moved) {
      justDragged.current = true
      onPinDragRef.current?.(d.id, { x: d.x, y: d.y })
    }
  }

  const onPointerMove = (e: React.PointerEvent): void => {
    const d = dragRef.current
    if (!d || e.pointerId !== d.pointerId) return
    if (e.buttons === 0) {
      endDrag(false)
      return
    }
    if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < DRAG_THRESHOLD_PX) {
      return
    }
    const p = pointerPos(e)
    if (!p) return
    dragRef.current = {
      ...d,
      x: clamp01(p.x + d.offX),
      y: clamp01(p.y + d.offY),
      moved: true
    }
    setDrag(dragRef.current)
  }

  const onBoxClick = (e: React.MouseEvent<HTMLDivElement>): void => {
    if (justDragged.current) {
      justDragged.current = false
      return
    }
    if (!props.onEmptyClick) return
    if ((e.target as HTMLElement).closest('.radar-pin, .pin-label')) return
    const pos = pointerPos(e)
    if (pos) props.onEmptyClick(pos)
  }

  const at = (pin: RadarPin): { x: number; y: number } =>
    drag?.id === pin.id && drag.moved ? drag : pin

  return (
    <div
      ref={box}
      className={`radar-canvas${props.onEmptyClick ? ' clickable' : ''}${props.passivePins ? ' passive-pins' : ''}`}
      onClick={onBoxClick}
      onPointerDownCapture={() => {
        justDragged.current = false
      }}
    >
      <img src={props.radarUrl} alt="" draggable={false} />
      {showCallouts && <CalloutOverlay map={props.map} />}
      {props.line && (
        <svg className="radar-line" aria-hidden="true">
          <line
            x1={pct(props.line.from.x)}
            y1={pct(props.line.from.y)}
            x2={pct(props.line.to.x)}
            y2={pct(props.line.to.y)}
          />
        </svg>
      )}
      <div className="pin-layer labels" aria-hidden="true">
        {props.pins.map((pin) => {
          const pos = at(pin)
          return (
            <span
              key={pin.id}
              data-pin-id={pin.id}
              className={pos.x > 0.7 ? 'pin-label label-left' : 'pin-label'}
              style={{ left: `${pos.x * 100}%`, top: `${pos.y * 100}%` }}
              onClick={(e) => {
                e.stopPropagation()
                justDragged.current = false
                props.onPinClick?.(pin.id)
              }}
            >
              {pin.label}
            </span>
          )
        })}
      </div>
      <div className="pin-layer">
        {props.pins.map((pin) => {
          const pos = at(pin)
          const cls = ['radar-pin', pin.selected ? 'selected' : '', pin.pending ? 'pending' : '']
            .filter(Boolean)
            .join(' ')
          const style = { left: `${pos.x * 100}%`, top: `${pos.y * 100}%` }
          // Passive pins only mark a point, so they are not controls for screen readers either.
          if (props.passivePins) {
            return (
              <span key={pin.id} className={cls} aria-hidden="true" style={style}>
                <span className="pin-dot" />
              </span>
            )
          }
          return (
            <button
              key={pin.id}
              type="button"
              className={cls}
              aria-label={pin.label}
              aria-pressed={pin.selected === true}
              style={style}
              onPointerDown={(e) => {
                if (!props.onPinDrag || e.button !== 0) return
                const p = pointerPos(e)
                if (!p) return
                e.currentTarget.setPointerCapture(e.pointerId)
                dragRef.current = {
                  id: pin.id,
                  pointerId: e.pointerId,
                  startX: e.clientX,
                  startY: e.clientY,
                  offX: pin.x - p.x,
                  offY: pin.y - p.y,
                  x: pin.x,
                  y: pin.y,
                  moved: false
                }
                setDrag(dragRef.current)
              }}
              onPointerMove={onPointerMove}
              onPointerUp={(e) => {
                if (dragRef.current?.pointerId === e.pointerId) endDrag(true)
              }}
              onPointerCancel={(e) => {
                if (dragRef.current?.pointerId === e.pointerId) endDrag(false)
              }}
              onLostPointerCapture={(e) => {
                if (dragRef.current?.pointerId === e.pointerId) endDrag(false)
              }}
              onClick={(e) => {
                e.stopPropagation()
                if (justDragged.current) {
                  justDragged.current = false
                  return
                }
                props.onPinClick?.(pin.id)
              }}
            >
              <span className="pin-dot" />
            </button>
          )
        })}
      </div>
    </div>
  )
}
