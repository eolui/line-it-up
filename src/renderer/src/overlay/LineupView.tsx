import type { LineupView as LineupModel } from '@shared/overlay-model'
import { AimView } from '../shared/AimView'
import { CLICK_LABELS, MOVEMENT_LABELS } from '@shared/types'

export function LineupView({
  lineup,
  aimZoom,
  aimMarker
}: {
  lineup: LineupModel
  aimZoom: number
  aimMarker: boolean
}): React.JSX.Element {
  return (
    <div className="lineup">
      <h1 className="title">{lineup.title}</h1>
      <div className="shots">
        <figure>
          <img src={lineup.positionUrl} alt="" />
          <figcaption>Stand here</figcaption>
        </figure>
        <figure>
          <AimView src={lineup.aimUrl} zoom={aimZoom} marker={aimMarker} />
          <figcaption>Aim here (zoomed {aimZoom}x)</figcaption>
        </figure>
      </div>
      <div className="chips">
        {lineup.jump && <span className="chip">Jump throw</span>}
        <span className="chip">{MOVEMENT_LABELS[lineup.movement]}</span>
        <span className="chip">{CLICK_LABELS[lineup.click]}</span>
      </div>
      {lineup.note && <p className="note">{lineup.note}</p>}
    </div>
  )
}
