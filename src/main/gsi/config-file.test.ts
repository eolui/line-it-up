import { mkdir, mkdtemp, readFile, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { gsiConfigPath, gsiConfigStatus, gsiConfigText, installGsiConfig } from './config-file'

async function fakeCs2(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'cs2-'))
  await mkdir(join(root, 'game', 'csgo', 'cfg'), { recursive: true })
  return root
}

describe('gsiConfigText', () => {
  it('points at the local server and requests map and player data', () => {
    const text = gsiConfigText(31982, 'tok')
    expect(text).toContain('"uri"       "http://127.0.0.1:31982/gsi"')
    expect(text).toContain('"token" "tok"')
    expect(text).toContain('"heartbeat" "10.0"')
    expect(text).toContain('"player_id" "1"')
    expect(text).toContain('\r\n')
  })
})

describe('gsi config status and install', () => {
  it('reports no-cs2 without a path', async () => {
    expect(await gsiConfigStatus(null, 1, 't')).toBe('no-cs2')
  })

  it('goes from not-installed to installed to outdated', async () => {
    const cs2 = await fakeCs2()
    expect(await gsiConfigStatus(cs2, 31982, 'tok')).toBe('not-installed')
    await installGsiConfig(cs2, 31982, 'tok')
    expect(await readFile(gsiConfigPath(cs2), 'utf8')).toBe(gsiConfigText(31982, 'tok'))
    expect(await gsiConfigStatus(cs2, 31982, 'tok')).toBe('installed')
    expect(await gsiConfigStatus(cs2, 40000, 'tok')).toBe('outdated')
  })

  it('refuses to install when the cfg folder is missing', async () => {
    const root = await mkdtemp(join(tmpdir(), 'cs2-'))
    await expect(installGsiConfig(root, 1, 't')).rejects.toThrow('CS2 cfg folder not found')
  })

  it('ignores line-ending and trailing whitespace differences', async () => {
    const cs2 = await fakeCs2()
    const lf = gsiConfigText(31982, 'tok').replace(/\r\n/g, '\n').trimEnd()
    await writeFile(gsiConfigPath(cs2), lf)
    expect(await gsiConfigStatus(cs2, 31982, 'tok')).toBe('installed')
  })

  it('reports outdated instead of throwing when the file cannot be read', async () => {
    const cs2 = await fakeCs2()
    await mkdir(gsiConfigPath(cs2))
    expect(await gsiConfigStatus(cs2, 31982, 'tok')).toBe('outdated')
  })

  it('treats an edited file as outdated', async () => {
    const cs2 = await fakeCs2()
    await writeFile(gsiConfigPath(cs2), 'garbage')
    expect(await gsiConfigStatus(cs2, 31982, 'tok')).toBe('outdated')
  })
})
