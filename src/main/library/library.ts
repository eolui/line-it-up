import { randomBytes, randomUUID } from 'crypto'
import { mkdir, readdir, readFile, rm, rmdir, stat } from 'fs/promises'
import { join, resolve } from 'path'
import type { SpotChoice } from '@shared/ipc'
import { isValidMapId, KNOWN_MAP_IDS } from '@shared/maps'
import { slugify, uniqueSlug } from '@shared/slug'
import type { Lineup, LibrarySnapshot, LineupRecord, MapData, Problem, Spot } from '@shared/types'
import {
  fileMtimeOrNull,
  isErrno,
  mtimeOrNull,
  renameWithRetry,
  writeFileAtomic
} from '../fs-utils'
import type { BuiltinImage, BuiltinImages } from './builtin-radars'
import { parseLineup, parseSpotList, parseSpots } from './validate'

export type LineupInput = Omit<Lineup, 'schemaVersion' | 'id'>

export interface LineupImages {
  position?: Buffer
  aim?: Buffer
}

/** For writes that can add a landing spot to a map that uses its built-in radar. */
export interface PinOptions {
  /**
   * The map's built-in radar image. When the write adds a spot and the map has no radar.png, it is
   * copied there first, so the spots stay on the image they were placed on.
   */
  builtinRadar?: string
}

const LINEUP_FILE = 'lineup.json'
const SPOTS_FILE = 'spots.json'
const RADAR_FILE = 'radar.png'
const CALLOUTS_FILE = 'callouts.png'
const IMAGE_FILES = ['position.jpg', 'aim.jpg'] as const
const CREATE_ATTEMPTS = 5

function assertMap(map: string): void {
  if (!isValidMapId(map)) throw new Error(`Invalid map id: ${map}`)
}

function errCode(err: unknown): string {
  const code = (err as NodeJS.ErrnoException | undefined)?.code
  return typeof code === 'string' && code ? code : 'UNKNOWN'
}

// ---- Write lock: one promise chain per library root ----

const locks = new Map<string, Promise<unknown>>()

function withLock<T>(root: string, fn: () => Promise<T>): Promise<T> {
  const key = resolve(root)
  const prev = locks.get(key) ?? Promise.resolve()
  const run = prev.then(fn, fn)
  const tail = run.catch(() => {})
  locks.set(key, tail)
  void tail.then(() => {
    if (locks.get(key) === tail) locks.delete(key)
  })
  return run
}

// ---- Reading ----

type DirResult = { entries: import('fs').Dirent[]; error: string | null }

/** Lists a directory sorted by name. A missing directory is empty, other failures are reported. */
async function listDir(dir: string): Promise<DirResult> {
  try {
    const entries = await readdir(dir, { withFileTypes: true })
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    return { entries, error: null }
  } catch (err) {
    if (isErrno(err, 'ENOENT')) return { entries: [], error: null }
    return { entries: [], error: errCode(err) }
  }
}

type JsonResult =
  { ok: true; data: unknown } | { ok: false; error: string; missing: boolean; code?: string }

async function readJson(file: string): Promise<JsonResult> {
  let text: string
  try {
    text = await readFile(file, 'utf8')
  } catch (err) {
    if (isErrno(err, 'ENOENT')) return { ok: false, error: 'missing', missing: true }
    return { ok: false, error: `cannot read (${errCode(err)})`, missing: false, code: errCode(err) }
  }
  try {
    return { ok: true, data: JSON.parse(text) }
  } catch {
    return { ok: false, error: 'invalid JSON', missing: false }
  }
}

async function readSpots(root: string, map: string, problems: Problem[]): Promise<Spot[]> {
  const res = await readJson(join(root, map, SPOTS_FILE))
  if (!res.ok) {
    if (!res.missing) problems.push({ path: `${map}/${SPOTS_FILE}`, message: res.error })
    return []
  }
  const parsed = parseSpots(res.data)
  if (!parsed.ok) {
    problems.push({ path: `${map}/${SPOTS_FILE}`, message: parsed.error })
    return []
  }
  return parsed.value
}

/** For write paths: a missing file is empty, but a broken file must never be overwritten. */
async function readSpotsStrict(root: string, map: string): Promise<Spot[]> {
  const fail = (reason: string): Error =>
    new Error(`spots.json for ${map} has a problem (${reason}). Fix or remove it first.`)
  const res = await readJson(join(root, map, SPOTS_FILE))
  if (!res.ok) {
    if (res.missing) return []
    throw fail(res.error)
  }
  const parsed = parseSpots(res.data)
  if (!parsed.ok) throw fail(parsed.error)
  return parsed.value
}

/** The one folder to keep when several share an id: the one named after the id, else the first. */
function preferredFolder(id: string, folders: string[]): string {
  const suffix = `-${id.slice(0, 4)}`
  return folders.find((f) => f.endsWith(suffix)) ?? folders[0]
}

function looksLikeMap(id: string): boolean {
  return KNOWN_MAP_IDS.includes(id) || /^(de|cs|ar)_/.test(id)
}

function isLineupDir(entry: import('fs').Dirent): boolean {
  return entry.isDirectory() && !entry.name.startsWith('.')
}

interface ParsedFolder {
  folder: string
  lineup?: Lineup
  problem?: Problem
}

/** Reads and parses lineup.json of every lineup folder, in name order. */
async function parseFolders(
  root: string,
  map: string,
  problems: Problem[]
): Promise<ParsedFolder[]> {
  const listing = await listDir(join(root, map, 'lineups'))
  if (listing.error) {
    problems.push({ path: `${map}/lineups`, message: `cannot read (${listing.error})` })
    return []
  }
  const out: ParsedFolder[] = []
  for (const entry of listing.entries.filter(isLineupDir)) {
    const folder = entry.name
    const file = `${map}/lineups/${folder}/${LINEUP_FILE}`
    const res = await readJson(join(root, map, 'lineups', folder, LINEUP_FILE))
    if (!res.ok) {
      out.push({
        folder,
        problem: { path: file, message: res.missing ? 'missing lineup.json' : res.error }
      })
      continue
    }
    const parsed = parseLineup(res.data)
    if (!parsed.ok) out.push({ folder, problem: { path: file, message: parsed.error } })
    else out.push({ folder, lineup: parsed.value })
  }
  return out
}

/** Maps each lineup id to the folder that wins when several folders share the id. */
function chooseFolders(parsed: ParsedFolder[]): Map<string, string> {
  const byId = new Map<string, string[]>()
  for (const p of parsed) {
    if (!p.lineup) continue
    byId.set(p.lineup.id, [...(byId.get(p.lineup.id) ?? []), p.folder])
  }
  const chosen = new Map<string, string>()
  for (const [id, folders] of byId) chosen.set(id, preferredFolder(id, folders))
  return chosen
}

/** Reads every lineup folder of a map. Invalid ones become problems. */
async function readLineups(
  root: string,
  map: string,
  spots: Spot[],
  problems: Problem[]
): Promise<LineupRecord[]> {
  const spotIds = new Set(spots.map((s) => s.id))
  const parsed = await parseFolders(root, map, problems)
  const chosen = chooseFolders(parsed)
  const lineups: LineupRecord[] = []
  for (const p of parsed) {
    const rel = `${map}/lineups/${p.folder}`
    if (!p.lineup) {
      problems.push(p.problem!)
      continue
    }
    const keep = chosen.get(p.lineup.id)!
    if (keep !== p.folder) {
      problems.push({ path: rel, message: `duplicate lineup id (also in ${keep})` })
      continue
    }
    const dir = join(root, map, 'lineups', p.folder)
    let imagesVersion = 0
    let failure: string | null = null
    for (const file of IMAGE_FILES) {
      try {
        const mtime = await mtimeOrNull(join(dir, file))
        if (mtime === null) {
          failure = `missing ${file}`
          break
        }
        imagesVersion = Math.max(imagesVersion, mtime)
      } catch (err) {
        failure = `cannot read ${file} (${errCode(err)})`
        break
      }
    }
    if (failure) {
      problems.push({ path: rel, message: failure })
      continue
    }
    if (!spotIds.has(p.lineup.spotId)) {
      problems.push({ path: rel, message: `landing spot "${p.lineup.spotId}" not found` })
      continue
    }
    lineups.push({ ...p.lineup, map, folder: p.folder, imagesVersion })
  }
  return lineups.sort((a, b) => a.title.localeCompare(b.title))
}

const builtinFor = (images: BuiltinImages, map: string): BuiltinImage | undefined =>
  Object.hasOwn(images, map) ? images[map] : undefined

/**
 * The version a map shows for one image: its own file's, or the built-in one's when the own file
 * is missing. An own file that could not be read gets no fallback.
 */
function withFallback(
  own: number | null,
  failed: boolean,
  builtin: BuiltinImage | undefined
): { version: number | null; builtIn: boolean } {
  if (own === null && !failed && builtin) return { version: builtin.version, builtIn: true }
  return { version: own, builtIn: false }
}

/**
 * Reads the library. A known map without its own radar.png or callouts.png uses the built-in
 * image, and a map with a built-in image is listed even when the library has no folder for it yet.
 */
export async function loadLibrary(
  root: string,
  radars: BuiltinImages = {},
  callouts: BuiltinImages = {}
): Promise<LibrarySnapshot> {
  const maps: Record<string, MapData> = {}
  const problems: Problem[] = []
  const listing = await listDir(root)
  if (listing.error) {
    return {
      maps,
      problems: [{ path: '.', message: `cannot read library folder (${listing.error})` }]
    }
  }
  for (const entry of listing.entries) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue
    if (!isValidMapId(entry.name)) {
      const lower = entry.name.toLowerCase()
      if (lower !== entry.name && isValidMapId(lower) && looksLikeMap(lower)) {
        problems.push({ path: entry.name, message: `map folder must be lowercase: ${entry.name}` })
      }
      continue
    }
    const map = entry.name
    const spots = await readSpots(root, map, problems)
    let ownRadar: number | null = null
    let radarFailed = false
    try {
      ownRadar = await mtimeOrNull(join(root, map, RADAR_FILE))
    } catch (err) {
      radarFailed = true
      problems.push({ path: `${map}/${RADAR_FILE}`, message: `cannot read (${errCode(err)})` })
    }
    let ownCallouts: number | null = null
    let calloutsFailed = false
    try {
      ownCallouts = await fileMtimeOrNull(join(root, map, CALLOUTS_FILE))
    } catch (err) {
      calloutsFailed = true
      problems.push({ path: `${map}/${CALLOUTS_FILE}`, message: `cannot read (${errCode(err)})` })
    }
    const radar = withFallback(ownRadar, radarFailed, builtinFor(radars, map))
    const callout = withFallback(ownCallouts, calloutsFailed, builtinFor(callouts, map))
    maps[map] = {
      map,
      radarVersion: radar.version,
      radarBuiltIn: radar.builtIn,
      calloutsVersion: callout.version,
      calloutsBuiltIn: callout.builtIn,
      spots,
      lineups: await readLineups(root, map, spots, problems)
    }
  }
  for (const map of new Set([...Object.keys(radars), ...Object.keys(callouts)])) {
    if (Object.hasOwn(maps, map) || !isValidMapId(map)) continue
    const radar = withFallback(null, false, builtinFor(radars, map))
    const callout = withFallback(null, false, builtinFor(callouts, map))
    maps[map] = {
      map,
      radarVersion: radar.version,
      radarBuiltIn: radar.builtIn,
      calloutsVersion: callout.version,
      calloutsBuiltIn: callout.builtIn,
      spots: [],
      lineups: []
    }
  }
  return { maps, problems }
}

async function findLineupFolder(root: string, map: string, id: string): Promise<string | null> {
  const matches = (await parseFolders(root, map, []))
    .filter((p) => p.lineup?.id === id)
    .map((p) => p.folder)
  return matches.length > 0 ? preferredFolder(id, matches) : null
}

// ---- Writing (unlocked helpers; exported wrappers take the lock) ----

async function exists(path: string): Promise<boolean> {
  try {
    await stat(path)
    return true
  } catch (err) {
    if (isErrno(err, 'ENOENT')) return false
    throw err
  }
}

/** Newest image mtime; tolerant of stat errors so it can never fail an already-written save. */
async function imagesVersionOf(dir: string): Promise<number> {
  let version = 0
  for (const file of IMAGE_FILES) {
    const mtime = await mtimeOrNull(join(dir, file)).catch(() => null)
    version = Math.max(version, mtime ?? 0)
  }
  return version
}

const quietRm = (path: string, maxRetries = 0): Promise<void> =>
  rm(path, { recursive: true, force: true, maxRetries }).catch(() => {})

async function createLineup(
  root: string,
  map: string,
  lineupFields: Omit<Lineup, 'id'>,
  images: LineupImages,
  makeId: () => string
): Promise<LineupRecord> {
  if (!images.position || !images.aim) {
    throw new Error('A new lineup needs both a position and an aim screenshot')
  }
  const lineupsDir = join(root, map, 'lineups')
  for (let attempt = 0; attempt < CREATE_ATTEMPTS; attempt++) {
    const parsed = parseLineup({ ...lineupFields, id: makeId() })
    if (!parsed.ok) throw new Error(parsed.error)
    const lineup = parsed.value
    const folder = `${slugify(lineup.title)}-${lineup.id.slice(0, 4)}`
    const finalDir = join(lineupsDir, folder)
    const staging = join(lineupsDir, `.new-${randomBytes(6).toString('hex')}`)
    let imagesVersion = 0
    try {
      await mkdir(staging, { recursive: true })
      await writeFileAtomic(join(staging, 'position.jpg'), images.position)
      await writeFileAtomic(join(staging, 'aim.jpg'), images.aim)
      await writeFileAtomic(join(staging, LINEUP_FILE), JSON.stringify(lineup, null, 2) + '\n')
      if (await exists(finalDir)) {
        await quietRm(staging)
        continue
      }
      // Rename keeps mtimes, so read the version before it: nothing can fail after the rename.
      imagesVersion = await imagesVersionOf(staging)
      await renameWithRetry(staging, finalDir)
    } catch (err) {
      await quietRm(staging)
      throw err
    }
    return { ...lineup, map, folder, imagesVersion }
  }
  throw new Error('Could not find a free folder name for the new lineup')
}

async function updateLineup(
  root: string,
  map: string,
  lineup: Lineup,
  images: LineupImages
): Promise<LineupRecord> {
  const folder = await findLineupFolder(root, map, lineup.id)
  if (!folder) throw new Error(`Lineup not found: ${lineup.id}`)
  const dir = join(root, map, 'lineups', folder)
  // Check first, so a lineup is never rewritten to point at a lineup that has no images.
  for (const file of IMAGE_FILES) {
    const supplied = file === 'position.jpg' ? images.position : images.aim
    if (!supplied && (await mtimeOrNull(join(dir, file))) === null) {
      throw new Error(`Lineup ${lineup.id} is missing ${file}`)
    }
  }
  // Updates are atomic per file, not per lineup: images and lineup.json are replaced one by one.
  if (images.position) await writeFileAtomic(join(dir, 'position.jpg'), images.position)
  if (images.aim) await writeFileAtomic(join(dir, 'aim.jpg'), images.aim)
  await writeFileAtomic(join(dir, LINEUP_FILE), JSON.stringify(lineup, null, 2) + '\n')
  return { ...lineup, map, folder, imagesVersion: await imagesVersionOf(dir) }
}

async function saveLineupUnlocked(
  root: string,
  map: string,
  input: LineupInput,
  images: LineupImages,
  id: string | undefined,
  makeId: () => string
): Promise<LineupRecord> {
  assertMap(map)
  const fields = { ...input, schemaVersion: 1 as const }
  // Validate without consuming makeId: new lineups take their real id inside createLineup.
  const parsed = parseLineup({ ...fields, id: id ?? 'placeholder' })
  if (!parsed.ok) throw new Error(parsed.error)

  const spots = await readSpotsStrict(root, map)
  if (!spots.some((s) => s.id === parsed.value.spotId)) {
    throw new Error(`Landing spot "${parsed.value.spotId}" does not exist on ${map}`)
  }

  if (id) return updateLineup(root, map, parsed.value, images)
  const { id: _ignored, ...rest } = parsed.value
  void _ignored
  return createLineup(root, map, rest, images, makeId)
}

async function countSpotUsage(root: string, map: string): Promise<Map<string, number>> {
  const counts = new Map<string, number>()
  const listing = await listDir(join(root, map, 'lineups'))
  if (listing.error) throw Object.assign(new Error('list'), { code: listing.error })
  for (const entry of listing.entries.filter(isLineupDir)) {
    const res = await readJson(join(root, map, 'lineups', entry.name, LINEUP_FILE))
    if (!res.ok) {
      // Invalid JSON stays uncounted, but a file we could not read might hold a reference.
      if (res.code) throw Object.assign(new Error('read'), { code: res.code })
      continue
    }
    const parsed = parseLineup(res.data)
    if (parsed.ok) counts.set(parsed.value.spotId, (counts.get(parsed.value.spotId) ?? 0) + 1)
  }
  return counts
}

async function saveSpotsUnlocked(root: string, map: string, spots: Spot[]): Promise<void> {
  assertMap(map)
  const parsed = parseSpotList(spots)
  if (!parsed.ok) throw new Error(parsed.error)

  const current = await readSpotsStrict(root, map)
  const keep = new Set(parsed.value.map((s) => s.id))
  const removed = current.filter((s) => !keep.has(s.id))
  if (removed.length > 0) {
    let usage: Map<string, number>
    try {
      usage = await countSpotUsage(root, map)
    } catch (err) {
      throw new Error(
        `Cannot check which lineups use "${removed[0].name}" (${errCode(err)}). Try again.`
      )
    }
    for (const spot of removed) {
      const n = usage.get(spot.id) ?? 0
      if (n > 0) {
        throw new Error(
          `Cannot delete "${spot.name}": ${n} lineup${n === 1 ? '' : 's'} still use${n === 1 ? 's' : ''} it`
        )
      }
    }
  }

  await mkdir(join(root, map), { recursive: true })
  await writeFileAtomic(
    join(root, map, SPOTS_FILE),
    JSON.stringify({ schemaVersion: 1, spots: parsed.value }, null, 2) + '\n'
  )
}

async function addSpotUnlocked(
  root: string,
  map: string,
  spot: { name: string; x: number; y: number }
): Promise<Spot> {
  assertMap(map)
  const current = await readSpotsStrict(root, map)
  const created: Spot = {
    id: uniqueSlug(
      spot.name,
      current.map((s) => s.id)
    ),
    name: spot.name.trim(),
    x: spot.x,
    y: spot.y
  }
  await saveSpotsUnlocked(root, map, [...current, created])
  return created
}

// ---- Exported mutating API (all serialized per library root) ----

export function saveLineup(
  root: string,
  map: string,
  input: LineupInput,
  images: LineupImages,
  id?: string,
  makeId: () => string = randomUUID
): Promise<LineupRecord> {
  return withLock(root, () => saveLineupUnlocked(root, map, input, images, id, makeId))
}

export function deleteLineup(root: string, map: string, id: string): Promise<void> {
  return withLock(root, async () => {
    assertMap(map)
    const folder = await findLineupFolder(root, map, id)
    if (!folder) throw new Error(`Lineup not found: ${id}`)
    const lineupsDir = join(root, map, 'lineups')
    const trash = join(lineupsDir, `.del-${randomBytes(6).toString('hex')}`)
    await renameWithRetry(join(lineupsDir, folder), trash)
    // The lineup is already gone; leftovers in a dot-folder are ignored by loading.
    await quietRm(trash, 5)
  })
}

/**
 * Copies the built-in radar to <map>/radar.png when that is missing. Returns how to take the copy
 * back (null when nothing was copied), so a failed write removes only a radar it pinned itself,
 * and the map folder if the copy created it and it is still empty. A failed copy writes nothing.
 */
async function pinUnlocked(
  root: string,
  map: string,
  source: string
): Promise<(() => Promise<void>) | null> {
  const dir = join(root, map)
  const target = join(dir, RADAR_FILE)
  if ((await mtimeOrNull(target)) !== null) return null
  const png = await readFile(source)
  const hadDir = await exists(dir)
  await mkdir(dir, { recursive: true })
  await writeFileAtomic(target, png)
  return async () => {
    await rm(target, { force: true }).catch(() => {})
    // rmdir only removes an empty folder; anything else in it stays.
    if (!hadDir) await rmdir(dir).catch(() => {})
  }
}

/** Runs a write that adds a spot, pinning the built-in radar first and taking it back on failure. */
async function withPin<T>(
  root: string,
  map: string,
  options: PinOptions,
  write: () => Promise<T>
): Promise<T> {
  const undo = options.builtinRadar ? await pinUnlocked(root, map, options.builtinRadar) : null
  try {
    return await write()
  } catch (err) {
    await undo?.()
    throw err
  }
}

/** Replaces the map's spot list; a non-empty list pins the built-in radar first (see PinOptions). */
export function saveSpots(
  root: string,
  map: string,
  spots: Spot[],
  options: PinOptions = {}
): Promise<void> {
  return withLock(root, async () => {
    assertMap(map)
    // Check the list before pinning, so a rejected list writes nothing.
    const parsed = parseSpotList(spots)
    if (!parsed.ok) throw new Error(parsed.error)
    if (parsed.value.length === 0) return saveSpotsUnlocked(root, map, parsed.value)
    return withPin(root, map, options, () => saveSpotsUnlocked(root, map, parsed.value))
  })
}

/** Adds one spot to the map's list, pinning the built-in radar first (see PinOptions). */
export function addSpot(
  root: string,
  map: string,
  spot: { name: string; x: number; y: number },
  options: PinOptions = {}
): Promise<Spot> {
  return withLock(root, async () => {
    assertMap(map)
    return withPin(root, map, options, () => addSpotUnlocked(root, map, spot))
  })
}

export function removeSpot(root: string, map: string, spotId: string): Promise<void> {
  return withLock(root, async () => {
    assertMap(map)
    const current = await readSpotsStrict(root, map)
    if (!current.some((s) => s.id === spotId)) throw new Error(`Spot not found: ${spotId}`)
    await saveSpotsUnlocked(
      root,
      map,
      current.filter((s) => s.id !== spotId)
    )
  })
}

export function saveRadar(root: string, map: string, png: Buffer): Promise<void> {
  return withLock(root, async () => {
    assertMap(map)
    await mkdir(join(root, map), { recursive: true })
    await writeFileAtomic(join(root, map, RADAR_FILE), png)
  })
}

export function saveCallouts(root: string, map: string, png: Buffer): Promise<void> {
  return withLock(root, async () => {
    assertMap(map)
    await mkdir(join(root, map), { recursive: true })
    await writeFileAtomic(join(root, map, CALLOUTS_FILE), png)
  })
}

export function removeCallouts(root: string, map: string): Promise<void> {
  return withLock(root, async () => {
    assertMap(map)
    await rm(join(root, map, CALLOUTS_FILE), { force: true })
  })
}

/**
 * Adds a new spot (if asked) and saves the lineup as one step. A new spot pins the built-in radar
 * first (see PinOptions). A failed save undoes the spot and a radar this call pinned.
 */
export function saveLineupWithSpot(
  root: string,
  map: string,
  fields: Omit<LineupInput, 'spotId'>,
  spot: SpotChoice,
  images: LineupImages,
  id?: string,
  makeId: () => string = randomUUID,
  options: PinOptions = {}
): Promise<LineupRecord> {
  return withLock(root, async () => {
    assertMap(map)
    if (spot.kind === 'existing') {
      return saveLineupUnlocked(root, map, { ...fields, spotId: spot.id }, images, id, makeId)
    }
    const spotsFile = join(root, map, SPOTS_FILE)
    let before: string | null = null
    try {
      before = await readFile(spotsFile, 'utf8')
    } catch (err) {
      if (!isErrno(err, 'ENOENT')) throw err
    }
    return withPin(root, map, options, async () => {
      const created = await addSpotUnlocked(root, map, spot)
      try {
        return await saveLineupUnlocked(
          root,
          map,
          { ...fields, spotId: created.id },
          images,
          id,
          makeId
        )
      } catch (err) {
        if (before === null) await rm(spotsFile, { force: true }).catch(() => {})
        else await writeFileAtomic(spotsFile, before).catch(() => {})
        throw err
      }
    })
  })
}
