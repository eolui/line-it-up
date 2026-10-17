export function timeAgo(timeMs: number, nowMs: number): string {
  const diff = nowMs - timeMs
  if (!Number.isFinite(diff)) return 'just now'
  const s = Math.max(0, Math.floor(diff / 1000))
  if (s < 60) return 'just now'
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.floor(h / 24)
  return d === 1 ? '1 day ago' : `${d} days ago`
}
