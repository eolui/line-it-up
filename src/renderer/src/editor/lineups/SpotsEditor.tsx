import { useEffect, useMemo, useState } from 'react'
import { cleanIpcError } from '@shared/ipc-errors'
import { uniqueSlug } from '@shared/slug'
import type { MapData, Spot } from '@shared/types'
import { radarUrl } from '@shared/urls'
import { RadarCanvas, type RadarPin } from '../components/RadarCanvas'
import { RadarImport } from './RadarImport'

const NEW_PIN = '__new__'

export function SpotsEditor({ map, data }: { map: string; data: MapData }): React.JSX.Element {
  const [spots, setSpots] = useState<Spot[]>(data.spots)
  const [selected, setSelected] = useState<string | null>(null)
  const [draftName, setDraftName] = useState('')
  const [newSpot, setNewSpot] = useState<{ x: number; y: number; name: string } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => setSpots(data.spots), [data.spots])

  const usage = useMemo(() => {
    const counts = new Map<string, number>()
    for (const l of data.lineups) counts.set(l.spotId, (counts.get(l.spotId) ?? 0) + 1)
    return counts
  }, [data.lineups])

  const persist = async (next: Spot[]): Promise<boolean> => {
    const previous = spots
    setError(null)
    setSpots(next)
    try {
      await window.api.saveSpots(map, next)
      return true
    } catch (err) {
      setError(cleanIpcError(err))
      setSpots(previous)
      return false
    }
  }

  const selectedSpot = spots.find((s) => s.id === selected) ?? null
  const selectedUses = selectedSpot ? (usage.get(selectedSpot.id) ?? 0) : 0

  const pins: RadarPin[] = spots.map((s) => ({
    id: s.id,
    label: s.name,
    x: s.x,
    y: s.y,
    selected: s.id === selected
  }))
  if (newSpot) {
    pins.push({
      id: NEW_PIN,
      label: newSpot.name || 'New spot',
      x: newSpot.x,
      y: newSpot.y,
      pending: true
    })
  }

  const select = (id: string): void => {
    if (id === NEW_PIN) return
    setNewSpot(null)
    setSelected(id)
    setDraftName(spots.find((s) => s.id === id)?.name ?? '')
  }

  const rename = async (): Promise<void> => {
    const name = draftName.trim()
    if (!selectedSpot || name === '' || name === selectedSpot.name) return
    const ok = await persist(spots.map((s) => (s.id === selectedSpot.id ? { ...s, name } : s)))
    if (!ok) setDraftName(selectedSpot.name)
  }

  const addNew = async (): Promise<void> => {
    if (!newSpot || newSpot.name.trim() === '') return
    const spot: Spot = {
      id: uniqueSlug(
        newSpot.name,
        spots.map((s) => s.id)
      ),
      name: newSpot.name.trim(),
      x: newSpot.x,
      y: newSpot.y
    }
    if (await persist([...spots, spot])) {
      setNewSpot(null)
      setSelected(spot.id)
      setDraftName(spot.name)
    }
  }

  const remove = async (spot: Spot): Promise<void> => {
    if (await persist(spots.filter((s) => s.id !== spot.id))) setSelected(null)
  }

  return (
    <section className="card spots-editor">
      <div className="spots-layout">
        <RadarCanvas
          radarUrl={radarUrl(map, data.radarVersion ?? 0)}
          pins={pins}
          onPinClick={select}
          onEmptyClick={(pos) => {
            setSelected(null)
            setNewSpot({ ...pos, name: newSpot?.name ?? '' })
          }}
          onPinDrag={(id, pos) => {
            if (id === NEW_PIN) setNewSpot((n) => (n ? { ...n, ...pos } : n))
            else void persist(spots.map((s) => (s.id === id ? { ...s, ...pos } : s)))
          }}
        />
        <div className="spot-panel">
          {newSpot ? (
            <>
              <h2>New landing spot</h2>
              <label className="field">
                <span>Name</span>
                <input
                  autoFocus
                  value={newSpot.name}
                  placeholder="For example: Jungle"
                  onChange={(e) => setNewSpot({ ...newSpot, name: e.target.value })}
                  onKeyDown={(e) => e.key === 'Enter' && void addNew()}
                />
              </label>
              <div className="row">
                <button
                  className="primary"
                  disabled={newSpot.name.trim() === ''}
                  onClick={() => void addNew()}
                >
                  Add spot
                </button>
                <button onClick={() => setNewSpot(null)}>Cancel</button>
              </div>
            </>
          ) : selectedSpot ? (
            <>
              <h2>{selectedSpot.name}</h2>
              <label className="field">
                <span>Name</span>
                <input
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onBlur={() => void rename()}
                  onKeyDown={(e) => e.key === 'Enter' && void rename()}
                />
              </label>
              <p className="muted">
                Used by {selectedUses} lineup{selectedUses === 1 ? '' : 's'}.
              </p>
              <button
                className="danger"
                disabled={selectedUses > 0}
                title={selectedUses > 0 ? 'Delete or move its lineups first' : undefined}
                onClick={() => void remove(selectedSpot)}
              >
                Delete spot
              </button>
            </>
          ) : (
            <p className="muted">
              Click a spot to rename or delete it. Drag a spot to move it. Click empty space on the
              radar to add one.
            </p>
          )}
          {error && <p className="error">{error}</p>}
        </div>
      </div>
      <RadarImport map={map} compact />
    </section>
  )
}
