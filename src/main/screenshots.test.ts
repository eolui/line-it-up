import { mkdir, mkdtemp, utimes, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it, vi } from 'vitest'
import { listRecentImages, statImage } from './screenshots'

describe('listRecentImages', () => {
  it('lists images from all folders, newest first, limited', async () => {
    const a = await mkdtemp(join(tmpdir(), 'shots-'))
    const b = await mkdtemp(join(tmpdir(), 'shots-'))
    const files = [
      [join(a, 'one.jpg'), 1000],
      [join(a, 'two.PNG'), 3000],
      [join(b, 'three.jpeg'), 2000],
      [join(b, 'notes.txt'), 4000]
    ] as const
    for (const [file, t] of files) {
      await writeFile(file, 'x')
      await utimes(file, t, t)
    }
    await mkdir(join(a, 'thumbnails'))
    const list = await listRecentImages([a, b, join(a, 'missing')], 2)
    expect(list.map((s) => s.path)).toEqual([join(a, 'two.PNG'), join(b, 'three.jpeg')])
    expect(list[0].mtimeMs).toBe(3_000_000)
  })

  it('skips a folder that fails unexpectedly', async () => {
    const a = await mkdtemp(join(tmpdir(), 'shots-'))
    await writeFile(join(a, 'x.jpg'), 'x')
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const list = await listRecentImages([123 as unknown as string, a])
    expect(list).toHaveLength(1)
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })

  it('ignores duplicate folders', async () => {
    const a = await mkdtemp(join(tmpdir(), 'shots-'))
    await writeFile(join(a, 'x.jpg'), 'x')
    expect(await listRecentImages([a, a])).toHaveLength(1)
  })
})

describe('statImage', () => {
  it('returns null for a file that vanished', async () => {
    const a = await mkdtemp(join(tmpdir(), 'shots-'))
    expect(await statImage(join(a, 'gone.jpg'))).toBeNull()
  })

  it('returns null for any other stat error', async () => {
    expect(await statImage('bad\0path.jpg')).toBeNull()
  })
})
