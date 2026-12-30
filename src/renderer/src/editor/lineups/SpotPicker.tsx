import { useRef } from 'react'
import type { SpotChoice } from '@shared/ipc'
import type { Spot } from '@shared/types'
import { useT } from '../../shared/i18n'
import { CalloutsToggle } from '../components/CalloutsToggle'
import { RadarCanvas, type RadarPin } from '../components/RadarCanvas'

interface Props {
  map: string
  radarUrl: string
  spots: Spot[]
  value: SpotChoice | null
  onChange: (value: SpotChoice) => void
}

const NEW_PIN = '__new__'

export function SpotPicker({ map, radarUrl, spots, value, onChange }: Props): React.JSX.Element {
  const t = useT()
  const nameInput = useRef<HTMLInputElement>(null)
  const pins: RadarPin[] = spots.map((s) => ({
    id: s.id,
    label: s.name,
    x: s.x,
    y: s.y,
    selected: value?.kind === 'existing' && value.id === s.id
  }))
  if (value?.kind === 'new') {
    pins.push({
      id: NEW_PIN,
      label: value.name || t.common.newSpot,
      x: value.x,
      y: value.y,
      selected: true,
      pending: true
    })
  }
  const selectedName =
    value?.kind === 'existing' ? spots.find((s) => s.id === value.id)?.name : null

  return (
    <div className="spot-picker">
      <RadarCanvas
        map={map}
        radarUrl={radarUrl}
        pins={pins}
        onPinClick={(id) => {
          if (id !== NEW_PIN) onChange({ kind: 'existing', id })
        }}
        onEmptyClick={(pos) => {
          onChange({ kind: 'new', name: value?.kind === 'new' ? value.name : '', ...pos })
          nameInput.current?.focus()
        }}
      />
      <CalloutsToggle map={map} />
      {value?.kind === 'new' ? (
        <label className="field">
          <span>{t.spots.pickerName}</span>
          <input
            ref={nameInput}
            autoFocus
            value={value.name}
            placeholder={t.spots.pickerExample}
            onChange={(e) => onChange({ ...value, name: e.target.value })}
          />
        </label>
      ) : (
        <p className="muted">
          {selectedName ? t.spots.selected(selectedName) : t.spots.pickerHelp}
        </p>
      )}
    </div>
  )
}
