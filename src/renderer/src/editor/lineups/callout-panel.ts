import type { MapData } from '@shared/types'

/** Shown with a built-in callout map: the images are CSNADES.gg's work. */
export const BUILTIN_CALLOUTS_CREDIT = 'Callout map by CSNADES.gg'

export interface CalloutPanelView {
  /** none: only an import; builtin: the app's image; own: the library's callouts.png. */
  kind: 'none' | 'builtin' | 'own'
  /** A caption crediting the image's author, for a built-in image. */
  credit: string | null
  /** Only an own image can be removed; removing it brings the built-in one back, if any. */
  canRemove: boolean
}

export function calloutPanelView(data: MapData | undefined): CalloutPanelView {
  if (!data || data.calloutsVersion === null)
    return { kind: 'none', credit: null, canRemove: false }
  if (data.calloutsBuiltIn) {
    return { kind: 'builtin', credit: BUILTIN_CALLOUTS_CREDIT, canRemove: false }
  }
  return { kind: 'own', credit: null, canRemove: true }
}
