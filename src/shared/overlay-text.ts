import type { OverlayModel } from './overlay-model'

export interface HintView {
  key: string
  label: string
}

export interface OverlayText {
  /** Right-aligned header context. label (spot name, may be empty) can be truncated; count not. */
  context: { label: string; count: string } | null
  hints: HintView[]
}

export function overlayText(model: OverlayModel): OverlayText {
  const text = buildText(model)
  // A blank key means the action is unbound: leave its hint out.
  return { ...text, hints: text.hints.filter((h) => h.key.trim() !== '') }
}

function buildText(model: OverlayModel): OverlayText {
  const { body, hints } = model
  let context: OverlayText['context'] = null
  const list: HintView[] = [{ key: hints.cycleType, label: 'type' }]

  if (model.callouts) {
    if (body.kind === 'callouts' || body.kind === 'calloutMap')
      context = { label: 'callouts', count: '' }
    return {
      context,
      hints: [
        { key: hints.callouts, label: 'lineups' },
        { key: hints.toggle, label: 'hide' }
      ]
    }
  }

  if (body.kind === 'radar') {
    if (body.pageCount > 1) {
      context = { label: '', count: `page ${body.page + 1} of ${body.pageCount}` }
    }
    list.push({ key: hints.pins, label: 'open' })
    if (body.pageCount > 1) list.push({ key: hints.nextPage, label: 'more pins' })
    list.push({ key: hints.callouts, label: 'callouts' })
  } else if (body.kind === 'throws') {
    const page = body.pageCount > 1 ? ` \u00b7 page ${body.page + 1} of ${body.pageCount}` : ''
    context = { label: body.spot.name, count: `${body.total} lineups${page}` }
    list.length = 0
    list.push({ key: hints.pins, label: 'open' })
    if (body.pageCount > 1) list.push({ key: hints.nextPage, label: 'more' })
    list.push({ key: hints.back, label: 'back' })
    list.push({ key: hints.callouts, label: 'callouts' })
  } else if (body.kind === 'lineup') {
    context = { label: body.lineup.spotName, count: `${body.index + 1} of ${body.total}` }
    list.length = 0
    if (body.total > 1) {
      const key = [hints.nextLineup, hints.prevLineup].filter((k) => k !== '').join('/')
      list.push({ key, label: 'other lineups' })
    }
    list.push({ key: hints.back, label: 'back' })
  }
  // With a map known, a message body (no radar, no lineups) still offers the callout map.
  if (body.kind === 'message' && model.mapName)
    list.push({ key: hints.callouts, label: 'callouts' })
  list.push({ key: hints.toggle, label: 'hide' })
  return { context, hints: list }
}
