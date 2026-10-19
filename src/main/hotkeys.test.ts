import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_HOTKEYS, NUMPAD_HOTKEYS, HOTKEY_ACTIONS, type HotkeyAction } from '@shared/hotkeys'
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

/** Registered accelerators without modifier variants. */
function bases(reg: FakeRegistrar): string[] {
  return [...reg.active.keys()].filter((k) => !k.includes('+'))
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
    mgr.apply(NUMPAD_HOTKEYS, false)
    expect(bases(reg)).toEqual(['F6'])
  })

  it('registers all keys while visible and fires actions', () => {
    const { reg, fired, mgr } = setup()
    mgr.apply(NUMPAD_HOTKEYS, true)
    expect(bases(reg)).toHaveLength(HOTKEY_ACTIONS.length)
    reg.press('num3')
    reg.press('F7')
    expect(fired).toEqual(['pin3', 'cycleType'])
  })

  it('releases navigation keys when hidden again', () => {
    const { reg, mgr } = setup()
    mgr.apply(NUMPAD_HOTKEYS, true)
    mgr.apply(NUMPAD_HOTKEYS, false)
    expect(bases(reg)).toEqual(['F6'])
  })

  it('records keys owned by another app', () => {
    const { reg, mgr } = setup()
    reg.ownedByOthers.add('num5')
    mgr.apply(NUMPAD_HOTKEYS, true)
    expect(mgr.failures()).toEqual(['pin5'])
    expect(reg.active.has('num5')).toBe(false)
  })

  it('fails the later action when two actions share a key', () => {
    const { mgr } = setup()
    mgr.apply({ ...NUMPAD_HOTKEYS, back: 'num1' }, true)
    expect(mgr.failures()).toEqual(['back'])
  })

  it('re-registers when a binding changes', () => {
    const { reg, fired, mgr } = setup()
    mgr.apply(NUMPAD_HOTKEYS, false)
    mgr.apply({ ...NUMPAD_HOTKEYS, toggle: 'F8' }, false)
    expect(bases(reg)).toEqual(['F8'])
    reg.press('F8')
    expect(fired).toEqual(['toggle'])
  })

  it('check() finds conflicts for keys that are not registered and leaves them unregistered', () => {
    const { reg, mgr } = setup()
    reg.ownedByOthers.add('num0')
    mgr.apply(NUMPAD_HOTKEYS, false)
    mgr.check(NUMPAD_HOTKEYS)
    expect(mgr.failures()).toEqual(['nextPage'])
    expect(bases(reg)).toEqual(['F6'])
  })

  it('registers Ctrl and Shift variants for the number-row defaults', () => {
    const { reg, mgr } = setup()
    mgr.apply(DEFAULT_HOTKEYS, true)
    expect(mgr.failures()).toEqual([])
    const all = [...reg.active.keys()]
    for (const a of ['Alt+1', 'Control+Alt+1', 'Alt+Shift+1', 'Control+Alt+Shift+1'])
      expect(all).toContain(a)
    for (const a of ['Control+Alt+Backspace', 'Alt+Shift+=', 'Control+Alt+Shift+-'])
      expect(all).toContain(a)
    // 13 Alt actions x 4 keys, plus F6, F7 and F8 with 4 keys each
    expect(all).toHaveLength(13 * 4 + 3 * 4)
  })

  it('clears a failure once the key registers', () => {
    const { reg, mgr } = setup()
    reg.ownedByOthers.add('num5')
    mgr.apply(NUMPAD_HOTKEYS, true)
    reg.ownedByOthers.clear()
    mgr.apply(NUMPAD_HOTKEYS, true)
    expect(mgr.failures()).toEqual([])
  })

  it('dispose() unregisters everything', () => {
    const { reg, mgr } = setup()
    mgr.apply(NUMPAD_HOTKEYS, true)
    mgr.dispose()
    expect(reg.active.size).toBe(0)
  })

  it('treats accelerators case-insensitively in apply()', () => {
    const { mgr } = setup()
    mgr.apply({ ...NUMPAD_HOTKEYS, back: 'NUM1' }, true)
    expect(mgr.failures()).toEqual(['back'])
  })

  it('treats accelerators case-insensitively in check()', () => {
    const { mgr } = setup()
    mgr.apply(NUMPAD_HOTKEYS, false)
    mgr.check({ ...NUMPAD_HOTKEYS, back: 'NUM1' })
    expect(mgr.failures()).toEqual(['back'])
  })

  it('treats a throwing registrar as a failure and keeps going', () => {
    const { reg, mgr } = setup()
    reg.throwOn.add('num5')
    mgr.apply(NUMPAD_HOTKEYS, true)
    expect(mgr.failures()).toEqual(['pin5'])
    expect(bases(reg)).toHaveLength(HOTKEY_ACTIONS.length - 1)
  })

  it('logs and swallows errors thrown by the action callback', () => {
    const reg = new FakeRegistrar()
    const mgr = new HotkeyManager(reg, () => {
      throw new Error('boom')
    })
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    mgr.apply(NUMPAD_HOTKEYS, false)
    expect(() => reg.press('F6')).not.toThrow()
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })

  it('check() accepts keys we hold for a different action', () => {
    const { mgr } = setup()
    mgr.apply(NUMPAD_HOTKEYS, true)
    mgr.check({ ...NUMPAD_HOTKEYS, pin1: 'num2', pin2: 'num1' })
    expect(mgr.failures()).toEqual([])
  })

  it('check() clears a stale failure after a rebind', () => {
    const { reg, mgr } = setup()
    reg.ownedByOthers.add('num5')
    mgr.apply(NUMPAD_HOTKEYS, true)
    expect(mgr.failures()).toEqual(['pin5'])
    mgr.check({ ...NUMPAD_HOTKEYS, pin5: 'F12' })
    expect(mgr.failures()).toEqual([])
  })

  it('releaseAll() unregisters everything but keeps failures', () => {
    const { reg, mgr } = setup()
    reg.ownedByOthers.add('num5')
    mgr.apply(NUMPAD_HOTKEYS, true)
    expect(reg.active.size).toBeGreaterThan(0)
    mgr.releaseAll()
    expect(reg.active.size).toBe(0)
    expect(mgr.failures()).toEqual(['pin5'])
    mgr.apply(NUMPAD_HOTKEYS, true)
    expect(bases(reg)).toHaveLength(HOTKEY_ACTIONS.length - 1)
  })

  it('dispose() clears failures', () => {
    const { reg, mgr } = setup()
    reg.ownedByOthers.add('num5')
    mgr.apply(NUMPAD_HOTKEYS, true)
    mgr.dispose()
    expect(mgr.failures()).toEqual([])
  })

  describe('modifier variants', () => {
    it('registers variants with the base and releases them together', () => {
      const { reg, mgr } = setup()
      mgr.apply(NUMPAD_HOTKEYS, true)
      expect(reg.active.has('Control+F6')).toBe(true)
      expect(reg.active.has('Shift+F7')).toBe(true)
      expect(reg.active.has('Control+Shift+F6')).toBe(true)
      expect(reg.active.has('Control+num1')).toBe(true)
      expect(reg.active.has('Shift+num1')).toBe(false)
      mgr.apply(NUMPAD_HOTKEYS, false)
      expect([...reg.active.keys()].sort()).toEqual(
        ['F6', 'Control+F6', 'Shift+F6', 'Control+Shift+F6'].sort()
      )
      mgr.releaseAll()
      expect(reg.active.size).toBe(0)
    })

    it('pressing a variant fires the action', () => {
      const { reg, fired, mgr } = setup()
      mgr.apply(NUMPAD_HOTKEYS, true)
      reg.press('Shift+F6')
      reg.press('Control+num3')
      expect(fired).toEqual(['toggle', 'pin3'])
    })

    it('skips a variant that collides with an explicit binding', () => {
      const { reg, fired, mgr } = setup()
      mgr.apply({ ...NUMPAD_HOTKEYS, back: 'control+f6' }, true)
      expect(mgr.failures()).toEqual([])
      reg.press('control+f6')
      expect(fired).toEqual(['back'])
      expect(reg.active.has('Control+F6')).toBe(false)
    })

    it('does not report variant failures', () => {
      const { reg, mgr } = setup()
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      reg.ownedByOthers.add('Shift+F6')
      mgr.apply(NUMPAD_HOTKEYS, true)
      mgr.apply(NUMPAD_HOTKEYS, true)
      expect(mgr.failures()).toEqual([])
      expect(warn).toHaveBeenCalledTimes(1)
      warn.mockRestore()
    })

    it('does not register a toggle variant that another action binds, even while hidden', () => {
      const { reg, mgr } = setup()
      mgr.apply({ ...NUMPAD_HOTKEYS, back: 'Control+F6' }, false)
      expect(reg.active.has('Control+F6')).toBe(false)
      expect(reg.active.has('Shift+F6')).toBe(true)
    })

    it('moves variants when the base changes', () => {
      const { reg, mgr } = setup()
      mgr.apply(NUMPAD_HOTKEYS, false)
      mgr.apply({ ...NUMPAD_HOTKEYS, toggle: 'F8' }, false)
      expect([...reg.active.keys()].sort()).toEqual(
        ['F8', 'Control+F8', 'Shift+F8', 'Control+Shift+F8'].sort()
      )
    })

    it('hands a variant from one action to another and back', () => {
      const { reg, fired, mgr } = setup()
      mgr.apply(NUMPAD_HOTKEYS, true)
      mgr.apply({ ...NUMPAD_HOTKEYS, toggle: 'F7', cycleType: 'F9' }, true)
      reg.press('Control+F7')
      mgr.apply(NUMPAD_HOTKEYS, true)
      reg.press('Control+F7')
      expect(fired).toEqual(['toggle', 'cycleType'])
    })

    it('does not touch the toggle family on show and hide', () => {
      const log: string[] = []
      const reg = new FakeRegistrar()
      const logging: ShortcutRegistrar = {
        register: (a, cb) => (log.push(`r ${a}`), reg.register(a, cb)),
        unregister: (a) => (log.push(`u ${a}`), reg.unregister(a))
      }
      const mgr = new HotkeyManager(logging, () => {})
      mgr.apply(NUMPAD_HOTKEYS, false)
      log.length = 0
      mgr.apply(NUMPAD_HOTKEYS, true)
      mgr.apply(NUMPAD_HOTKEYS, false)
      expect(log.length).toBeGreaterThan(0)
      expect(log.filter((l) => /F6$/.test(l))).toEqual([])
    })

    it('canonicalizes modifier spellings when detecting collisions', () => {
      const { reg, mgr } = setup()
      mgr.apply({ ...NUMPAD_HOTKEYS, back: 'Ctrl+F6' }, true)
      expect(reg.active.has('Control+F6')).toBe(false)
    })

    it('does not double-register a hand-edited modifier order across hide and show', () => {
      const { reg, mgr } = setup()
      const b = { ...NUMPAD_HOTKEYS, back: 'Shift+Control+F6' }
      mgr.apply(b, true)
      mgr.apply(b, false)
      mgr.apply(b, true)
      expect(mgr.failures()).toEqual([])
      const keys = [...reg.active.keys()].map((k) => k.toLowerCase())
      expect(new Set(keys).size).toBe(keys.length)
      expect(reg.active.has('Shift+Control+F6')).toBe(true)
      expect(reg.active.has('Control+Shift+F6')).toBe(false)
    })
  })
})
