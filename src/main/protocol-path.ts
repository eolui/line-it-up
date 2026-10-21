import * as nodePath from 'path'

/** Folders of the resources folder that lineup://builtin/ serves. */
const BUILTIN_FOLDERS = ['radars', 'callouts']

export interface LineupRoots {
  /** The library folder, served as lineup://library/<path>. */
  library: string
  /**
   * The app's resources folder; only radars/<map>.png and callouts/<map>.png are served, as
   * lineup://builtin/.
   */
  builtin?: string
}

/** Maps a lineup:// URL to an absolute file inside its root, or null if not allowed. */
export function resolveLineupUrl(
  roots: LineupRoots,
  rawUrl: string,
  pathImpl: typeof nodePath = nodePath
): string | null {
  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    return null
  }
  if (url.protocol !== 'lineup:') return null
  const root =
    url.hostname === 'library' ? roots.library : url.hostname === 'builtin' ? roots.builtin : null
  if (!root) return null
  let parts: string[]
  try {
    parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent)
  } catch {
    return null
  }
  if (parts.length === 0) return null
  // The built-in host serves the radar and callout images and nothing else from resources.
  if (
    url.hostname === 'builtin' &&
    !(parts.length === 2 && BUILTIN_FOLDERS.includes(parts[0]) && /\.png$/i.test(parts[1]))
  ) {
    return null
  }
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
