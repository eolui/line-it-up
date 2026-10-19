import { randomBytes } from 'crypto'
import { rename as fsRename, rm, stat, writeFile } from 'fs/promises'

const RETRYABLE_RENAME_CODES = ['EPERM', 'EBUSY', 'EACCES']
const RENAME_ATTEMPTS = 5

type RenameFn = (from: string, to: string) => Promise<void>

/** Renames, retrying briefly when Windows has the destination locked (antivirus, indexer). */
export async function renameWithRetry(
  from: string,
  to: string,
  rename: RenameFn = fsRename,
  baseDelayMs = 20
): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await rename(from, to)
      return
    } catch (err) {
      const retryable = RETRYABLE_RENAME_CODES.some((code) => isErrno(err, code))
      if (!retryable || attempt >= RENAME_ATTEMPTS) throw err
      await new Promise((resolve) => setTimeout(resolve, baseDelayMs * 2 ** (attempt - 1)))
    }
  }
}

export async function writeFileAtomic(file: string, data: string | Buffer): Promise<void> {
  const tmp = `${file}.${randomBytes(4).toString('hex')}.tmp`
  try {
    await writeFile(tmp, data)
    await renameWithRetry(tmp, file)
  } catch (err) {
    await rm(tmp, { force: true }).catch(() => {})
    throw err
  }
}

export async function mtimeOrNull(file: string): Promise<number | null> {
  try {
    return (await stat(file)).mtimeMs
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw err
  }
}

/** mtimeMs of a regular file; null when missing; throws a "not a file" error otherwise. */
export async function fileMtimeOrNull(file: string): Promise<number | null> {
  let info
  try {
    info = await stat(file)
  } catch (err) {
    if (isErrno(err, 'ENOENT')) return null
    throw err
  }
  if (!info.isFile()) throw Object.assign(new Error('not a file'), { code: 'not a file' })
  return info.mtimeMs
}

export function isErrno(err: unknown, code: string): boolean {
  return (err as NodeJS.ErrnoException | undefined)?.code === code
}
