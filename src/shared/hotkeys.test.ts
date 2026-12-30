import { describe, expect, it } from 'vitest'
import {
  acceleratorLabel,
  DEFAULT_HOTKEYS,
  duplicateBindings,
  NUMPAD_HOTKEYS,
  canonicalAccelerator,
  modifierVariants,
  variantCollisions,
  HOTKEY_ACTIONS,
  hotkeyToEvent,
  keyEventToAccelerator
} from './hotkeys'
import { hotkeyLabel } from './i18n'
import { en } from './i18n/en'

const DEFAULT_KEYS: Record<string, string> = {
  KeyG: 'g',
  KeyL: 'l',
  Digit4: '4',
  BracketLeft: '[',
  Space: ' '
}

const key = (
  code: string,
  mods: Partial<Record<'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey', boolean>> & {
    key?: string
  } = {}
) => ({
  code,
  key: DEFAULT_KEYS[code] ?? code,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  ...mods
})

describe('defaults', () => {
  it('binds every action to a distinct key', () => {
    const keys = HOTKEY_ACTIONS.map((a) => DEFAULT_HOTKEYS[a])
    expect(new Set(keys).size).toBe(HOTKEY_ACTIONS.length)
    expect(DEFAULT_HOTKEYS.toggle).toBe('F6')
    expect(DEFAULT_HOTKEYS.pin1).toBe('Alt+1')
    expect(DEFAULT_HOTKEYS.nextPage).toBe('Alt+0')
    expect(DEFAULT_HOTKEYS.nextLineup).toBe('Alt+=')
    expect(DEFAULT_HOTKEYS.prevLineup).toBe('Alt+-')
    expect(DEFAULT_HOTKEYS.back).toBe('Alt+Backspace')
  })
  it('keeps the numpad layout as a preset with distinct keys', () => {
    const keys = HOTKEY_ACTIONS.map((a) => NUMPAD_HOTKEYS[a])
    expect(new Set(keys).size).toBe(HOTKEY_ACTIONS.length)
    expect(NUMPAD_HOTKEYS.pin1).toBe('num1')
    expect(NUMPAD_HOTKEYS.back).toBe('numdec')
  })
})

describe('callout map hotkey', () => {
  it('binds the callout map to F8 in both presets', () => {
    expect(DEFAULT_HOTKEYS.toggleCallouts).toBe('F8')
    expect(NUMPAD_HOTKEYS.toggleCallouts).toBe('F8')
    expect(hotkeyToEvent('toggleCallouts')).toEqual({ kind: 'toggleCallouts' })
    expect(modifierVariants('F8')).toEqual(['Control+F8', 'Shift+F8', 'Control+Shift+F8'])
  })
})

describe('hotkeyToEvent', () => {
  it('maps pin actions to openPin with the number', () => {
    expect(hotkeyToEvent('pin7')).toEqual({ kind: 'openPin', n: 7 })
  })
  it('maps the other actions', () => {
    expect(hotkeyToEvent('toggle')).toEqual({ kind: 'toggle' })
    expect(hotkeyToEvent('cycleType')).toEqual({ kind: 'cycleType' })
    expect(hotkeyToEvent('nextPage')).toEqual({ kind: 'nextPage' })
    expect(hotkeyToEvent('nextLineup')).toEqual({ kind: 'nextLineup' })
    expect(hotkeyToEvent('prevLineup')).toEqual({ kind: 'prevLineup' })
    expect(hotkeyToEvent('back')).toEqual({ kind: 'back' })
  })
})

describe('keyEventToAccelerator', () => {
  it('maps numpad, function, letter and digit keys', () => {
    expect(keyEventToAccelerator(key('Numpad3'))).toBe('num3')
    expect(keyEventToAccelerator(key('NumpadAdd'))).toBe('numadd')
    expect(keyEventToAccelerator(key('NumpadSubtract'))).toBe('numsub')
    expect(keyEventToAccelerator(key('NumpadDecimal'))).toBe('numdec')
    expect(keyEventToAccelerator(key('F10'))).toBe('F10')
    expect(keyEventToAccelerator(key('KeyG'))).toBe('G')
    expect(keyEventToAccelerator(key('Digit4'))).toBe('4')
    expect(keyEventToAccelerator(key('ArrowUp'))).toBe('Up')
    expect(keyEventToAccelerator(key('BracketLeft'))).toBe('[')
  })
  it('binds letters and punctuation by character, not key position', () => {
    expect(keyEventToAccelerator(key('KeyQ', { key: 'a' }))).toBe('A')
    expect(keyEventToAccelerator(key('KeyQ', { key: 'я' }))).toBeNull()
    expect(keyEventToAccelerator(key('BracketLeft', { key: 'ü' }))).toBeNull()
    expect(keyEventToAccelerator(key('Slash', { key: ';' }))).toBe(';')
  })
  it('maps numpad 0 and F24', () => {
    expect(keyEventToAccelerator(key('Numpad0'))).toBe('num0')
    expect(keyEventToAccelerator(key('F24'))).toBe('F24')
  })
  it('prefixes Super for the meta key', () => {
    expect(keyEventToAccelerator(key('KeyG', { metaKey: true }))).toBe('Super+G')
  })
  it('prefixes modifiers in a fixed order', () => {
    expect(
      keyEventToAccelerator(key('KeyL', { shiftKey: true, ctrlKey: true, altKey: true }))
    ).toBe('Control+Alt+Shift+L')
  })
  it('returns null for modifier-only presses, Escape and unknown keys', () => {
    expect(keyEventToAccelerator(key('ShiftLeft'))).toBeNull()
    expect(keyEventToAccelerator(key('Escape'))).toBeNull()
    expect(keyEventToAccelerator(key('IntlRo'))).toBeNull()
  })
})

describe('acceleratorLabel', () => {
  it('makes numpad names readable', () => {
    expect(acceleratorLabel('num1')).toBe('Num 1')
    expect(acceleratorLabel('numadd')).toBe('Num +')
    expect(acceleratorLabel('numsub')).toBe('Num -')
    expect(acceleratorLabel('numdec')).toBe('Num .')
    expect(acceleratorLabel('Control+num2')).toBe('Ctrl+Num 2')
    expect(acceleratorLabel('F6')).toBe('F6')
  })
  it('labels every default hotkey', () => {
    for (const a of HOTKEY_ACTIONS)
      expect(acceleratorLabel(DEFAULT_HOTKEYS[a]).length).toBeGreaterThan(0)
  })
  it('labels all modifiers', () => {
    expect(acceleratorLabel('Control+Alt+Shift+Super+num1')).toBe('Ctrl+Alt+Shift+Win+Num 1')
  })
})

describe('duplicateBindings', () => {
  it('returns no actions for the defaults', () => {
    expect(duplicateBindings(DEFAULT_HOTKEYS)).toEqual([])
  })
  it('returns every action that shares a key, case-insensitively', () => {
    expect(duplicateBindings({ ...DEFAULT_HOTKEYS, back: 'ALT+1' })).toEqual(['pin1', 'back'])
  })
  it('reports every member of a three-way collision', () => {
    expect(duplicateBindings({ ...DEFAULT_HOTKEYS, back: 'ALT+1', toggle: 'alt+1' })).toEqual([
      'toggle',
      'pin1',
      'back'
    ])
  })
  it('ignores whitespace differences', () => {
    expect(duplicateBindings({ ...DEFAULT_HOTKEYS, back: ' Alt+1 ' })).toEqual(['pin1', 'back'])
  })
  it('treats empty bindings as unbound', () => {
    expect(duplicateBindings({ ...DEFAULT_HOTKEYS, back: '', toggle: '  ' })).toEqual([])
  })
})

describe('modifierVariants', () => {
  it('gives Ctrl, Shift and both for function keys', () => {
    expect(modifierVariants('F6')).toEqual(['Control+F6', 'Shift+F6', 'Control+Shift+F6'])
    expect(modifierVariants('F24')).toHaveLength(3)
  })
  it('gives only Ctrl for numpad digits and the decimal key', () => {
    for (const k of ['num0', 'num9', 'numdec'])
      expect(modifierVariants(k)).toEqual([`Control+${k}`])
  })
  it('gives all variants for numpad operator keys', () => {
    for (const k of ['numadd', 'numsub', 'nummult', 'numdiv'])
      expect(modifierVariants(k)).toEqual([`Control+${k}`, `Shift+${k}`, `Control+Shift+${k}`])
  })
  it('gives Ctrl and Shift variants for Alt plus a digit, =, - or Backspace', () => {
    for (const k of ['0', '5', '9', '=', '-', 'Backspace'])
      expect(modifierVariants(`Alt+${k}`)).toEqual([
        `Control+Alt+${k}`,
        `Alt+Shift+${k}`,
        `Control+Alt+Shift+${k}`
      ])
  })
  it('gives nothing for Alt with other keys or extra modifiers', () => {
    for (const k of ['Alt+A', 'Alt+F6', 'Alt+Space', 'Control+Alt+1', 'Alt+Shift+1', 'Shift+Alt+1'])
      expect(modifierVariants(k)).toEqual([])
  })
  it('gives nothing otherwise', () => {
    for (const k of ['A', '5', '-', 'Home', 'Up', 'Control+F6', 'Shift+num1', 'F25', ''])
      expect(modifierVariants(k)).toEqual([])
  })
})

describe('canonicalAccelerator', () => {
  it('canonicalizes modifier spellings and keeps the key', () => {
    expect(canonicalAccelerator('Ctrl+F6')).toBe('Control+F6')
    expect(canonicalAccelerator('CommandOrControl+a')).toBe('Control+a')
    expect(canonicalAccelerator('CmdOrCtrl+Shift+num1')).toBe('Control+Shift+num1')
    expect(canonicalAccelerator('Cmd+X')).toBe('Super+X')
    expect(canonicalAccelerator('Meta+X')).toBe('Super+X')
    expect(canonicalAccelerator('Option+X')).toBe('Alt+X')
    expect(canonicalAccelerator('Shift+Control+F6')).toBe('Control+Shift+F6')
    expect(canonicalAccelerator('Super+Shift+Alt+Ctrl+X')).toBe('Control+Alt+Shift+Super+X')
    expect(canonicalAccelerator('Ctrl+Control+F6')).toBe('Control+F6')
    expect(canonicalAccelerator('F6')).toBe('F6')
    expect(canonicalAccelerator('Control+F6')).toBe('Control+F6')
  })
})

describe('variantCollisions', () => {
  it('reports variants taken by another action', () => {
    expect(variantCollisions({ ...DEFAULT_HOTKEYS, back: 'ctrl+f6' })).toEqual([
      { action: 'toggle', variant: 'Control+F6', owner: 'back' }
    ])
  })
  it('reports nothing for the defaults', () => {
    expect(variantCollisions(DEFAULT_HOTKEYS)).toEqual([])
  })
})

describe('modifier order', () => {
  it('detects duplicates regardless of modifier order', () => {
    const b = { ...DEFAULT_HOTKEYS, toggle: 'Control+Shift+F9', back: 'Shift+Control+F9' }
    expect(duplicateBindings(b)).toEqual(['toggle', 'back'])
  })
})

describe('hotkeyLabel', () => {
  it('names the number keys for both views they open', () => {
    expect(
      HOTKEY_ACTIONS.filter((a) => a.startsWith('pin')).map((a) => hotkeyLabel(en, a))
    ).toEqual(Array.from({ length: 9 }, (_, i) => `Open number ${i + 1}`))
    expect(hotkeyLabel(en, 'nextPage')).toBe('Next page')
    expect(hotkeyLabel(en, 'back')).toBe('Back')
  })

  it('labels every action, each differently', () => {
    const labels = HOTKEY_ACTIONS.map((a) => hotkeyLabel(en, a))
    expect(labels.every((l) => l.trim() !== '')).toBe(true)
    expect(new Set(labels).size).toBe(labels.length)
  })
})
