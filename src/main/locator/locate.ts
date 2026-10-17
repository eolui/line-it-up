import { execFile } from 'child_process'
import { existsSync } from 'fs'
import { readdir, readFile } from 'fs/promises'
import { join } from 'path'
import { promisify } from 'util'
import { isErrno } from '../fs-utils'
import { allLibraryPaths, libraryPathsWithApp, parseVdf } from './vdf'

const run = promisify(execFile)
const CS2_APP_ID = '730'
const CS2_FOLDER = 'Counter-Strike Global Offensive'
const DEFAULT_STEAM = 'C:\\Program Files (x86)\\Steam'

export function parseRegQuerySteamPath(stdout: string): string | null {
  const m = /SteamPath\s+REG_(?:EXPAND_)?SZ\s+(.+?)\s*$/m.exec(stdout)
  return m ? m[1].replace(/\//g, '\\') : null
}

export async function findSteamPath(
  platform: NodeJS.Platform = process.platform
): Promise<string | null> {
  if (platform !== 'win32') return null
  try {
    const { stdout } = await run('reg', [
      'query',
      'HKCU\\Software\\Valve\\Steam',
      '/v',
      'SteamPath'
    ])
    const path = parseRegQuerySteamPath(stdout)
    if (path && existsSync(path)) return path
  } catch {
    // fall through to the default location
  }
  return existsSync(DEFAULT_STEAM) ? DEFAULT_STEAM : null
}

export async function findCs2Path(steamPath: string): Promise<string | null> {
  const candidates: string[] = []
  try {
    const vdf = parseVdf(await readFile(join(steamPath, 'steamapps', 'libraryfolders.vdf'), 'utf8'))
    candidates.push(...libraryPathsWithApp(vdf, CS2_APP_ID), ...allLibraryPaths(vdf))
  } catch {
    // missing or unreadable libraryfolders.vdf: only try the Steam folder itself
  }
  candidates.push(steamPath)
  for (const lib of candidates) {
    const cs2 = join(lib, 'steamapps', 'common', CS2_FOLDER)
    if (existsSync(join(cs2, 'game', 'csgo'))) return cs2
  }
  return null
}

/**
 * The CS2 screenshot folder of every Steam account, whether or not it exists yet: Steam creates it
 * on the account's first CS2 screenshot, and listing skips missing folders.
 */
export async function findSteamScreenshotDirs(steamPath: string): Promise<string[]> {
  let accounts: string[]
  try {
    accounts = (await readdir(join(steamPath, 'userdata'), { withFileTypes: true }))
      .filter((e) => e.isDirectory() && /^\d+$/.test(e.name))
      .map((e) => e.name)
  } catch (err) {
    if (['ENOENT', 'ENOTDIR', 'EACCES', 'EPERM'].some((c) => isErrno(err, c))) return []
    throw err
  }
  return accounts.map((id) =>
    join(steamPath, 'userdata', id, '760', 'remote', CS2_APP_ID, 'screenshots')
  )
}
