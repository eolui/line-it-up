import { readdir, stat } from 'fs/promises'
import { extname, join } from 'path'
import { isErrno } from './fs-utils'

export interface ScreenshotFile {
  path: string
  mtimeMs: number
}

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png'])
const SKIPPABLE = ['ENOENT', 'ENOTDIR', 'EACCES', 'EPERM']

/** Stats one file; null when it vanished or cannot be read. */
export async function statImage(path: string): Promise<ScreenshotFile | null> {
  try {
    return { path, mtimeMs: (await stat(path)).mtimeMs }
  } catch {
    // Any per-file failure (e.g. EBUSY while Steam is still writing) just skips the file.
    return null
  }
}

export async function listRecentImages(dirs: string[], limit = 20): Promise<ScreenshotFile[]> {
  const found: ScreenshotFile[] = []
  for (const dir of new Set(dirs)) {
    let entries
    try {
      entries = await readdir(dir, { withFileTypes: true })
    } catch (err) {
      if (!SKIPPABLE.some((c) => isErrno(err, c))) console.error('[screenshots] skipping', dir, err)
      continue
    }
    const stats = await Promise.all(
      entries
        .filter((e) => e.isFile() && IMAGE_EXTENSIONS.has(extname(e.name).toLowerCase()))
        .map((e) => statImage(join(dir, e.name)))
    )
    for (const s of stats) if (s) found.push(s)
  }
  return found.sort((a, b) => b.mtimeMs - a.mtimeMs).slice(0, limit)
}
