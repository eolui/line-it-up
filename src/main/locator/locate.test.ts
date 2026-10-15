import { mkdir, mkdtemp, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { findCs2Path, findSteamScreenshotDirs, parseRegQuerySteamPath } from './locate'

describe('parseRegQuerySteamPath', () => {
  it('reads SteamPath and normalizes slashes', () => {
    const out =
      '\r\nHKEY_CURRENT_USER\\Software\\Valve\\Steam\r\n    SteamPath    REG_SZ    c:/program files (x86)/steam\r\n\r\n'
    expect(parseRegQuerySteamPath(out)).toBe('c:\\program files (x86)\\steam')
  })
  it('returns null when the value is missing', () => {
    expect(
      parseRegQuerySteamPath('ERROR: The system was unable to find the specified registry key')
    ).toBeNull()
  })
})

async function fakeSteam(): Promise<{ steam: string; lib: string }> {
  const steam = await mkdtemp(join(tmpdir(), 'steam-'))
  const lib = await mkdtemp(join(tmpdir(), 'lib-'))
  await mkdir(join(steam, 'steamapps'), { recursive: true })
  const vdf = `"libraryfolders"\n{\n "0" { "path" "${steam.replace(/\\/g, '\\\\')}" "apps" { "1" "1" } }\n "1" { "path" "${lib.replace(/\\/g, '\\\\')}" "apps" { "730" "1" } }\n}\n`
  await writeFile(join(steam, 'steamapps', 'libraryfolders.vdf'), vdf)
  return { steam, lib }
}

describe('findCs2Path', () => {
  it('finds CS2 in the library that has app 730', async () => {
    const { steam, lib } = await fakeSteam()
    const cs2 = join(lib, 'steamapps', 'common', 'Counter-Strike Global Offensive')
    await mkdir(cs2, { recursive: true })
    expect(await findCs2Path(steam)).toBe(cs2)
  })

  it('returns null when the folder does not exist', async () => {
    const { steam } = await fakeSteam()
    expect(await findCs2Path(steam)).toBeNull()
  })
})

describe('findSteamScreenshotDirs', () => {
  it('lists CS2 screenshot folders for every account', async () => {
    const steam = await mkdtemp(join(tmpdir(), 'steam-'))
    const a = join(steam, 'userdata', '111', '760', 'remote', '730', 'screenshots')
    const b = join(steam, 'userdata', '222', '760', 'remote', '730', 'screenshots')
    await mkdir(a, { recursive: true })
    await mkdir(b, { recursive: true })
    await mkdir(join(steam, 'userdata', '333', '760', 'remote', '440', 'screenshots'), {
      recursive: true
    })
    expect((await findSteamScreenshotDirs(steam)).sort()).toEqual([a, b].sort())
  })

  it('returns an empty list without a userdata folder', async () => {
    const steam = await mkdtemp(join(tmpdir(), 'steam-'))
    expect(await findSteamScreenshotDirs(steam)).toEqual([])
  })
})
