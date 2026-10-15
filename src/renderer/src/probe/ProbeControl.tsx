import { useEffect, useState } from 'react'
import type { DisplayInfo } from '@shared/displays'
import { CORNERS, type Corner } from '@shared/panel-bounds'
import type { ProbeMode, ProbeState } from '@shared/probe'

export function ProbeControl(): React.JSX.Element {
  const [state, setState] = useState<ProbeState | null>(null)
  const [displays, setDisplays] = useState<DisplayInfo[]>([])
  const [mode, setMode] = useState<ProbeMode>('overlay')
  const [displayId, setDisplayId] = useState<number | null>(null)
  const [corner, setCorner] = useState<Corner>('top-right')

  useEffect(() => {
    void window.probe.getState().then((s) => {
      setState(s)
      setMode(s.mode)
      setDisplayId(s.displayId)
      setCorner(s.corner)
    })
    void window.probe.displays().then(setDisplays)
    return window.probe.onState(setState)
  }, [])

  const ok = (v: boolean): string => (v ? 'registered' : 'FAILED')

  return (
    <main className="control-page">
      <h1>CS2 Lineups - overlay test</h1>
      <p>
        This only tests whether the panel can show over CS2 and whether hotkeys work in-game. It does
        not touch the game.
      </p>

      <section>
        <h2>1. Hotkeys</h2>
        {state && (
          <ul>
            <li>F6 (show/hide panel): {ok(state.registered.F6)}</li>
            <li>F7 (counter): {ok(state.registered.F7)}</li>
            <li>Num 1 (counter, needs Num Lock on): {ok(state.registered.num1)}</li>
          </ul>
        )}
      </section>

      <section>
        <h2>2. Placement</h2>
        <label>
          <input type="radio" checked={mode === 'overlay'} onChange={() => setMode('overlay')} />
          Overlay (on the game monitor, F6 shows/hides)
        </label>
        <label>
          <input
            type="radio"
            checked={mode === 'second-monitor'}
            onChange={() => setMode('second-monitor')}
          />
          Second monitor (always visible)
        </label>
        <label>
          Display{' '}
          <select
            value={displayId ?? ''}
            onChange={(e) => setDisplayId(e.target.value === '' ? null : Number(e.target.value))}
          >
            <option value="">Primary display</option>
            {displays.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label} ({d.width}x{d.height}){d.primary ? ' - primary' : ''}
              </option>
            ))}
          </select>
        </label>
        <label>
          Corner{' '}
          <select value={corner} onChange={(e) => setCorner(e.target.value as Corner)}>
            {CORNERS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <div className="buttons">
          <button onClick={() => void window.probe.apply({ mode, displayId, corner })}>Apply</button>
          <button onClick={() => void window.probe.showNow()}>Show panel now</button>
        </div>
      </section>

      <section>
        <h2>3. Test checklist</h2>
        <ol>
          <li>Pick Overlay, your game monitor, top-right. Click Apply.</li>
          <li>Start CS2 with display mode Fullscreen. Start a practice match with bots.</li>
          <li>Press F6. Does the panel appear over the game? Is the clock ticking?</li>
          <li>Keep playing: can you still move and aim? Did CS2 ever minimize?</li>
          <li>Press F7 and Num 1 a few times. Do the counters go up on the panel?</li>
          <li>Press F6 again to hide it.</li>
          <li>Repeat steps 3 to 6 with CS2 set to Fullscreen Windowed.</li>
          <li>Second monitor (if you have one): pick Second monitor and that display, Apply, play.</li>
          <li>Note any FPS drop or stutter while the panel is visible.</li>
        </ol>
      </section>

      <section>
        <h2>Results so far</h2>
        {state && (
          <ul>
            <li>F6 presses: {state.counts.f6}</li>
            <li>F7 presses: {state.counts.f7}</li>
            <li>Num 1 presses: {state.counts.num1}</li>
            <li>Panel ever took focus: {state.focusEverStolen ? 'YES (bad)' : 'no (good)'}</li>
          </ul>
        )}
      </section>

      <button className="quit" onClick={() => window.probe.quit()}>
        Quit test
      </button>
    </main>
  )
}
