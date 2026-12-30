import { useState } from 'react'
import { errorText } from '@shared/i18n'
import {
  SIDES,
  UTILITY_TYPES,
  type LineupRecord,
  type MapData,
  type Side,
  type UtilityType
} from '@shared/types'
import { lineupImageUrl } from '@shared/urls'
import { useT } from '../../shared/i18n'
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
  const t = useT()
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
      setError(errorText(t, err))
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
              {s === 'all' ? t.lineups.bothSides : s}
            </button>
          ))}
        </div>
        <div className="segmented">
          {(['all', ...UTILITY_TYPES] as const).map((u) => (
            <button key={u} className={type === u ? 'on' : ''} onClick={() => props.onType(u)}>
              {u === 'all' ? t.lineups.allTypes : t.utility[u]}
            </button>
          ))}
        </div>
        <button className="primary" onClick={props.onAdd}>
          {t.lineups.add}
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      {rows.length === 0 ? (
        <p className="empty">{t.lineups.empty}</p>
      ) : (
        <table className="lineups">
          <thead>
            <tr>
              <th />
              <th>{t.lineups.colTitle}</th>
              <th>{t.lineups.colSide}</th>
              <th>{t.lineups.colType}</th>
              <th>{t.lineups.colSpot}</th>
              <th>{t.lineups.colThrow}</th>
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
                  {needsThrowPoint(l, data) && (
                    <span className="tag">{t.lineups.noThrowPosition}</span>
                  )}
                </td>
                <td>{l.side}</td>
                <td>{t.utility[l.type]}</td>
                <td>{spotNames.get(l.spotId) ?? l.spotId}</td>
                <td className="muted">
                  {l.jump ? `${t.lineups.jump}, ` : ''}
                  {t.movement[l.movement].toLowerCase()}, {t.click[l.click].toLowerCase()}
                </td>
                <td className="actions">
                  {confirmId === l.id ? (
                    <>
                      <span>{t.lineups.confirmDelete}</span>
                      <button
                        className="danger"
                        disabled={deleting}
                        onClick={() => void remove(l.id)}
                      >
                        {t.common.yes}
                      </button>
                      <button autoFocus onClick={() => setConfirmId(null)}>
                        {t.common.no}
                      </button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => props.onEdit(l)}>{t.common.edit}</button>
                      <button onClick={() => setConfirmId(l.id)}>{t.common.delete}</button>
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
