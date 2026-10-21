import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  checkPrivateAssets,
  PRIVATE_BUILD_NEEDS_CALLOUTS,
  PUBLIC_BUILD_HAS_CALLOUTS
} from './check-private-assets.mjs'

let root
let dir

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'cs2assets-'))
  dir = join(root, 'callouts')
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('checkPrivateAssets, public build', () => {
  it('goes ahead without the folder, or with an empty one', async () => {
    expect(checkPrivateAssets(dir)).toBeNull()
    await mkdir(dir)
    expect(checkPrivateAssets(dir)).toBeNull()
  })

  it('refuses when the folder holds any file', async () => {
    await mkdir(dir)
    await writeFile(join(dir, 'NOTICE.md'), 'x')
    expect(checkPrivateAssets(dir)).toBe(PUBLIC_BUILD_HAS_CALLOUTS)
    await writeFile(join(dir, 'de_mirage.png'), 'x')
    expect(checkPrivateAssets(dir)).toBe(PUBLIC_BUILD_HAS_CALLOUTS)
  })

  it('refuses when something that is not a folder sits in its place', async () => {
    await writeFile(dir, 'x')
    expect(checkPrivateAssets(dir)).toBe(PUBLIC_BUILD_HAS_CALLOUTS)
  })
})

describe('checkPrivateAssets, private build', () => {
  const asPrivate = { private: true }

  it('refuses without the folder or without a PNG in it', async () => {
    expect(checkPrivateAssets(dir, asPrivate)).toBe(PRIVATE_BUILD_NEEDS_CALLOUTS)
    await mkdir(dir)
    expect(checkPrivateAssets(dir, asPrivate)).toBe(PRIVATE_BUILD_NEEDS_CALLOUTS)
    await writeFile(join(dir, 'NOTICE.md'), 'x')
    expect(checkPrivateAssets(dir, asPrivate)).toBe(PRIVATE_BUILD_NEEDS_CALLOUTS)
  })

  it('goes ahead with at least one PNG', async () => {
    await mkdir(dir)
    await writeFile(join(dir, 'de_mirage.png'), 'x')
    expect(checkPrivateAssets(dir, asPrivate)).toBeNull()
  })
})

describe('messages', () => {
  it('say what to do', () => {
    expect(PUBLIC_BUILD_HAS_CALLOUTS).toBe(
      'resources/callouts holds private CSNADES.gg images; use npm run dist:win:private for a private build, or move the folder away for a public one'
    )
    expect(PRIVATE_BUILD_NEEDS_CALLOUTS).toBe('a private build needs resources/callouts')
  })
})
