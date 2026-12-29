import { useEffect, useState } from 'react'
import { calloutLevels } from '@shared/callouts'
import { cleanIpcError } from '@shared/ipc-errors'
import { mapDisplayName } from '@shared/maps'
import type { MapData } from '@shared/types'
import { mapCalloutsUrl } from '@shared/urls'
import { CalloutMap } from '../../shared/CalloutMap'
import { calloutPanelView } from './callout-panel'

export function CalloutMapPanel({
  map,
  data
}: {
  map: string
  data: MapData | undefined
}): React.JSX.Element {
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
      setError(cleanIpcError(err))
    } finally {
      setBusy(false)
    }
  }

  const importPath = async (path: string): Promise<void> => {
    if (!path) {
      setError('Drag an image file from your computer.')
      return
    }
    await run(() => window.api.importCallouts(map, path))
  }

  const choose = async (): Promise<void> => {
    try {
      const path = await window.api.pickImage()
      if (path) await importPath(path)
    } catch (err) {
      setError(cleanIpcError(err))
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
            {view.canRemove
              ? "This callout map can't be shown. Replace or remove it."
              : "This callout map can't be shown. Replace it with your own."}
          </p>
        ) : (
          <figure className="callout-figure">
            <img
              className="callout-preview"
              src={mapCalloutsUrl(data)}
              alt={`Callout map for ${mapDisplayName(map)}`}
              onError={() => setBroken(true)}
            />
            {view.credit && <figcaption className="muted">{view.credit}</figcaption>}
          </figure>
        ))}
      <div className={`drop-zone${has ? ' compact' : ''}${over ? ' over' : ''}`}>
        {has ? (
          <span>
            {hasImage
              ? 'Drop a new callout map image here to replace it, or'
              : 'Drop your own callout map image here to use it instead, or'}
          </span>
        ) : (
          <p>Drop a callout map image for {mapDisplayName(map)} here, or choose one.</p>
        )}
        <button type="button" disabled={busy} onClick={() => void choose()}>
          {busy ? 'Working...' : 'Choose image'}
        </button>
      </div>
      {view.canRemove && (
        <div className="button-row">
          {confirming ? (
            <>
              <span>Remove?</span>
              <button type="button" disabled={busy} onClick={() => void remove()}>
                Yes
              </button>
              <button type="button" autoFocus disabled={busy} onClick={() => setConfirming(false)}>
                No
              </button>
            </>
          ) : (
            <button type="button" disabled={busy} onClick={() => setConfirming(true)}>
              Remove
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
