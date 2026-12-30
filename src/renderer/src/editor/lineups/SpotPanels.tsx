import { useEffect, useRef, useState } from 'react'
import type { Spot } from '@shared/types'
import { useT } from '../../shared/i18n'

const sameName = (a: string, b: string): boolean =>
  a.trim().toLowerCase() === b.trim().toLowerCase()

export function NewSpotPanel(props: {
  x: number
  y: number
  /** Bump to pull focus back into the name input. */
  focusTick: number
  name: string
  busy: boolean
  existingNames: string[]
  onName: (name: string) => void
  onAdd: () => void
  onCancel: () => void
}): React.JSX.Element {
  const { x, y, focusTick } = props
  const t = useT()
  const input = useRef<HTMLInputElement>(null)
  // Focus on mount and again whenever the pending pin is placed or moved.
  useEffect(() => {
    input.current?.focus()
  }, [x, y, focusTick])
  const empty = props.name.trim() === ''
  const duplicate = !empty && props.existingNames.some((n) => sameName(n, props.name))
  return (
    <>
      <h2>{t.spots.newTitle}</h2>
      <label className="field">
        <span>{t.common.name}</span>
        <input
          ref={input}
          value={props.name}
          placeholder={t.spots.example}
          onChange={(e) => props.onName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') props.onAdd()
            else if (e.key === 'Escape') props.onCancel()
          }}
        />
      </label>
      {duplicate && <p className="muted">{t.spots.duplicate}</p>}
      <div className="row">
        <button className="primary" disabled={empty || props.busy} onClick={props.onAdd}>
          {t.spots.add}
        </button>
        <button onClick={props.onCancel}>{t.common.cancel}</button>
      </div>
    </>
  )
}

/** Rendered with key={spot.id}, so it owns the draft name for exactly one spot. */
export function SpotDetail(props: {
  spot: Spot
  uses: number
  otherNames: string[]
  onRename: (name: string) => Promise<boolean>
  onDelete: () => void
}): React.JSX.Element {
  const { spot, uses } = props
  const t = useT()
  const [draft, setDraft] = useState(spot.name)
  const editing = useRef(false)
  const nameRef = useRef(spot.name)
  nameRef.current = spot.name

  // Follow the saved name unless the user is typing.
  useEffect(() => {
    if (!editing.current) setDraft(spot.name)
  }, [spot.name])

  const commit = async (): Promise<void> => {
    const name = draft.trim()
    if (name === '' || name === nameRef.current) {
      setDraft(nameRef.current)
      return
    }
    // Read before saving: the optimistic name may already be in props when the failure lands.
    const before = nameRef.current
    const ok = await props.onRename(name)
    if (!ok) setDraft(before)
  }

  const trimmed = draft.trim()
  const duplicate =
    trimmed !== '' && trimmed !== spot.name && props.otherNames.some((n) => sameName(n, trimmed))
  return (
    <>
      <h2>{spot.name}</h2>
      <label className="field">
        <span>{t.common.name}</span>
        <input
          value={draft}
          onFocus={() => {
            editing.current = true
          }}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            editing.current = false
            void commit()
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void commit()
            else if (e.key === 'Escape') setDraft(nameRef.current)
          }}
        />
      </label>
      {duplicate && <p className="muted">{t.spots.duplicate}</p>}
      <p className="muted">{t.spots.usedBy(uses)}</p>
      <button
        className="danger"
        disabled={uses > 0}
        title={uses > 0 ? t.spots.deleteBlocked : undefined}
        onClick={props.onDelete}
      >
        {t.spots.delete}
      </button>
    </>
  )
}
