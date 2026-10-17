import { useEffect, useRef, useState } from 'react'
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
  radarUrl: string
  pins: RadarPin[]
  onPinClick?: (id: string) => void
  onEmptyClick?: (pos: { x: number; y: number }) => void
  /** Enables dragging pins; called once on drop with the new position. */
  onPinDrag?: (id: string, pos: { x: number; y: number }) => void
}

interface Drag {
  id: string
  x: number
  y: number
  moved: boolean
}

export function RadarCanvas(props: Props): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const dragRef = useRef<Drag | null>(null)
  const justDragged = useRef(false)
  const onPinDragRef = useRef(props.onPinDrag)
  onPinDragRef.current = props.onPinDrag
  const [drag, setDrag] = useState<Drag | null>(null)
  const dragging = drag !== null

  useEffect(() => {
    if (!dragging) return
    const onMove = (e: PointerEvent): void => {
      const rect = box.current?.getBoundingClientRect()
      const pos = rect ? clientToRadar(e.clientX, e.clientY, rect) : null
      if (!pos || !dragRef.current) return
      dragRef.current = { ...dragRef.current, ...pos, moved: true }
      setDrag(dragRef.current)
    }
    const onUp = (): void => {
      const d = dragRef.current
      dragRef.current = null
      setDrag(null)
      if (d?.moved) {
        justDragged.current = true
        onPinDragRef.current?.(d.id, { x: d.x, y: d.y })
      }
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [dragging])

  const onBoxClick = (e: React.MouseEvent<HTMLDivElement>): void => {
    if (!props.onEmptyClick || !box.current) return
    if ((e.target as HTMLElement).closest('.radar-pin')) return
    const pos = clientToRadar(e.clientX, e.clientY, box.current.getBoundingClientRect())
    if (pos) props.onEmptyClick(pos)
  }

  return (
    <div
      ref={box}
      className={`radar-canvas${props.onEmptyClick ? ' clickable' : ''}`}
      onClick={onBoxClick}
    >
      <img src={props.radarUrl} alt="" draggable={false} />
      <div className="pin-layer labels">
        {props.pins.map((pin) => {
          const pos = drag?.id === pin.id ? drag : pin
          return (
            <span
              key={pin.id}
              className={pos.x > 0.7 ? 'pin-label label-left' : 'pin-label'}
              style={{ left: `${pos.x * 100}%`, top: `${pos.y * 100}%` }}
            >
              {pin.label}
            </span>
          )
        })}
      </div>
      <div className="pin-layer">
        {props.pins.map((pin) => {
          const pos = drag?.id === pin.id ? drag : pin
          const cls = ['radar-pin', pin.selected ? 'selected' : '', pin.pending ? 'pending' : '']
            .filter(Boolean)
            .join(' ')
          return (
            <button
              key={pin.id}
              type="button"
              className={cls}
              title={pin.label}
              style={{ left: `${pos.x * 100}%`, top: `${pos.y * 100}%` }}
              onPointerDown={(e) => {
                if (!props.onPinDrag || e.button !== 0) return
                dragRef.current = { id: pin.id, x: pin.x, y: pin.y, moved: false }
                setDrag(dragRef.current)
              }}
              onClick={(e) => {
                e.stopPropagation()
                if (justDragged.current) {
                  justDragged.current = false
                  return
                }
                props.onPinClick?.(pin.id)
              }}
            />
          )
        })}
      </div>
    </div>
  )
}
