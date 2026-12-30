import { messages } from './i18n'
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
  const t = messages(model.language).overlay
  let context: OverlayText['context'] = null
  const list: HintView[] = [{ key: hints.cycleType, label: t.hints.type }]

  if (model.callouts) {
    if (body.kind === 'callouts' || body.kind === 'calloutMap')
      context = { label: t.callouts, count: '' }
    return {
      context,
      hints: [
        { key: hints.callouts, label: t.hints.lineups },
        { key: hints.toggle, label: t.hints.hide }
      ]
    }
  }

  if (body.kind === 'radar') {
    if (body.pageCount > 1) {
      context = { label: '', count: t.page(body.page + 1, body.pageCount) }
    }
    list.push({ key: hints.pins, label: t.hints.open })
    if (body.pageCount > 1) list.push({ key: hints.nextPage, label: t.hints.morePins })
    list.push({ key: hints.callouts, label: t.hints.callouts })
  } else if (body.kind === 'throws') {
    const page = body.pageCount > 1 ? ` \u00b7 ${t.page(body.page + 1, body.pageCount)}` : ''
    context = { label: body.spot.name, count: `${t.lineups(body.total)}${page}` }
    list.length = 0
    list.push({ key: hints.pins, label: t.hints.open })
    if (body.pageCount > 1) list.push({ key: hints.nextPage, label: t.hints.more })
    list.push({ key: hints.back, label: t.hints.back })
    list.push({ key: hints.callouts, label: t.hints.callouts })
  } else if (body.kind === 'lineup') {
    context = { label: body.lineup.spotName, count: t.index(body.index + 1, body.total) }
    list.length = 0
    if (body.total > 1) {
      const key = [hints.nextLineup, hints.prevLineup].filter((k) => k !== '').join('/')
      list.push({ key, label: t.hints.otherLineups })
    }
    list.push({ key: hints.back, label: t.hints.back })
  }
  // With a map known, a message body (no radar, no lineups) still offers the callout map.
  if (body.kind === 'message' && model.mapName)
    list.push({ key: hints.callouts, label: t.hints.callouts })
  list.push({ key: hints.toggle, label: t.hints.hide })
  return { context, hints: list }
}
