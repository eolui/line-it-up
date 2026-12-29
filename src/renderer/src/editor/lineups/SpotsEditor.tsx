import { useEffect, useMemo, useRef, useState } from 'react'
import { cleanIpcError } from '@shared/ipc-errors'
import { uniqueSlug } from '@shared/slug'
import type { MapData, Spot } from '@shared/types'
import { mapRadarUrl } from '@shared/urls'
import { CalloutsToggle } from '../components/CalloutsToggle'
import { RadarCanvas, type RadarPin } from '../components/RadarCanvas'
import { RadarImport } from './RadarImport'
import { NewSpotPanel, SpotDetail } from './SpotPanels'

const NEW_PIN = '__new__'

export function SpotsEditor({ map, data }: { map: string; data: MapData }): React.JSX.Element {
  const [spots, setSpots] = useState<Spot[]>(data.spots)
  const [selected, setSelected] = useState<string | null>(null)
  const [newSpot, setNewSpot] = useState<{ x: number; y: number; name: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  /** Optimistic list, so overlapping saves build on each other. */
  const spotsRef = useRef(data.spots)
  /** Last list pushed by main; where the screen lands once every save has settled. */
  const latestRef = useRef(data.spots)
  const pending = useRef(0)
  const addingRef = useRef(false)
  const batchFailed = useRef(false)
  const [addingId, setAddingId] = useState<string | null>(null)
  const [hint, setHint] = useState<string | null>(null)
  const [focusTick, setFocusTick] = useState(0)

  useEffect(() => {
    latestRef.current = data.spots
    // A push that raced a local save would clobber the newer optimistic state.
    if (pending.current === 0) {
      spotsRef.current = data.spots
      setSpots(data.spots)
    }
  }, [data.spots])

  const usage = useMemo(() => {
    const counts = new Map<string, number>()
    for (const l of data.lineups) counts.set(l.spotId, (counts.get(l.spotId) ?? 0) + 1)
    return counts
  }, [data.lineups])

  // Saves build on the optimistic list (spotsRef), so each one carries every earlier unsettled
  // edit. If main refuses one (it only does when the renderer's usage counts are stale), an
  // overlapping edit in the same batch is refused with it and the screen falls back to disk.
  const persist = async (change: (prev: Spot[]) => Spot[]): Promise<boolean> => {
    const next = change(spotsRef.current)
    spotsRef.current = next
    setSpots(next)
    pending.current += 1
    try {
      await window.api.saveSpots(map, next)
      setError(null)
      return true
    } catch (err) {
      batchFailed.current = true
      setError(cleanIpcError(err))
      return false
    } finally {
      pending.current -= 1
      if (pending.current === 0) {
        // When every save succeeded the optimistic list is exactly what main wrote, and the
        // reply can land before React renders main's push, so keep it. After a failure, fall
        // back to the last list main pushed (it reloads and pushes before replying).
        if (batchFailed.current) {
          spotsRef.current = latestRef.current
          setSpots(latestRef.current)
        }
        batchFailed.current = false
      }
    }
  }

  const selectedSpot = spots.find((s) => s.id === selected) ?? null

  const pins: RadarPin[] = spots.map((s) => ({
    id: s.id,
    label: s.name,
    x: s.x,
    y: s.y,
    selected: s.id === selected
  }))
  // While an add is in flight the optimistic spot replaces the pending pin.
  if (newSpot && !adding) {
    pins.push({
      id: NEW_PIN,
      label: newSpot.name.trim() || 'New spot',
      x: newSpot.x,
      y: newSpot.y,
      pending: true
    })
  }

  // Clicking an existing pin discards an empty pending spot. If a name was typed, keep the
  // pending spot and show a hint instead, so typed work is never lost by a stray click.
  const select = (id: string): void => {
    if (id === NEW_PIN || addingRef.current) return
    if (newSpot && newSpot.name.trim() !== '') {
      setHint('Add or cancel the new spot first.')
      setFocusTick((n) => n + 1)
      return
    }
    setError(null)
    setHint(null)
    setNewSpot(null)
    setSelected(id)
  }

  const cancelNew = (): void => {
    setError(null)
    setHint(null)
    setNewSpot(null)
  }

  const addNew = async (): Promise<void> => {
    if (!newSpot || addingRef.current) return
    const name = newSpot.name.trim()
    if (name === '') return
    const spot: Spot = {
      id: uniqueSlug(
        name,
        spotsRef.current.map((s) => s.id)
      ),
      name,
      x: newSpot.x,
      y: newSpot.y
    }
    addingRef.current = true
    setAdding(true)
    setAddingId(spot.id)
    setHint(null)
    try {
      if (await persist((prev) => [...prev, spot])) {
        setNewSpot(null)
        // Radar clicks are ignored while adding, so this only guards against a changed selection.
        setSelected((cur) => cur ?? spot.id)
      }
    } finally {
      addingRef.current = false
      setAdding(false)
      setAddingId(null)
    }
  }

  return (
    <section className="card spots-editor">
      <div className="spots-layout">
        <RadarCanvas
          map={map}
          radarUrl={mapRadarUrl(data)}
          pins={pins}
          onPinClick={select}
          onEmptyClick={(pos) => {
            if (addingRef.current) return
            setError(null)
            setHint(null)
            setSelected(null)
            setNewSpot({ ...pos, name: newSpot?.name ?? '' })
          }}
          onPinDrag={
            adding
              ? undefined
              : (id, pos) => {
                  if (addingRef.current) return
                  if (id === NEW_PIN) setNewSpot((n) => (n ? { ...n, ...pos } : n))
                  else void persist((prev) => prev.map((s) => (s.id === id ? { ...s, ...pos } : s)))
                }
          }
        />
        <div className="spot-panel">
          <CalloutsToggle map={map} />
          {newSpot ? (
            <NewSpotPanel
              key="new"
              x={newSpot.x}
              y={newSpot.y}
              focusTick={focusTick}
              name={newSpot.name}
              busy={adding}
              existingNames={spots.filter((s) => s.id !== addingId).map((s) => s.name)}
              onName={(name) => {
                setHint(null)
                setNewSpot((n) => (n ? { ...n, name } : n))
              }}
              onAdd={() => void addNew()}
              onCancel={cancelNew}
            />
          ) : selectedSpot ? (
            <SpotDetail
              key={selectedSpot.id}
              spot={selectedSpot}
              uses={usage.get(selectedSpot.id) ?? 0}
              otherNames={spots.filter((s) => s.id !== selectedSpot.id).map((s) => s.name)}
              onRename={(name) =>
                persist((prev) => prev.map((s) => (s.id === selectedSpot.id ? { ...s, name } : s)))
              }
              onDelete={() => {
                const id = selectedSpot.id
                void persist((prev) => prev.filter((s) => s.id !== id)).then(
                  (ok) => ok && setSelected((cur) => (cur === id ? null : cur))
                )
              }}
            />
          ) : (
            <p className="muted">
              Click a spot to rename or delete it. Drag a spot to move it. Click empty space on the
              radar to add one.
            </p>
          )}
          {hint && newSpot && <p className="muted">{hint}</p>}
          {error && <p className="error">{error}</p>}
        </div>
      </div>
      <RadarImport map={map} compact />
    </section>
  )
}
