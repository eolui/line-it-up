import type { MapData } from '@shared/types'

interface Props {
  map: string
  data: MapData
}

export function SpotsEditor(_props: Props): React.JSX.Element {
  return (
    <section className="page">
      <h1>Landing spots</h1>
      <p>Coming in the next task.</p>
    </section>
  )
}
