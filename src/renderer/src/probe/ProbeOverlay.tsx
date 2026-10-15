import { useEffect, useState } from 'react'
import type { ProbeState } from '@shared/probe'

export function ProbeOverlay(): React.JSX.Element {
  const [state, setState] = useState<ProbeState | null>(null)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 250)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    void window.probe.getState().then(setState)
    return window.probe.onState(setState)
  }, [])

  return (
    <div className="probe-panel">
      <h1>CS2 Lineups overlay test</h1>
      <div className="clock">{now.toLocaleTimeString()}</div>
      {state && (
        <dl>
          <dt>F6 presses</dt>
          <dd>{state.counts.f6}</dd>
          <dt>F7 presses</dt>
          <dd>{state.counts.f7}</dd>
          <dt>Num 1 presses</dt>
          <dd>{state.counts.num1}</dd>
          <dt>Panel has focus</dt>
          <dd className={state.overlayFocused ? 'bad' : 'good'}>
            {state.overlayFocused ? 'YES (bad)' : 'no (good)'}
          </dd>
          <dt>Mode</dt>
          <dd>{state.mode === 'overlay' ? 'Overlay' : 'Second monitor'}</dd>
        </dl>
      )}
      <p className="hint">The clock should keep ticking. F6 hides this panel.</p>
    </div>
  )
}
