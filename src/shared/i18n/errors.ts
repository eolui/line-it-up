import { cleanIpcError } from '../ipc-errors'
import type { ErrorKey, Messages } from './en'

/**
 * The main process words its errors in English (they are also logged). The editor recognises them
 * here to show them in the user's language; anything else, such as a system error, stays as is.
 */
const PATTERNS: Record<ErrorKey, RegExp> = {
  cs2NotFound: /^CS2 folder not found\. Pick it manually first\.$/,
  cannotStartWithWindows: /^Only the installed Windows app can start with Windows\.$/,
  invalidMap: /^Invalid map id: (.*)$/,
  notImage: /^Choose a PNG or JPEG image\.$/,
  radarNotSquare: /^Radar images must be square \(this one is (.+)\)\.$/,
  noCfgFolder: /^CS2 cfg folder not found: (.+)$/,
  unreadableImage: /^Not a readable image: (.+)$/,
  brokenSpots: /^spots\.json for (\S+) has a problem \((.+)\)\. Fix or remove it first\.$/,
  cannotReadLibrary: /^cannot read library folder \((.+)\)$/,
  cannotRead: /^cannot read \((.+)\)$/,
  cannotReadFile: /^cannot read (\S+) \((.+)\)$/,
  missingFile: /^missing (\S+)$/,
  invalidJson: /^invalid JSON$/,
  duplicateLineup: /^duplicate lineup id \(also in (.+)\)$/,
  lineupSpotMissing: /^landing spot "(.+)" not found$/,
  mapFolderCase: /^map folder must be lowercase: (.+)$/,
  needBothShots: /^A new lineup needs both a position and an aim screenshot$/,
  noFreeFolder: /^Could not find a free folder name for the new lineup$/,
  lineupNotFound: /^Lineup not found: (.+)$/,
  lineupMissingFile: /^Lineup (\S+) is missing (.+)$/,
  noSuchSpot: /^Landing spot "(.+)" does not exist on (.+)$/,
  cannotCheckUse: /^Cannot check which lineups use "(.+)" \((.+)\)\. Try again\.$/,
  spotInUse: /^Cannot delete "(.+)": (\d+) lineups? still uses? it$/,
  spotNotFound: /^Spot not found: (.+)$/,
  notObject: /^not a JSON object$/,
  badVersion: /^unsupported schemaVersion$/,
  spotNumber: /^spot (\d+): (.+)$/,
  notAnObject: /^not an object$/,
  mustBeText: /^(\w+) must be a non-empty string$/,
  mustBeOneOf: /^(\w+) must be one of (.+)$/,
  mustBeBoolean: /^(\w+) must be true or false$/,
  mustBeString: /^(\w+) must be a string$/,
  badFrom: /^from must be an object with x and y between 0 and 1$/,
  spotsNotList: /^spots must be a list$/,
  mustBeFraction: /^(\w+) must be a number from 0 to 1$/,
  duplicateSpot: /^duplicate spot id "(.+)"$/
}
/** Errors whose second detail is another error. */
const NESTED: readonly ErrorKey[] = ['brokenSpots', 'spotNumber']

export function matchError(message: string): { key: ErrorKey; args: string[] } | null {
  for (const key of Object.keys(PATTERNS) as ErrorKey[]) {
    const m = PATTERNS[key].exec(message)
    if (m) return { key, args: m.slice(1) }
  }
  return null
}

export function translateError(t: Messages, message: string): string {
  const found = matchError(message)
  if (!found) return message
  const args = found.args.map((a, i) =>
    i === 1 && NESTED.includes(found.key) ? translateError(t, a) : a
  )
  const text = t.errors[found.key]
  if (typeof text === 'function') return text(args[0], Number(args[1]))
  return text.replace(/\{(\d)\}/g, (_, i: string) => args[Number(i)] ?? '')
}

/** A failed call to the main process, in the user's language. */
export const errorText = (t: Messages, err: unknown): string =>
  translateError(t, cleanIpcError(err))
