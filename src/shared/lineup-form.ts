import type { SpotChoice } from './ipc'
import type { ShotAssignment } from './screenshot-assign'

export interface LineupFormCheck {
  title: string
  spot: SpotChoice | null
  shots: ShotAssignment
  isNew: boolean
}

export function lineupFormErrors(f: LineupFormCheck): string[] {
  const errors: string[] = []
  if (f.title.trim() === '') errors.push('Add a title.')
  if (!f.spot) errors.push('Pick a landing spot on the radar.')
  else if (f.spot.kind === 'new' && f.spot.name.trim() === '')
    errors.push('Name the new landing spot.')
  if (f.isNew && !f.shots.position) errors.push('Pick a position screenshot.')
  if (f.isNew && !f.shots.aim) errors.push('Pick an aim screenshot.')
  return errors
}
