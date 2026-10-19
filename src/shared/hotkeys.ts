import type { OverlayEvent } from './overlay-state'

export type PinAction =
  'pin1' | 'pin2' | 'pin3' | 'pin4' | 'pin5' | 'pin6' | 'pin7' | 'pin8' | 'pin9'

export type HotkeyAction =
  | 'toggle'
  | 'cycleType'
  | 'toggleCallouts'
  | PinAction
  | 'nextPage'
  | 'nextLineup'
  | 'prevLineup'
  | 'back'

export const HOTKEY_ACTIONS: readonly HotkeyAction[] = [
  'toggle',
  'cycleType',
  'toggleCallouts',
  'pin1',
  'pin2',
  'pin3',
  'pin4',
  'pin5',
  'pin6',
  'pin7',
  'pin8',
  'pin9',
  'nextPage',
  'nextLineup',
  'prevLineup',
  'back'
]

export type HotkeyBindings = Record<HotkeyAction, string>

/** For keyboards without a numpad: Alt plus the number row. */
export const DEFAULT_HOTKEYS: HotkeyBindings = {
  toggle: 'F6',
  cycleType: 'F7',
  toggleCallouts: 'F8',
  pin1: 'Alt+1',
  pin2: 'Alt+2',
  pin3: 'Alt+3',
  pin4: 'Alt+4',
  pin5: 'Alt+5',
  pin6: 'Alt+6',
  pin7: 'Alt+7',
  pin8: 'Alt+8',
  pin9: 'Alt+9',
  nextPage: 'Alt+0',
  nextLineup: 'Alt+=',
  prevLineup: 'Alt+-',
  back: 'Alt+Backspace'
}

/** The original numpad layout; also offered as a preset in Settings. */
export const NUMPAD_HOTKEYS: HotkeyBindings = {
  toggle: 'F6',
  cycleType: 'F7',
  toggleCallouts: 'F8',
  pin1: 'num1',
  pin2: 'num2',
  pin3: 'num3',
  pin4: 'num4',
  pin5: 'num5',
  pin6: 'num6',
  pin7: 'num7',
  pin8: 'num8',
  pin9: 'num9',
  nextPage: 'num0',
  nextLineup: 'numadd',
  prevLineup: 'numsub',
  back: 'numdec'
}

export const HOTKEY_LABELS: Record<HotkeyAction, string> = {
  toggle: 'Show / hide panel',
  cycleType: 'Cycle utility type',
  toggleCallouts: 'Show / hide callout map',
  // A number opens a landing spot on the radar, or a throw position in the throw view.
  pin1: 'Open number 1',
  pin2: 'Open number 2',
  pin3: 'Open number 3',
  pin4: 'Open number 4',
  pin5: 'Open number 5',
  pin6: 'Open number 6',
  pin7: 'Open number 7',
  pin8: 'Open number 8',
  pin9: 'Open number 9',
  nextPage: 'Next page',
  nextLineup: 'Next lineup at spot',
  prevLineup: 'Previous lineup at spot',
  back: 'Back'
}

export function hotkeyToEvent(action: HotkeyAction): OverlayEvent {
  switch (action) {
    case 'pin1':
    case 'pin2':
    case 'pin3':
    case 'pin4':
    case 'pin5':
    case 'pin6':
    case 'pin7':
    case 'pin8':
    case 'pin9':
      return { kind: 'openPin', n: Number(action.slice(3)) }
    case 'toggle':
      return { kind: 'toggle' }
    case 'cycleType':
      return { kind: 'cycleType' }
    case 'toggleCallouts':
      return { kind: 'toggleCallouts' }
    case 'nextPage':
      return { kind: 'nextPage' }
    case 'nextLineup':
      return { kind: 'nextLineup' }
    case 'prevLineup':
      return { kind: 'prevLineup' }
    case 'back':
      return { kind: 'back' }
    default: {
      const unhandled: never = action
      throw new Error(`Unhandled hotkey action: ${String(unhandled)}`)
    }
  }
}

const NAMED_CODES: Record<string, string> = {
  NumpadAdd: 'numadd',
  NumpadSubtract: 'numsub',
  NumpadMultiply: 'nummult',
  NumpadDivide: 'numdiv',
  NumpadDecimal: 'numdec',
  Space: 'Space',
  Backspace: 'Backspace',
  Delete: 'Delete',
  Insert: 'Insert',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right'
}

export interface KeyLike {
  code: string
  key: string
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
  metaKey: boolean
}

const PUNCTUATION_CODES = new Set([
  'Minus',
  'Equal',
  'BracketLeft',
  'BracketRight',
  'Backslash',
  'Semicolon',
  'Quote',
  'Comma',
  'Period',
  'Slash',
  'Backquote'
])
const PUNCTUATION_KEYS = new Set(['-', '=', '[', ']', '\\', ';', "'", ',', '.', '/', '`'])

// Electron global shortcuts bind letters and punctuation by the character on the user's current
// layout, while KeyboardEvent.code is the US-QWERTY physical position. So letters and punctuation
// use e.key; keys with no layout-dependent character (numpad, F-keys, digits, arrows, Space, ...)
// use e.code.
function keyName(e: KeyLike): string | null {
  const code = e.code
  if (/^Key[A-Z]$/.test(code)) return /^[a-zA-Z]$/.test(e.key) ? e.key.toUpperCase() : null
  if (PUNCTUATION_CODES.has(code)) return PUNCTUATION_KEYS.has(e.key) ? e.key : null
  let m = /^Numpad([0-9])$/.exec(code)
  if (m) return `num${m[1]}`
  m = /^F([1-9]|1[0-9]|2[0-4])$/.exec(code)
  if (m) return code
  m = /^Digit([0-9])$/.exec(code)
  if (m) return m[1]
  return NAMED_CODES[code] ?? null
}

export function keyEventToAccelerator(e: KeyLike): string | null {
  const name = keyName(e)
  if (!name) return null
  const mods = [
    e.ctrlKey ? 'Control' : null,
    e.altKey ? 'Alt' : null,
    e.shiftKey ? 'Shift' : null,
    e.metaKey ? 'Super' : null
  ].filter((m): m is string => m !== null)
  return [...mods, name].join('+')
}

const LABEL_PARTS: Record<string, string> = {
  numadd: 'Num +',
  numsub: 'Num -',
  nummult: 'Num *',
  numdiv: 'Num /',
  numdec: 'Num .',
  Control: 'Ctrl',
  Super: 'Win'
}

export function acceleratorLabel(accelerator: string): string {
  return accelerator
    .split('+')
    .map((part) => {
      const num = /^num([0-9])$/.exec(part)
      if (num) return `Num ${num[1]}`
      return LABEL_PARTS[part] ?? part
    })
    .join('+')
}

/** Actions whose key is also used by another action (case-insensitive). */
export function duplicateBindings(bindings: HotkeyBindings): HotkeyAction[] {
  const firstByKey = new Map<string, HotkeyAction>()
  const dups = new Set<HotkeyAction>()
  for (const action of HOTKEY_ACTIONS) {
    const key = acceleratorId(bindings[action] ?? '')
    if (key === '') continue
    const first = firstByKey.get(key)
    if (first) {
      dups.add(first)
      dups.add(action)
    } else {
      firstByKey.set(key, action)
    }
  }
  return HOTKEY_ACTIONS.filter((a) => dups.has(a))
}

const NUMPAD_DIGIT_OR_DECIMAL = /^num([0-9]|dec)$/i
const NUMPAD_OPERATOR = /^num(add|sub|mult|div)$/i
const ALT_KEY = /^Alt\+([0-9]|=|-|Backspace)$/i
const FUNCTION_KEY = /^F([1-9]|1[0-9]|2[0-4])$/i

/**
 * Extra accelerators that make a plain key keep working while the player holds Ctrl (crouch) or
 * Shift (walk). Windows needs an exact modifier match for global hotkeys. Shift plus numpad
 * digits or the decimal key can never fire (Num Lock makes Windows turn them into navigation
 * keys), so those only get Control. The operator keys (+ - * /) are not affected by Num Lock and
 * get the full set, like function keys. Alt plus a digit, = , - or Backspace gets the Ctrl and
 * Shift variants too (the number-row layout), since Alt alone is not held while crouching.
 */
export function modifierVariants(accelerator: string): string[] {
  const key = accelerator.trim()
  if (FUNCTION_KEY.test(key) || NUMPAD_OPERATOR.test(key))
    return [`Control+${key}`, `Shift+${key}`, `Control+Shift+${key}`]
  if (NUMPAD_DIGIT_OR_DECIMAL.test(key)) return [`Control+${key}`]
  const alt = ALT_KEY.exec(key)
  if (alt) {
    const k = alt[1]
    return [`Control+Alt+${k}`, `Alt+Shift+${k}`, `Control+Alt+Shift+${k}`]
  }
  return []
}

const MODIFIER_ALIASES: Record<string, string> = {
  ctrl: 'Control',
  control: 'Control',
  commandorcontrol: 'Control',
  cmdorctrl: 'Control',
  cmd: 'Super',
  command: 'Super',
  meta: 'Super',
  super: 'Super',
  option: 'Alt',
  alt: 'Alt',
  shift: 'Shift'
}

const MODIFIER_ORDER = ['Control', 'Alt', 'Shift', 'Super']

function modifierRank(m: string): number {
  const i = MODIFIER_ORDER.indexOf(m)
  return i === -1 ? MODIFIER_ORDER.length : i
}

/**
 * Rewrites modifier spellings to one canonical form (deduplicated, ordered Control, Alt, Shift,
 * Super, like keyEventToAccelerator); the key part is left as is.
 */
export function canonicalAccelerator(accelerator: string): string {
  const parts = accelerator.split('+').map((p) => p.trim())
  const key = parts.pop() ?? ''
  const mods = [...new Set(parts.map((m) => MODIFIER_ALIASES[m.toLowerCase()] ?? m))]
  mods.sort((a, b) => modifierRank(a) - modifierRank(b))
  return [...mods, key].join('+')
}

/** Case-insensitive identity of an accelerator, as the OS sees it. */
export function acceleratorId(accelerator: string): string {
  return canonicalAccelerator(accelerator).toLowerCase()
}

export interface VariantCollision {
  /** The action whose key this variant belongs to */
  action: HotkeyAction
  variant: string
  /** The action that explicitly binds the variant */
  owner: HotkeyAction
}

/** Modifier variants that are skipped because another action explicitly binds them. */
export function variantCollisions(bindings: HotkeyBindings): VariantCollision[] {
  const owners = new Map<string, HotkeyAction>()
  for (const action of HOTKEY_ACTIONS) {
    const accelerator = bindings[action]
    if (accelerator && !owners.has(acceleratorId(accelerator)))
      owners.set(acceleratorId(accelerator), action)
  }
  const out: VariantCollision[] = []
  for (const action of HOTKEY_ACTIONS) {
    const base = bindings[action]
    if (!base || owners.get(acceleratorId(base)) !== action) continue
    for (const variant of modifierVariants(base)) {
      const owner = owners.get(acceleratorId(variant))
      if (owner && owner !== action) out.push({ action, variant, owner })
    }
  }
  return out
}
