import type { LineupRecord, MapData, Side, UtilityType } from '@shared/types'

interface Props {
  map: string
  data: MapData
  lineup: LineupRecord | null
  defaults: { side: Side; type: UtilityType }
  onDone: () => void
}

export function LineupForm(props: Props): React.JSX.Element {
  return (
    <section className="page">
      <h1>{props.lineup ? 'Edit lineup' : 'Add lineup'}</h1>
      <p>Coming in the next task.</p>
      <div>
        <button type="button" onClick={props.onDone}>
          Cancel
        </button>
      </div>
    </section>
  )
}
