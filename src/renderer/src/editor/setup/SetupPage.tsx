import { useLayoutEffect, useRef, useState } from 'react'
import { cleanIpcError } from '@shared/ipc-errors'
import { KNOWN_MAP_IDS, mapDisplayName } from '@shared/maps'
import type { Settings } from '@shared/settings'
import type { AppStatus } from '@shared/status'
import type { LibrarySnapshot } from '@shared/types'
import type { SaveSettings } from '../hooks'
import {
  builtInCalloutsLine,
  builtInRadarsLine,
  RADAR_STATUS_TEXT,
  radarStatus
} from './radar-status'

interface Props {
  status: AppStatus
  settings: Settings
  saveSettings: SaveSettings
  library: LibrarySnapshot
  onOpenSettings: () => void
}

const GSI_TEXT: Record<AppStatus['gsiConfig'], string> = {
  'no-cs2': 'CS2 folder not found yet.',
  'not-installed': 'Not installed.',
  outdated: 'Installed, but out of date. Install it again.',
  installed: 'Installed.'
}

/** How to export a radar image from CS2 and add it. */
function RadarSteps(): React.JSX.Element {
  return (
    <ol>
      <li>
        Install Source 2 Viewer (a free community tool, not made by Valve) from{' '}
        <a href="https://valveresourceformat.github.io/" target="_blank" rel="noreferrer">
          valveresourceformat.github.io
        </a>
        .
      </li>
      <li>
        Open <code>game\csgo\pak01_dir.vpk</code> inside your CS2 folder.
      </li>
      <li>
        Find the map's radar image (usually under <code>panorama/images/overheadmaps</code>, named
        like <code>de_mirage_radar</code>) and export it as PNG.
      </li>
      <li>
        On the Lineups page, pick the map and drop the PNG on it. A map that already has a radar
        takes the new one on its Landing spots tab.
      </li>
    </ol>
  )
}

const GAME_TEXT: Record<AppStatus['game'], string> = {
  never: 'No game data received yet.',
  live: 'Receiving game data from CS2.',
  stale: 'CS2 stopped sending data.'
}

export function SetupPage({
  status,
  settings,
  saveSettings,
  library,
  onOpenSettings
}: Props): React.JSX.Element {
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
      const path = await window.api.pickFolder(
        'Choose the "Counter-Strike Global Offensive" folder'
      )
      if (path) await saveSettings({ ...latest.current, cs2Path: path })
    } catch (err) {
      setFolderError(cleanIpcError(err))
    }
  }

  const install = async (): Promise<void> => {
    setBusy(true)
    setInstallError(null)
    try {
      await window.api.installGsiConfig()
    } catch (err) {
      setInstallError(cleanIpcError(err))
    } finally {
      setBusy(false)
    }
  }

  const builtInLine = builtInRadarsLine(status.builtinRadarMaps)
  const calloutsLine = builtInCalloutsLine(status.builtinCalloutMaps)
  const mapIds = [...new Set([...KNOWN_MAP_IDS, ...Object.keys(library.maps)])].sort((a, b) =>
    mapDisplayName(a).localeCompare(mapDisplayName(b))
  )

  return (
    <section className="page setup">
      <header className="page-head">
        <h1>Setup</h1>
      </header>

      <section className="card">
        <h2>1. Steam and CS2</h2>
        <dl className="facts">
          <dt>Steam</dt>
          <dd>{status.steamPath ?? 'Not found'}</dd>
          <dt>CS2 folder</dt>
          <dd>{status.cs2Path ?? 'Not found'}</dd>
        </dl>
        <button onClick={() => void chooseCs2()}>Choose CS2 folder...</button>
        {folderError && (
          <p className="error" role="alert">
            {folderError}
          </p>
        )}
        <p className="muted">
          It is usually <code>...\steamapps\common\Counter-Strike Global Offensive</code>.
        </p>
      </section>

      <section className="card">
        <h2>2. Game data from CS2</h2>
        <p>
          CS2 can send the current map and your side to this app (Valve's Game State Integration).
          Nothing is injected into the game.
        </p>
        <dl className="facts">
          <dt>Config file</dt>
          <dd>{GSI_TEXT[status.gsiConfig]}</dd>
          <dt>Status</dt>
          <dd>
            <span className={`dot inline ${status.game}`} /> {GAME_TEXT[status.game]}
          </dd>
        </dl>
        <button
          className="primary"
          disabled={!status.cs2Path || busy}
          onClick={() => void install()}
        >
          {status.gsiConfig === 'installed' ? 'Install again' : 'Install game data config'}
        </button>
        {status.restartCs2Needed && (
          <p className="notice">Restart CS2 once so it picks up the config.</p>
        )}
        {(installError ?? status.gsiError) && (
          <p className="error" role="alert">
            {installError ?? status.gsiError}
          </p>
        )}
      </section>

      <section className="card">
        <h2>3. Radar images</h2>
        {builtInLine ? (
          <>
            <p>{builtInLine}</p>
            <details className="own-radar">
              <summary>Use your own radar image</summary>
              <p>To replace a radar, or for a map that isn't built in:</p>
              <RadarSteps />
            </details>
          </>
        ) : (
          <>
            <p>
              No built-in radar images were found, so each map needs its radar image once. Radar
              images come with CS2. One way to get them:
            </p>
            <RadarSteps />
          </>
        )}
        <p>
          {calloutsLine ??
            'You can also add a callout map image for each map on the Lineups page (Callout map tab).'}
        </p>
        <ul className="map-status">
          {mapIds.map((id) => (
            <li key={id}>
              {mapDisplayName(id)}:{' '}
              <span className={radarStatus(library.maps[id]) === 'none' ? 'muted' : 'ok'}>
                {RADAR_STATUS_TEXT[radarStatus(library.maps[id])]}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>4. Panel</h2>
        <p>
          In Settings, choose the panel mode (overlay on top of the game, or always visible on a
          second monitor), then its display, corner, size and opacity. In overlay mode, Settings can
          show the panel for 5 seconds so you can check where it appears.
        </p>
        <button onClick={onOpenSettings}>Open Settings</button>
      </section>

      <section className="card">
        <h2>5. Tips</h2>
        <ul>
          <li>
            If the panel doesn't appear over the game (common when you play stretched or at a
            non-native resolution in Fullscreen), use second-monitor mode (Settings) or set CS2 to
            Fullscreen Windowed.
          </li>
          <li>
            F12 screenshots need the Steam overlay on: Steam, Settings, In Game, Enable the Steam
            Overlay while in-game.
          </li>
          <li>Numpad hotkeys only work with Num Lock on.</li>
          <li>Choose hotkeys that are not bound in CS2 (for example numpad buy binds).</li>
          <li>
            Closing this window keeps the app running in the tray. To quit, right-click the tray
            icon and choose Quit CS2 Lineups.
          </li>
        </ul>
      </section>
    </section>
  )
}
