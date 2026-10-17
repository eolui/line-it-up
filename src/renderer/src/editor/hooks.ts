import { useCallback, useEffect, useRef, useState } from 'react'
import type { Settings } from '@shared/settings'
import type { AppStatus } from '@shared/status'
import type { LibrarySnapshot } from '@shared/types'

export function useStatus(): AppStatus | null {
  const [status, setStatus] = useState<AppStatus | null>(null)
  useEffect(() => {
    window.api.getStatus().then(setStatus, (err) => console.error('getStatus failed', err))
    return window.api.onStatus(setStatus)
  }, [])
  return status
}

export function useLibrary(): LibrarySnapshot | null {
  const [library, setLibrary] = useState<LibrarySnapshot | null>(null)
  useEffect(() => {
    window.api.getLibrary().then(setLibrary, (err) => console.error('getLibrary failed', err))
    return window.api.onLibrary(setLibrary)
  }, [])
  return library
}

export type SaveSettings = (next: Settings) => Promise<void>

export function useSettings(): [Settings | null, SaveSettings] {
  const [settings, setSettings] = useState<Settings | null>(null)
  /** Number of saves started, and how many are still in flight. */
  const seq = useRef(0)
  const pending = useRef(0)

  useEffect(() => {
    const fromMain = (next: Settings): void => {
      // A push or fetch that raced a local save would clobber the newer value.
      if (pending.current === 0) setSettings(next)
    }
    window.api.getSettings().then(fromMain, (err) => console.error('getSettings failed', err))
    return window.api.onSettings(fromMain)
  }, [])

  const save = useCallback<SaveSettings>(async (next) => {
    const mine = ++seq.current
    pending.current += 1
    setSettings(next)
    try {
      const applied = await window.api.saveSettings(next)
      if (mine === seq.current) setSettings(applied)
    } catch (err) {
      if (mine === seq.current) {
        try {
          const fresh = await window.api.getSettings()
          if (mine === seq.current) setSettings(fresh)
        } catch (refetchErr) {
          console.error('getSettings failed', refetchErr)
        }
      }
      throw err
    } finally {
      pending.current -= 1
    }
  }, [])
  return [settings, save]
}
