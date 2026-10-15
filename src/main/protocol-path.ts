import * as nodePath from 'path'

/** Maps lineup://library/<path> to an absolute file inside root, or null if not allowed. */
export function resolveLineupUrl(
  root: string,
  rawUrl: string,
  pathImpl: typeof nodePath = nodePath
): string | null {
  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    return null
  }
  if (url.protocol !== 'lineup:' || url.hostname !== 'library') return null
  let parts: string[]
  try {
    parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent)
  } catch {
    return null
  }
  if (parts.length === 0) return null
  if (
    parts.some(
      (p) => p === '.' || p === '..' || p.includes('/') || p.includes('\\') || p.includes(':')
    )
  ) {
    return null
  }
  const base = pathImpl.resolve(root)
  const full = pathImpl.resolve(base, ...parts)
  const rel = pathImpl.relative(base, full)
  return rel !== '' && !rel.startsWith('..') && !pathImpl.isAbsolute(rel) ? full : null
}
