import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_HOTKEYS, HOTKEY_ACTIONS, type HotkeyAction } from '@shared/hotkeys'
import { HotkeyManager, type ShortcutRegistrar } from './hotkeys'

class FakeRegistrar implements ShortcutRegistrar {
  active = new Map<string, () => void>()
  ownedByOthers = new Set<string>()
  throwOn = new Set<string>()
  private k(a: string): string {
    return a.toLowerCase()
  }
  register(accelerator: string, cb: () => void): boolean {
    if (this.throwOn.has(accelerator)) throw new Error('bad accelerator')
    const key = this.k(accelerator)
    if ([...this.ownedByOthers].some((o) => this.k(o) === key)) return false
    if ([...this.active.keys()].some((o) => this.k(o) === key)) return false
    this.active.set(accelerator, cb)
    return true
  }
  unregister(accelerator: string): void {
    const key = this.k(accelerator)
    for (const o of [...this.active.keys()]) if (this.k(o) === key) this.active.delete(o)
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
    expect(reg.active.size).toBe(HOTKEY_ACTIONS.length)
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

  it('treats accelerators case-insensitively in apply()', () => {
    const { mgr } = setup()
    mgr.apply({ ...DEFAULT_HOTKEYS, back: 'NUM1' }, true)
    expect(mgr.failures()).toEqual(['back'])
  })

  it('treats accelerators case-insensitively in check()', () => {
    const { mgr } = setup()
    mgr.apply(DEFAULT_HOTKEYS, false)
    mgr.check({ ...DEFAULT_HOTKEYS, back: 'NUM1' })
    expect(mgr.failures()).toEqual(['back'])
  })

  it('treats a throwing registrar as a failure and keeps going', () => {
    const { reg, mgr } = setup()
    reg.throwOn.add('num5')
    mgr.apply(DEFAULT_HOTKEYS, true)
    expect(mgr.failures()).toEqual(['pin5'])
    expect(reg.active.size).toBe(HOTKEY_ACTIONS.length - 1)
  })

  it('logs and swallows errors thrown by the action callback', () => {
    const reg = new FakeRegistrar()
    const mgr = new HotkeyManager(reg, () => {
      throw new Error('boom')
    })
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    mgr.apply(DEFAULT_HOTKEYS, false)
    expect(() => reg.press('F6')).not.toThrow()
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })

  it('check() accepts keys we hold for a different action', () => {
    const { mgr } = setup()
    mgr.apply(DEFAULT_HOTKEYS, true)
    mgr.check({ ...DEFAULT_HOTKEYS, pin1: 'num2', pin2: 'num1' })
    expect(mgr.failures()).toEqual([])
  })

  it('check() clears a stale failure after a rebind', () => {
    const { reg, mgr } = setup()
    reg.ownedByOthers.add('num5')
    mgr.apply(DEFAULT_HOTKEYS, true)
    expect(mgr.failures()).toEqual(['pin5'])
    mgr.check({ ...DEFAULT_HOTKEYS, pin5: 'F12' })
    expect(mgr.failures()).toEqual([])
  })

  it('releaseAll() unregisters everything but keeps failures', () => {
    const { reg, mgr } = setup()
    reg.ownedByOthers.add('num5')
    mgr.apply(DEFAULT_HOTKEYS, true)
    expect(reg.active.size).toBeGreaterThan(0)
    mgr.releaseAll()
    expect(reg.active.size).toBe(0)
    expect(mgr.failures()).toEqual(['pin5'])
    mgr.apply(DEFAULT_HOTKEYS, true)
    expect(reg.active.size).toBe(HOTKEY_ACTIONS.length - 1)
  })

  it('dispose() clears failures', () => {
    const { reg, mgr } = setup()
    reg.ownedByOthers.add('num5')
    mgr.apply(DEFAULT_HOTKEYS, true)
    mgr.dispose()
    expect(mgr.failures()).toEqual([])
  })
})
