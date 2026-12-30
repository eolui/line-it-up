import { existsSync } from 'fs'
import { readFile } from 'fs/promises'
import path, { join } from 'path'
import { isObject } from '@shared/guards'
import {
  acceleratorId,
  canonicalAccelerator,
  DEFAULT_HOTKEYS,
  HOTKEY_ACTIONS,
  NUMPAD_HOTKEYS,
  type HotkeyBindings
} from '@shared/hotkeys'
import { LANGUAGES, type Language } from '@shared/i18n'
import { isValidMapId } from '@shared/maps'
import { CORNERS, type Corner } from '@shared/panel-bounds'
import {
  AIM_ZOOMS,
  DEFAULT_GSI_PORT,
  PANEL_OPACITY_RANGE,
  PANEL_WIDTH_RANGE,
  THEMES,
  type AimZoom,
  type PanelSettings,
  type Settings,
  type Theme
} from '@shared/settings'
import { isErrno, writeFileAtomic } from './fs-utils'

/** The library folder a new install creates in Documents. */
export const LIBRARY_FOLDER = 'Line It Up'
/** The folder name before the app was renamed (v0.1.5 and older). */
export const LEGACY_LIBRARY_FOLDER = 'CS2 Lineups'

/**
 * The default library folder: Documents/Line It Up, unless an older install already made
 * Documents/CS2 Lineups, which then stays the default. Saved settings hold the path anyway; this
 * matters only when settings are missing.
 */
export function defaultLibraryPath(
  documentsDir: string,
  exists: (path: string) => boolean
): string {
  const legacy = join(documentsDir, LEGACY_LIBRARY_FOLDER)
  return exists(legacy) ? legacy : join(documentsDir, LIBRARY_FOLDER)
}

export function defaultSettings(env: {
  documentsDir: string
  token: string
  /** Whether a path exists; the file system by default. */
  exists?: (path: string) => boolean
}): Settings {
  return {
    schemaVersion: 1,
    theme: 'system',
    language: 'system',
    libraryPath: defaultLibraryPath(env.documentsDir, env.exists ?? existsSync),
    hotkeys: { ...DEFAULT_HOTKEYS },
    panel: {
      mode: 'overlay',
      displayId: null,
      corner: 'top-right',
      width: 520,
      opacity: 0.9,
      aimZoom: 3,
      aimMarker: true
    },
    extraScreenshotDirs: [],
    gsi: { port: DEFAULT_GSI_PORT, token: env.token },
    cs2Path: null,
    fallback: { map: null, side: 'T' }
  }
}

const absPath = (v: unknown, d: string | null): string | null =>
  typeof v === 'string' && (path.win32.isAbsolute(v) || path.posix.isAbsolute(v)) ? v : d
const clamp = (v: unknown, min: number, max: number, d: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : d

/** Function keys offered to a new action whose default is taken (F10 is reserved by Windows). */
const FALLBACK_HOTKEYS = ['F9', 'F11', 'F12']

function normalizeHotkeys(raw: unknown, d: HotkeyBindings): HotkeyBindings {
  const src = isObject(raw) ? raw : {}
  const out = { ...d }
  for (const action of HOTKEY_ACTIONS)
    out[action] = canonicalAccelerator(
      typeof src[action] === 'string' ? (src[action] as string) : d[action]
    )
  // Settings saved before the number-row defaults still hold the untouched numpad set: move
  // them to the new defaults. Any customized set stays as it is.
  if (HOTKEY_ACTIONS.every((a) => acceleratorId(out[a]) === acceleratorId(NUMPAD_HOTKEYS[a])))
    return { ...DEFAULT_HOTKEYS }
  // An action added after the settings were saved gets its default key, unless another action
  // already uses it: then take the first free fallback, or stay unbound ('').
  for (const action of HOTKEY_ACTIONS) {
    if (typeof src[action] === 'string') continue
    const taken = (key: string): boolean =>
      HOTKEY_ACTIONS.some((a) => a !== action && acceleratorId(out[a]) === acceleratorId(key))
    if (out[action] === '' || !taken(out[action])) continue
    out[action] = FALLBACK_HOTKEYS.find((k) => !taken(k)) ?? ''
  }
  return out
}

function normalizePanel(raw: unknown, d: PanelSettings): PanelSettings {
  const src = isObject(raw) ? raw : {}
  return {
    mode: src.mode === 'overlay' || src.mode === 'second-monitor' ? src.mode : d.mode,
    displayId:
      typeof src.displayId === 'number' && Number.isInteger(src.displayId)
        ? src.displayId
        : src.displayId === null
          ? null
          : d.displayId,
    corner: CORNERS.includes(src.corner as Corner) ? (src.corner as Corner) : d.corner,
    width: Math.round(clamp(src.width, PANEL_WIDTH_RANGE.min, PANEL_WIDTH_RANGE.max, d.width)),
    opacity: clamp(src.opacity, PANEL_OPACITY_RANGE.min, PANEL_OPACITY_RANGE.max, d.opacity),
    aimZoom: AIM_ZOOMS.includes(src.aimZoom as AimZoom) ? (src.aimZoom as AimZoom) : d.aimZoom,
    aimMarker: typeof src.aimMarker === 'boolean' ? src.aimMarker : d.aimMarker
  }
}

export function normalizeSettings(raw: unknown, d: Settings): Settings {
  const src = isObject(raw) ? raw : {}
  const gsi = isObject(src.gsi) ? src.gsi : {}
  const fallback = isObject(src.fallback) ? src.fallback : {}
  const port =
    typeof gsi.port === 'number' &&
    Number.isInteger(gsi.port) &&
    gsi.port >= 1024 &&
    gsi.port <= 65535
      ? gsi.port
      : d.gsi.port
  const token =
    typeof gsi.token === 'string' && /^[a-f0-9]{16,64}$/.test(gsi.token) ? gsi.token : d.gsi.token
  return {
    schemaVersion: 1,
    theme: THEMES.includes(src.theme as Theme) ? (src.theme as Theme) : d.theme,
    language:
      src.language === 'system' || LANGUAGES.includes(src.language as Language)
        ? (src.language as Settings['language'])
        : d.language,
    libraryPath: absPath(src.libraryPath, d.libraryPath) ?? d.libraryPath,
    hotkeys: normalizeHotkeys(src.hotkeys, d.hotkeys),
    panel: normalizePanel(src.panel, d.panel),
    extraScreenshotDirs: Array.isArray(src.extraScreenshotDirs)
      ? src.extraScreenshotDirs.filter((x): x is string => absPath(x, null) !== null)
      : d.extraScreenshotDirs,
    gsi: { port, token },
    cs2Path: absPath(src.cs2Path, null),
    fallback: {
      map:
        typeof fallback.map === 'string' && isValidMapId(fallback.map)
          ? fallback.map
          : d.fallback.map,
      side: fallback.side === 'T' || fallback.side === 'CT' ? fallback.side : d.fallback.side
    }
  }
}

export async function loadSettings(file: string, defaults: Settings): Promise<Settings> {
  let text: string
  try {
    text = await readFile(file, 'utf8')
  } catch (err) {
    if (isErrno(err, 'ENOENT')) return structuredClone(defaults)
    throw err
  }
  try {
    return normalizeSettings(JSON.parse(text), defaults)
  } catch {
    return structuredClone(defaults)
  }
}

export async function saveSettings(file: string, settings: Settings): Promise<void> {
  await writeFileAtomic(file, JSON.stringify(settings, null, 2) + '\n')
}
