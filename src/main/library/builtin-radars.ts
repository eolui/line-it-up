import { join } from 'path'
import { fileMtimeOrNull } from '../fs-utils'

/** One of the app's own images for a map: a radar or a callout map. */
export interface BuiltinImage {
  file: string
  /** mtimeMs of the file, used as the URL version. */
  version: number
}

export type BuiltinImages = Readonly<Record<string, BuiltinImage>>

/**
 * The app's images of one kind that exist, as <dir>/<map>.png (resources/radars or
 * resources/callouts). A missing folder, a missing file or one that is not a file is skipped.
 */
export async function findBuiltinImages(
  dir: string,
  maps: readonly string[]
): Promise<BuiltinImages> {
  const found: Record<string, BuiltinImage> = {}
  for (const map of maps) {
    const file = join(dir, `${map}.png`)
    const version = await fileMtimeOrNull(file).catch(() => null)
    if (version !== null) found[map] = { file, version }
  }
  return found
}
