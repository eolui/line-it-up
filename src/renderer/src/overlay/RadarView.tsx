import type { PinView } from '@shared/overlay-model'

/**
 * Labels and circles are separate layers (labels below, circles above) so a label
 * can never cover a pin number.
 */
export function RadarView(props: { radarUrl: string; pins: PinView[] }): React.JSX.Element {
  const at = (p: PinView): React.CSSProperties => ({ left: `${p.x * 100}%`, top: `${p.y * 100}%` })
  return (
    <div className="radar-wrap">
      <div className="radar">
        <img src={props.radarUrl} alt="" />
        <div className="pin-layer">
          {props.pins.map((p) => (
            <span
              key={p.n}
              className={p.x > 0.7 ? 'pin-label label-left' : 'pin-label'}
              style={at(p)}
            >
              {p.name}
            </span>
          ))}
        </div>
        <div className="pin-layer">
          {props.pins.map((p) => (
            <span key={p.n} className="pin-dot" style={at(p)}>
              {p.n}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
