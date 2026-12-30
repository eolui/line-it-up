import { useEffect, useState } from 'react'
import { calloutLevels } from '@shared/callouts'
import { errorText } from '@shared/i18n'
import { mapDisplayName } from '@shared/maps'
import type { MapData } from '@shared/types'
import { mapCalloutsUrl } from '@shared/urls'
import { CalloutMap } from '../../shared/CalloutMap'
import { useT } from '../../shared/i18n'
import { calloutPanelView } from './callout-panel'

export function CalloutMapPanel({
  map,
  data
}: {
  map: string
  data: MapData | undefined
}): React.JSX.Element {
  const t = useT()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const version = data?.calloutsVersion ?? null
  const view = calloutPanelView(data, calloutLevels(map) !== null)
  const hasImage = view.kind === 'own' || view.kind === 'builtin'
  const has = view.kind !== 'none'
  const [broken, setBroken] = useState(false)
  useEffect(() => setBroken(false), [map, version, view.kind])

  const run = async (fn: () => Promise<void>): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (err) {
      setError(errorText(t, err))
    } finally {
      setBusy(false)
    }
  }

  const importPath = async (path: string): Promise<void> => {
    if (!path) {
      setError(t.common.dragFromComputer)
      return
    }
    await run(() => window.api.importCallouts(map, path))
  }

  const choose = async (): Promise<void> => {
    try {
      const path = await window.api.pickImage()
      if (path) await importPath(path)
    } catch (err) {
      setError(errorText(t, err))
    }
  }

  const remove = async (): Promise<void> => {
    setConfirming(false)
    await run(() => window.api.removeCallouts(map))
  }

  return (
    <div
      className="callout-panel"
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
        setOver(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        if (busy) return
        const file = e.dataTransfer.files[0]
        if (file) void importPath(window.api.getPathForFile(file))
      }}
    >
      {view.kind === 'drawn' && (
        <div className="callout-drawn">
          <CalloutMap map={map} />
        </div>
      )}
      {data &&
        hasImage &&
        (broken ? (
          <p className="error" role="alert">
            {view.canRemove ? t.calloutMap.brokenOwn : t.calloutMap.brokenBuiltin}
          </p>
        ) : (
          <figure className="callout-figure">
            <img
              className="callout-preview"
              src={mapCalloutsUrl(data)}
              alt={t.calloutMap.alt(mapDisplayName(map))}
              onError={() => setBroken(true)}
            />
            {view.credit && <figcaption className="muted">{t.calloutMap.credit}</figcaption>}
          </figure>
        ))}
      <div className={`drop-zone${has ? ' compact' : ''}${over ? ' over' : ''}`}>
        {has ? (
          <span>{hasImage ? t.calloutMap.dropReplace : t.calloutMap.dropOwn}</span>
        ) : (
          <p>{t.calloutMap.dropFirst(mapDisplayName(map))}</p>
        )}
        <button type="button" disabled={busy} onClick={() => void choose()}>
          {busy ? t.calloutMap.working : t.common.chooseImage}
        </button>
      </div>
      {view.canRemove && (
        <div className="button-row">
          {confirming ? (
            <>
              <span>{t.calloutMap.confirmRemove}</span>
              <button type="button" disabled={busy} onClick={() => void remove()}>
                {t.common.yes}
              </button>
              <button type="button" autoFocus disabled={busy} onClick={() => setConfirming(false)}>
                {t.common.no}
              </button>
            </>
          ) : (
            <button type="button" disabled={busy} onClick={() => setConfirming(true)}>
              {t.common.remove}
            </button>
          )}
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
