import { useEffect, useState } from 'react'
import { acceleratorLabel, keyEventToAccelerator } from '@shared/hotkeys'

interface Props {
  value: string
  problem: string | null
  onChange: (accelerator: string) => void
}

export function HotkeyInput({ value, problem, onChange }: Props): React.JSX.Element {
  const [capturing, setCapturing] = useState(false)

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

  return (
    <span className="hotkey">
      <button
        type="button"
        className={`key${capturing ? ' capturing' : ''}${problem ? ' bad' : ''}`}
        onClick={() => setCapturing(true)}
        onBlur={() => setCapturing(false)}
        onKeyDown={(e) => {
          if (!capturing || e.code === 'Tab') return
          e.preventDefault()
          if (e.code === 'Escape') {
            setCapturing(false)
            return
          }
          const accelerator = keyEventToAccelerator(e)
          if (accelerator) {
            onChange(accelerator)
            setCapturing(false)
          }
        }}
      >
        {capturing ? 'Press a key...' : value ? acceleratorLabel(value) : 'Not set'}
      </button>
      {problem && <span className="error">{problem}</span>}
    </span>
  )
}
