import { useEffect, useMemo, useRef, useState } from 'react'
import { errorText } from '@shared/i18n'
import { KNOWN_MAP_IDS, mapDisplayName } from '@shared/maps'
import type { Settings } from '@shared/settings'
import type { AppStatus } from '@shared/status'
import type { LibrarySnapshot, Side, UtilityType } from '@shared/types'
import { useT } from '../../shared/i18n'
import { CalloutMapPanel } from './CalloutMapPanel'
import { LineupForm } from './LineupForm'
import { LineupList } from './LineupList'
import { ProblemsList } from './ProblemsList'
import { RadarImport } from './RadarImport'
import { SpotsEditor } from './SpotsEditor'

type Mode =
  | { kind: 'list' }
  | { kind: 'form'; lineupId: string | null }
  | { kind: 'spots' }
  | { kind: 'callouts' }

interface Props {
  library: LibrarySnapshot
  status: AppStatus
  settings: Settings
}

export function LineupsPage({ library, status, settings }: Props): React.JSX.Element {
  const t = useT()
  const [map, setMap] = useState(
    () => status.map ?? settings.fallback.map ?? Object.keys(library.maps)[0] ?? 'de_mirage'
  )
  const [side, setSide] = useState<Side | 'all'>('all')
  const [type, setType] = useState<UtilityType | 'all'>('all')
  const [mode, setMode] = useState<Mode>({ kind: 'list' })
  const [error, setError] = useState<string | null>(null)

  const reportFallback = (next: string, nextSide: Side): void => {
    window.api.setFallback(next, nextSide).then(
      () => setError(null),
      (err) => setError(errorText(t, err))
    )
  }
  const initialFallback = useRef({
    needed: settings.fallback.map === null,
    map,
    side: settings.fallback.side
  })
  useEffect(() => {
    const init = initialFallback.current
    if (!init.needed) return
    init.needed = false
    reportFallback(init.map, init.side)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The editor stays mounted while hidden, so follow the game's map when it changes. This only
  // happens in the list (a change made under an open form or spots editor applies on return);
  // a manual pick stands until the game's map changes again.
  const liveMap = status.game === 'live' ? status.map : null
  const followed = useRef(liveMap)
  useEffect(() => {
    if (liveMap === null || liveMap === followed.current || mode.kind !== 'list') return
    followed.current = liveMap
    setMap(liveMap)
    setError(null)
  }, [liveMap, mode.kind])

  const mapIds = useMemo(() => {
    const ids = new Set([...KNOWN_MAP_IDS, ...Object.keys(library.maps)])
    if (status.map) ids.add(status.map)
    return [...ids].sort((a, b) => mapDisplayName(a).localeCompare(mapDisplayName(b)))
  }, [library.maps, status.map])

  const data = library.maps[map]
  const hasRadar = data !== undefined && data.radarVersion !== null
  const fallbackSide = side === 'all' ? settings.fallback.side : side

  const editing =
    mode.kind === 'form' && mode.lineupId !== null
      ? (data?.lineups.find((l) => l.id === mode.lineupId) ?? null)
      : null
  const formInvalid =
    mode.kind === 'form' && (!hasRadar || (mode.lineupId !== null && editing === null))
  useEffect(() => {
    if (formInvalid) setMode({ kind: 'list' })
  }, [formInvalid])

  const changeMap = (next: string): void => {
    setMap(next)
    // The spots and callout tabs follow the map; a lineup form belongs to the old one.
    setMode((m) => (m.kind === 'form' ? { kind: 'list' } : m))
    setError(null)
    reportFallback(next, fallbackSide)
  }

  const changeSide = (next: Side | 'all'): void => {
    setSide(next)
    if (next !== 'all') reportFallback(map, next)
  }

  if (mode.kind === 'form' && data && hasRadar && !formInvalid) {
    return (
      <LineupForm
        map={map}
        data={data}
        lineup={editing}
        defaults={{
          side: side !== 'all' ? side : status.game === 'live' ? status.side : fallbackSide,
          type: type === 'all' ? 'smoke' : type
        }}
        screenshotDirs={status.screenshotDirs}
        aimZoom={settings.panel.aimZoom}
        aimMarker={settings.panel.aimMarker}
        onDone={() => setMode({ kind: 'list' })}
      />
    )
  }

  return (
    <section className="page">
      <header className="page-head">
        <h1>{t.lineups.title}</h1>
        <select value={map} onChange={(e) => changeMap(e.target.value)}>
          {mapIds.map((id) => (
            <option key={id} value={id}>
              {mapDisplayName(id)}
            </option>
          ))}
        </select>
        <div className="tabs">
          <button
            className={mode.kind === 'list' ? 'on' : ''}
            onClick={() => setMode({ kind: 'list' })}
          >
            {t.lineups.title}
            {data ? ` (${data.lineups.length})` : ''}
          </button>
          <button
            className={mode.kind === 'spots' ? 'on' : ''}
            onClick={() => setMode({ kind: 'spots' })}
          >
            {t.lineups.landingSpots}
            {data ? ` (${data.spots.length})` : ''}
          </button>
          <button
            className={mode.kind === 'callouts' ? 'on' : ''}
            onClick={() => setMode({ kind: 'callouts' })}
          >
            {t.calloutMap.tab}
          </button>
        </div>
      </header>
      {error && <p className="error">{error}</p>}
      {mode.kind === 'callouts' ? (
        <CalloutMapPanel key={map} map={map} data={data} />
      ) : !hasRadar ? (
        <RadarImport key={map} map={map} />
      ) : mode.kind === 'spots' ? (
        <SpotsEditor key={map} map={map} data={data} />
      ) : (
        <LineupList
          key={map}
          data={data}
          side={side}
          type={type}
          onSide={changeSide}
          onType={setType}
          onAdd={() => setMode({ kind: 'form', lineupId: null })}
          onEdit={(lineup) => setMode({ kind: 'form', lineupId: lineup.id })}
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
