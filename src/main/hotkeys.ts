import { HOTKEY_ACTIONS, type HotkeyAction, type HotkeyBindings } from '@shared/hotkeys'

export interface ShortcutRegistrar {
  /** Returns false when the key could not be registered. */
  register(accelerator: string, cb: () => void): boolean
  unregister(accelerator: string): void
}

export class HotkeyManager {
  /** accelerator -> action, for keys currently registered by us */
  private registered = new Map<string, HotkeyAction>()
  private failed = new Set<HotkeyAction>()

  constructor(
    private readonly registrar: ShortcutRegistrar,
    private readonly onAction: (action: HotkeyAction) => void
  ) {}

  apply(bindings: HotkeyBindings, panelVisible: boolean): void {
    const wanted = new Map<string, HotkeyAction>()
    for (const action of HOTKEY_ACTIONS) {
      if (action !== 'toggle' && !panelVisible) continue
      const accelerator = bindings[action]
      if (!accelerator || wanted.has(accelerator)) {
        this.failed.add(action)
        continue
      }
      wanted.set(accelerator, action)
    }

    for (const [accelerator, action] of this.registered) {
      if (wanted.get(accelerator) !== action) {
        this.registrar.unregister(accelerator)
        this.registered.delete(accelerator)
      }
    }

    for (const [accelerator, action] of wanted) {
      if (this.registered.get(accelerator) === action) {
        this.failed.delete(action)
        continue
      }
      if (this.registrar.register(accelerator, () => this.onAction(action))) {
        this.registered.set(accelerator, action)
        this.failed.delete(action)
      } else {
        this.failed.add(action)
      }
    }
  }

  check(bindings: HotkeyBindings): void {
    const seen = new Set<string>()
    for (const action of HOTKEY_ACTIONS) {
      const accelerator = bindings[action]
      if (!accelerator || seen.has(accelerator)) {
        this.failed.add(action)
        continue
      }
      seen.add(accelerator)
      if (this.registered.get(accelerator) === action) continue
      if (this.registrar.register(accelerator, () => {})) {
        this.registrar.unregister(accelerator)
        this.failed.delete(action)
      } else {
        this.failed.add(action)
      }
    }
  }

  failures(): HotkeyAction[] {
    return HOTKEY_ACTIONS.filter((a) => this.failed.has(a))
  }

  dispose(): void {
    for (const accelerator of this.registered.keys()) this.registrar.unregister(accelerator)
    this.registered.clear()
  }
}
