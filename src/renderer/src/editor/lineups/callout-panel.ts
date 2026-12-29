import type { MapData } from '@shared/types'

/** Shown with a built-in callout map: the images are CSNADES.gg's work. */
export const BUILTIN_CALLOUTS_CREDIT = 'Callout map by CSNADES.gg'

export interface CalloutPanelView {
  /**
   * own: the library's callouts.png; builtin: an image bundled with a private build; drawn: the
   * app's own callout map; none: only an import.
   */
  kind: 'none' | 'drawn' | 'builtin' | 'own'
  /** A caption crediting the image's author, for a built-in image. */
  credit: string | null
  /** Only an own image can be removed; removing it brings the built-in one back, if any. */
  canRemove: boolean
}

/** hasDrawn: the app has its own callout map for this map. */
export function calloutPanelView(data: MapData | undefined, hasDrawn: boolean): CalloutPanelView {
  if (!data || data.calloutsVersion === null) {
    return { kind: hasDrawn ? 'drawn' : 'none', credit: null, canRemove: false }
  }
  if (data.calloutsBuiltIn) {
    return { kind: 'builtin', credit: BUILTIN_CALLOUTS_CREDIT, canRemove: false }
  }
  return { kind: 'own', credit: null, canRemove: true }
}
