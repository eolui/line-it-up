import { describe, expect, it } from 'vitest'
import { AutoPanel } from './auto-panel'

describe('AutoPanel', () => {
  it('shows once per session, from the first match, and hides after the game', () => {
    const p = new AutoPanel()
    expect(p.onGame(null, false)).toBe(false)
    expect(p.onGame('de_nuke', false)).toBe(true)
    expect(p.onGame('de_mirage', true)).toBe(false)
    expect(p.onGameGone()).toBe(true)
    expect(p.onGameGone()).toBe(false)
    expect(p.onGame('de_nuke', false)).toBe(true)
  })

  it('leaves the panel alone after the user toggles it', () => {
    const p = new AutoPanel()
    p.onGame('de_nuke', false)
    p.onUserToggle()
    expect(p.onGame('de_nuke', false)).toBe(false)
    expect(p.onGameGone()).toBe(false)
  })

  it('does not hide a panel that was already visible', () => {
    const p = new AutoPanel()
    expect(p.onGame('de_nuke', true)).toBe(false)
    expect(p.onGameGone()).toBe(false)
  })
})
