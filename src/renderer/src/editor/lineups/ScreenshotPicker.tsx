import { useEffect, useRef, useState } from 'react'
import type { ScreenshotInfo } from '@shared/ipc'
import { cleanIpcError } from '@shared/ipc-errors'
import {
  assignShot,
  nextSlot,
  preassignShots,
  type ShotAssignment,
  type ShotSlot
} from '@shared/screenshot-assign'
import { timeAgo } from '@shared/time'

interface Props {
  shots: ShotAssignment
  onChange: (shots: ShotAssignment) => void
  /** Current images of a lineup being edited; shown when a slot has no new pick. */
  existing: { position: string; aim: string } | null
  /** Pre-assign the two newest screenshots once (new lineups only). */
  autoAssign: boolean
  /** Screenshot folders; the list is refetched when these change. */
  screenshotDirs: string[]
}

const SLOT_TITLES: Record<ShotSlot, string> = {
  position: 'Position (where to stand)',
  aim: 'Aim (where to point the crosshair)'
}

export function ScreenshotPicker({
  shots,
  onChange,
  existing,
  autoAssign,
  screenshotDirs
}: Props): React.JSX.Element {
  const [recent, setRecent] = useState<ScreenshotInfo[]>([])
  const [extraThumbs, setExtraThumbs] = useState<Record<string, string>>({})
  const [active, setActive] = useState<ShotSlot>('position')
  const [error, setError] = useState<string | null>(null)
  const [over, setOver] = useState(false)
  const onChangeRef = useRef(onChange)
  const shotsRef = useRef(shots)
  const autoAssigned = useRef(false)
  useEffect(() => {
    onChangeRef.current = onChange
    shotsRef.current = shots
  })

  const dirsKey = screenshotDirs.join('\n')
  useEffect(() => {
    let cancelled = false
    const load = (): void => {
      window.api.recentScreenshots().then(
        (list) => {
          if (cancelled) return
          setRecent(list)
          const untouched = shotsRef.current.position === null && shotsRef.current.aim === null
          if (autoAssign && !autoAssigned.current && list.length > 0 && untouched) {
            autoAssigned.current = true
            const pre = preassignShots(list)
            onChangeRef.current(pre)
            setActive(pre.aim === null ? 'aim' : 'position')
          }
        },
        (err) => {
          if (!cancelled) setError(cleanIpcError(err))
        }
      )
    }
    load()
    window.addEventListener('focus', load)
    return () => {
      cancelled = true
      window.removeEventListener('focus', load)
    }
  }, [autoAssign, dirsKey])

  const thumbFor = (path: string | null): string | null =>
    path === null
      ? null
      : (recent.find((r) => r.path === path)?.thumbUrl ?? extraThumbs[path] ?? null)

  const pick = (path: string, slot: ShotSlot): void => {
    const next = assignShot(shotsRef.current, slot, path)
    onChange(next)
    setActive(nextSlot(next, slot))
  }

  const addFile = async (path: string): Promise<void> => {
    setError(null)
    const slot = active
    try {
      const thumb = await window.api.thumbnail(path)
      setExtraThumbs((t) => ({ ...t, [path]: thumb }))
      pick(path, slot)
    } catch (err) {
      setError(cleanIpcError(err))
    }
  }

  const browse = (): void => {
    window.api.pickImage().then(
      (path) => (path ? addFile(path) : undefined),
      (err) => setError(cleanIpcError(err))
    )
  }

  const now = Date.now()

  return (
    <div
      className={`shot-picker${over ? ' over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const file = e.dataTransfer.files[0]
        if (!file) return
        let path = ''
        try {
          path = window.api.getPathForFile(file)
        } catch {
          path = ''
        }
        if (path === '') {
          setError('Drag an image file from your computer')
          return
        }
        void addFile(path)
      }}
    >
      <div className="slots">
        {(['position', 'aim'] as const).map((slot) => {
          const src =
            thumbFor(shots[slot]) ?? (shots[slot] === null ? existing?.[slot] : null) ?? null
          return (
            <button
              key={slot}
              type="button"
              className={`slot${active === slot ? ' active' : ''}`}
              onClick={() => setActive(slot)}
            >
              <span className="slot-title">{SLOT_TITLES[slot]}</span>
              {src ? (
                <img src={src} alt="" />
              ) : (
                <span className="slot-empty">Pick a screenshot</span>
              )}
            </button>
          )
        })}
      </div>
      <div className="shot-head">
        <span className="muted">
          Click a screenshot to put it in the highlighted slot. Drag in any image to use it.
        </span>
        <button type="button" onClick={browse}>
          Browse...
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      {recent.length === 0 ? (
        <p className="empty">
          No CS2 screenshots found. Press F12 in CS2 (the Steam overlay must be on), or drag an
          image here.
        </p>
      ) : (
        <div className="shot-grid">
          {recent.map((r) => {
            const tag = shots.position === r.path ? 'Position' : shots.aim === r.path ? 'Aim' : null
            return (
              <button
                key={r.path}
                type="button"
                className={`shot${tag ? ' used' : ''}`}
                onClick={() => pick(r.path, active)}
              >
                <img src={r.thumbUrl} alt="" />
                <span className="shot-meta">{tag ?? timeAgo(r.mtimeMs, now)}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
