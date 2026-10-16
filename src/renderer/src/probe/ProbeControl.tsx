import { useEffect, useState } from 'react'
import type { DisplayInfo } from '@shared/displays'
import { CORNERS, type Corner } from '@shared/panel-bounds'
import { PROBE_KEYS, type ProbeMode, type ProbeState } from '@shared/probe'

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

      {state && state.errors.length > 0 && (
        <section className="problems">
          <h2>Problems</h2>
          <ul>
            {state.errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>1. Hotkeys</h2>
        {state && (
          <ul>
            {PROBE_KEYS.map((k) => (
              <li key={k.key}>
                {k.label}: {ok(state.registered[k.key])}
              </li>
            ))}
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
                {d.label} ({d.width}x{d.height}, {Math.round(d.scaleFactor * 100)}%)
                {d.primary ? ' - primary' : ''}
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
        {state && <p>Panel: {state.visible ? 'shown' : 'hidden'}</p>}
        <ol>
          <li>
            Desktop check first (no CS2): click &quot;Show panel now&quot;. The panel should appear
            with a ticking clock and see-through rounded corners. Click the desktop, then press F6
            twice, F7, Num 1, Ctrl+F6, Shift+F6 and Ctrl+Num 1 (Num Lock on; skip numpad steps if
            your keyboard has none). Check that their counters go up.
          </li>
          <li>Pick Overlay, your game monitor, a corner. Click Apply. The panel disappears.</li>
          <li>Start CS2 in Fullscreen and a practice match with bots.</li>
          <li>Press F6: does the panel appear over the game, with the clock ticking? Tap the key, don't hold it.</li>
          <li>
            While it shows: does a mouse cursor appear? Do WASD and aiming still work? Does CS2
            minimize or flicker?
          </li>
          <li>Press F7 and Num 1: do the counters go up?</li>
          <li>
            Hold crouch (Ctrl) and press F6 and Num 1; hold walk (Shift) and press F6. Which
            counters go up?
          </li>
          <li>With the panel visible, alt-tab out and back into CS2: is the panel still on top?</li>
          <li>
            Press F6 until the panel is hidden, switch CS2 to Fullscreen Windowed, then repeat
            steps 4-8.
          </li>
          <li>
            Second monitor (if you have one): pick Second monitor and that display, Apply, play a
            round.
          </li>
          <li>Note any FPS drop or stutter while the panel is visible.</li>
        </ol>
      </section>

      <section>
        <h2>Report back</h2>
        <ul>
          <li>CS2 display mode(s) tested</li>
          <li>CS2 resolution and aspect ratio</li>
          <li>
            Whether &quot;Disable fullscreen optimizations&quot; is ticked on cs2.exe (Properties,
            Compatibility)
          </li>
          <li>Any CS2 launch options (for example -vulkan)</li>
          <li>Windows version</li>
          <li>Other overlays running (Discord, NVIDIA, Steam)</li>
          <li>Number of monitors and their scaling</li>
          <li>The counters shown below</li>
        </ul>
      </section>

      <section>
        <h2>Counters</h2>
        {state && (
          <ul>
            {PROBE_KEYS.map((k) => (
              <li key={k.key}>
                {k.label}: {state.counts[k.key]}
              </li>
            ))}
          </ul>
        )}
      </section>

      <button className="quit" onClick={() => window.probe.quit()}>
        Quit test
      </button>
    </main>
  )
}
