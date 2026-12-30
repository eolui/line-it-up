import type { LineupView as LineupModel } from '@shared/overlay-model'
import { AimView } from '../shared/AimView'
import { useT } from '../shared/i18n'

export function LineupView({
  lineup,
  aimZoom,
  aimMarker
}: {
  lineup: LineupModel
  aimZoom: number
  aimMarker: boolean
}): React.JSX.Element {
  const t = useT()
  return (
    <div className="lineup">
      <h1 className="title">{lineup.title}</h1>
      <div className="shots">
        <figure>
          <img src={lineup.positionUrl} alt="" />
          <figcaption>{t.overlay.standHere}</figcaption>
        </figure>
        <figure>
          <AimView src={lineup.aimUrl} zoom={aimZoom} marker={aimMarker} />
          <figcaption>{t.overlay.aimHere(aimZoom)}</figcaption>
        </figure>
      </div>
      <div className="chips">
        {lineup.jump && <span className="chip">{t.jumpThrow}</span>}
        <span className="chip">{t.movement[lineup.movement]}</span>
        <span className="chip">{t.click[lineup.click]}</span>
      </div>
      {lineup.note && <p className="note">{lineup.note}</p>}
    </div>
  )
}
