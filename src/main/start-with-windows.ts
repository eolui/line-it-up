import { execFile } from 'child_process'
import { promisify } from 'util'

/** Passed by the Windows startup entry: start in the tray, without the editor window. */
export const HIDDEN_ARG = '--hidden'

const RUN_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'
/** Where Task Manager and Windows Settings record that a startup app was turned off. */
const APPROVED_KEY =
  'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run'

export type RunReg = (args: string[]) => Promise<string>

const execReg: RunReg = async (args) =>
  (await promisify(execFile)('reg', args, { windowsHide: true })).stdout

export function parseRegValue(stdout: string, name: string): string | null {
  for (const line of stdout.split(/\r?\n/)) {
    const m = /^\s+(.+?)\s+REG_[A-Z_]+\s+(.*?)\s*$/.exec(line)
    if (m && m[1] === name) return m[2]
  }
  return null
}

/**
 * The app's entry in the user's Windows startup list. The registry is the only record, so a change
 * made in Task Manager shows up in the app too.
 */
export class StartWithWindows {
  private readonly command: string

  constructor(
    exePath: string,
    private readonly name = 'Line It Up',
    private readonly reg: RunReg = execReg
  ) {
    this.command = `"${exePath}" ${HIDDEN_ARG}`
  }

  async isOn(): Promise<boolean> {
    if ((await this.read(RUN_KEY)) === null) return false
    // The first byte is odd when the user turned the app off in Task Manager.
    const approved = await this.read(APPROVED_KEY)
    return approved === null || parseInt(approved.slice(0, 2), 16) % 2 !== 1
  }

  async set(on: boolean): Promise<void> {
    if (on) await this.write()
    else if ((await this.read(RUN_KEY)) !== null) await this.remove(RUN_KEY)
    // Clears an "off" from Task Manager, which would otherwise win over the new entry.
    if ((await this.read(APPROVED_KEY)) !== null) await this.remove(APPROVED_KEY)
  }

  /** Points an existing entry at this copy of the app, in case its folder moved. */
  async repair(): Promise<void> {
    const current = await this.read(RUN_KEY)
    if (current !== null && current !== this.command) await this.write()
  }

  private async write(): Promise<void> {
    await this.reg(['add', RUN_KEY, '/v', this.name, '/t', 'REG_SZ', '/d', this.command, '/f'])
  }

  private async remove(key: string): Promise<void> {
    await this.reg(['delete', key, '/v', this.name, '/f'])
  }

  private async read(key: string): Promise<string | null> {
    try {
      return parseRegValue(await this.reg(['query', key, '/v', this.name]), this.name)
    } catch {
      return null // reg fails when the key or value does not exist
    }
  }
}
