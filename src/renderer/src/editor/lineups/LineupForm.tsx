import { useState } from 'react'
import type { SpotChoice } from '@shared/ipc'
import { errorText } from '@shared/i18n'
import { lineupFormErrors } from '@shared/lineup-form'
import { mapDisplayName } from '@shared/maps'
import { EMPTY_SHOTS, type ShotAssignment } from '@shared/screenshot-assign'
import {
  CLICKS,
  MOVEMENTS,
  SIDES,
  UTILITY_TYPES,
  type Click,
  type LineupRecord,
  type MapData,
  type Movement,
  type Side,
  type ThrowPoint,
  type UtilityType
} from '@shared/types'
import { lineupImageUrl, mapRadarUrl } from '@shared/urls'
import { useT } from '../../shared/i18n'
import { ScreenshotPicker } from './ScreenshotPicker'
import { SpotPicker } from './SpotPicker'
import { landingPoint } from './throw-point'
import { ThrowPicker } from './ThrowPicker'

interface Props {
  map: string
  data: MapData
  lineup: LineupRecord | null
  defaults: { side: Side; type: UtilityType }
  screenshotDirs: string[]
  aimZoom: number
  aimMarker: boolean
  onDone: () => void
}

function Segmented<T extends string>(props: {
  label: string
  options: readonly T[]
  value: T
  optionLabel: (v: T) => string
  onChange: (v: T) => void
}): React.JSX.Element {
  return (
    <div className="segmented" role="group" aria-label={props.label}>
      {props.options.map((o) => (
        <button
          key={o}
          type="button"
          className={props.value === o ? 'on' : ''}
          aria-pressed={props.value === o}
          onClick={() => props.onChange(o)}
        >
          {props.optionLabel(o)}
        </button>
      ))}
    </div>
  )
}

export function LineupForm({
  map,
  data,
  lineup,
  defaults,
  screenshotDirs,
  aimZoom,
  aimMarker,
  onDone
}: Props): React.JSX.Element {
  const t = useT()
  const [title, setTitle] = useState(lineup?.title ?? '')
  const [side, setSide] = useState<Side>(lineup?.side ?? defaults.side)
  const [type, setType] = useState<UtilityType>(lineup?.type ?? defaults.type)
  const [movement, setMovement] = useState<Movement>(lineup?.movement ?? 'stand')
  const [jump, setJump] = useState(lineup?.jump ?? false)
  const [click, setClick] = useState<Click>(lineup?.click ?? 'left')
  const [note, setNote] = useState(lineup?.note ?? '')
  const [spot, setSpot] = useState<SpotChoice | null>(
    lineup ? { kind: 'existing', id: lineup.spotId } : null
  )
  const [from, setFrom] = useState<ThrowPoint | null>(lineup?.from ?? null)
  const [shots, setShots] = useState<ShotAssignment>(EMPTY_SHOTS)
  const [attempted, setAttempted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const errors = lineupFormErrors(t, { title, spot, shots, isNew: lineup === null })
  const landing = landingPoint(spot, data.spots)
  const radar = mapRadarUrl(data)

  const save = async (): Promise<void> => {
    setAttempted(true)
    if (errors.length > 0 || !spot) return
    setSaving(true)
    setError(null)
    try {
      await window.api.saveLineup({
        map,
        id: lineup?.id,
        // No from key means no throw point, so clearing it on an edit removes it.
        lineup: {
          title: title.trim(),
          side,
          type,
          movement,
          jump,
          click,
          note: note.trim(),
          ...(from ? { from } : {})
        },
        spot: spot.kind === 'new' ? { ...spot, name: spot.name.trim() } : spot,
        positionPath: shots.position ?? undefined,
        aimPath: shots.aim ?? undefined
      })
      onDone()
    } catch (err) {
      setError(errorText(t, err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="page">
      <header className="page-head">
        <h1>
          {lineup ? t.form.editTitle(mapDisplayName(map)) : t.form.addTitle(mapDisplayName(map))}
        </h1>
      </header>
      <div className="form-grid-wrap">
        <div className="form-grid">
          <div className="card form-fields">
            <label className="field">
              <span>{t.form.title}</span>
              <input
                value={title}
                placeholder={t.form.titleExample}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <div className="field">
              <span>{t.form.side}</span>
              <Segmented
                label={t.form.side}
                options={SIDES}
                value={side}
                optionLabel={(s) => s}
                onChange={setSide}
              />
            </div>
            <div className="field">
              <span>{t.form.type}</span>
              <Segmented
                label={t.form.type}
                options={UTILITY_TYPES}
                value={type}
                optionLabel={(u) => t.utility[u]}
                onChange={setType}
              />
            </div>
            <div className="field">
              <span>{t.form.movement}</span>
              <Segmented
                label={t.form.movement}
                options={MOVEMENTS}
                value={movement}
                optionLabel={(m) => t.movement[m]}
                onChange={setMovement}
              />
            </div>
            <label className="check">
              <input type="checkbox" checked={jump} onChange={(e) => setJump(e.target.checked)} />
              {t.jumpThrow}
            </label>
            <div className="field">
              <span>{t.form.click}</span>
              <Segmented
                label={t.form.click}
                options={CLICKS}
                value={click}
                optionLabel={(c) => t.click[c]}
                onChange={setClick}
              />
            </div>
            <label className="field">
              <span>{t.form.note}</span>
              <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
          </div>
          <div className="card">
            <h2>{t.form.screenshots}</h2>
            <ScreenshotPicker
              shots={shots}
              onChange={setShots}
              existing={
                lineup
                  ? {
                      position: lineupImageUrl(lineup, 'position.jpg'),
                      aim: lineupImageUrl(lineup, 'aim.jpg')
                    }
                  : null
              }
              autoAssign={lineup === null}
              screenshotDirs={screenshotDirs}
              aimZoom={aimZoom}
              aimMarker={aimMarker}
            />
          </div>
          {/* Both radar steps share the last column, the throw point under the landing spot. */}
          <div className="radar-steps">
            <div className="card">
              <h2>{t.form.landingSpot}</h2>
              <SpotPicker
                map={map}
                radarUrl={radar}
                spots={data.spots}
                value={spot}
                onChange={setSpot}
              />
            </div>
            <div className="card">
              <h2>{t.form.thrownFromOptional}</h2>
              <ThrowPicker
                map={map}
                radarUrl={radar}
                landing={landing}
                value={from}
                onChange={setFrom}
              />
            </div>
          </div>
        </div>
      </div>
      <footer className="form-footer">
        <div>
          {attempted && errors.length > 0 && (
            <ul className="error" role="alert">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
          {error && <p className="error">{error}</p>}
        </div>
        <button type="button" onClick={onDone}>
          {t.common.cancel}
        </button>
        <button type="button" className="primary" disabled={saving} onClick={() => void save()}>
          {saving ? t.form.saving : t.form.save}
        </button>
      </footer>
    </section>
  )
}
