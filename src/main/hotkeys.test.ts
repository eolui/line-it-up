import { describe, expect, it } from 'vitest'
import { DEFAULT_HOTKEYS, type HotkeyAction } from '@shared/hotkeys'
import { HotkeyManager, type ShortcutRegistrar } from './hotkeys'

class FakeRegistrar implements ShortcutRegistrar {
  active = new Map<string, () => void>()
  ownedByOthers = new Set<string>()
  register(accelerator: string, cb: () => void): boolean {
    if (this.ownedByOthers.has(accelerator) || this.active.has(accelerator)) return false
    this.active.set(accelerator, cb)
    return true
  }
  unregister(accelerator: string): void {
    this.active.delete(accelerator)
  }
  press(accelerator: string): void {
    this.active.get(accelerator)?.()
  }
}

function setup() {
  const reg = new FakeRegistrar()
  const fired: HotkeyAction[] = []
  const mgr = new HotkeyManager(reg, (a) => fired.push(a))
  return { reg, fired, mgr }
}

describe('HotkeyManager', () => {
  it('registers only the toggle key while hidden', () => {
    const { reg, mgr } = setup()
    mgr.apply(DEFAULT_HOTKEYS, false)
    expect([...reg.active.keys()]).toEqual(['F6'])
  })

  it('registers all keys while visible and fires actions', () => {
    const { reg, fired, mgr } = setup()
    mgr.apply(DEFAULT_HOTKEYS, true)
    expect(reg.active.size).toBe(15)
    reg.press('num3')
    reg.press('F7')
    expect(fired).toEqual(['pin3', 'cycleType'])
  })

  it('releases navigation keys when hidden again', () => {
    const { reg, mgr } = setup()
    mgr.apply(DEFAULT_HOTKEYS, true)
    mgr.apply(DEFAULT_HOTKEYS, false)
    expect([...reg.active.keys()]).toEqual(['F6'])
  })

  it('records keys owned by another app', () => {
    const { reg, mgr } = setup()
    reg.ownedByOthers.add('num5')
    mgr.apply(DEFAULT_HOTKEYS, true)
    expect(mgr.failures()).toEqual(['pin5'])
    expect(reg.active.has('num5')).toBe(false)
  })

  it('fails the later action when two actions share a key', () => {
    const { mgr } = setup()
    mgr.apply({ ...DEFAULT_HOTKEYS, back: 'num1' }, true)
    expect(mgr.failures()).toEqual(['back'])
  })

  it('re-registers when a binding changes', () => {
    const { reg, fired, mgr } = setup()
    mgr.apply(DEFAULT_HOTKEYS, false)
    mgr.apply({ ...DEFAULT_HOTKEYS, toggle: 'F8' }, false)
    expect([...reg.active.keys()]).toEqual(['F8'])
    reg.press('F8')
    expect(fired).toEqual(['toggle'])
  })

  it('check() finds conflicts for keys that are not registered and leaves them unregistered', () => {
    const { reg, mgr } = setup()
    reg.ownedByOthers.add('num0')
    mgr.apply(DEFAULT_HOTKEYS, false)
    mgr.check(DEFAULT_HOTKEYS)
    expect(mgr.failures()).toEqual(['nextPage'])
    expect([...reg.active.keys()]).toEqual(['F6'])
  })

  it('clears a failure once the key registers', () => {
    const { reg, mgr } = setup()
    reg.ownedByOthers.add('num5')
    mgr.apply(DEFAULT_HOTKEYS, true)
    reg.ownedByOthers.clear()
    mgr.apply(DEFAULT_HOTKEYS, true)
    expect(mgr.failures()).toEqual([])
  })

  it('dispose() unregisters everything', () => {
    const { reg, mgr } = setup()
    mgr.apply(DEFAULT_HOTKEYS, true)
    mgr.dispose()
    expect(reg.active.size).toBe(0)
  })
})
