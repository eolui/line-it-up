import { describe, expect, it } from 'vitest'
import { en } from './i18n/en'
import { timeAgo } from './time'

const now = 1_000_000_000
const S = 1000
const M = 60 * S
const H = 60 * M

describe('timeAgo', () => {
  it.each([
    [now - 20 * S, 'just now'],
    [now - 59 * S, 'just now'],
    [now - 60 * S, '1 min ago'],
    [now - 90 * S, '1 min ago'],
    [now - 2 * M, '2 min ago'],
    [now - (59 * M + 59 * S), '59 min ago'],
    [now - H, '1 h ago'],
    [now - 3 * H, '3 h ago'],
    [now - (23 * H + 59 * M), '23 h ago'],
    [now - 24 * H, '1 day ago'],
    [now - 36 * H, '1 day ago'],
    [now - 48 * H, '2 days ago'],
    [now + 5 * M, 'just now'],
    [NaN, 'just now']
  ])('formats %d', (t, label) => {
    expect(timeAgo(en, t, now)).toBe(label)
  })
})
