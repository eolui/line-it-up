import type { PinView } from '@shared/overlay-model'

export function RadarView(props: { radarUrl: string; pins: PinView[] }): React.JSX.Element {
  return (
    <div className="radar-wrap">
      <div className="radar">
        <img src={props.radarUrl} alt="" />
        {props.pins.map((p) => (
          <div
            key={p.n}
            className={p.x > 0.7 ? 'pin label-left' : 'pin'}
            style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
          >
            <span className="num">{p.n}</span>
            <span className="name">{p.name}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
