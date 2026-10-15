import { describe, expect, it } from 'vitest'
import {
  acceleratorLabel,
  DEFAULT_HOTKEYS,
  HOTKEY_ACTIONS,
  hotkeyToEvent,
  keyEventToAccelerator
} from './hotkeys'

const key = (
  code: string,
  mods: Partial<Record<'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey', boolean>> = {}
) => ({
  code,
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
    expect(DEFAULT_HOTKEYS.pin1).toBe('num1')
    expect(DEFAULT_HOTKEYS.back).toBe('numdec')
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
  it('prefixes modifiers in a fixed order', () => {
    expect(keyEventToAccelerator(key('KeyL', { shiftKey: true, ctrlKey: true, altKey: true }))).toBe(
      'Control+Alt+Shift+L'
    )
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
})
