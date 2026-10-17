export type ShotSlot = 'position' | 'aim'

export interface ShotAssignment {
  position: string | null
  aim: string | null
}

export const EMPTY_SHOTS: Readonly<ShotAssignment> = Object.freeze({ position: null, aim: null })

/** Takes screenshots newest first. The older of the two newest is the position shot. */
export function preassignShots(newestFirst: { path: string }[]): ShotAssignment {
  if (newestFirst.length === 0) return { ...EMPTY_SHOTS }
  if (newestFirst.length === 1) return { position: newestFirst[0].path, aim: null }
  return { position: newestFirst[1].path, aim: newestFirst[0].path }
}

function otherSlot(slot: ShotSlot): ShotSlot {
  return slot === 'position' ? 'aim' : 'position'
}

export function assignShot(a: ShotAssignment, slot: ShotSlot, path: string): ShotAssignment {
  const other = otherSlot(slot)
  if (a[other] === path) return { ...a, [other]: a[slot], [slot]: path }
  return { ...a, [slot]: path }
}

/** After filling `slot`, move to the other slot if it is still empty. */
export function nextSlot(a: ShotAssignment, slot: ShotSlot): ShotSlot {
  const other = otherSlot(slot)
  return a[other] === null ? other : slot
}
