import type { ThrowPoint } from '@shared/types'
import { CalloutsToggle } from '../components/CalloutsToggle'
import { RadarCanvas } from '../components/RadarCanvas'
import { throwPins, type LandingPoint } from './throw-point'

interface Props {
  map: string
  radarUrl: string
  /** The chosen landing spot, if any. */
  landing: LandingPoint | null
  value: ThrowPoint | null
  onChange: (value: ThrowPoint | null) => void
}

/** Optional step: click the radar where the player stands to throw; click again to move it. */
export function ThrowPicker({ map, radarUrl, landing, value, onChange }: Props): React.JSX.Element {
  return (
    <div className="throw-picker">
      <RadarCanvas
        map={map}
        radarUrl={radarUrl}
        pins={throwPins(landing, value)}
        line={landing && value ? { from: value, to: landing } : undefined}
        // The throw point can go on or right next to the landing spot, or under a label.
        passivePins
        onEmptyClick={(pos) => onChange(pos)}
      />
      <CalloutsToggle map={map} />
      <div className="throw-picker-foot">
        <p className="muted">
          {value
            ? 'Click the radar again to move it.'
            : 'Click where you stand when you throw. This is optional.'}
        </p>
        {value && (
          <button type="button" onClick={() => onChange(null)}>
            Clear
          </button>
        )}
      </div>
    </div>
  )
}
