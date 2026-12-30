import { useSyncExternalStore } from 'react'
import { calloutLevels } from '@shared/callouts'
import { useT } from '../../shared/i18n'

const KEY = 'show-callouts'
const listeners = new Set<() => void>()

function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** Whether the editor's radars show callout names; shared by every radar and remembered. */
export function useShowCallouts(): boolean {
  return useSyncExternalStore(subscribe, () => localStorage.getItem(KEY) === '1')
}

function setShowCallouts(on: boolean): void {
  localStorage.setItem(KEY, on ? '1' : '0')
  listeners.forEach((fn) => fn())
}

/** Nothing for a map the app has no callouts for. */
export function CalloutsToggle({ map }: { map: string }): React.JSX.Element | null {
  const on = useShowCallouts()
  const t = useT()
  if (!calloutLevels(map)) return null
  return (
    <label className="callouts-toggle">
      <input type="checkbox" checked={on} onChange={(e) => setShowCallouts(e.target.checked)} />
      <span>{t.calloutMap.show}</span>
    </label>
  )
}
