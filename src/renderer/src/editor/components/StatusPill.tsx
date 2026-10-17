import { mapDisplayName } from '@shared/maps'
import type { AppStatus } from '@shared/status'

const TEXT = {
  never: 'No game data yet',
  live: 'Receiving game data',
  stale: 'CS2 not sending data'
} as const

export function StatusPill({ status }: { status: AppStatus }): React.JSX.Element {
  return (
    <div className="status-pill">
      <span className={`dot ${status.game}`} />
      <div>
        <div>{TEXT[status.game]}</div>
        <div className="muted">
          {status.map ? mapDisplayName(status.map) : 'No map'} - {status.side}
        </div>
        {status.restartCs2Needed && <div className="warn">Restart CS2 to finish setup</div>}
        {status.gsiError && <div className="error">{status.gsiError}</div>}
      </div>
    </div>
  )
}
