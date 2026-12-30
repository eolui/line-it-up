import { mapDisplayName } from '@shared/maps'
import { translateError } from '@shared/i18n'
import type { AppStatus } from '@shared/status'
import { useT } from '../../shared/i18n'

export function StatusPill({ status }: { status: AppStatus }): React.JSX.Element {
  const t = useT()
  return (
    <div className="status-pill">
      <span className={`dot ${status.game}`} />
      <div>
        <div>{t.statusPill[status.game]}</div>
        <div className="muted">
          {status.map ? mapDisplayName(status.map) : t.common.noMap} - {status.side}
        </div>
        {status.restartCs2Needed && <div className="warn">{t.statusPill.restart}</div>}
        {status.gsiError && <div className="error">{translateError(t, status.gsiError)}</div>}
      </div>
    </div>
  )
}
