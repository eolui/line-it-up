import type { Settings } from '@shared/settings'
import type { AppStatus } from '@shared/status'
import type { LibrarySnapshot } from '@shared/types'
import type { SaveSettings } from '../hooks'

interface Props {
  status: AppStatus
  settings: Settings
  saveSettings: SaveSettings
  library: LibrarySnapshot
}

export function SetupPage(_props: Props): React.JSX.Element {
  return (
    <section className="page">
      <h1>Setup</h1>
      <p>Coming in the next task.</p>
    </section>
  )
}
