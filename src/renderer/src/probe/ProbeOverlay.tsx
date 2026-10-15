import { Fragment, useEffect, useState } from 'react'
import { PROBE_KEYS, type ProbeState } from '@shared/probe'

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
          {PROBE_KEYS.map((k) => (
            <Fragment key={k.key}>
              <dt>{k.label}</dt>
              <dd>{state.counts[k.key]}</dd>
            </Fragment>
          ))}
          <dt>Mode</dt>
          <dd>{state.mode === 'overlay' ? 'Overlay' : 'Second monitor'}</dd>
        </dl>
      )}
      <p className="hint">The clock should keep ticking. F6 hides this panel.</p>
      <p className="diag">
        Panel {window.innerWidth}x{window.innerHeight}, pixel ratio {window.devicePixelRatio}
      </p>
    </div>
  )
}
