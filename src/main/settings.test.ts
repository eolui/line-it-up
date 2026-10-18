import { mkdtemp, readFile, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { DEFAULT_HOTKEYS } from '@shared/hotkeys'
import { defaultSettings, loadSettings, normalizeSettings, saveSettings } from './settings'

const defaults = defaultSettings({ documentsDir: '/docs', token: 'a'.repeat(32) })

describe('defaultSettings', () => {
  it('has the spec defaults', () => {
    expect(defaults).toEqual({
      schemaVersion: 1,
      libraryPath: join('/docs', 'CS2 Lineups'),
      hotkeys: DEFAULT_HOTKEYS,
      panel: { mode: 'overlay', displayId: null, corner: 'top-right', width: 520, opacity: 0.9 },
      extraScreenshotDirs: [],
      gsi: { port: 31982, token: 'a'.repeat(32) },
      cs2Path: null,
      fallback: { map: null, side: 'T' }
    })
  })
})

describe('normalizeSettings', () => {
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
      panel: { mode: 'second-monitor', displayId: 7, corner: 'middle', width: 5000, opacity: 0.5 },
      extraScreenshotDirs: ['C:\\Shots', 3],
      gsi: { port: 80, token: 'zz' },
      cs2Path: 'D:\\CS2',
      fallback: { map: 'de_nuke', side: 'CT' }
    }
    expect(normalizeSettings(raw, defaults)).toEqual({
      schemaVersion: 1,
      libraryPath: 'D:\\Lineups',
      hotkeys: { ...DEFAULT_HOTKEYS, toggle: 'F9' },
      panel: {
        mode: 'second-monitor',
        displayId: 7,
        corner: 'top-right',
        width: 1200,
        opacity: 0.5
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
})
