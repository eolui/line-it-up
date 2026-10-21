import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { KNOWN_MAP_IDS } from '@shared/maps'

// Vitest runs from the repo root.
const dir = join(process.cwd(), 'resources', 'radars')

/**
 * Radars a release must ship: the Active Duty maps. Any other known map (Overpass, Train,
 * Vertigo) may be added as `<map>.png` without changing this test.
 */
const REQUIRED = [
  'de_ancient',
  'de_anubis',
  'de_cache',
  'de_dust2',
  'de_inferno',
  'de_mirage',
  'de_nuke'
]

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

const files = readdirSync(dir).sort()
const pngs = files.filter((f) => f.endsWith('.png'))

describe('built-in radar files', () => {
  it('ship for every Active Duty map', () => {
    for (const map of REQUIRED) expect(pngs).toContain(`${map}.png`)
  })

  it('come with the notice and nothing else', () => {
    expect(files).toContain('NOTICE.md')
    expect(files.filter((f) => !f.endsWith('.png') && f !== 'NOTICE.md')).toEqual([])
  })

  it.each(pngs)('%s is named after a known map and is a square PNG', (file) => {
    expect(KNOWN_MAP_IDS).toContain(file.slice(0, -'.png'.length))
    const buf = readFileSync(join(dir, file))
    expect(buf.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true)
    expect(buf.subarray(12, 16).toString('ascii')).toBe('IHDR')
    const w = buf.readUInt32BE(16)
    const h = buf.readUInt32BE(20)
    expect(w).toBeGreaterThan(0)
    // The same rule as importing a radar: square within 2%.
    expect(Math.abs(w - h)).toBeLessThanOrEqual(0.02 * Math.max(w, h))
  })
})
