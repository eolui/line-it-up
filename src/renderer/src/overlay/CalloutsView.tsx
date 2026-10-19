export function CalloutsView(props: { imageUrl: string }): React.JSX.Element {
  return (
    <div className="callouts-wrap">
      <img src={props.imageUrl} alt="" />
    </div>
  )
}
