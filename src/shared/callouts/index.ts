import { de_ancient } from './de_ancient'
import { de_anubis } from './de_anubis'
import { de_cache } from './de_cache'
import { de_cbble } from './de_cbble'
import { de_dust2 } from './de_dust2'
import { de_inferno } from './de_inferno'
import { de_mirage } from './de_mirage'
import { de_nuke } from './de_nuke'
import { de_overpass } from './de_overpass'
import { de_train } from './de_train'
import { de_vertigo } from './de_vertigo'
import type { CalloutLevel } from './types'

export type { Callout, CalloutArea, CalloutLevel, CalloutSize } from './types'

/**
 * The app's own callout maps: names placed on the built-in radars. A map's first level is the one
 * its main radar shows. To fix a callout, edit its map's file; positions are percentages.
 */
const CALLOUT_MAPS: Record<string, readonly CalloutLevel[]> = {
  de_ancient,
  de_anubis,
  de_cache,
  de_cbble,
  de_dust2,
  de_inferno,
  de_mirage,
  de_nuke,
  de_overpass,
  de_train,
  de_vertigo
}

export const CALLOUT_MAP_IDS: readonly string[] = Object.keys(CALLOUT_MAPS)

/** The map's levels, or null when the app has no callouts for it. */
export function calloutLevels(map: string): readonly CalloutLevel[] | null {
  return Object.hasOwn(CALLOUT_MAPS, map) ? CALLOUT_MAPS[map] : null
}
