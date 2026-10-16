import type { LineupView as LineupModel } from '@shared/overlay-model'
import { CLICK_LABELS, MOVEMENT_LABELS } from '@shared/types'

export function LineupView({ lineup }: { lineup: LineupModel }): React.JSX.Element {
  return (
    <div className="lineup">
      <h1 className="title">{lineup.title}</h1>
      <div className="shots">
        <figure>
          <img src={lineup.positionUrl} alt="" />
          <figcaption>Stand here</figcaption>
        </figure>
        <figure>
          <img src={lineup.aimUrl} alt="" />
          <figcaption>Aim here</figcaption>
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
