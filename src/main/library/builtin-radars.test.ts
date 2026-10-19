import { mkdir, mkdtemp, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { findBuiltinRadars } from './builtin-radars'

let dir: string

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'cs2radars-'))
})

afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe('findBuiltinRadars', () => {
  it('finds the radars that exist, with their mtime as the version', async () => {
    await writeFile(join(dir, 'de_mirage.png'), 'png')
    await writeFile(join(dir, 'de_nuke.png'), 'png')
    const found = await findBuiltinRadars(dir, ['de_mirage', 'de_nuke', 'de_cache'])
    expect(Object.keys(found).sort()).toEqual(['de_mirage', 'de_nuke'])
    expect(found.de_mirage).toEqual({
      file: join(dir, 'de_mirage.png'),
      version: expect.any(Number)
    })
    expect(found.de_mirage.version).toBeGreaterThan(0)
  })

  it('returns nothing for a missing or empty folder', async () => {
    expect(await findBuiltinRadars(join(dir, 'nope'), ['de_mirage'])).toEqual({})
    expect(await findBuiltinRadars(dir, ['de_mirage'])).toEqual({})
  })

  it('skips an entry that is not a file', async () => {
    await mkdir(join(dir, 'de_cache.png'))
    expect(await findBuiltinRadars(dir, ['de_cache'])).toEqual({})
  })
})
