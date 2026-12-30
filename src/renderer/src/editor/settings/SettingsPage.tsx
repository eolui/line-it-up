import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { errorText, hotkeyLabel, LANGUAGE_NAMES, LANGUAGES, type Messages } from '@shared/i18n'
import { displayPositionNames, type DisplayInfo } from '@shared/displays'
import {
  acceleratorLabel,
  DEFAULT_HOTKEYS,
  duplicateBindings,
  HOTKEY_ACTIONS,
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
  type Settings,
  THEMES,
  type Theme
} from '@shared/settings'
import type { AppStatus } from '@shared/status'
import { useT } from '../../shared/i18n'
import type { SaveSettings } from '../hooks'
import { HotkeyInput } from './HotkeyInput'

interface Props {
  status: AppStatus
  settings: Settings
  saveSettings: SaveSettings
}

type CardName = 'general' | 'hotkeys' | 'panel' | 'startup' | 'library' | 'folders'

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

function variantNote(
  t: Messages,
  collisions: VariantCollision[],
  action: HotkeyAction
): string | null {
  const mine = collisions.filter((c) => c.action === action)
  if (mine.length === 0) return null
  return mine
    .map((c) => {
      const mods = c.variant.split('+').slice(0, -1).join('+')
      return t.settings.variantNote(
        acceleratorLabel(mods),
        acceleratorLabel(c.variant),
        hotkeyLabel(t, c.owner)
      )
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
  const t = useT()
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
      const message = errorText(t, err)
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
        if (live) setError('panel', errorText(t, err))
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

  const positions = displayPositionNames(t, displays)
  const failures = new Set(status.hotkeyFailures)
  const duplicates = new Set(duplicateBindings(settings.hotkeys))
  const collisions = variantCollisions(settings.hotkeys)

  const chooseLibrary = async (): Promise<void> => {
    setError('library', undefined)
    try {
      const path = await window.api.pickFolder(t.settings.chooseLibraryDialog)
      if (path) await save('library', (s) => ({ ...s, libraryPath: path }))
    } catch (err) {
      setError('library', errorText(t, err))
    }
  }

  const addScreenshotFolder = async (): Promise<void> => {
    setError('folders', undefined)
    try {
      const path = await window.api.pickFolder(t.settings.chooseScreenshotsDialog)
      if (!path) return
      const known = [...status.screenshotDirs, ...latest.current.settings.extraScreenshotDirs]
      if (known.some((d) => sameFolder(d, path))) {
        setError('folders', t.settings.alreadyListed)
        return
      }
      await save('folders', (s) => ({
        ...s,
        extraScreenshotDirs: [...s.extraScreenshotDirs, path]
      }))
    } catch (err) {
      setError('folders', errorText(t, err))
    }
  }

  return (
    <section className="page settings">
      <header className="page-head">
        <h1>{t.settings.title}</h1>
      </header>

      <section className="card">
        <h2>{t.settings.general}</h2>
        <label className="field">
          <span>{t.settings.theme}</span>
          <select
            value={settings.theme}
            onChange={(e) => {
              const theme = e.target.value as Theme
              void save('general', (s) => ({ ...s, theme }))
            }}
          >
            {THEMES.map((v) => (
              <option key={v} value={v}>
                {t.settings.themes[v]}
              </option>
            ))}
          </select>
        </label>
        <p className="muted">{t.settings.themeHelp}</p>
        <label className="field">
          <span>{t.settings.language}</span>
          <select
            value={settings.language}
            onChange={(e) => {
              const language = e.target.value as Settings['language']
              void save('general', (s) => ({ ...s, language }))
            }}
          >
            <option value="system">
              {t.settings.languageSystem(LANGUAGE_NAMES[status.systemLanguage])}
            </option>
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {LANGUAGE_NAMES[l]}
              </option>
            ))}
          </select>
        </label>
        <p className="muted">{t.settings.languageHelp}</p>
        <CardError message={errors.general} />
      </section>

      <section className="card">
        <h2>{t.settings.hotkeys}</h2>
        <p className="muted">{t.settings.hotkeysHelp}</p>
        <table className="hotkeys">
          <tbody>
            {HOTKEY_ACTIONS.map((action) => (
              <tr key={action}>
                <td>{hotkeyLabel(t, action)}</td>
                <td>
                  <HotkeyInput
                    label={hotkeyLabel(t, action)}
                    value={settings.hotkeys[action]}
                    problem={
                      duplicates.has(action)
                        ? t.settings.usedTwice
                        : failures.has(action)
                          ? t.settings.inUse
                          : null
                    }
                    note={variantNote(t, collisions, action)}
                    error={rowError?.action === action ? rowError.message : null}
                    warning={
                      [
                        riskyKey(settings.hotkeys[action])
                          ? action === 'toggle'
                            ? t.settings.blocksKeyRunning
                            : t.settings.blocksKeyVisible
                          : null,
                        FKEYS_WITH_BROWSER_VARIANTS.has(settings.hotkeys[action].toLowerCase())
                          ? action === 'toggle'
                            ? t.settings.blocksVariantsRunning
                            : t.settings.blocksVariantsVisible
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
            {t.settings.numberRow}
          </button>
          <button
            onClick={() => {
              setRowError(null)
              void save('hotkeys', (s) => ({ ...s, hotkeys: { ...NUMPAD_HOTKEYS } }))
            }}
          >
            {t.settings.numpad}
          </button>
        </div>
      </section>

      <section className="card">
        <h2>{t.settings.panel}</h2>
        <fieldset className="field">
          <legend>{t.settings.mode}</legend>
          <label className="check">
            <input
              type="radio"
              name="panel-mode"
              checked={settings.panel.mode === 'overlay'}
              onChange={() => void panel({ mode: 'overlay' })}
            />
            {t.settings.modeOverlay}
          </label>
          <label className="check">
            <input
              type="radio"
              name="panel-mode"
              checked={settings.panel.mode === 'second-monitor'}
              onChange={() => void panel({ mode: 'second-monitor' })}
            />
            {t.settings.modeSecond}
          </label>
        </fieldset>
        <label className="field">
          <span>{t.settings.display}</span>
          <select
            value={settings.panel.displayId ?? ''}
            onChange={(e) =>
              void panel({ displayId: e.target.value === '' ? null : Number(e.target.value) })
            }
          >
            <option value="">{t.settings.primaryDisplay}</option>
            {displays.map((d) => (
              <option key={d.id} value={d.id}>
                {positions.get(d.id) ? `${positions.get(d.id)}: ` : ''}
                {d.label} ({d.width}x{d.height}, {Math.round(d.scaleFactor * 100)}%)
                {d.primary ? `, ${t.settings.primary}` : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t.settings.corner}</span>
          <select
            value={settings.panel.corner}
            onChange={(e) => void panel({ corner: e.target.value as Corner })}
          >
            {CORNERS.map((c) => (
              <option key={c} value={c}>
                {t.settings.corners[c]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t.settings.width(width)}</span>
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
          <span>{t.settings.opacity(Math.round(opacity * 100))}</span>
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
          <span>{t.settings.aimZoom}</span>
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
          {t.settings.aimMarker}
        </label>
        <CardError message={errors.panel} />
        {settings.panel.mode === 'overlay' ? (
          <button
            onClick={() => {
              setError('panel', undefined)
              window.api.previewPanel().catch((err) => setError('panel', errorText(t, err)))
            }}
          >
            {t.settings.preview}
          </button>
        ) : (
          <p className="muted">{t.settings.alwaysVisible}</p>
        )}
      </section>

      {status.startWithWindows !== null && (
        <section className="card">
          <h2>{t.settings.startup}</h2>
          <label className="check">
            <input
              type="checkbox"
              checked={status.startWithWindows}
              onChange={(e) => {
                setError('startup', undefined)
                window.api
                  .setStartWithWindows(e.target.checked)
                  .catch((err) => setError('startup', errorText(t, err)))
              }}
            />
            {t.settings.startWithWindows}
          </label>
          <p className="muted">{t.settings.startupHelp}</p>
          <CardError message={errors.startup} />
        </section>
      )}

      <section className="card">
        <h2>{t.settings.library}</h2>
        <p>
          <code className="path">{settings.libraryPath}</code>
        </p>
        <CardError message={errors.library} />
        <button onClick={() => void chooseLibrary()}>{t.settings.changeFolder}</button>
      </section>

      <section className="card">
        <h2>{t.settings.screenshotFolders}</h2>
        <p className="muted">{t.settings.screenshotFoldersHelp}</p>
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
                aria-label={t.settings.removeFolder(d)}
                onClick={() =>
                  void save('folders', (s) => ({
                    ...s,
                    extraScreenshotDirs: s.extraScreenshotDirs.filter((x) => x !== d)
                  }))
                }
              >
                {t.common.remove}
              </button>
            </li>
          ))}
          {status.screenshotDirs.length === 0 && settings.extraScreenshotDirs.length === 0 && (
            <li className="muted">{t.settings.noFolders}</li>
          )}
        </ul>
        <CardError message={errors.folders} />
        <button onClick={() => void addScreenshotFolder()}>{t.settings.addFolder}</button>
      </section>
    </section>
  )
}
