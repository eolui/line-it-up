import { screen } from 'electron'
import type { DisplayInfo } from '@shared/displays'

export function listDisplays(): DisplayInfo[] {
  const primaryId = screen.getPrimaryDisplay().id
  return screen.getAllDisplays().map((d, i) => ({
    id: d.id,
    label: d.label || `Display ${i + 1}`,
    width: Math.round(d.size.width * d.scaleFactor),
    height: Math.round(d.size.height * d.scaleFactor),
    scaleFactor: d.scaleFactor,
    x: d.bounds.x,
    y: d.bounds.y,
    primary: d.id === primaryId
  }))
}
