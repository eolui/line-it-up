import { mkdtemp, readFile, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { DEFAULT_HOTKEYS, duplicateBindings, NUMPAD_HOTKEYS } from '@shared/hotkeys'
import {
  defaultLibraryPath,
  defaultSettings,
  loadSettings,
  normalizeSettings,
  saveSettings
} from './settings'

const noFolders = (): boolean => false
const defaults = defaultSettings({
  documentsDir: '/docs',
  token: 'a'.repeat(32),
  exists: noFolders
})

describe('defaultLibraryPath', () => {
  it('is Documents/Line It Up for a new install', () => {
    expect(defaultLibraryPath('/docs', noFolders)).toBe(join('/docs', 'Line It Up'))
  })

  it('stays Documents/CS2 Lineups when an older install made that folder', () => {
    const seen: string[] = []
    const exists = (p: string): boolean => {
      seen.push(p)
      return p === join('/docs', 'CS2 Lineups')
    }
    expect(defaultLibraryPath('/docs', exists)).toBe(join('/docs', 'CS2 Lineups'))
    expect(seen).toEqual([join('/docs', 'CS2 Lineups')])
  })
})

describe('defaultSettings', () => {
  it('has the spec defaults', () => {
    expect(defaults).toEqual({
      schemaVersion: 1,
      theme: 'system',
      language: 'system',
      libraryPath: join('/docs', 'Line It Up'),
      hotkeys: DEFAULT_HOTKEYS,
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
      gsi: { port: 31982, token: 'a'.repeat(32) },
      cs2Path: null,
      fallback: { map: null, side: 'T' }
    })
  })
})

describe('defaultSettings library folder', () => {
  it('keeps the folder an older install made as the default', () => {
    const exists = (p: string): boolean => p === join('/docs', 'CS2 Lineups')
    expect(defaultSettings({ documentsDir: '/docs', token: 't', exists }).libraryPath).toBe(
      join('/docs', 'CS2 Lineups')
    )
  })
})

describe('normalizeSettings', () => {
  it('keeps a known theme and language, and follows Windows otherwise', () => {
    const n = normalizeSettings({ theme: 'dark', language: 'pt-BR' }, defaults)
    expect([n.theme, n.language]).toEqual(['dark', 'pt-BR'])
    const bad = normalizeSettings({ theme: 'pink', language: 'xx' }, defaults)
    expect([bad.theme, bad.language]).toEqual(['system', 'system'])
    const back = normalizeSettings({ theme: 'system', language: 'system' }, n)
    expect([back.theme, back.language]).toEqual(['system', 'system'])
  })

  it('returns defaults for garbage', () => {
    expect(normalizeSettings('x', defaults)).toEqual(defaults)
  })

  it('canonicalizes modifier spellings in hotkeys', () => {
    const out = normalizeSettings({ hotkeys: { toggle: 'Ctrl+F9', back: 'Cmd+X' } }, defaults)
    expect(out.hotkeys.toggle).toBe('Control+F9')
    expect(out.hotkeys.back).toBe('Super+X')
  })

  it('keeps valid fields and replaces invalid ones field by field', () => {
    const raw = {
      libraryPath: 'D:\\Lineups',
      hotkeys: { toggle: 'F9', pin1: 42 },
      panel: {
        mode: 'second-monitor',
        displayId: 7,
        corner: 'middle',
        width: 5000,
        opacity: 0.5,
        aimZoom: 6,
        aimMarker: 'no'
      },
      extraScreenshotDirs: ['C:\\Shots', 3],
      gsi: { port: 80, token: 'zz' },
      cs2Path: 'D:\\CS2',
      fallback: { map: 'de_nuke', side: 'CT' }
    }
    expect(normalizeSettings(raw, defaults)).toEqual({
      schemaVersion: 1,
      theme: 'system',
      language: 'system',
      libraryPath: 'D:\\Lineups',
      hotkeys: { ...DEFAULT_HOTKEYS, toggle: 'F9' },
      panel: {
        mode: 'second-monitor',
        displayId: 7,
        corner: 'top-right',
        width: 1200,
        opacity: 0.5,
        aimZoom: 3,
        aimMarker: true
      },
      extraScreenshotDirs: ['C:\\Shots'],
      gsi: { port: 31982, token: 'a'.repeat(32) },
      cs2Path: 'D:\\CS2',
      fallback: { map: 'de_nuke', side: 'CT' }
    })
  })

  it('clamps opacity and width to their ranges', () => {
    const n = normalizeSettings({ panel: { width: 10, opacity: 0.05 } }, defaults)
    expect(n.panel.width).toBe(320)
    expect(n.panel.opacity).toBe(0.3)
  })
})

describe('path validation', () => {
  it('requires absolute paths', () => {
    const n = normalizeSettings(
      { libraryPath: 'relative/dir', cs2Path: 'rel', extraScreenshotDirs: ['C:\\Shots', 'rel'] },
      defaults
    )
    expect(n.libraryPath).toBe(defaults.libraryPath)
    expect(n.cs2Path).toBeNull()
    expect(n.extraScreenshotDirs).toEqual(['C:\\Shots'])
  })
})

describe('load and save', () => {
  it('returns defaults when the file is missing or broken, and round-trips', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cs2set-'))
    const file = join(dir, 'settings.json')
    expect(await loadSettings(file, defaults)).toEqual(defaults)
    await writeFile(file, '{broken')
    expect(await loadSettings(file, defaults)).toEqual(defaults)
    const changed = { ...defaults, libraryPath: '/elsewhere' }
    await saveSettings(file, changed)
    expect(JSON.parse(await readFile(file, 'utf8'))).toEqual(changed)
    expect(await loadSettings(file, defaults)).toEqual(changed)
  })

  it('migrates an untouched numpad hotkey set to the new defaults', () => {
    const out = normalizeSettings({ hotkeys: { ...NUMPAD_HOTKEYS } }, defaults)
    expect(out.hotkeys).toEqual(DEFAULT_HOTKEYS)
  })

  it('migrates the numpad set regardless of key case', () => {
    const shouting = { ...NUMPAD_HOTKEYS, pin1: 'NUM1', toggle: 'f6' }
    expect(normalizeSettings({ hotkeys: shouting }, defaults).hotkeys).toEqual(DEFAULT_HOTKEYS)
  })

  it('gives settings saved before the callout map an F8 binding', () => {
    const { toggleCallouts: _omit, ...older } = DEFAULT_HOTKEYS
    expect(normalizeSettings({ hotkeys: older }, defaults).hotkeys.toggleCallouts).toBe('F8')
  })

  it('still migrates an untouched numpad set that predates the callout map', () => {
    const { toggleCallouts: _omit, ...olderNumpad } = NUMPAD_HOTKEYS
    expect(normalizeSettings({ hotkeys: olderNumpad }, defaults).hotkeys).toEqual(DEFAULT_HOTKEYS)
  })

  it('does not steal a key an existing binding already uses for the new action', () => {
    const { toggleCallouts: _omit, ...older } = DEFAULT_HOTKEYS
    const out = normalizeSettings({ hotkeys: { ...older, back: 'F8' } }, defaults).hotkeys
    expect(out.back).toBe('F8')
    expect(out.toggleCallouts).toBe('F9')
    expect(duplicateBindings(out)).toEqual([])
  })

  it('skips taken fallback keys, and leaves the action unbound when none is free', () => {
    const { toggleCallouts: _omit, ...older } = DEFAULT_HOTKEYS
    const some = normalizeSettings(
      { hotkeys: { ...older, back: 'F8', nextPage: 'f9' } },
      defaults
    ).hotkeys
    expect(some.toggleCallouts).toBe('F11')
    const all = normalizeSettings(
      { hotkeys: { ...older, back: 'F8', nextPage: 'F9', nextLineup: 'F11', prevLineup: 'F12' } },
      defaults
    ).hotkeys
    expect(all.toggleCallouts).toBe('')
    expect(duplicateBindings(all)).toEqual([])
  })

  it('keeps a customized hotkey set, even a mostly-numpad one', () => {
    const custom = { ...NUMPAD_HOTKEYS, back: 'F9' }
    expect(normalizeSettings({ hotkeys: custom }, defaults).hotkeys).toEqual(custom)
  })

  it('keeps explicitly saved number-row hotkeys', () => {
    expect(normalizeSettings({ hotkeys: DEFAULT_HOTKEYS }, defaults).hotkeys).toEqual(
      DEFAULT_HOTKEYS
    )
  })

  it('accepts only 2, 3, 4 or 5 as aim zoom', () => {
    for (const z of [2, 3, 4, 5])
      expect(normalizeSettings({ panel: { aimZoom: z } }, defaults).panel.aimZoom).toBe(z)
    for (const z of [1, 6, 2.5, '3', null, undefined])
      expect(normalizeSettings({ panel: { aimZoom: z } }, defaults).panel.aimZoom).toBe(3)
  })

  it('keeps a boolean aim marker setting and defaults to showing it', () => {
    expect(normalizeSettings({ panel: { aimMarker: false } }, defaults).panel.aimMarker).toBe(false)
    expect(normalizeSettings({ panel: { aimMarker: true } }, defaults).panel.aimMarker).toBe(true)
    for (const m of ['false', 0, null, undefined])
      expect(normalizeSettings({ panel: { aimMarker: m } }, defaults).panel.aimMarker).toBe(true)
  })
})
