import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  addSpot,
  deleteLineup,
  loadLibrary,
  saveLineup,
  saveRadar,
  saveSpots,
  type LineupInput
} from './library'

let root: string
const IMG = Buffer.from('fake-jpeg')

const input: LineupInput = {
  title: 'Window from T spawn',
  side: 'T',
  type: 'smoke',
  spotId: 'window',
  movement: 'stand',
  jump: true,
  click: 'left',
  note: 'Aim at the antenna'
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'cs2lib-'))
})

async function mirageWithWindow(): Promise<void> {
  await saveRadar(root, 'de_mirage', Buffer.from('png'))
  await saveSpots(root, 'de_mirage', [{ id: 'window', name: 'Window', x: 0.5, y: 0.4 }])
}

describe('loadLibrary', () => {
  it('returns an empty snapshot for a missing root', async () => {
    expect(await loadLibrary(join(root, 'missing'))).toEqual({ maps: {}, problems: [] })
  })

  it('ignores files and folders that are not map ids', async () => {
    await mkdir(join(root, 'My Stuff'))
    await writeFile(join(root, 'readme.txt'), 'x')
    expect(await loadLibrary(root)).toEqual({ maps: {}, problems: [] })
  })

  it('loads a map with radar, spots and lineups', async () => {
    await mirageWithWindow()
    const saved = await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    const snap = await loadLibrary(root)
    const map = snap.maps.de_mirage
    expect(map.radarVersion).toEqual(expect.any(Number))
    expect(map.spots).toEqual([{ id: 'window', name: 'Window', x: 0.5, y: 0.4 }])
    expect(map.lineups).toHaveLength(1)
    expect(map.lineups[0]).toMatchObject({
      ...input,
      id: saved.id,
      map: 'de_mirage',
      folder: saved.folder
    })
    expect(snap.problems).toEqual([])
  })

  it('reports an invalid spots.json and treats spots as empty', async () => {
    await mkdir(join(root, 'de_nuke'))
    await writeFile(join(root, 'de_nuke', 'spots.json'), '{bad')
    const snap = await loadLibrary(root)
    expect(snap.maps.de_nuke.spots).toEqual([])
    expect(snap.problems).toEqual([{ path: 'de_nuke/spots.json', message: 'invalid JSON' }])
  })

  it('skips lineups with missing images, bad JSON or unknown spots', async () => {
    await mirageWithWindow()
    const a = await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    await rm(join(root, 'de_mirage', 'lineups', a.folder, 'aim.jpg'))
    await mkdir(join(root, 'de_mirage', 'lineups', 'broken'), { recursive: true })
    await writeFile(
      join(root, 'de_mirage', 'lineups', 'broken', 'lineup.json'),
      '{"schemaVersion":1}'
    )
    const c = await saveLineup(
      root,
      'de_mirage',
      { ...input, title: 'Other' },
      { position: IMG, aim: IMG }
    )
    const cFile = join(root, 'de_mirage', 'lineups', c.folder, 'lineup.json')
    const cJson = JSON.parse(await readFile(cFile, 'utf8'))
    await writeFile(cFile, JSON.stringify({ ...cJson, spotId: 'gone' }))

    const snap = await loadLibrary(root)
    expect(snap.maps.de_mirage.lineups).toEqual([])
    expect(snap.problems).toEqual(
      expect.arrayContaining([
        { path: `de_mirage/lineups/${a.folder}`, message: 'missing aim.jpg' },
        { path: 'de_mirage/lineups/broken/lineup.json', message: 'id must be a non-empty string' },
        { path: `de_mirage/lineups/${c.folder}`, message: 'landing spot "gone" not found' }
      ])
    )
  })
})

describe('saveLineup', () => {
  it('creates a folder named after the title and id', async () => {
    await mirageWithWindow()
    const saved = await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    expect(saved.folder).toBe(`window-from-t-spawn-${saved.id.slice(0, 4)}`)
    const files = await readdir(join(root, 'de_mirage', 'lineups', saved.folder))
    expect(files.sort()).toEqual(['aim.jpg', 'lineup.json', 'position.jpg'])
    const json = JSON.parse(
      await readFile(join(root, 'de_mirage', 'lineups', saved.folder, 'lineup.json'), 'utf8')
    )
    expect(json).toEqual({ schemaVersion: 1, id: saved.id, ...input })
  })

  it('requires both images for a new lineup', async () => {
    await mirageWithWindow()
    await expect(saveLineup(root, 'de_mirage', input, { position: IMG })).rejects.toThrow(
      'A new lineup needs both a position and an aim screenshot'
    )
  })

  it('rejects an unknown spot, a bad map id and invalid fields', async () => {
    await mirageWithWindow()
    await expect(
      saveLineup(root, 'de_mirage', { ...input, spotId: 'nope' }, { position: IMG, aim: IMG })
    ).rejects.toThrow('Landing spot "nope" does not exist on de_mirage')
    await expect(saveLineup(root, '../x', input, { position: IMG, aim: IMG })).rejects.toThrow(
      'Invalid map id'
    )
    await expect(
      saveLineup(root, 'de_mirage', { ...input, title: '' }, { position: IMG, aim: IMG })
    ).rejects.toThrow('title must be a non-empty string')
  })

  it('updates an existing lineup in place and keeps images when none are given', async () => {
    await mirageWithWindow()
    const saved = await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    const updated = await saveLineup(
      root,
      'de_mirage',
      { ...input, title: 'Renamed' },
      {},
      saved.id
    )
    expect(updated.folder).toBe(saved.folder)
    expect(updated.title).toBe('Renamed')
    const snap = await loadLibrary(root)
    expect(snap.maps.de_mirage.lineups.map((l) => l.title)).toEqual(['Renamed'])
  })

  it('throws when updating an unknown id', async () => {
    await mirageWithWindow()
    await expect(saveLineup(root, 'de_mirage', input, {}, 'missing')).rejects.toThrow(
      'Lineup not found'
    )
  })
})

describe('deleteLineup', () => {
  it('removes the lineup folder', async () => {
    await mirageWithWindow()
    const saved = await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    await deleteLineup(root, 'de_mirage', saved.id)
    expect((await loadLibrary(root)).maps.de_mirage.lineups).toEqual([])
  })
})

describe('spots', () => {
  it('adds a spot with a unique id', async () => {
    await mirageWithWindow()
    const spot = await addSpot(root, 'de_mirage', { name: 'Window', x: 0.1, y: 0.2 })
    expect(spot).toEqual({ id: 'window-2', name: 'Window', x: 0.1, y: 0.2 })
  })

  it('refuses to remove a spot that still has lineups', async () => {
    await mirageWithWindow()
    await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    await expect(saveSpots(root, 'de_mirage', [])).rejects.toThrow(
      'Cannot delete "Window": 1 lineup still uses it'
    )
  })

  it('allows renaming and moving spots', async () => {
    await mirageWithWindow()
    await saveSpots(root, 'de_mirage', [{ id: 'window', name: 'Window (top)', x: 0.6, y: 0.4 }])
    expect((await loadLibrary(root)).maps.de_mirage.spots[0].name).toBe('Window (top)')
  })

  it('rejects invalid spots', async () => {
    await mirageWithWindow()
    await expect(saveSpots(root, 'de_mirage', [{ id: 'a', name: '', x: 0, y: 0 }])).rejects.toThrow(
      'spot 1: name must be a non-empty string'
    )
  })
})
