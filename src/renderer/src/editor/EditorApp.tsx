import { useEffect, useRef, useState } from 'react'
import { messages, resolveLanguage } from '@shared/i18n'
import { browserLanguage, LanguageProvider, useT } from '../shared/i18n'
import { StatusPill } from './components/StatusPill'
import { useLibrary, useSettings, useStatus } from './hooks'
import { LineupsPage } from './lineups/LineupsPage'
import { SettingsPage } from './settings/SettingsPage'
import { SetupPage } from './setup/SetupPage'

type Page = 'lineups' | 'setup' | 'settings'
const PAGES: readonly Page[] = ['lineups', 'setup', 'settings']

function pageFromQuery(): Page | null {
  const p = new URLSearchParams(window.location.search).get('page')
  return PAGES.includes(p as Page) ? (p as Page) : null
}

function Loading(): React.JSX.Element {
  return <div className="loading">{useT().common.loading}</div>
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

  if (!status || !library || !settings)
    return (
      <LanguageProvider language={browserLanguage()}>
        <Loading />
      </LanguageProvider>
    )
  const language = resolveLanguage(settings.language, status.systemLanguage)
  const t = messages(language)

  return (
    <LanguageProvider language={language}>
      <div className="app">
        <nav className="sidebar">
          <div className="brand">Line It Up</div>
          {PAGES.map((p) => (
            <button key={p} className={page === p ? 'on' : ''} onClick={() => setPage(p)}>
              {t.nav[p]}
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
    </LanguageProvider>
  )
}
