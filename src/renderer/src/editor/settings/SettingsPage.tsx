import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cleanIpcError } from '@shared/ipc-errors'
import { displayPositionNames, type DisplayInfo } from '@shared/displays'
import {
  acceleratorLabel,
  DEFAULT_HOTKEYS,
  duplicateBindings,
  HOTKEY_ACTIONS,
  HOTKEY_LABELS,
  NUMPAD_HOTKEYS,
  type HotkeyAction,
  type VariantCollision,
  variantCollisions
} from '@shared/hotkeys'
import { CORNERS, type Corner } from '@shared/panel-bounds'
import {
  AIM_ZOOMS,
  type AimZoom,
  PANEL_OPACITY_RANGE,
  PANEL_WIDTH_RANGE,
  type Settings
} from '@shared/settings'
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

type CardName = 'hotkeys' | 'panel' | 'startup' | 'library' | 'folders'

const RISKY_NAMED = new Set([
  'Space',
  'Backspace',
  'Delete',
  'Enter',
  'Tab',
  'Up',
  'Down',
  'Left',
  'Right',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'Insert'
])

/** Keys that type or navigate in other apps, with at most Shift held. */
function riskyKey(accelerator: string): boolean {
  if (!accelerator) return false
  const parts = accelerator.split('+')
  const key = parts[parts.length - 1]
  if (parts.slice(0, -1).some((m) => m !== 'Shift')) return false
  return RISKY_NAMED.has(key) || (key.length === 1 && !/^num/.test(key))
}

const FKEYS_WITH_BROWSER_VARIANTS = new Set(['f3', 'f4', 'f5', 'f10'])

function variantNote(collisions: VariantCollision[], action: HotkeyAction): string | null {
  const mine = collisions.filter((c) => c.action === action)
  if (mine.length === 0) return null
  return mine
    .map((c) => {
      const mods = c.variant.split('+').slice(0, -1).join('+')
      return `Won't fire while holding ${acceleratorLabel(mods)}: ${acceleratorLabel(
        c.variant
      )} is bound to ${HOTKEY_LABELS[c.owner]}.`
    })
    .join(' ')
}

function sameFolder(a: string, b: string): boolean {
  const norm = (p: string): string =>
    p
      .replace(/[\\/]+/g, '/')
      .replace(/\/$/, '')
      .toLowerCase()
  return norm(a) === norm(b)
}

function CardError({ message }: { message?: string }): React.JSX.Element | null {
  return message ? (
    <p className="error" role="alert">
      {message}
    </p>
  ) : null
}

export function SettingsPage({ status, settings, saveSettings }: Props): React.JSX.Element {
  const [displays, setDisplays] = useState<DisplayInfo[]>([])
  const [width, setWidth] = useState(settings.panel.width)
  const [opacity, setOpacity] = useState(settings.panel.opacity)
  const [errors, setErrors] = useState<Partial<Record<CardName, string>>>({})
  const [rowError, setRowError] = useState<{ action: HotkeyAction; message: string } | null>(null)

  const setError = (card: CardName, message: string | undefined): void =>
    setErrors((prev) => ({ ...prev, [card]: message }))

  // Latest values, read after awaits and on unmount so nothing saves stale settings.
  const latest = useRef({ settings, width, opacity, saveSettings })
  useLayoutEffect(() => {
    latest.current = { settings, width, opacity, saveSettings }
  })
  const current = (): Settings => {
    const l = latest.current
    return { ...l.settings, panel: { ...l.settings.panel, width: l.width, opacity: l.opacity } }
  }

  /** Applies a change to the latest settings and shows a failure inside the given card. */
  const save = async (
    card: CardName,
    change: (s: Settings) => Settings,
    onError?: (message: string) => void
  ): Promise<void> => {
    setError(card, undefined)
    try {
      await latest.current.saveSettings(change(current()))
    } catch (err) {
      const message = cleanIpcError(err)
      if (onError) onError(message)
      else setError(card, message)
    }
  }

  useEffect(() => {
    let live = true
    window.api.listDisplays().then(
      (list) => {
        if (live) setDisplays(list)
      },
      (err) => {
        if (live) setError('panel', cleanIpcError(err))
      }
    )
    return () => {
      live = false
    }
  }, [])
  useEffect(() => setWidth(settings.panel.width), [settings.panel.width])
  useEffect(() => setOpacity(settings.panel.opacity), [settings.panel.opacity])

  // Save slider changes 300 ms after the last movement.
  useEffect(() => {
    if (width === settings.panel.width && opacity === settings.panel.opacity) return
    const t = setTimeout(() => void save('panel', (s) => s), 300)
    return () => clearTimeout(t)
  }, [width, opacity, settings.panel.width, settings.panel.opacity])

  // Leaving the page with a pending slider change saves it right away.
  useEffect(
    () => () => {
      const l = latest.current
      if (l.width === l.settings.panel.width && l.opacity === l.settings.panel.opacity) return
      l.saveSettings(current()).catch((err) => console.error('saving panel size failed', err))
    },
    []
  )

  const panel = (patch: Partial<Settings['panel']>): Promise<void> =>
    save('panel', (s) => ({ ...s, panel: { ...s.panel, ...patch } }))

  const positions = displayPositionNames(displays)
  const failures = new Set(status.hotkeyFailures)
  const duplicates = new Set(duplicateBindings(settings.hotkeys))
  const collisions = variantCollisions(settings.hotkeys)

  const chooseLibrary = async (): Promise<void> => {
    setError('library', undefined)
    try {
      const path = await window.api.pickFolder('Choose the lineup library folder')
      if (path) await save('library', (s) => ({ ...s, libraryPath: path }))
    } catch (err) {
      setError('library', cleanIpcError(err))
    }
  }

  const addScreenshotFolder = async (): Promise<void> => {
    setError('folders', undefined)
    try {
      const path = await window.api.pickFolder('Choose a screenshot folder')
      if (!path) return
      const known = [...status.screenshotDirs, ...latest.current.settings.extraScreenshotDirs]
      if (known.some((d) => sameFolder(d, path))) {
        setError('folders', 'That folder is already listed.')
        return
      }
      await save('folders', (s) => ({
        ...s,
        extraScreenshotDirs: [...s.extraScreenshotDirs, path]
      }))
    } catch (err) {
      setError('folders', cleanIpcError(err))
    }
  }

  return (
    <section className="page settings">
      <header className="page-head">
        <h1>Settings</h1>
      </header>

      <section className="card">
        <h2>Hotkeys</h2>
        <p className="muted">
          Pick keys that are not bound in CS2. The defaults use Alt plus the number row; the numpad
          preset needs Num Lock on. Only the show/hide key is active while the panel is hidden.
          Function keys, Alt+number-row keys and numpad keys also work while you hold Ctrl or Shift
          (crouch or walk). Num 0-9 and Num . can't work while Shift is held; that's a Windows
          limitation.
        </p>
        <table className="hotkeys">
          <tbody>
            {HOTKEY_ACTIONS.map((action) => (
              <tr key={action}>
                <td>{HOTKEY_LABELS[action]}</td>
                <td>
                  <HotkeyInput
                    label={HOTKEY_LABELS[action]}
                    value={settings.hotkeys[action]}
                    problem={
                      duplicates.has(action)
                        ? 'Used twice'
                        : failures.has(action)
                          ? 'In use by another app'
                          : null
                    }
                    note={variantNote(collisions, action)}
                    error={rowError?.action === action ? rowError.message : null}
                    warning={
                      [
                        riskyKey(settings.hotkeys[action])
                          ? `This key will stop working in other apps while ${
                              action === 'toggle' ? 'Line It Up is running' : 'the panel is visible'
                            }.`
                          : null,
                        FKEYS_WITH_BROWSER_VARIANTS.has(settings.hotkeys[action].toLowerCase())
                          ? `Its Ctrl/Shift versions (used by browsers and other apps) are also taken while ${
                              action === 'toggle' ? 'Line It Up is running' : 'the panel is visible'
                            }.`
                          : null
                      ]
                        .filter((m): m is string => m !== null)
                        .join(' ') || null
                    }
                    onChange={(accelerator) => {
                      setRowError(null)
                      void save(
                        'hotkeys',
                        (s) => ({ ...s, hotkeys: { ...s.hotkeys, [action]: accelerator } }),
                        (message) => setRowError({ action, message })
                      )
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <CardError message={errors.hotkeys} />
        <div className="button-row">
          <button
            onClick={() => {
              setRowError(null)
              void save('hotkeys', (s) => ({ ...s, hotkeys: { ...DEFAULT_HOTKEYS } }))
            }}
          >
            Use number-row keys (Alt+1-9, default)
          </button>
          <button
            onClick={() => {
              setRowError(null)
              void save('hotkeys', (s) => ({ ...s, hotkeys: { ...NUMPAD_HOTKEYS } }))
            }}
          >
            Use numpad keys
          </button>
        </div>
      </section>

      <section className="card">
        <h2>Panel</h2>
        <fieldset className="field">
          <legend>Mode</legend>
          <label className="check">
            <input
              type="radio"
              name="panel-mode"
              checked={settings.panel.mode === 'overlay'}
              onChange={() => void panel({ mode: 'overlay' })}
            />
            Overlay on the game screen (show and hide with the hotkey)
          </label>
          <label className="check">
            <input
              type="radio"
              name="panel-mode"
              checked={settings.panel.mode === 'second-monitor'}
              onChange={() => void panel({ mode: 'second-monitor' })}
            />
            Second monitor (always visible)
          </label>
        </fieldset>
        <label className="field">
          <span>Display</span>
          <select
            value={settings.panel.displayId ?? ''}
            onChange={(e) =>
              void panel({ displayId: e.target.value === '' ? null : Number(e.target.value) })
            }
          >
            <option value="">Primary display</option>
            {displays.map((d) => (
              <option key={d.id} value={d.id}>
                {positions.get(d.id) ? `${positions.get(d.id)}: ` : ''}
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
            onChange={(e) => void panel({ corner: e.target.value as Corner })}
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
            aria-valuetext={`${Math.round(opacity * 100)}%`}
            value={opacity}
            onChange={(e) => setOpacity(Number(e.target.value))}
          />
        </label>
        <label className="field">
          <span>Aim zoom</span>
          <select
            value={settings.panel.aimZoom}
            onChange={(e) => void panel({ aimZoom: Number(e.target.value) as AimZoom })}
          >
            {AIM_ZOOMS.map((z) => (
              <option key={z} value={z}>
                {z}x
              </option>
            ))}
          </select>
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={settings.panel.aimMarker}
            onChange={(e) => void panel({ aimMarker: e.target.checked })}
          />
          Show a marker on the aim point (turn off to see only your crosshair)
        </label>
        <CardError message={errors.panel} />
        {settings.panel.mode === 'overlay' ? (
          <button
            onClick={() => {
              setError('panel', undefined)
              window.api.previewPanel().catch((err) => setError('panel', cleanIpcError(err)))
            }}
          >
            Show the panel for 5 seconds
          </button>
        ) : (
          <p className="muted">The panel is always visible in second-monitor mode.</p>
        )}
      </section>

      {status.startWithWindows !== null && (
        <section className="card">
          <h2>Startup</h2>
          <label className="check">
            <input
              type="checkbox"
              checked={status.startWithWindows}
              onChange={(e) => {
                setError('startup', undefined)
                window.api
                  .setStartWithWindows(e.target.checked)
                  .catch((err) => setError('startup', cleanIpcError(err)))
              }}
            />
            Start with Windows
          </label>
          <p className="muted">
            Line It Up waits in the tray and shows the panel when you join a match. It hides the
            panel again a couple of minutes after you close CS2.
          </p>
          <CardError message={errors.startup} />
        </section>
      )}

      <section className="card">
        <h2>Lineup library</h2>
        <p>
          <code className="path">{settings.libraryPath}</code>
        </p>
        <CardError message={errors.library} />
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
                aria-label={`Remove ${d}`}
                onClick={() =>
                  void save('folders', (s) => ({
                    ...s,
                    extraScreenshotDirs: s.extraScreenshotDirs.filter((x) => x !== d)
                  }))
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
        <CardError message={errors.folders} />
        <button onClick={() => void addScreenshotFolder()}>Add folder...</button>
      </section>
    </section>
  )
}
