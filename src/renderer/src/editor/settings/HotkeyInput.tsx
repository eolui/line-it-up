import { useEffect, useId, useState } from 'react'
import { acceleratorLabel, keyEventToAccelerator } from '@shared/hotkeys'
import { useT } from '../../shared/i18n'

interface Props {
  value: string
  /** Action name, used for the accessible label. */
  label: string
  problem: string | null
  /** Failure from saving this binding. */
  error?: string | null
  /** Non-blocking warning about the chosen key. */
  warning?: string | null
  /** Muted informational note under the key. */
  note?: string | null
  onChange: (accelerator: string) => void
}

export function HotkeyInput({
  value,
  label,
  problem,
  error = null,
  warning = null,
  note = null,
  onChange
}: Props): React.JSX.Element {
  const t = useT()
  const [capturing, setCapturing] = useState(false)
  const [hint, setHint] = useState<string | null>(null)
  const statusId = useId()
  const warningId = useId()
  const noteId = useId()
  const status = hint ?? error ?? problem ?? (capturing ? t.hotkeys.escCancels : null)

  useEffect(() => {
    if (!capturing) return
    const set = (suspended: boolean): void => {
      window.api
        .setHotkeysSuspended(suspended)
        .catch((err) => console.error('setHotkeysSuspended failed', err))
    }
    set(true)
    return () => set(false)
  }, [capturing])

  const stop = (): void => {
    setCapturing(false)
    setHint(null)
  }

  const shown = value ? acceleratorLabel(value) : t.hotkeys.notSet
  const describedBy = [status ? statusId : null, warning ? warningId : null, note ? noteId : null]
    .filter((id): id is string => id !== null)
    .join(' ')
  return (
    <span className="hotkey">
      <button
        type="button"
        className={`key${capturing ? ' capturing' : ''}${problem || error ? ' bad' : ''}`}
        aria-label={capturing ? t.hotkeys.pressLabel(label) : `${label}: ${shown}`}
        aria-pressed={capturing}
        aria-describedby={describedBy || undefined}
        onClick={() => setCapturing(true)}
        onBlur={stop}
        onKeyDown={(e) => {
          if (!capturing || e.code === 'Tab') return
          e.preventDefault()
          if (e.code === 'Escape') {
            stop()
            return
          }
          const accelerator = keyEventToAccelerator(e)
          if (accelerator) {
            onChange(accelerator)
            stop()
          } else if (!/^(Shift|Control|Alt|Meta)/.test(e.code)) {
            setHint(t.hotkeys.cantUse)
          }
        }}
      >
        {capturing ? t.hotkeys.press : shown}
      </button>
      {/* Always rendered so screen readers announce changes to it. */}
      <span
        id={statusId}
        className={capturing && !hint ? 'muted' : 'error'}
        role={error && status === error ? 'alert' : 'status'}
      >
        {status}
      </span>
      {warning && (
        <span id={warningId} className="warn">
          {warning}
        </span>
      )}
      {note && (
        <span id={noteId} className="muted note">
          {note}
        </span>
      )}
    </span>
  )
}
