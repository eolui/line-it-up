import { mkdir, mkdtemp, readdir, readFile, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it, vi } from 'vitest'
import { fileMtimeOrNull, mtimeOrNull, renameWithRetry, writeFileAtomic } from './fs-utils'

describe('writeFileAtomic', () => {
  it('writes new files and replaces existing ones without leaving temp files', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cs2l-'))
    const file = join(dir, 'a.json')
    await writeFileAtomic(file, 'one')
    await writeFileAtomic(file, 'two')
    expect(await readFile(file, 'utf8')).toBe('two')
    expect(await readdir(dir)).toEqual(['a.json'])
  })

  it('rejects and leaves no temp file when the destination is a directory', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cs2l-'))
    await mkdir(join(dir, 'target'))
    await expect(writeFileAtomic(join(dir, 'target'), 'x')).rejects.toThrow()
    expect(await readdir(dir)).toEqual(['target'])
  })
})

describe('renameWithRetry', () => {
  it('retries on EBUSY and then succeeds', async () => {
    const busy = Object.assign(new Error('busy'), { code: 'EBUSY' })
    const rename = vi
      .fn()
      .mockRejectedValueOnce(busy)
      .mockRejectedValueOnce(busy)
      .mockResolvedValue(undefined)
    await renameWithRetry('a', 'b', rename, 0)
    expect(rename).toHaveBeenCalledTimes(3)
  })

  it('gives up after five attempts', async () => {
    const busy = Object.assign(new Error('busy'), { code: 'EPERM' })
    const rename = vi.fn().mockRejectedValue(busy)
    await expect(renameWithRetry('a', 'b', rename, 0)).rejects.toBe(busy)
    expect(rename).toHaveBeenCalledTimes(5)
  })

  it('rethrows non-retryable errors immediately', async () => {
    const missing = Object.assign(new Error('missing'), { code: 'ENOENT' })
    const rename = vi.fn().mockRejectedValue(missing)
    await expect(renameWithRetry('a', 'b', rename, 0)).rejects.toBe(missing)
    expect(rename).toHaveBeenCalledTimes(1)
  })
})

describe('mtimeOrNull', () => {
  it('returns null for missing files and a number otherwise', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cs2l-'))
    expect(await mtimeOrNull(join(dir, 'nope'))).toBeNull()
    await writeFile(join(dir, 'x'), 'x')
    expect(typeof (await mtimeOrNull(join(dir, 'x')))).toBe('number')
  })
})

describe('fileMtimeOrNull', () => {
  it('returns null when missing, a number for a file, and throws for a directory', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cs2l-'))
    expect(await fileMtimeOrNull(join(dir, 'nope'))).toBeNull()
    await writeFile(join(dir, 'x'), 'x')
    expect(typeof (await fileMtimeOrNull(join(dir, 'x')))).toBe('number')
    await expect(fileMtimeOrNull(dir)).rejects.toThrow('not a file')
  })
})
