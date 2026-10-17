import { useEffect, useRef, useState } from 'react'
import { StatusPill } from './components/StatusPill'
import { useLibrary, useSettings, useStatus } from './hooks'
import { LineupsPage } from './lineups/LineupsPage'
import { SettingsPage } from './settings/SettingsPage'
import { SetupPage } from './setup/SetupPage'

type Page = 'lineups' | 'setup' | 'settings'
const PAGES: readonly Page[] = ['lineups', 'setup', 'settings']
const LABELS: Record<Page, string> = { lineups: 'Lineups', setup: 'Setup', settings: 'Settings' }

function pageFromQuery(): Page | null {
  const p = new URLSearchParams(window.location.search).get('page')
  return PAGES.includes(p as Page) ? (p as Page) : null
}

export function EditorApp(): React.JSX.Element {
  const status = useStatus()
  const library = useLibrary()
  const [settings, saveSettings] = useSettings()
  const [page, setPage] = useState<Page>(() => pageFromQuery() ?? 'lineups')
  const routed = useRef(pageFromQuery() !== null)

  const setupNeeded =
    status !== null &&
    library !== null &&
    (status.gsiConfig !== 'installed' ||
      !Object.values(library.maps).some((m) => m.radarVersion !== null))

  useEffect(() => {
    if (routed.current || status === null || library === null || !status.startupComplete) return
    routed.current = true
    if (setupNeeded) setPage('setup')
  }, [status, library, setupNeeded])

  if (!status || !library || !settings) return <div className="loading">Loading...</div>

  return (
    <div className="app">
      <nav className="sidebar">
        <div className="brand">CS2 Lineups</div>
        {PAGES.map((p) => (
          <button key={p} className={page === p ? 'on' : ''} onClick={() => setPage(p)}>
            {LABELS[p]}
            {p === 'setup' && setupNeeded && <span className="attention" />}
          </button>
        ))}
        <div className="spacer" />
        <StatusPill status={status} />
      </nav>
      <main className="main">
        {page === 'lineups' && (
          <LineupsPage library={library} status={status} settings={settings} />
        )}
        {page === 'setup' && (
          <SetupPage
            status={status}
            settings={settings}
            saveSettings={saveSettings}
            library={library}
            onOpenSettings={() => setPage('settings')}
          />
        )}
        {page === 'settings' && (
          <SettingsPage status={status} settings={settings} saveSettings={saveSettings} />
        )}
      </main>
    </div>
  )
}
