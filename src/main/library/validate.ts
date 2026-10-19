import { isObject } from '@shared/guards'
import {
  CLICKS,
  MOVEMENTS,
  SIDES,
  UTILITY_TYPES,
  type Click,
  type Lineup,
  type Movement,
  type Side,
  type Spot,
  type ThrowPoint,
  type UtilityType
} from '@shared/types'

export type Result<T> = { ok: true; value: T } | { ok: false; error: string }

const fail = <T>(error: string): Result<T> => ({ ok: false, error })

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0
}

function oneOf<T extends string>(v: unknown, options: readonly T[]): v is T {
  return typeof v === 'string' && (options as readonly string[]).includes(v)
}

function inUnitRange(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1
}

export function parseLineup(data: unknown): Result<Lineup> {
  if (!isObject(data)) return fail('not a JSON object')
  if (data.schemaVersion !== 1) return fail('unsupported schemaVersion')
  if (!nonEmpty(data.id)) return fail('id must be a non-empty string')
  if (!nonEmpty(data.title)) return fail('title must be a non-empty string')
  if (!oneOf<Side>(data.side, SIDES)) return fail(`side must be one of ${SIDES.join(', ')}`)
  if (!oneOf<UtilityType>(data.type, UTILITY_TYPES))
    return fail(`type must be one of ${UTILITY_TYPES.join(', ')}`)
  if (!nonEmpty(data.spotId)) return fail('spotId must be a non-empty string')
  if (!oneOf<Movement>(data.movement, MOVEMENTS))
    return fail(`movement must be one of ${MOVEMENTS.join(', ')}`)
  if (typeof data.jump !== 'boolean') return fail('jump must be true or false')
  if (!oneOf<Click>(data.click, CLICKS)) return fail(`click must be one of ${CLICKS.join(', ')}`)
  // A missing note key is treated as an empty note; a present non-string note is an error.
  const note = data.note === undefined ? '' : data.note
  if (typeof note !== 'string') return fail('note must be a string')
  // A missing from means no throw point; a present one must be a point on the radar.
  let from: ThrowPoint | undefined
  if (data.from !== undefined) {
    if (!isObject(data.from) || !inUnitRange(data.from.x) || !inUnitRange(data.from.y)) {
      return fail('from must be an object with x and y between 0 and 1')
    }
    from = { x: data.from.x, y: data.from.y }
  }
  return {
    ok: true,
    value: {
      schemaVersion: 1,
      id: data.id,
      title: data.title,
      side: data.side,
      type: data.type,
      spotId: data.spotId,
      movement: data.movement,
      jump: data.jump,
      click: data.click,
      note,
      ...(from ? { from } : {})
    }
  }
}

export function parseSpotList(list: unknown): Result<Spot[]> {
  if (!Array.isArray(list)) return fail('spots must be a list')
  const spots: Spot[] = []
  const ids = new Set<string>()
  for (const [i, raw] of list.entries()) {
    const label = `spot ${i + 1}`
    if (!isObject(raw)) return fail(`${label}: not an object`)
    if (!nonEmpty(raw.id)) return fail(`${label}: id must be a non-empty string`)
    if (!nonEmpty(raw.name)) return fail(`${label}: name must be a non-empty string`)
    if (!inUnitRange(raw.x)) return fail(`${label}: x must be a number from 0 to 1`)
    if (!inUnitRange(raw.y)) return fail(`${label}: y must be a number from 0 to 1`)
    if (ids.has(raw.id)) return fail(`duplicate spot id "${raw.id}"`)
    ids.add(raw.id)
    spots.push({ id: raw.id, name: raw.name, x: raw.x, y: raw.y })
  }
  return { ok: true, value: spots }
}

export function parseSpots(data: unknown): Result<Spot[]> {
  if (!isObject(data)) return fail('not a JSON object')
  if (data.schemaVersion !== 1) return fail('unsupported schemaVersion')
  return parseSpotList(data.spots)
}
