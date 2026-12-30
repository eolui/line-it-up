import type { Messages } from './i18n'

export function timeAgo(t: Messages, timeMs: number, nowMs: number): string {
  const diff = nowMs - timeMs
  if (!Number.isFinite(diff)) return t.time.now
  const s = Math.max(0, Math.floor(diff / 1000))
  if (s < 60) return t.time.now
  const m = Math.floor(s / 60)
  if (m < 60) return t.time.minutes(m)
  const h = Math.floor(m / 60)
  if (h < 24) return t.time.hours(h)
  return t.time.days(Math.floor(h / 24))
}
