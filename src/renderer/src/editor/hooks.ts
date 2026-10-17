import { useCallback, useEffect, useState } from 'react'
import type { Settings } from '@shared/settings'
import type { AppStatus } from '@shared/status'
import type { LibrarySnapshot } from '@shared/types'

export function useStatus(): AppStatus | null {
  const [status, setStatus] = useState<AppStatus | null>(null)
  useEffect(() => {
    void window.api.getStatus().then(setStatus)
    return window.api.onStatus(setStatus)
  }, [])
  return status
}

export function useLibrary(): LibrarySnapshot | null {
  const [library, setLibrary] = useState<LibrarySnapshot | null>(null)
  useEffect(() => {
    void window.api.getLibrary().then(setLibrary)
    return window.api.onLibrary(setLibrary)
  }, [])
  return library
}

export type SaveSettings = (next: Settings) => Promise<void>

export function useSettings(): [Settings | null, SaveSettings] {
  const [settings, setSettings] = useState<Settings | null>(null)
  useEffect(() => {
    void window.api.getSettings().then(setSettings)
    return window.api.onSettings(setSettings)
  }, [])
  const save = useCallback<SaveSettings>(async (next) => {
    setSettings(next)
    setSettings(await window.api.saveSettings(next))
  }, [])
  return [settings, save]
}
