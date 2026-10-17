import { describe, expect, it } from 'vitest'
import { timeAgo } from './time'

const now = 1_000_000_000

describe('timeAgo', () => {
  it.each([
    [now - 20_000, 'just now'],
    [now - 2 * 60_000, '2 min ago'],
    [now - 3 * 3_600_000, '3 h ago'],
    [now - 2 * 86_400_000, '2 days ago'],
    [now - 86_400_000, '1 day ago']
  ])('formats %d', (t, label) => {
    expect(timeAgo(t, now)).toBe(label)
  })
})
