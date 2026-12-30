import type { Messages } from './i18n'
import type { SpotChoice } from './ipc'
import type { ShotAssignment } from './screenshot-assign'

export interface LineupFormCheck {
  title: string
  spot: SpotChoice | null
  shots: ShotAssignment
  isNew: boolean
}

export function lineupFormErrors(t: Messages, f: LineupFormCheck): string[] {
  const errors: string[] = []
  if (f.title.trim() === '') errors.push(t.form.needTitle)
  if (!f.spot) errors.push(t.form.needSpot)
  else if (f.spot.kind === 'new' && f.spot.name.trim() === '') errors.push(t.form.needSpotName)
  if (f.isNew && !f.shots.position) errors.push(t.form.needPosition)
  if (f.isNew && !f.shots.aim) errors.push(t.form.needAim)
  return errors
}
