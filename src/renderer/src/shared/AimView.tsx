import './aim-view.css'

/**
 * The aim screenshot magnified around its center (CS2 screenshots always have the crosshair
 * there), with a marker on the exact aim point and the full image as a small inset.
 */
export function AimView(props: { src: string; zoom: number; inset?: boolean }): React.JSX.Element {
  return (
    <div className="aim-view">
      <img
        className="aim-main"
        src={props.src}
        alt=""
        style={{ transform: `scale(${props.zoom})` }}
      />
      <span className="aim-marker" />
      {props.inset !== false && <img className="aim-inset" src={props.src} alt="" />}
    </div>
  )
}
