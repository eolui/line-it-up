import type { MapData } from '@shared/types'

export interface CalloutPanelView {
  /**
   * own: the library's callouts.png; builtin: an image bundled with a private build; drawn: the
   * app's own callout map; none: only an import.
   */
  kind: 'none' | 'drawn' | 'builtin' | 'own'
  /** Whether to credit the image's author (CSNADES.gg), for a built-in image. */
  credit: boolean
  /** Only an own image can be removed; removing it brings the built-in one back, if any. */
  canRemove: boolean
}

/** hasDrawn: the app has its own callout map for this map. */
export function calloutPanelView(data: MapData | undefined, hasDrawn: boolean): CalloutPanelView {
  if (!data || data.calloutsVersion === null) {
    return { kind: hasDrawn ? 'drawn' : 'none', credit: false, canRemove: false }
  }
  if (data.calloutsBuiltIn) {
    return { kind: 'builtin', credit: true, canRemove: false }
  }
  return { kind: 'own', credit: false, canRemove: true }
}
