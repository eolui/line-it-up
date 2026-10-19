import { useState } from 'react'
import { cleanIpcError } from '@shared/ipc-errors'
import {
  CLICK_LABELS,
  MOVEMENT_LABELS,
  SIDES,
  UTILITY_LABELS,
  UTILITY_TYPES,
  type LineupRecord,
  type MapData,
  type Side,
  type UtilityType
} from '@shared/types'
import { lineupImageUrl } from '@shared/urls'
import { needsThrowPoint } from './throw-point'

interface Props {
  data: MapData
  side: Side | 'all'
  type: UtilityType | 'all'
  onSide: (side: Side | 'all') => void
  onType: (type: UtilityType | 'all') => void
  onAdd: () => void
  onEdit: (lineup: LineupRecord) => void
}

export function LineupList(props: Props): React.JSX.Element {
  const { data, side, type } = props
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const spotNames = new Map(data.spots.map((s) => [s.id, s.name]))
  const rows = data.lineups.filter(
    (l) => (side === 'all' || l.side === side) && (type === 'all' || l.type === type)
  )

  const remove = async (id: string): Promise<void> => {
    setError(null)
    setDeleting(true)
    try {
      await window.api.deleteLineup(data.map, id)
    } catch (err) {
      setError(cleanIpcError(err))
    } finally {
      setDeleting(false)
      setConfirmId(null)
    }
  }

  return (
    <section className="card">
      <div className="toolbar">
        <div className="segmented">
          {(['all', ...SIDES] as const).map((s) => (
            <button key={s} className={side === s ? 'on' : ''} onClick={() => props.onSide(s)}>
              {s === 'all' ? 'Both sides' : s}
            </button>
          ))}
        </div>
        <div className="segmented">
          {(['all', ...UTILITY_TYPES] as const).map((t) => (
            <button key={t} className={type === t ? 'on' : ''} onClick={() => props.onType(t)}>
              {t === 'all' ? 'All types' : UTILITY_LABELS[t]}
            </button>
          ))}
        </div>
        <button className="primary" onClick={props.onAdd}>
          Add lineup
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      {rows.length === 0 ? (
        <p className="empty">
          No lineups here yet. In a practice server, press F12 where you stand and again where you
          aim, then click Add lineup.
        </p>
      ) : (
        <table className="lineups">
          <thead>
            <tr>
              <th />
              <th>Title</th>
              <th>Side</th>
              <th>Type</th>
              <th>Landing spot</th>
              <th>Throw</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id}>
                <td>
                  <img
                    className="thumb"
                    src={lineupImageUrl(l, 'aim.jpg')}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                </td>
                <td>
                  {l.title}
                  {needsThrowPoint(l, data) && <span className="tag">no throw position</span>}
                </td>
                <td>{l.side}</td>
                <td>{UTILITY_LABELS[l.type]}</td>
                <td>{spotNames.get(l.spotId) ?? l.spotId}</td>
                <td className="muted">
                  {l.jump ? 'Jump, ' : ''}
                  {MOVEMENT_LABELS[l.movement].toLowerCase()}, {CLICK_LABELS[l.click].toLowerCase()}
                </td>
                <td className="actions">
                  {confirmId === l.id ? (
                    <>
                      <span>Delete?</span>
                      <button
                        className="danger"
                        disabled={deleting}
                        onClick={() => void remove(l.id)}
                      >
                        Yes
                      </button>
                      <button autoFocus onClick={() => setConfirmId(null)}>
                        No
                      </button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => props.onEdit(l)}>Edit</button>
                      <button onClick={() => setConfirmId(l.id)}>Delete</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
