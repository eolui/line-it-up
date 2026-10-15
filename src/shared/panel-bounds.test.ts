import { describe, expect, it } from 'vitest'
import { panelBounds, panelHeight } from './panel-bounds'

const fullHd = { x: 0, y: 0, width: 1920, height: 1080 }

describe('panelBounds', () => {
  it('places the panel in the top-right corner with a margin', () => {
    expect(panelBounds(fullHd, 'top-right', 520)).toEqual({ x: 1376, y: 24, width: 520, height: 468 })
  })

  it('places the panel in the bottom-left corner of a second display', () => {
    const second = { x: 1920, y: 0, width: 1920, height: 1080 }
    expect(panelBounds(second, 'bottom-left', 520)).toEqual({ x: 1944, y: 588, width: 520, height: 468 })
  })

  it('clamps the panel to the work area', () => {
    const small = { x: 0, y: 0, width: 1280, height: 720 }
    expect(panelBounds(small, 'top-left', 3000)).toEqual({ x: 24, y: 24, width: 1232, height: 672 })
  })

  it('derives height from width', () => {
    expect(panelHeight(520)).toBe(468)
  })
})
