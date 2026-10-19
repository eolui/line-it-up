import { join } from 'path'
import { fileMtimeOrNull } from '../fs-utils'

export interface BuiltinRadar {
  file: string
  /** mtimeMs of the file, used as the URL version. */
  version: number
}

export type BuiltinRadars = Readonly<Record<string, BuiltinRadar>>

/** The app's radar images (<dir>/<map>.png) that exist; a missing folder or file is skipped. */
export async function findBuiltinRadars(
  dir: string,
  maps: readonly string[]
): Promise<BuiltinRadars> {
  const found: Record<string, BuiltinRadar> = {}
  for (const map of maps) {
    const file = join(dir, `${map}.png`)
    const version = await fileMtimeOrNull(file).catch(() => null)
    if (version !== null) found[map] = { file, version }
  }
  return found
}
