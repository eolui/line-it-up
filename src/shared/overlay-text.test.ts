import { describe, expect, it } from 'vitest'
import type { KeyHints, OverlayBody, OverlayModel } from './overlay-model'
import { overlayText } from './overlay-text'

const hints: KeyHints = {
  toggle: 'F6',
  cycleType: 'F7',
  callouts: 'F8',
  pins: 'Num 1-9',
  nextPage: 'Num 0',
  nextLineup: 'Num +',
  prevLineup: 'Num -',
  back: 'Num .'
}

function model(body: OverlayBody, callouts = false): OverlayModel {
  return {
    language: 'en',
    callouts,
    visible: true,
    mapName: 'Mirage',
    side: 'T',
    type: 'smoke',
    badge: 'none',
    opacity: 0.9,
    aimZoom: 3,
    aimMarker: true,
    hints,
    body
  }
}

function throwsBody(over: { total: number; pageCount: number; page?: number }): OverlayBody {
  return {
    kind: 'throws',
    radarUrl: '',
    spot: { name: 'Window', x: 0.5, y: 0.45 },
    markers: [{ n: 1, label: 'From top mid', x: 0.6, y: 0.3 }],
    unplaced: [{ n: 2, label: 'Mid smoke' }],
    page: 0,
    ...over
  }
}

const lineup = {
  title: 't',
  spotName: 'Window',
  movement: 'stand' as const,
  jump: false,
  click: 'left' as const,
  note: '',
  positionUrl: '',
  aimUrl: ''
}

describe('overlayText', () => {
  it('has no context for a message; with a map known it also offers the callout map', () => {
    expect(overlayText(model({ kind: 'message', text: 'x' }))).toEqual({
      context: null,
      hints: [
        { key: 'F7', label: 'type' },
        { key: 'F8', label: 'callouts' },
        { key: 'F6', label: 'hide' }
      ]
    })
  })

  it('offers no callout hint on a message while no map is known', () => {
    expect(overlayText({ ...model({ kind: 'message', text: 'x' }), mapName: null })).toEqual({
      context: null,
      hints: [
        { key: 'F7', label: 'type' },
        { key: 'F6', label: 'hide' }
      ]
    })
  })

  it('shows the page and the more-pins hint only with several pages', () => {
    const one = overlayText(model({ kind: 'radar', radarUrl: '', pins: [], page: 0, pageCount: 1 }))
    expect(one.context).toBeNull()
    expect(one.hints.map((h) => h.label)).toEqual(['type', 'open', 'callouts', 'hide'])
    const two = overlayText(model({ kind: 'radar', radarUrl: '', pins: [], page: 1, pageCount: 2 }))
    expect(two.context).toEqual({ label: '', count: 'page 2 of 2' })
    expect(two.hints.map((h) => h.label)).toEqual(['type', 'open', 'more pins', 'callouts', 'hide'])
  })

  it('shows spot and position for a lineup, with other-lineups hint only for several', () => {
    const single = overlayText(model({ kind: 'lineup', lineup, index: 0, total: 1 }))
    expect(single.context).toEqual({ label: 'Window', count: '1 of 1' })
    expect(single.hints).toEqual([
      { key: 'Num .', label: 'back' },
      { key: 'F6', label: 'hide' }
    ])
    const many = overlayText(model({ kind: 'lineup', lineup, index: 1, total: 2 }))
    expect(many.hints[0]).toEqual({ key: 'Num +/Num -', label: 'other lineups' })
  })

  it('shows the spot and lineup count for the throw view, with open, back and callouts', () => {
    expect(overlayText(model(throwsBody({ total: 3, pageCount: 1 })))).toEqual({
      context: { label: 'Window', count: '3 lineups' },
      hints: [
        { key: 'Num 1-9', label: 'open' },
        { key: 'Num .', label: 'back' },
        { key: 'F8', label: 'callouts' },
        { key: 'F6', label: 'hide' }
      ]
    })
  })

  it('shows the throw page in the header only with several pages', () => {
    expect(overlayText(model(throwsBody({ total: 3, pageCount: 1 }))).context).toEqual({
      label: 'Window',
      count: '3 lineups'
    })
    expect(overlayText(model(throwsBody({ total: 11, pageCount: 2 }))).context).toEqual({
      label: 'Window',
      count: '11 lineups \u00b7 page 1 of 2'
    })
    expect(overlayText(model(throwsBody({ total: 11, pageCount: 2, page: 1 }))).context).toEqual({
      label: 'Window',
      count: '11 lineups \u00b7 page 2 of 2'
    })
  })

  it('offers more only when the throw view has several pages', () => {
    const paged = overlayText(model(throwsBody({ total: 11, pageCount: 2 })))
    expect(paged.context?.label).toBe('Window')
    expect(paged.hints).toEqual([
      { key: 'Num 1-9', label: 'open' },
      { key: 'Num 0', label: 'more' },
      { key: 'Num .', label: 'back' },
      { key: 'F8', label: 'callouts' },
      { key: 'F6', label: 'hide' }
    ])
  })

  it('drops blank keys in the throw view', () => {
    const blank = model(throwsBody({ total: 3, pageCount: 1 }))
    blank.hints = { ...hints, back: '' }
    expect(overlayText(blank).hints.map((h) => h.label)).toEqual(['open', 'callouts', 'hide'])
    const paged = model(throwsBody({ total: 11, pageCount: 2 }))
    paged.hints = { ...hints, nextPage: '', pins: ' ' }
    expect(overlayText(paged).hints.map((h) => h.label)).toEqual(['back', 'callouts', 'hide'])
  })

  it('keeps the callout hints when the callout map covers the throw view', () => {
    expect(overlayText(model(throwsBody({ total: 3, pageCount: 1 }), true))).toEqual({
      context: null,
      hints: [
        { key: 'F8', label: 'lineups' },
        { key: 'F6', label: 'hide' }
      ]
    })
  })

  it('shows the callout view with lineups and hide hints', () => {
    expect(overlayText(model({ kind: 'callouts', imageUrl: 'x' }, true))).toEqual({
      context: { label: 'callouts', count: '' },
      hints: [
        { key: 'F8', label: 'lineups' },
        { key: 'F6', label: 'hide' }
      ]
    })
  })

  it('keeps the callout hints, without context, when a message replaces the image', () => {
    expect(overlayText(model({ kind: 'message', text: 'x' }, true))).toEqual({
      context: null,
      hints: [
        { key: 'F8', label: 'lineups' },
        { key: 'F6', label: 'hide' }
      ]
    })
  })

  it('drops hints whose key is blank', () => {
    const blank = { ...model({ kind: 'radar', radarUrl: '', pins: [], page: 0, pageCount: 1 }) }
    blank.hints = { ...hints, callouts: '', pins: '' }
    expect(overlayText(blank).hints.map((h) => h.label)).toEqual(['type', 'hide'])
    const lineupModel = model({ kind: 'lineup', lineup, index: 0, total: 2 })
    lineupModel.hints = { ...hints, nextLineup: '' }
    expect(overlayText(lineupModel).hints[0]).toEqual({ key: 'Num -', label: 'other lineups' })
    lineupModel.hints = { ...hints, nextLineup: '', prevLineup: '' }
    expect(overlayText(lineupModel).hints.map((h) => h.label)).toEqual(['back', 'hide'])
  })
})
