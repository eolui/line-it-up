import { useEffect, useLayoutEffect, useRef, useState } from 'react'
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
import { AimView } from '../../shared/AimView'

interface Props {
  shots: ShotAssignment
  onChange: (shots: ShotAssignment) => void
  /** Current images of a lineup being edited; shown when a slot has no new pick. */
  existing: { position: string; aim: string } | null
  /** Pre-assign the two newest screenshots once (new lineups only). */
  autoAssign: boolean
  /** Screenshot folders; the list is refetched when these change. */
  screenshotDirs: string[]
  /** Magnification of the aim preview, as in the overlay. */
  aimZoom: number
  /** Whether the aim preview draws the aim-point marker, as in the overlay. */
  aimMarker: boolean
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
  screenshotDirs,
  aimZoom,
  aimMarker
}: Props): React.JSX.Element {
  const [recent, setRecent] = useState<ScreenshotInfo[]>([])
  /** Thumbnails of every path ever assigned, so a slot never loses its preview. */
  const [picked, setPicked] = useState<Record<string, string>>({})
  const [active, setActive] = useState<ShotSlot>('position')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [addError, setAddError] = useState<string | null>(null)
  const [over, setOver] = useState(false)
  const onChangeRef = useRef(onChange)
  const shotsRef = useRef(shots)
  const autoAssigned = useRef(false)
  useLayoutEffect(() => {
    onChangeRef.current = onChange
    shotsRef.current = shots
  })

  const remember = (entries: Record<string, string>): void =>
    setPicked((p) => ({ ...p, ...entries }))

  const dirsKey = screenshotDirs.join('\n')
  useEffect(() => {
    let cancelled = false
    const load = (): void => {
      window.api.recentScreenshots().then(
        (list) => {
          if (cancelled) return
          setRecent(list)
          setLoadError(null)
          const untouched = shotsRef.current.position === null && shotsRef.current.aim === null
          if (autoAssign && !autoAssigned.current && list.length > 0 && untouched) {
            autoAssigned.current = true
            const pre = preassignShots(list)
            const thumbs: Record<string, string> = {}
            for (const r of list) {
              if (r.path === pre.position || r.path === pre.aim) thumbs[r.path] = r.thumbUrl
            }
            remember(thumbs)
            onChangeRef.current(pre)
            setActive(pre.aim === null ? 'aim' : 'position')
          }
        },
        (err) => {
          if (!cancelled) setLoadError(cleanIpcError(err))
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
    path === null ? null : (picked[path] ?? recent.find((r) => r.path === path)?.thumbUrl ?? null)

  /** Fills `slot`, then moves to the other slot if it has no image yet (new or stored). */
  const assign = (current: ShotAssignment, slot: ShotSlot, path: string, thumb: string): void => {
    setAddError(null)
    remember({ [path]: thumb })
    const next = assignShot(current, slot, path)
    onChange(next)
    const filled: ShotAssignment = {
      position: next.position ?? (existing ? existing.position : null),
      aim: next.aim ?? (existing ? existing.aim : null)
    }
    setActive(nextSlot(filled, slot))
  }

  const addFile = async (path: string, slot: ShotSlot): Promise<void> => {
    setAddError(null)
    try {
      const thumb = await window.api.thumbnail(path)
      assign(shotsRef.current, slot, path, thumb)
    } catch (err) {
      setAddError(cleanIpcError(err))
    }
  }

  const browse = (): void => {
    const slot = active
    window.api.pickImage().then(
      (path) => (path ? addFile(path, slot) : undefined),
      (err) => setAddError(cleanIpcError(err))
    )
  }

  const dropFile = (file: File | undefined, slot: ShotSlot): void => {
    if (!file) return
    let path = ''
    try {
      path = window.api.getPathForFile(file)
    } catch {
      path = ''
    }
    if (path === '') {
      setAddError('Drag an image file from your computer.')
      return
    }
    void addFile(path, slot)
  }

  const now = Date.now()
  const errors = [addError, loadError].filter((e): e is string => e !== null)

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
        dropFile(e.dataTransfer.files[0], active)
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
              aria-pressed={active === slot}
              aria-label={`${slot === 'position' ? 'Position' : 'Aim'} slot${src ? '' : ', empty'}`}
              onClick={() => setActive(slot)}
              onDrop={(e) => {
                e.preventDefault()
                e.stopPropagation()
                setOver(false)
                setActive(slot)
                dropFile(e.dataTransfer.files[0], slot)
              }}
            >
              <span className="slot-title">{SLOT_TITLES[slot]}</span>
              {src && slot === 'aim' ? (
                <AimView src={src} zoom={aimZoom} marker={aimMarker} />
              ) : src ? (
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
      {errors.length > 0 && (
        <div role="alert">
          {errors.map((e) => (
            <p key={e} className="error">
              {e}
            </p>
          ))}
        </div>
      )}
      {recent.length === 0 ? (
        <p className="empty">
          No CS2 screenshots found. Press F12 in CS2 (the Steam overlay must be on), or drag an
          image here.
        </p>
      ) : (
        <div className="shot-grid">
          {recent.map((r) => {
            const tag = shots.position === r.path ? 'Position' : shots.aim === r.path ? 'Aim' : null
            const ago = timeAgo(r.mtimeMs, now)
            return (
              <button
                key={r.path}
                type="button"
                className={`shot${tag ? ' used' : ''}`}
                aria-label={`Screenshot, ${ago}${tag ? `, used as ${tag.toLowerCase()}` : ''}`}
                aria-pressed={tag !== null}
                onClick={() => assign(shots, active, r.path, r.thumbUrl)}
              >
                <img src={r.thumbUrl} alt="" />
                <span className="shot-meta">{tag ?? ago}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
