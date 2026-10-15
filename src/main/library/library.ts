import { randomUUID } from 'crypto'
import { mkdir, readdir, readFile, rm } from 'fs/promises'
import { join } from 'path'
import { isValidMapId } from '@shared/maps'
import { slugify, uniqueSlug } from '@shared/slug'
import type { Lineup, LibrarySnapshot, LineupRecord, MapData, Problem, Spot } from '@shared/types'
import { isErrno, mtimeOrNull, writeFileAtomic } from '../fs-utils'
import { parseLineup, parseSpotList, parseSpots } from './validate'

export type LineupInput = Omit<Lineup, 'schemaVersion' | 'id'>

export interface LineupImages {
  position?: Buffer
  aim?: Buffer
}

const LINEUP_FILE = 'lineup.json'
const SPOTS_FILE = 'spots.json'
const RADAR_FILE = 'radar.png'
const IMAGE_FILES = ['position.jpg', 'aim.jpg'] as const

function assertMap(map: string): void {
  if (!isValidMapId(map)) throw new Error(`Invalid map id: ${map}`)
}

async function readDirOrEmpty(dir: string) {
  try {
    return await readdir(dir, { withFileTypes: true })
  } catch (err) {
    if (isErrno(err, 'ENOENT')) return []
    throw err
  }
}

async function readJson(
  file: string
): Promise<{ ok: true; data: unknown } | { ok: false; error: 'missing' | 'invalid JSON' }> {
  let text: string
  try {
    text = await readFile(file, 'utf8')
  } catch (err) {
    if (isErrno(err, 'ENOENT')) return { ok: false, error: 'missing' }
    throw err
  }
  try {
    return { ok: true, data: JSON.parse(text) }
  } catch {
    return { ok: false, error: 'invalid JSON' }
  }
}

async function readSpots(root: string, map: string, problems: Problem[]): Promise<Spot[]> {
  const res = await readJson(join(root, map, SPOTS_FILE))
  if (!res.ok) {
    if (res.error !== 'missing') problems.push({ path: `${map}/${SPOTS_FILE}`, message: res.error })
    return []
  }
  const parsed = parseSpots(res.data)
  if (!parsed.ok) {
    problems.push({ path: `${map}/${SPOTS_FILE}`, message: parsed.error })
    return []
  }
  return parsed.value
}

/** Reads every lineup folder of a map. Invalid ones become problems. */
async function readLineups(
  root: string,
  map: string,
  spots: Spot[],
  problems: Problem[]
): Promise<LineupRecord[]> {
  const spotIds = new Set(spots.map((s) => s.id))
  const lineups: LineupRecord[] = []
  for (const entry of await readDirOrEmpty(join(root, map, 'lineups'))) {
    if (!entry.isDirectory()) continue
    const folder = entry.name
    const dir = join(root, map, 'lineups', folder)
    const rel = `${map}/lineups/${folder}`
    const res = await readJson(join(dir, LINEUP_FILE))
    if (!res.ok) {
      problems.push({
        path: `${rel}/${LINEUP_FILE}`,
        message: res.error === 'missing' ? 'missing lineup.json' : res.error
      })
      continue
    }
    const parsed = parseLineup(res.data)
    if (!parsed.ok) {
      problems.push({ path: `${rel}/${LINEUP_FILE}`, message: parsed.error })
      continue
    }
    let imagesVersion = 0
    let missing: string | null = null
    for (const file of IMAGE_FILES) {
      const mtime = await mtimeOrNull(join(dir, file))
      if (mtime === null) {
        missing = file
        break
      }
      imagesVersion = Math.max(imagesVersion, mtime)
    }
    if (missing) {
      problems.push({ path: rel, message: `missing ${missing}` })
      continue
    }
    if (!spotIds.has(parsed.value.spotId)) {
      problems.push({ path: rel, message: `landing spot "${parsed.value.spotId}" not found` })
      continue
    }
    lineups.push({ ...parsed.value, map, folder, imagesVersion })
  }
  return lineups.sort((a, b) => a.title.localeCompare(b.title))
}

export async function loadLibrary(root: string): Promise<LibrarySnapshot> {
  const maps: Record<string, MapData> = {}
  const problems: Problem[] = []
  for (const entry of await readDirOrEmpty(root)) {
    if (!entry.isDirectory() || !isValidMapId(entry.name)) continue
    const map = entry.name
    const spots = await readSpots(root, map, problems)
    maps[map] = {
      map,
      radarVersion: await mtimeOrNull(join(root, map, RADAR_FILE)),
      spots,
      lineups: await readLineups(root, map, spots, problems)
    }
  }
  return { maps, problems }
}

async function findLineupFolder(root: string, map: string, id: string): Promise<string | null> {
  for (const entry of await readDirOrEmpty(join(root, map, 'lineups'))) {
    if (!entry.isDirectory()) continue
    const res = await readJson(join(root, map, 'lineups', entry.name, LINEUP_FILE))
    if (res.ok && (res.data as { id?: unknown })?.id === id) return entry.name
  }
  return null
}

export async function saveLineup(
  root: string,
  map: string,
  input: LineupInput,
  images: LineupImages,
  id?: string
): Promise<LineupRecord> {
  assertMap(map)
  const lineupId = id ?? randomUUID()
  const parsed = parseLineup({ ...input, schemaVersion: 1, id: lineupId })
  if (!parsed.ok) throw new Error(parsed.error)
  const lineup = parsed.value

  const spots = await readSpots(root, map, [])
  if (!spots.some((s) => s.id === lineup.spotId)) {
    throw new Error(`Landing spot "${lineup.spotId}" does not exist on ${map}`)
  }

  let folder: string
  if (id) {
    const existing = await findLineupFolder(root, map, id)
    if (!existing) throw new Error(`Lineup not found: ${id}`)
    folder = existing
  } else {
    if (!images.position || !images.aim) {
      throw new Error('A new lineup needs both a position and an aim screenshot')
    }
    folder = `${slugify(lineup.title)}-${lineupId.slice(0, 4)}`
  }

  const dir = join(root, map, 'lineups', folder)
  await mkdir(dir, { recursive: true })
  if (images.position) await writeFileAtomic(join(dir, 'position.jpg'), images.position)
  if (images.aim) await writeFileAtomic(join(dir, 'aim.jpg'), images.aim)
  await writeFileAtomic(join(dir, LINEUP_FILE), JSON.stringify(lineup, null, 2) + '\n')

  let imagesVersion = 0
  for (const file of IMAGE_FILES) {
    imagesVersion = Math.max(imagesVersion, (await mtimeOrNull(join(dir, file))) ?? 0)
  }
  return { ...lineup, map, folder, imagesVersion }
}

export async function deleteLineup(root: string, map: string, id: string): Promise<void> {
  assertMap(map)
  const folder = await findLineupFolder(root, map, id)
  if (!folder) throw new Error(`Lineup not found: ${id}`)
  await rm(join(root, map, 'lineups', folder), { recursive: true, force: true })
}

export async function saveSpots(root: string, map: string, spots: Spot[]): Promise<void> {
  assertMap(map)
  const parsed = parseSpotList(spots)
  if (!parsed.ok) throw new Error(parsed.error)

  const current = await readSpots(root, map, [])
  const keep = new Set(parsed.value.map((s) => s.id))
  const removed = current.filter((s) => !keep.has(s.id))
  if (removed.length > 0) {
    const lineups = await readLineups(root, map, current, [])
    for (const spot of removed) {
      const n = lineups.filter((l) => l.spotId === spot.id).length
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

export async function addSpot(
  root: string,
  map: string,
  spot: { name: string; x: number; y: number }
): Promise<Spot> {
  assertMap(map)
  const current = await readSpots(root, map, [])
  const created: Spot = {
    id: uniqueSlug(
      spot.name,
      current.map((s) => s.id)
    ),
    name: spot.name.trim(),
    x: spot.x,
    y: spot.y
  }
  await saveSpots(root, map, [...current, created])
  return created
}

export async function saveRadar(root: string, map: string, png: Buffer): Promise<void> {
  assertMap(map)
  await mkdir(join(root, map), { recursive: true })
  await writeFileAtomic(join(root, map, RADAR_FILE), png)
}
