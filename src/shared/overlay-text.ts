import type { OverlayModel } from './overlay-model'

export interface HintView {
  key: string
  label: string
}

export interface OverlayText {
  /** Right-aligned header context: page or spot position. Empty when there is none. */
  context: string
  hints: HintView[]
}

export function overlayText(model: OverlayModel): OverlayText {
  const { body, hints } = model
  let context = ''
  const list: HintView[] = [{ key: hints.cycleType, label: 'type' }]

  if (body.kind === 'radar') {
    if (body.pageCount > 1) context = `page ${body.page + 1} of ${body.pageCount}`
    list.push({ key: hints.pins, label: 'open' })
    if (body.pageCount > 1) list.push({ key: hints.nextPage, label: 'more pins' })
  } else if (body.kind === 'lineup') {
    context = `${body.lineup.spotName} · ${body.index + 1} of ${body.total}`
    list.length = 0
    if (body.total > 1) {
      list.push({ key: `${hints.nextLineup}/${hints.prevLineup}`, label: 'other lineups' })
    }
    list.push({ key: hints.back, label: 'back' })
  }
  list.push({ key: hints.toggle, label: 'hide' })
  return { context, hints: list }
}
