import type { Settings } from '@shared/settings'
import type { AppStatus } from '@shared/status'
import type { SaveSettings } from '../hooks'

interface Props {
  status: AppStatus
  settings: Settings
  saveSettings: SaveSettings
}

export function SettingsPage(_props: Props): React.JSX.Element {
  return (
    <section className="page">
      <h1>Settings</h1>
      <p>Coming in the next task.</p>
    </section>
  )
}
