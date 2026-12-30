import { useState } from 'react'
import { errorText } from '@shared/i18n'
import { mapDisplayName } from '@shared/maps'
import { useT } from '../../shared/i18n'

export function RadarImport({
  map,
  compact = false
}: {
  map: string
  compact?: boolean
}): React.JSX.Element {
  const t = useT()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)

  const importPath = async (path: string): Promise<void> => {
    if (!path) {
      setError(t.common.dragFromComputer)
      return
    }
    setBusy(true)
    setError(null)
    try {
      await window.api.importRadar(map, path)
    } catch (err) {
      setError(errorText(t, err))
    } finally {
      setBusy(false)
    }
  }

  const choose = async (): Promise<void> => {
    try {
      const path = await window.api.pickImage()
      if (path) await importPath(path)
    } catch (err) {
      setError(errorText(t, err))
    }
  }

  return (
    <div
      className={`drop-zone${compact ? ' compact' : ''}${over ? ' over' : ''}`}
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
      {compact ? (
        <span>{t.radar.dropReplace}</span>
      ) : (
        <>
          <h2>{t.radar.noneTitle(mapDisplayName(map))}</h2>
          <p>{t.radar.noneHelp}</p>
        </>
      )}
      <button type="button" disabled={busy} onClick={() => void choose()}>
        {busy ? t.radar.importing : compact ? t.common.chooseImage : t.radar.choose}
      </button>
      {error && <p className="error">{error}</p>}
    </div>
  )
}
