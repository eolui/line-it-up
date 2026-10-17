import { describe, expect, it, vi } from 'vitest'
import { createThumbnailCache } from './thumbnails'

describe('createThumbnailCache', () => {
  it('reuses a thumbnail for the same path and mtime', () => {
    const make = vi.fn((p: string) => `thumb:${p}`)
    const cache = createThumbnailCache(make)
    expect(cache.get('a.png', 1)).toEqual({ url: 'thumb:a.png', fresh: true })
    expect(cache.get('a.png', 1)).toEqual({ url: 'thumb:a.png', fresh: false })
    expect(make).toHaveBeenCalledTimes(1)
  })

  it('rebuilds when the mtime changes', () => {
    const make = vi.fn((p: string) => p)
    const cache = createThumbnailCache(make)
    cache.get('a.png', 1)
    cache.get('a.png', 2)
    expect(make).toHaveBeenCalledTimes(2)
  })

  it('evicts the oldest entries beyond the limit', () => {
    const make = vi.fn((p: string) => p)
    const cache = createThumbnailCache(make, 2)
    cache.get('a', 1)
    cache.get('b', 1)
    cache.get('c', 1)
    expect(cache.size()).toBe(2)
    cache.get('a', 1)
    expect(make).toHaveBeenCalledTimes(4)
  })

  it('does not cache failures', () => {
    let fail = true
    const cache = createThumbnailCache(() => {
      if (fail) throw new Error('bad')
      return 'ok'
    })
    expect(() => cache.get('a', 1)).toThrow()
    fail = false
    expect(cache.get('a', 1).url).toBe('ok')
  })
})
