import { useMemo, useState } from 'react'
import { KNOWN_MAP_IDS, mapDisplayName } from '@shared/maps'
import type { Settings } from '@shared/settings'
import type { AppStatus } from '@shared/status'
import type { LibrarySnapshot, LineupRecord, Side, UtilityType } from '@shared/types'
import { LineupForm } from './LineupForm'
import { LineupList } from './LineupList'
import { ProblemsList } from './ProblemsList'
import { RadarImport } from './RadarImport'
import { SpotsEditor } from './SpotsEditor'

type Mode = { kind: 'list' } | { kind: 'form'; lineup: LineupRecord | null } | { kind: 'spots' }

interface Props {
  library: LibrarySnapshot
  status: AppStatus
  settings: Settings
}

export function LineupsPage({ library, status, settings }: Props): React.JSX.Element {
  const [map, setMap] = useState(
    () => status.map ?? settings.fallback.map ?? Object.keys(library.maps)[0] ?? 'de_mirage'
  )
  const [side, setSide] = useState<Side | 'all'>('all')
  const [type, setType] = useState<UtilityType | 'all'>('all')
  const [mode, setMode] = useState<Mode>({ kind: 'list' })

  const mapIds = useMemo(() => {
    const ids = new Set([...KNOWN_MAP_IDS, ...Object.keys(library.maps)])
    if (status.map) ids.add(status.map)
    return [...ids].sort((a, b) => mapDisplayName(a).localeCompare(mapDisplayName(b)))
  }, [library.maps, status.map])

  const data = library.maps[map]
  const hasRadar = data !== undefined && data.radarVersion !== null
  const fallbackSide = side === 'all' ? settings.fallback.side : side

  const changeMap = (next: string): void => {
    setMap(next)
    setMode({ kind: 'list' })
    void window.api.setFallback(next, fallbackSide)
  }

  const changeSide = (next: Side | 'all'): void => {
    setSide(next)
    if (next !== 'all') void window.api.setFallback(map, next)
  }

  if (mode.kind === 'form' && data && hasRadar) {
    return (
      <LineupForm
        map={map}
        data={data}
        lineup={mode.lineup}
        defaults={{ side: fallbackSide, type: type === 'all' ? 'smoke' : type }}
        onDone={() => setMode({ kind: 'list' })}
      />
    )
  }

  return (
    <section className="page">
      <header className="page-head">
        <h1>Lineups</h1>
        <select value={map} onChange={(e) => changeMap(e.target.value)}>
          {mapIds.map((id) => (
            <option key={id} value={id}>
              {mapDisplayName(id)}
            </option>
          ))}
        </select>
        {hasRadar && (
          <div className="tabs">
            <button
              className={mode.kind === 'list' ? 'on' : ''}
              onClick={() => setMode({ kind: 'list' })}
            >
              Lineups ({data.lineups.length})
            </button>
            <button
              className={mode.kind === 'spots' ? 'on' : ''}
              onClick={() => setMode({ kind: 'spots' })}
            >
              Landing spots ({data.spots.length})
            </button>
          </div>
        )}
      </header>
      {!hasRadar ? (
        <RadarImport map={map} />
      ) : mode.kind === 'spots' ? (
        <SpotsEditor map={map} data={data} />
      ) : (
        <LineupList
          data={data}
          side={side}
          type={type}
          onSide={changeSide}
          onType={setType}
          onAdd={() => setMode({ kind: 'form', lineup: null })}
          onEdit={(lineup) => setMode({ kind: 'form', lineup })}
        />
      )}
      <ProblemsList
        problems={library.problems.filter(
          (p) => p.path.startsWith(`${map}/`) || !p.path.includes('/')
        )}
      />
    </section>
  )
}
