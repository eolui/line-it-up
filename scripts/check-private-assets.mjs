// Usage: node scripts/check-private-assets.mjs [--private]
// Run before a Windows build. resources/callouts holds CSNADES.gg callout maps that may only ship
// in builds shared privately, and electron-builder packs whatever is there. Without a flag this
// refuses a (public) build while the folder holds anything; with --private it refuses a private
// build that has no callout maps to ship.
import { readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const PUBLIC_BUILD_HAS_CALLOUTS =
  'resources/callouts holds private CSNADES.gg images; use npm run dist:win:private for a private build, or move the folder away for a public one'
export const PRIVATE_BUILD_NEEDS_CALLOUTS = 'a private build needs resources/callouts'

/** The folder's entries, null when it does not exist, or a placeholder when it is not a folder. */
function entries(dir) {
  try {
    return readdirSync(dir)
  } catch (err) {
    if (err.code === 'ENOENT') return null
    if (err.code === 'ENOTDIR') return ['(not a folder)']
    throw err
  }
}

/** Why the build must not go ahead, or null when it may. */
export function checkPrivateAssets(dir, options = {}) {
  const found = entries(dir)
  if (options.private) {
    return found?.some((f) => f.toLowerCase().endsWith('.png'))
      ? null
      : PRIVATE_BUILD_NEEDS_CALLOUTS
  }
  return found && found.length > 0 ? PUBLIC_BUILD_HAS_CALLOUTS : null
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'resources', 'callouts')
  const asPrivate = process.argv.includes('--private')
  const problem = checkPrivateAssets(dir, { private: asPrivate })
  if (problem) {
    console.error(`check-private-assets: ${problem}`)
    process.exit(1)
  }
  console.log(
    asPrivate
      ? 'check-private-assets: private build, including resources/callouts'
      : 'check-private-assets: public build, no private callout maps'
  )
}
