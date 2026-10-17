import { useEffect, useId, useState } from 'react'
import { acceleratorLabel, keyEventToAccelerator } from '@shared/hotkeys'

interface Props {
  value: string
  /** Action name, used for the accessible label. */
  label: string
  problem: string | null
  onChange: (accelerator: string) => void
}

export function HotkeyInput({ value, label, problem, onChange }: Props): React.JSX.Element {
  const [capturing, setCapturing] = useState(false)
  const [hint, setHint] = useState<string | null>(null)
  const messageId = useId()
  const message = hint ?? problem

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

  const shown = value ? acceleratorLabel(value) : 'Not set'
  return (
    <span className="hotkey">
      <button
        type="button"
        className={`key${capturing ? ' capturing' : ''}${problem ? ' bad' : ''}`}
        aria-label={`${label}: ${shown}`}
        aria-pressed={capturing}
        aria-describedby={message ? messageId : undefined}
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
            setHint("That key can't be used.")
          }
        }}
      >
        {capturing ? 'Press a key (Esc to cancel)' : shown}
      </button>
      {message && (
        <span id={messageId} className="error">
          {message}
        </span>
      )}
    </span>
  )
}
