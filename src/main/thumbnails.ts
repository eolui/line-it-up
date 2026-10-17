export interface ThumbnailCache {
  /** Returns the cached thumbnail, or builds it. `fresh` is true when it was just built. */
  get(path: string, mtimeMs: number): { url: string; fresh: boolean }
  size(): number
}

/** Bounded cache keyed by path and mtime; evicts the oldest entry first. */
export function createThumbnailCache(
  make: (path: string) => string,
  maxEntries = 60
): ThumbnailCache {
  const map = new Map<string, string>()
  return {
    get(path, mtimeMs) {
      const key = `${path}:${mtimeMs}`
      const hit = map.get(key)
      if (hit !== undefined) return { url: hit, fresh: false }
      const url = make(path)
      map.set(key, url)
      while (map.size > maxEntries) {
        const oldest = map.keys().next().value
        if (oldest === undefined) break
        map.delete(oldest)
      }
      return { url, fresh: true }
    },
    size: () => map.size
  }
}
