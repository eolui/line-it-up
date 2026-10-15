import { isObject } from '@shared/guards'
import { isValidMapId } from '@shared/maps'
import type { Side } from '@shared/types'

export interface GsiUpdate {
  map: string | null
  side: Side | null
}

export function parseGsiPayload(body: unknown, token: string): GsiUpdate | null {
  if (!isObject(body)) return null
  const auth = body.auth
  if (!isObject(auth) || auth.token !== token) return null

  const mapBlock = body.map
  const map =
    isObject(mapBlock) && typeof mapBlock.name === 'string' && isValidMapId(mapBlock.name)
      ? mapBlock.name
      : null

  let side: Side | null = null
  const provider = body.provider
  const player = body.player
  if (
    isObject(provider) &&
    isObject(player) &&
    typeof provider.steamid === 'string' &&
    player.steamid === provider.steamid &&
    (player.team === 'T' || player.team === 'CT')
  ) {
    side = player.team
  }

  return { map, side }
}
