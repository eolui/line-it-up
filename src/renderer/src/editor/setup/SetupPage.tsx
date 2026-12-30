import { useLayoutEffect, useRef, useState } from 'react'
import { CALLOUT_MAP_IDS } from '@shared/callouts'
import { errorText, translateError } from '@shared/i18n'
import { KNOWN_MAP_IDS, mapDisplayName } from '@shared/maps'
import type { Settings } from '@shared/settings'
import type { AppStatus } from '@shared/status'
import type { LibrarySnapshot } from '@shared/types'
import { useT } from '../../shared/i18n'
import { RichText } from '../components/RichText'
import type { SaveSettings } from '../hooks'
import {
  builtInCalloutsLine,
  builtInRadarsLine,
  drawnCalloutsLine,
  radarStatus
} from './radar-status'

interface Props {
  status: AppStatus
  settings: Settings
  saveSettings: SaveSettings
  library: LibrarySnapshot
  onOpenSettings: () => void
}

/** How to export a radar image from CS2 and add it. */
function RadarSteps(): React.JSX.Element {
  return (
    <ol>
      {useT().setup.radarSteps.map((step) => (
        <li key={step}>
          <RichText text={step} href="https://valveresourceformat.github.io/" />
        </li>
      ))}
    </ol>
  )
}

export function SetupPage({
  status,
  settings,
  saveSettings,
  library,
  onOpenSettings
}: Props): React.JSX.Element {
  const t = useT()
  const [folderError, setFolderError] = useState<string | null>(null)
  const [installError, setInstallError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const latest = useRef(settings)
  useLayoutEffect(() => {
    latest.current = settings
  })

  const chooseCs2 = async (): Promise<void> => {
    setFolderError(null)
    try {
      const path = await window.api.pickFolder(t.setup.chooseCs2Dialog)
      if (path) await saveSettings({ ...latest.current, cs2Path: path })
    } catch (err) {
      setFolderError(errorText(t, err))
    }
  }

  const install = async (): Promise<void> => {
    setBusy(true)
    setInstallError(null)
    try {
      await window.api.installGsiConfig()
    } catch (err) {
      setInstallError(errorText(t, err))
    } finally {
      setBusy(false)
    }
  }

  const builtInLine = builtInRadarsLine(t, status.builtinRadarMaps)
  const calloutsLine =
    builtInCalloutsLine(t, status.builtinCalloutMaps) ?? drawnCalloutsLine(t, CALLOUT_MAP_IDS)
  const mapIds = [...new Set([...KNOWN_MAP_IDS, ...Object.keys(library.maps)])].sort((a, b) =>
    mapDisplayName(a).localeCompare(mapDisplayName(b))
  )

  return (
    <section className="page setup">
      <header className="page-head">
        <h1>{t.setup.title}</h1>
      </header>

      <section className="card">
        <h2>{t.setup.step1}</h2>
        <dl className="facts">
          <dt>Steam</dt>
          <dd>{status.steamPath ?? t.setup.notFound}</dd>
          <dt>{t.setup.cs2Folder}</dt>
          <dd>{status.cs2Path ?? t.setup.notFound}</dd>
        </dl>
        <button onClick={() => void chooseCs2()}>{t.setup.chooseCs2}</button>
        {folderError && (
          <p className="error" role="alert">
            {folderError}
          </p>
        )}
        <p className="muted">
          <RichText text={t.setup.usually} />
        </p>
      </section>

      <section className="card">
        <h2>{t.setup.step2}</h2>
        <p>{t.setup.gameDataHelp}</p>
        <dl className="facts">
          <dt>{t.setup.configFile}</dt>
          <dd>{t.setup.gsi[status.gsiConfig]}</dd>
          <dt>{t.setup.status}</dt>
          <dd>
            <span className={`dot inline ${status.game}`} /> {t.setup.game[status.game]}
          </dd>
        </dl>
        <button
          className="primary"
          disabled={!status.cs2Path || busy}
          onClick={() => void install()}
        >
          {status.gsiConfig === 'installed' ? t.setup.installAgain : t.setup.install}
        </button>
        {status.restartCs2Needed && <p className="notice">{t.setup.restart}</p>}
        {(installError ?? status.gsiError) && (
          <p className="error" role="alert">
            {installError ?? translateError(t, status.gsiError ?? '')}
          </p>
        )}
      </section>

      <section className="card">
        <h2>{t.setup.step3}</h2>
        {builtInLine ? (
          <>
            <p>{builtInLine}</p>
            <details className="own-radar">
              <summary>{t.setup.ownRadar}</summary>
              <p>{t.setup.ownRadarHelp}</p>
              <RadarSteps />
            </details>
          </>
        ) : (
          <>
            <p>{t.setup.noBuiltIn}</p>
            <RadarSteps />
          </>
        )}
        <p>{calloutsLine}</p>
        <ul className="map-status">
          {mapIds.map((id) => (
            <li key={id}>
              {mapDisplayName(id)}:{' '}
              <span className={radarStatus(library.maps[id]) === 'none' ? 'muted' : 'ok'}>
                {t.setup.radarStatus[radarStatus(library.maps[id])]}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>{t.setup.step4}</h2>
        <p>{t.setup.panelHelp}</p>
        <button onClick={onOpenSettings}>{t.setup.openSettings}</button>
      </section>

      <section className="card">
        <h2>{t.setup.step5}</h2>
        <ul>
          {t.setup.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </section>
    </section>
  )
}
