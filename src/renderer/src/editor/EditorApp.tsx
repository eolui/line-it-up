import { useEffect, useState } from 'react'
import { mapDisplayName } from '@shared/maps'
import type { AppStatus } from '@shared/status'

const GAME_TEXT = {
  never: 'No game data yet',
  live: 'Receiving game data',
  stale: 'CS2 not sending data'
} as const

export function EditorApp(): React.JSX.Element {
  const [status, setStatus] = useState<AppStatus | null>(null)

  useEffect(() => {
    void window.api.getStatus().then(setStatus)
    return window.api.onStatus(setStatus)
  }, [])

  return (
    <main className="placeholder">
      <h1>CS2 Lineups</h1>
      {status && (
        <dl>
          <dt>Game</dt>
          <dd>{GAME_TEXT[status.game]}</dd>
          <dt>Map / side</dt>
          <dd>
            {status.map ? mapDisplayName(status.map) : 'none'} - {status.side}
          </dd>
          <dt>CS2 folder</dt>
          <dd>{status.cs2Path ?? 'not found'}</dd>
          <dt>Game data config</dt>
          <dd>{status.gsiConfig}</dd>
          {status.gsiError && (
            <>
              <dt>Game data server</dt>
              <dd>{status.gsiError}</dd>
            </>
          )}
          <dt>Hotkey problems</dt>
          <dd>{status.hotkeyFailures.length ? status.hotkeyFailures.join(', ') : 'none'}</dd>
        </dl>
      )}
      <p>The lineup editor arrives in the next build.</p>
    </main>
  )
}
