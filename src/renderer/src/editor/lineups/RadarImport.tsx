import { useState } from 'react'
import { cleanIpcError } from '@shared/ipc-errors'
import { mapDisplayName } from '@shared/maps'

export function RadarImport({
  map,
  compact = false
}: {
  map: string
  compact?: boolean
}): React.JSX.Element {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)

  const importPath = async (path: string): Promise<void> => {
    if (!path) {
      setError('Drag an image file from your computer.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await window.api.importRadar(map, path)
    } catch (err) {
      setError(cleanIpcError(err))
    } finally {
      setBusy(false)
    }
  }

  const choose = async (): Promise<void> => {
    try {
      const path = await window.api.pickImage()
      if (path) await importPath(path)
    } catch (err) {
      setError(cleanIpcError(err))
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
        <span>Drop a new radar image here to replace it, or</span>
      ) : (
        <>
          <h2>No radar for {mapDisplayName(map)} yet</h2>
          <p>
            Drop the radar image for this map here, or choose the file. The Setup page explains how
            to get radar images from your CS2 files.
          </p>
        </>
      )}
      <button type="button" disabled={busy} onClick={() => void choose()}>
        {busy ? 'Importing...' : compact ? 'Choose image' : 'Choose radar image'}
      </button>
      {error && <p className="error">{error}</p>}
    </div>
  )
}
