import {
  acceleratorId,
  HOTKEY_ACTIONS,
  modifierVariants,
  type HotkeyAction,
  type HotkeyBindings
} from '@shared/hotkeys'

export interface ShortcutRegistrar {
  /** Returns false when the key could not be registered. */
  register(accelerator: string, cb: () => void): boolean
  unregister(accelerator: string): void
}

interface Held {
  accelerator: string
  action: HotkeyAction
  /** true for a Ctrl/Shift variant of the action's base accelerator */
  variant?: boolean
}

/** Electron treats accelerators case-insensitively; modifier spellings are canonicalized. */
function norm(accelerator: string): string {
  return acceleratorId(accelerator)
}

export class HotkeyManager {
  /** normalized accelerator -> what we registered (original string, action) */
  private registered = new Map<string, Held>()
  private failed = new Set<HotkeyAction>()
  private warned = new Set<string>()

  constructor(
    private readonly registrar: ShortcutRegistrar,
    private readonly onAction: (action: HotkeyAction) => void
  ) {}

  private tryRegister(accelerator: string, cb: () => void): boolean {
    try {
      return this.registrar.register(accelerator, cb)
    } catch {
      return false
    }
  }

  private tryUnregister(accelerator: string): void {
    try {
      this.registrar.unregister(accelerator)
    } catch {
      // ignore: the key is no longer tracked either way
    }
  }

  /**
   * Registers what is needed for the current visibility and releases the rest.
   * Only updates failure state for actions it attempts; call check(bindings)
   * after bindings change to refresh failures for the others.
   */
  apply(bindings: HotkeyBindings, panelVisible: boolean): void {
    const wanted = new Map<string, Held>()
    for (const action of HOTKEY_ACTIONS) {
      if (action !== 'toggle' && !panelVisible) continue
      const accelerator = bindings[action]
      const key = accelerator ? norm(accelerator) : ''
      if (!key) continue
      if (wanted.has(key)) {
        this.failed.add(action)
        continue
      }
      wanted.set(key, { accelerator, action })
    }

    // Modifier variants: skipped when they collide with any explicit binding.
    const explicit = new Set<string>()
    for (const action of HOTKEY_ACTIONS) {
      const accelerator = bindings[action]
      if (accelerator) explicit.add(norm(accelerator))
    }
    const baseOf = new Map<HotkeyAction, string>()
    for (const { accelerator, action } of wanted.values()) baseOf.set(action, accelerator)
    for (const action of HOTKEY_ACTIONS) {
      const base = baseOf.get(action)
      if (!base) continue
      for (const accelerator of modifierVariants(base)) {
        const key = norm(accelerator)
        if (explicit.has(key)) continue
        wanted.set(key, { accelerator, action, variant: true })
      }
    }

    for (const [key, held] of [...this.registered]) {
      const want = wanted.get(key)
      if (
        !want ||
        want.action !== held.action ||
        want.accelerator !== held.accelerator ||
        !!want.variant !== !!held.variant
      ) {
        this.tryUnregister(held.accelerator)
        this.registered.delete(key)
      }
    }

    for (const [key, { accelerator, action, variant }] of wanted) {
      if (this.registered.has(key)) {
        if (!variant) this.failed.delete(action)
        continue
      }
      const ok = this.tryRegister(accelerator, () => {
        try {
          this.onAction(action)
        } catch (err) {
          console.error('[hotkeys] action failed', err)
        }
      })
      if (ok) {
        this.registered.set(key, { accelerator, action, variant })
        if (!variant) this.failed.delete(action)
      } else if (variant) {
        if (!this.warned.has(key)) {
          this.warned.add(key)
          console.warn(`[hotkeys] could not register ${accelerator} (modifier variant)`)
        }
      } else {
        this.failed.add(action)
      }
    }
  }

  check(bindings: HotkeyBindings): void {
    const seen = new Set<string>()
    for (const action of HOTKEY_ACTIONS) {
      const accelerator = bindings[action]
      const key = accelerator ? norm(accelerator) : ''
      if (!key) continue
      if (seen.has(key)) {
        this.failed.add(action)
        continue
      }
      seen.add(key)
      if (this.registered.has(key)) {
        this.failed.delete(action)
        continue
      }
      if (this.tryRegister(accelerator, () => {})) {
        this.tryUnregister(accelerator)
        this.failed.delete(action)
      } else {
        this.failed.add(action)
      }
    }
  }

  failures(): HotkeyAction[] {
    return HOTKEY_ACTIONS.filter((a) => this.failed.has(a))
  }

  /** Unregisters every key but keeps failure state (used while the editor captures a key). */
  releaseAll(): void {
    for (const { accelerator } of this.registered.values()) this.tryUnregister(accelerator)
    this.registered.clear()
  }

  dispose(): void {
    this.releaseAll()
    this.failed.clear()
  }
}
