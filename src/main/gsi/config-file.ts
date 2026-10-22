import { existsSync } from 'fs'
import { readFile } from 'fs/promises'
import { dirname, join } from 'path'
import type { GsiConfigStatus } from '@shared/status'
import { isErrno, writeFileAtomic } from '../fs-utils'

// The file name and the "CS2 Lineups" key below keep the names from before the rename to Line It
// Up: changing them would make existing installs report the config as outdated, or leave a second
// cfg in the CS2 folder.
export const GSI_CONFIG_FILENAME = 'gamestate_integration_cs2lineups.cfg'

/** The token must be hex: it is interpolated into the file without escaping. */
export function gsiConfigText(port: number, token: string): string {
  return [
    '"CS2 Lineups"',
    '{',
    `  "uri"       "http://127.0.0.1:${port}/gsi"`,
    '  "timeout"   "5.0"',
    '  "buffer"    "0.1"',
    '  "throttle"  "0.5"',
    '  "heartbeat" "10.0"',
    '  "auth"',
    '  {',
    `    "token" "${token}"`,
    '  }',
    '  "data"',
    '  {',
    '    "provider"  "1"',
    '    "map"       "1"',
    '    "player_id" "1"',
    '  }',
    '}',
    ''
  ].join('\r\n')
}

export function gsiConfigPath(cs2Path: string): string {
  return join(cs2Path, 'game', 'csgo', 'cfg', GSI_CONFIG_FILENAME)
}

const normalize = (t: string): string => t.replace(/\r\n/g, '\n').trimEnd()

export async function gsiConfigStatus(
  cs2Path: string | null,
  port: number,
  token: string
): Promise<GsiConfigStatus> {
  if (!cs2Path) return 'no-cs2'
  try {
    const text = await readFile(gsiConfigPath(cs2Path), 'utf8')
    return normalize(text) === normalize(gsiConfigText(port, token)) ? 'installed' : 'outdated'
  } catch (err) {
    if (isErrno(err, 'ENOENT')) return 'not-installed'
    // Unreadable (permissions, a directory in the way): treat as needing a reinstall.
    return 'outdated'
  }
}

export async function installGsiConfig(
  cs2Path: string,
  port: number,
  token: string
): Promise<void> {
  const file = gsiConfigPath(cs2Path)
  if (!existsSync(dirname(file))) throw new Error(`CS2 cfg folder not found: ${dirname(file)}`)
  await writeFileAtomic(file, gsiConfigText(port, token))
}
