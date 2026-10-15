import { mkdtemp, readdir, readFile, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { mtimeOrNull, writeFileAtomic } from './fs-utils'

describe('writeFileAtomic', () => {
  it('writes new files and replaces existing ones without leaving temp files', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'cs2l-'))
    const file = join(dir, 'a.json')
    await writeFileAtomic(file, 'one')
    await writeFileAtomic(file, 'two')
    expect(await readFile(file, 'utf8')).toBe('two')
    expect(await readdir(dir)).toEqual(['a.json'])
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
