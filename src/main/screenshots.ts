import { readdir, stat } from 'fs/promises'
import { extname, join } from 'path'
import { isErrno } from './fs-utils'

export interface ScreenshotFile {
  path: string
  mtimeMs: number
}

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png'])

export async function listRecentImages(dirs: string[], limit = 20): Promise<ScreenshotFile[]> {
  const found: ScreenshotFile[] = []
  for (const dir of new Set(dirs)) {
    let entries
    try {
      entries = await readdir(dir, { withFileTypes: true })
    } catch (err) {
      if (isErrno(err, 'ENOENT') || isErrno(err, 'ENOTDIR')) continue
      throw err
    }
    for (const e of entries) {
      if (!e.isFile() || !IMAGE_EXTENSIONS.has(extname(e.name).toLowerCase())) continue
      const path = join(dir, e.name)
      found.push({ path, mtimeMs: (await stat(path)).mtimeMs })
    }
  }
  return found.sort((a, b) => b.mtimeMs - a.mtimeMs).slice(0, limit)
}
