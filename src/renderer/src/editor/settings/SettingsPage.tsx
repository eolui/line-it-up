import { useEffect, useRef, useState } from 'react'
import { cleanIpcError } from '@shared/ipc-errors'
import type { DisplayInfo } from '@shared/displays'
import { DEFAULT_HOTKEYS, duplicateBindings, HOTKEY_ACTIONS, HOTKEY_LABELS } from '@shared/hotkeys'
import { CORNERS, type Corner } from '@shared/panel-bounds'
import { PANEL_OPACITY_RANGE, PANEL_WIDTH_RANGE, type Settings } from '@shared/settings'
import type { AppStatus } from '@shared/status'
import type { SaveSettings } from '../hooks'
import { HotkeyInput } from './HotkeyInput'

interface Props {
  status: AppStatus
  settings: Settings
  saveSettings: SaveSettings
}

const CORNER_LABELS: Record<Corner, string> = {
  'top-left': 'Top left',
  'top-right': 'Top right',
  'bottom-left': 'Bottom left',
  'bottom-right': 'Bottom right'
}

export function SettingsPage({ status, settings, saveSettings }: Props): React.JSX.Element {
  const [displays, setDisplays] = useState<DisplayInfo[]>([])
  const [width, setWidth] = useState(settings.panel.width)
  const [opacity, setOpacity] = useState(settings.panel.opacity)
  const [error, setError] = useState<string | null>(null)

  const save = (next: Settings): void => {
    setError(null)
    saveSettings(next).catch((err) => setError(cleanIpcError(err)))
  }

  useEffect(() => {
    let live = true
    window.api.listDisplays().then(
      (list) => {
        if (live) setDisplays(list)
      },
      (err) => {
        if (live) setError(cleanIpcError(err))
      }
    )
    return () => {
      live = false
    }
  }, [])
  useEffect(() => setWidth(settings.panel.width), [settings.panel.width])
  useEffect(() => setOpacity(settings.panel.opacity), [settings.panel.opacity])

  // Latest values for the unmount flush below.
  const latest = useRef({ settings, width, opacity, saveSettings })
  latest.current = { settings, width, opacity, saveSettings }

  // Save slider changes 300 ms after the last movement.
  useEffect(() => {
    if (width === settings.panel.width && opacity === settings.panel.opacity) return
    const t = setTimeout(() => {
      save({ ...settings, panel: { ...settings.panel, width, opacity } })
    }, 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, opacity, settings, saveSettings])

  // Leaving the page with a pending slider change saves it right away.
  useEffect(
    () => () => {
      const l = latest.current
      if (l.width === l.settings.panel.width && l.opacity === l.settings.panel.opacity) return
      l.saveSettings({
        ...l.settings,
        panel: { ...l.settings.panel, width: l.width, opacity: l.opacity }
      }).catch((err) => console.error('saving panel size failed', err))
    },
    []
  )

  const panel = (patch: Partial<Settings['panel']>): void => {
    save({ ...settings, panel: { ...settings.panel, ...patch } })
  }

  const failures = new Set(status.hotkeyFailures)
  const duplicates = new Set(duplicateBindings(settings.hotkeys))

  const chooseLibrary = async (): Promise<void> => {
    setError(null)
    try {
      const path = await window.api.pickFolder('Choose the lineup library folder')
      if (path) await saveSettings({ ...settings, libraryPath: path })
    } catch (err) {
      setError(cleanIpcError(err))
    }
  }

  const addScreenshotFolder = async (): Promise<void> => {
    setError(null)
    try {
      const path = await window.api.pickFolder('Choose a screenshot folder')
      if (path && !settings.extraScreenshotDirs.includes(path)) {
        await saveSettings({
          ...settings,
          extraScreenshotDirs: [...settings.extraScreenshotDirs, path]
        })
      }
    } catch (err) {
      setError(cleanIpcError(err))
    }
  }

  return (
    <section className="page settings">
      <header className="page-head">
        <h1>Settings</h1>
      </header>
      {error && <p className="error">{error}</p>}

      <section className="card">
        <h2>Hotkeys</h2>
        <p className="muted">
          Pick keys that are not bound in CS2. Numpad keys need Num Lock on. Only the show/hide key
          is active while the panel is hidden.
        </p>
        <table className="hotkeys">
          <tbody>
            {HOTKEY_ACTIONS.map((action) => (
              <tr key={action}>
                <td>{HOTKEY_LABELS[action]}</td>
                <td>
                  <HotkeyInput
                    value={settings.hotkeys[action]}
                    problem={
                      duplicates.has(action)
                        ? 'Used twice'
                        : failures.has(action)
                          ? 'In use by another app'
                          : null
                    }
                    onChange={(accelerator) =>
                      save({ ...settings, hotkeys: { ...settings.hotkeys, [action]: accelerator } })
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button onClick={() => save({ ...settings, hotkeys: { ...DEFAULT_HOTKEYS } })}>
          Reset to defaults
        </button>
      </section>

      <section className="card">
        <h2>Panel</h2>
        <div className="field">
          <span>Mode</span>
          <label className="check">
            <input
              type="radio"
              checked={settings.panel.mode === 'overlay'}
              onChange={() => panel({ mode: 'overlay' })}
            />
            Overlay on the game screen (show and hide with the hotkey)
          </label>
          <label className="check">
            <input
              type="radio"
              checked={settings.panel.mode === 'second-monitor'}
              onChange={() => panel({ mode: 'second-monitor' })}
            />
            Second monitor (always visible)
          </label>
        </div>
        <label className="field">
          <span>Display</span>
          <select
            value={settings.panel.displayId ?? ''}
            onChange={(e) =>
              panel({ displayId: e.target.value === '' ? null : Number(e.target.value) })
            }
          >
            <option value="">Primary display</option>
            {displays.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label} ({d.width}x{d.height}, {Math.round(d.scaleFactor * 100)}%)
                {d.primary ? ', primary' : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Corner</span>
          <select
            value={settings.panel.corner}
            onChange={(e) => panel({ corner: e.target.value as Corner })}
          >
            {CORNERS.map((c) => (
              <option key={c} value={c}>
                {CORNER_LABELS[c]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Width: {width} px</span>
          <input
            type="range"
            min={PANEL_WIDTH_RANGE.min}
            max={PANEL_WIDTH_RANGE.max}
            step={10}
            value={width}
            onChange={(e) => setWidth(Number(e.target.value))}
          />
        </label>
        <label className="field">
          <span>Background opacity: {Math.round(opacity * 100)}%</span>
          <input
            type="range"
            min={PANEL_OPACITY_RANGE.min}
            max={PANEL_OPACITY_RANGE.max}
            step={0.05}
            value={opacity}
            onChange={(e) => setOpacity(Number(e.target.value))}
          />
        </label>
        <button
          onClick={() => {
            setError(null)
            window.api.previewPanel().catch((err) => setError(cleanIpcError(err)))
          }}
        >
          Show the panel for 5 seconds
        </button>
      </section>

      <section className="card">
        <h2>Lineup library</h2>
        <p>
          <code>{settings.libraryPath}</code>
        </p>
        <button onClick={() => void chooseLibrary()}>Change folder...</button>
      </section>

      <section className="card">
        <h2>Screenshot folders</h2>
        <p className="muted">The editor lists the newest images from these folders.</p>
        <ul className="folders">
          {status.screenshotDirs.map((d) => (
            <li key={d}>
              <code>{d}</code> <span className="muted">(Steam)</span>
            </li>
          ))}
          {settings.extraScreenshotDirs.map((d) => (
            <li key={d}>
              <code>{d}</code>{' '}
              <button
                onClick={() =>
                  save({
                    ...settings,
                    extraScreenshotDirs: settings.extraScreenshotDirs.filter((x) => x !== d)
                  })
                }
              >
                Remove
              </button>
            </li>
          ))}
          {status.screenshotDirs.length === 0 && settings.extraScreenshotDirs.length === 0 && (
            <li className="muted">No folders yet.</li>
          )}
        </ul>
        <button onClick={() => void addScreenshotFolder()}>Add folder...</button>
      </section>
    </section>
  )
}
