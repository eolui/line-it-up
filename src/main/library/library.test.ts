import { existsSync } from 'fs'
import {
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  symlink,
  utimes,
  writeFile
} from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  addSpot,
  deleteLineup,
  loadLibrary,
  removeCallouts,
  removeSpot,
  saveCallouts,
  saveLineup,
  saveLineupWithSpot,
  saveRadar,
  saveSpots,
  type LineupInput
} from './library'
import type { BuiltinImages } from './builtin-radars'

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

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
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

  it('does not flag uppercase folders that do not look like maps', async () => {
    await mkdir(join(root, 'Backup'))
    expect(await loadLibrary(root)).toEqual({ maps: {}, problems: [] })
  })

  it('reports a map folder that is not lowercase', async () => {
    await mkdir(join(root, 'De_Mirage'))
    expect(await loadLibrary(root)).toEqual({
      maps: {},
      problems: [{ path: 'De_Mirage', message: 'map folder must be lowercase: De_Mirage' }]
    })
  })

  it('reports an unreadable library root and treats a missing one as empty', async () => {
    const file = join(root, 'afile')
    await writeFile(file, 'x')
    const snap = await loadLibrary(file)
    expect(snap.maps).toEqual({})
    expect(snap.problems).toEqual([
      { path: '.', message: expect.stringMatching(/^cannot read library folder \(\w+\)$/) }
    ])
  })

  it('has a null radarVersion without radar.png', async () => {
    await saveSpots(root, 'de_mirage', [])
    expect((await loadLibrary(root)).maps.de_mirage).toMatchObject({
      radarVersion: null,
      radarBuiltIn: false
    })
  })

  it('reports a spots.json with another schemaVersion', async () => {
    await mkdir(join(root, 'de_nuke'))
    await writeFile(join(root, 'de_nuke', 'spots.json'), '{"schemaVersion":2,"spots":[]}')
    const snap = await loadLibrary(root)
    expect(snap.problems).toEqual([
      { path: 'de_nuke/spots.json', message: 'unsupported schemaVersion' }
    ])
  })

  it('reports an unreadable lineup.json and still loads the others', async () => {
    await mirageWithWindow()
    const a = await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    const b = await saveLineup(
      root,
      'de_mirage',
      { ...input, title: 'Second' },
      { position: IMG, aim: IMG }
    )
    const file = join(root, 'de_mirage', 'lineups', a.folder, 'lineup.json')
    await rm(file)
    await mkdir(file)
    const snap = await loadLibrary(root)
    expect(snap.maps.de_mirage.lineups.map((l) => l.id)).toEqual([b.id])
    expect(snap.problems).toEqual([
      {
        path: `de_mirage/lineups/${a.folder}/lineup.json`,
        message: expect.stringMatching(/^cannot read \(\w+\)$/)
      }
    ])
  })

  it('reports an unreadable spots.json and still loads the map', async () => {
    await mkdir(join(root, 'de_nuke', 'spots.json'), { recursive: true })
    const snap = await loadLibrary(root)
    expect(snap.maps.de_nuke.spots).toEqual([])
    expect(snap.problems).toEqual([
      { path: 'de_nuke/spots.json', message: expect.stringMatching(/^cannot read \(\w+\)$/) }
    ])
  })

  it('ignores dot-folders in lineups', async () => {
    await mirageWithWindow()
    await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    await mkdir(join(root, 'de_mirage', 'lineups', '.del-abc'))
    await mkdir(join(root, '.hidden'))
    const snap = await loadLibrary(root)
    expect(snap.maps.de_mirage.lineups).toHaveLength(1)
    expect(snap.problems).toEqual([])
  })

  it('keeps one lineup per id and reports copies', async () => {
    await mirageWithWindow()
    const saved = await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    const lineups = join(root, 'de_mirage', 'lineups')
    await cp(join(lineups, saved.folder), join(lineups, `${saved.folder} - Copy`), {
      recursive: true
    })
    const snap = await loadLibrary(root)
    expect(snap.maps.de_mirage.lineups.map((l) => l.folder)).toEqual([saved.folder])
    expect(snap.problems).toEqual([
      {
        path: `de_mirage/lineups/${saved.folder} - Copy`,
        message: `duplicate lineup id (also in ${saved.folder})`
      }
    ])
    // Delete targets the same preferred folder, so the copy remains.
    await deleteLineup(root, 'de_mirage', saved.id)
    expect(await readdir(lineups)).toEqual([`${saved.folder} - Copy`])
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
    // Problems come in folder-name order: broken, other-*, window-*.
    expect(snap.problems).toEqual([
      { path: 'de_mirage/lineups/broken/lineup.json', message: 'id must be a non-empty string' },
      { path: `de_mirage/lineups/${c.folder}`, message: 'landing spot "gone" not found' },
      { path: `de_mirage/lineups/${a.folder}`, message: 'missing aim.jpg' }
    ])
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

  it('increases imagesVersion when an image is replaced', async () => {
    await mirageWithWindow()
    const saved = await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    const old = new Date(Date.now() - 60_000)
    const dir = join(root, 'de_mirage', 'lineups', saved.folder)
    await utimes(join(dir, 'position.jpg'), old, old)
    await utimes(join(dir, 'aim.jpg'), old, old)
    const before = (await loadLibrary(root)).maps.de_mirage.lineups[0].imagesVersion
    await saveLineup(root, 'de_mirage', input, { aim: Buffer.from('new') }, saved.id)
    const after = (await loadLibrary(root)).maps.de_mirage.lineups[0].imagesVersion
    expect(after).toBeGreaterThan(before)
  })

  it('throws after an update when an image is missing', async () => {
    await mirageWithWindow()
    const saved = await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    await rm(join(root, 'de_mirage', 'lineups', saved.folder, 'aim.jpg'))
    await expect(saveLineup(root, 'de_mirage', input, {}, saved.id)).rejects.toThrow(
      `Lineup ${saved.id} is missing aim.jpg`
    )
  })

  it('picks a different folder on a name collision and leaves the existing one untouched', async () => {
    await mirageWithWindow()
    const lineups = join(root, 'de_mirage', 'lineups')
    await mkdir(join(lineups, 'window-from-t-spawn-aaaa'), { recursive: true })
    await writeFile(join(lineups, 'window-from-t-spawn-aaaa', 'keep.txt'), 'mine')
    const ids = ['aaaa1111', 'bbbb2222']
    const saved = await saveLineup(
      root,
      'de_mirage',
      input,
      { position: IMG, aim: IMG },
      undefined,
      () => ids.shift()!
    )
    expect(ids).toEqual([])
    expect(saved.id).toBe('bbbb2222')
    expect(saved.folder).toBe('window-from-t-spawn-bbbb')
    expect(await readdir(join(lineups, 'window-from-t-spawn-aaaa'))).toEqual(['keep.txt'])
    expect((await readdir(lineups)).sort()).toEqual([
      'window-from-t-spawn-aaaa',
      'window-from-t-spawn-bbbb'
    ])
  })

  it('leaves no staging folder when writing a new lineup fails', async () => {
    await mirageWithWindow()
    await expect(
      saveLineup(root, 'de_mirage', input, { position: IMG, aim: 123 as unknown as Buffer })
    ).rejects.toThrow()
    expect(await readdir(join(root, 'de_mirage', 'lineups'))).toEqual([])
  })

  it('throws when updating an unknown id', async () => {
    await mirageWithWindow()
    await expect(saveLineup(root, 'de_mirage', input, {}, 'missing')).rejects.toThrow(
      'Lineup not found'
    )
  })

  it('saves, loads, moves and clears a throw point', async () => {
    await mirageWithWindow()
    const from = { x: 0.3, y: 0.6 }
    const saved = await saveLineup(
      root,
      'de_mirage',
      { ...input, from },
      { position: IMG, aim: IMG }
    )
    expect(saved.from).toEqual(from)
    const file = join(root, 'de_mirage', 'lineups', saved.folder, 'lineup.json')
    expect(JSON.parse(await readFile(file, 'utf8')).from).toEqual(from)
    let snap = await loadLibrary(root)
    expect(snap.maps.de_mirage.lineups[0].from).toEqual(from)

    await saveLineup(root, 'de_mirage', { ...input, from: { x: 0.7, y: 0.2 } }, {}, saved.id)
    snap = await loadLibrary(root)
    expect(snap.maps.de_mirage.lineups[0].from).toEqual({ x: 0.7, y: 0.2 })

    await saveLineup(root, 'de_mirage', input, {}, saved.id)
    snap = await loadLibrary(root)
    expect(snap.maps.de_mirage.lineups[0].from).toBeUndefined()
    expect('from' in JSON.parse(await readFile(file, 'utf8'))).toBe(false)
  })

  it('rejects an invalid throw point without writing', async () => {
    await mirageWithWindow()
    await expect(
      saveLineup(root, 'de_mirage', { ...input, from: { x: 2, y: 0 } }, { position: IMG, aim: IMG })
    ).rejects.toThrow('from must be an object with x and y between 0 and 1')
    expect(await readdir(join(root, 'de_mirage'))).not.toContain('lineups')
  })

  it('reports a lineup.json with an invalid throw point', async () => {
    await mirageWithWindow()
    const saved = await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    const file = join(root, 'de_mirage', 'lineups', saved.folder, 'lineup.json')
    const json = JSON.parse(await readFile(file, 'utf8'))
    await writeFile(file, JSON.stringify({ ...json, from: { x: 0.5 } }))
    const snap = await loadLibrary(root)
    expect(snap.maps.de_mirage.lineups).toEqual([])
    expect(snap.problems).toEqual([
      {
        path: `de_mirage/lineups/${saved.folder}/lineup.json`,
        message: 'from must be an object with x and y between 0 and 1'
      }
    ])
  })
})

describe('deleteLineup', () => {
  it('removes the lineup folder', async () => {
    await mirageWithWindow()
    const saved = await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    await deleteLineup(root, 'de_mirage', saved.id)
    expect((await loadLibrary(root)).maps.de_mirage.lineups).toEqual([])
    expect(await readdir(join(root, 'de_mirage', 'lineups'))).toEqual([])
  })

  it('rejects an unknown id', async () => {
    await mirageWithWindow()
    await expect(deleteLineup(root, 'de_mirage', 'nope')).rejects.toThrow('Lineup not found')
  })
})

describe('spots', () => {
  it('adds a spot with a unique id', async () => {
    await mirageWithWindow()
    const spot = await addSpot(root, 'de_mirage', { name: 'Window', x: 0.1, y: 0.2 })
    expect(spot).toEqual({ id: 'window-2', name: 'Window', x: 0.1, y: 0.2 })
    expect((await loadLibrary(root)).maps.de_mirage.spots).toContainEqual(spot)
  })

  it('adds a spot on a map without spots.json', async () => {
    const spot = await addSpot(root, 'de_nuke', { name: 'Heaven', x: 0.3, y: 0.3 })
    expect(spot.id).toBe('heaven')
    expect((await loadLibrary(root)).maps.de_nuke.spots).toEqual([spot])
  })

  it('never overwrites a broken spots.json', async () => {
    await mkdir(join(root, 'de_mirage'))
    const file = join(root, 'de_mirage', 'spots.json')
    for (const text of ['{"schemaVersion":1,"spots":[],}', '{"schemaVersion":2,"spots":[]}']) {
      await writeFile(file, text)
      await expect(addSpot(root, 'de_mirage', { name: 'A', x: 0, y: 0 })).rejects.toThrow(
        /^spots\.json for de_mirage has a problem \(.+\)\. Fix or remove it first\.$/
      )
      await expect(saveSpots(root, 'de_mirage', [])).rejects.toThrow('Fix or remove it first')
      await expect(removeSpot(root, 'de_mirage', 'a')).rejects.toThrow('Fix or remove it first')
      expect(await readFile(file, 'utf8')).toBe(text)
    }
  })

  it('serializes concurrent writes', async () => {
    await mirageWithWindow()
    await Promise.all([
      addSpot(root, 'de_mirage', { name: 'A', x: 0, y: 0 }),
      addSpot(root, 'de_mirage', { name: 'B', x: 0, y: 0 }),
      addSpot(root, 'de_mirage', { name: 'C', x: 0, y: 0 })
    ])
    const ids = (await loadLibrary(root)).maps.de_mirage.spots.map((s) => s.id)
    expect(ids.sort()).toEqual(['a', 'b', 'c', 'window'])
  })

  it('removes a spot, but not one in use', async () => {
    await mirageWithWindow()
    await addSpot(root, 'de_mirage', { name: 'Extra', x: 0, y: 0 })
    await removeSpot(root, 'de_mirage', 'extra')
    expect((await loadLibrary(root)).maps.de_mirage.spots.map((s) => s.id)).toEqual(['window'])
    await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    await expect(removeSpot(root, 'de_mirage', 'window')).rejects.toThrow('still uses it')
    await expect(removeSpot(root, 'de_mirage', 'nope')).rejects.toThrow('Spot not found')
  })

  it('counts lineups using a spot even when their images are missing', async () => {
    await mirageWithWindow()
    const saved = await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    await rm(join(root, 'de_mirage', 'lineups', saved.folder, 'aim.jpg'))
    await expect(saveSpots(root, 'de_mirage', [])).rejects.toThrow('1 lineup still uses it')
  })

  it('refuses to delete a spot when lineups cannot be read', async () => {
    await mirageWithWindow()
    const saved = await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    const file = join(root, 'de_mirage', 'lineups', saved.folder, 'lineup.json')
    await rm(file)
    await mkdir(file)
    await expect(removeSpot(root, 'de_mirage', 'window')).rejects.toThrow(
      /^Cannot check which lineups use "Window" \(\w+\)\. Try again\.$/
    )
  })

  it('does not rewrite lineup.json when a composite update finds a missing image', async () => {
    await mirageWithWindow()
    const saved = await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    const dir = join(root, 'de_mirage', 'lineups', saved.folder)
    await rm(join(dir, 'aim.jpg'))
    const jsonBefore = await readFile(join(dir, 'lineup.json'), 'utf8')
    const spotsBefore = await readFile(join(root, 'de_mirage', 'spots.json'), 'utf8')
    const { spotId: _s, ...fields } = input
    void _s
    await expect(
      saveLineupWithSpot(
        root,
        'de_mirage',
        { ...fields, title: 'Changed' },
        { kind: 'new', name: 'Top Mid', x: 0.2, y: 0.2 },
        {},
        saved.id
      )
    ).rejects.toThrow(`Lineup ${saved.id} is missing aim.jpg`)
    expect(await readFile(join(dir, 'lineup.json'), 'utf8')).toBe(jsonBefore)
    expect(await readFile(join(root, 'de_mirage', 'spots.json'), 'utf8')).toBe(spotsBefore)
  })

  it('saves a lineup with a new spot in one step', async () => {
    await mirageWithWindow()
    const { spotId: _s, ...fields } = input
    void _s
    const saved = await saveLineupWithSpot(
      root,
      'de_mirage',
      fields,
      { kind: 'new', name: 'Top Mid', x: 0.2, y: 0.2 },
      { position: IMG, aim: IMG }
    )
    expect(saved.spotId).toBe('top-mid')
    const snap = await loadLibrary(root)
    expect(snap.maps.de_mirage.spots.map((s) => s.id)).toEqual(['window', 'top-mid'])
    expect(snap.maps.de_mirage.lineups).toHaveLength(1)
  })

  it('undoes the new spot when the lineup save fails', async () => {
    await mirageWithWindow()
    const file = join(root, 'de_mirage', 'spots.json')
    const before = await readFile(file, 'utf8')
    await expect(
      saveLineupWithSpot(
        root,
        'de_mirage',
        { ...input, title: '' },
        { kind: 'new', name: 'Top Mid', x: 0.2, y: 0.2 },
        { position: IMG, aim: IMG }
      )
    ).rejects.toThrow('title must be a non-empty string')
    expect(await readFile(file, 'utf8')).toBe(before)
    await expect(stat(join(root, 'de_mirage', 'lineups'))).rejects.toThrow()
  })

  it('removes spots.json again when it did not exist before a failed save', async () => {
    const { spotId: _s, ...fields } = input
    void _s
    await expect(
      saveLineupWithSpot(
        root,
        'de_nuke',
        { ...fields, title: '' },
        { kind: 'new', name: 'X', x: 0, y: 0 },
        { position: IMG, aim: IMG }
      )
    ).rejects.toThrow()
    await expect(stat(join(root, 'de_nuke', 'spots.json'))).rejects.toThrow()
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

describe('callouts', () => {
  it('reports no callouts when the file is missing', async () => {
    await saveRadar(root, 'de_mirage', Buffer.from('png'))
    expect((await loadLibrary(root)).maps.de_mirage.calloutsVersion).toBeNull()
  })
  it('saves, loads and removes callouts', async () => {
    await saveCallouts(root, 'de_nuke', Buffer.from('png'))
    const snap = await loadLibrary(root)
    expect(snap.maps.de_nuke.calloutsVersion).toEqual(expect.any(Number))
    expect(snap.maps.de_nuke.radarVersion).toBeNull()
    await removeCallouts(root, 'de_nuke')
    expect((await loadLibrary(root)).maps.de_nuke.calloutsVersion).toBeNull()
  })
  it('removing missing callouts is not an error', async () => {
    await expect(removeCallouts(root, 'de_inferno')).resolves.toBeUndefined()
  })
  it('rejects bad map ids', async () => {
    await expect(saveCallouts(root, '../x', Buffer.from('png'))).rejects.toThrow('Invalid map id')
    await expect(removeCallouts(root, '../x')).rejects.toThrow('Invalid map id')
  })
  it('reports an unreadable callouts file as a problem', async () => {
    await mkdir(join(root, 'de_mirage', 'callouts.png'), { recursive: true })
    const snap = await loadLibrary(root)
    expect(snap.maps.de_mirage.calloutsVersion).toBeNull()
    expect(snap.problems).toContainEqual({
      path: 'de_mirage/callouts.png',
      message: expect.stringMatching(/^cannot read/)
    })
  })
})

describe('built-in radars', () => {
  let builtinDir: string
  let builtins: BuiltinImages

  beforeEach(async () => {
    builtinDir = await mkdtemp(join(tmpdir(), 'cs2builtin-'))
    const file = join(builtinDir, 'de_mirage.png')
    await writeFile(file, 'builtin')
    builtins = { de_mirage: { file, version: 42 } }
  })

  afterEach(async () => {
    await rm(builtinDir, { recursive: true, force: true })
  })

  it('falls back to the built-in radar when the map folder has no radar.png', async () => {
    await saveCallouts(root, 'de_mirage', Buffer.from('png'))
    const m = (await loadLibrary(root, builtins)).maps.de_mirage
    expect(m).toMatchObject({ radarVersion: 42, radarBuiltIn: true })
    expect(m.calloutsVersion).toEqual(expect.any(Number))
  })

  it('lists a built-in map that has no folder', async () => {
    expect(await loadLibrary(root, builtins)).toEqual({
      maps: {
        de_mirage: {
          map: 'de_mirage',
          radarVersion: 42,
          radarBuiltIn: true,
          calloutsVersion: null,
          calloutsBuiltIn: false,
          spots: [],
          lineups: []
        }
      },
      problems: []
    })
  })

  it('lists built-in maps before the library folder exists', async () => {
    const snap = await loadLibrary(join(root, 'not-yet'), builtins)
    expect(snap.maps.de_mirage).toMatchObject({ radarBuiltIn: true, spots: [] })
  })

  it('lists no built-in maps when the library folder cannot be read', async () => {
    const file = join(root, 'afile')
    await writeFile(file, 'x')
    const snap = await loadLibrary(file, builtins)
    expect(snap.maps).toEqual({})
    expect(snap.problems).toHaveLength(1)
  })

  it('prefers the own radar', async () => {
    await saveRadar(root, 'de_mirage', Buffer.from('own'))
    const m = (await loadLibrary(root, builtins)).maps.de_mirage
    expect(m.radarBuiltIn).toBe(false)
    expect(m.radarVersion).not.toBe(42)
  })

  it('loads spots and lineups of a map that uses the built-in radar', async () => {
    await saveSpots(root, 'de_mirage', [{ id: 'window', name: 'Window', x: 0.5, y: 0.4 }])
    await saveLineup(root, 'de_mirage', input, { position: IMG, aim: IMG })
    const m = (await loadLibrary(root, builtins)).maps.de_mirage
    expect(m).toMatchObject({ radarBuiltIn: true, radarVersion: 42 })
    expect(m.spots).toHaveLength(1)
    expect(m.lineups).toHaveLength(1)
  })

  const radarFile = (): string => join(root, 'de_mirage', 'radar.png')
  const pin = (): { builtinRadar: string } => ({ builtinRadar: builtins.de_mirage.file })
  const windowSpot = { id: 'window', name: 'Window', x: 0.5, y: 0.4 }
  const newSpot = { kind: 'new' as const, name: 'Window', x: 0.5, y: 0.4 }
  const { spotId: _s, ...fields } = input
  void _s

  it('pins the built-in radar when a spot list is saved', async () => {
    await saveSpots(root, 'de_mirage', [windowSpot], pin())
    expect(await readFile(radarFile(), 'utf8')).toBe('builtin')
    const m = (await loadLibrary(root, builtins)).maps.de_mirage
    expect(m).toMatchObject({ radarBuiltIn: false, spots: [windowSpot] })
    expect(m.radarVersion).not.toBe(42)
  })

  it('does not pin for an empty spot list', async () => {
    await saveSpots(root, 'de_mirage', [], pin())
    expect(existsSync(radarFile())).toBe(false)
    expect((await loadLibrary(root, builtins)).maps.de_mirage.radarBuiltIn).toBe(true)
  })

  it('never touches an own radar', async () => {
    await saveRadar(root, 'de_mirage', Buffer.from('own'))
    await saveSpots(root, 'de_mirage', [windowSpot], pin())
    await saveLineupWithSpot(
      root,
      'de_mirage',
      fields,
      { ...newSpot, name: 'Short' },
      { position: IMG, aim: IMG },
      undefined,
      undefined,
      pin()
    )
    expect(await readFile(radarFile(), 'utf8')).toBe('own')
    // A failed write leaves it alone too: only a radar this call pinned is taken back.
    await expect(
      saveSpots(root, 'de_mirage', [{ id: 'a', name: '', x: 0, y: 0 }], pin())
    ).rejects.toThrow()
    expect(await readFile(radarFile(), 'utf8')).toBe('own')
  })

  it('checks a spot list before pinning, so a rejected list writes nothing', async () => {
    await expect(
      saveSpots(root, 'de_mirage', [{ id: 'a', name: '', x: 0, y: 0 }], pin())
    ).rejects.toThrow('spot 1: name must be a non-empty string')
    expect(existsSync(join(root, 'de_mirage'))).toBe(false)
  })

  it('takes the pin and the folder it made back when the spot write fails', async () => {
    // The new spot is fine, but the lineup has one image only, so the save fails after the pin.
    await expect(
      saveLineupWithSpot(
        root,
        'de_mirage',
        fields,
        newSpot,
        { position: IMG },
        undefined,
        undefined,
        pin()
      )
    ).rejects.toThrow()
    expect(existsSync(join(root, 'de_mirage'))).toBe(false)
  })

  it('keeps a map folder that was already there when taking a pin back', async () => {
    await mkdir(join(root, 'de_mirage'))
    await writeFile(join(root, 'de_mirage', 'notes.txt'), 'mine')
    await expect(
      saveLineupWithSpot(
        root,
        'de_mirage',
        fields,
        newSpot,
        { position: IMG },
        undefined,
        undefined,
        pin()
      )
    ).rejects.toThrow()
    expect(await readdir(join(root, 'de_mirage'))).toEqual(['notes.txt'])
  })

  it('pins the built-in radar when a spot is added', async () => {
    const spot = await addSpot(root, 'de_mirage', { name: 'Window', x: 0.5, y: 0.4 }, pin())
    expect(spot.id).toBe('window')
    expect(await readFile(radarFile(), 'utf8')).toBe('builtin')
    await expect(
      addSpot(
        root,
        'de_nuke',
        { name: '  ', x: 0.5, y: 0.4 },
        { builtinRadar: builtins.de_mirage.file }
      )
    ).rejects.toThrow()
    expect(existsSync(join(root, 'de_nuke'))).toBe(false)
  })

  it('pins the built-in radar when a lineup adds a new spot', async () => {
    const saved = await saveLineupWithSpot(
      root,
      'de_mirage',
      fields,
      newSpot,
      { position: IMG, aim: IMG },
      undefined,
      undefined,
      pin()
    )
    expect(saved.spotId).toBe('window')
    expect(await readFile(radarFile(), 'utf8')).toBe('builtin')
    expect((await loadLibrary(root, builtins)).maps.de_mirage).toMatchObject({
      radarBuiltIn: false,
      spots: [windowSpot]
    })
  })

  it('does not pin for a lineup at an existing spot', async () => {
    await saveSpots(root, 'de_mirage', [windowSpot])
    await saveLineupWithSpot(
      root,
      'de_mirage',
      fields,
      { kind: 'existing', id: 'window' },
      { position: IMG, aim: IMG },
      undefined,
      undefined,
      pin()
    )
    expect(existsSync(radarFile())).toBe(false)
    expect((await loadLibrary(root, builtins)).maps.de_mirage.radarBuiltIn).toBe(true)
  })

  it('writes nothing when the lineup with a new spot fails', async () => {
    await expect(
      saveLineupWithSpot(
        root,
        'de_mirage',
        fields,
        newSpot,
        { position: IMG },
        undefined,
        undefined,
        pin()
      )
    ).rejects.toThrow('A new lineup needs both a position and an aim screenshot')
    expect(existsSync(radarFile())).toBe(false)
    expect(existsSync(join(root, 'de_mirage', 'spots.json'))).toBe(false)
  })

  it('writes nothing when the copy fails', async () => {
    const missing = { builtinRadar: join(builtinDir, 'missing.png') }
    await expect(saveSpots(root, 'de_mirage', [windowSpot], missing)).rejects.toThrow()
    await expect(
      saveLineupWithSpot(
        root,
        'de_mirage',
        fields,
        newSpot,
        { position: IMG, aim: IMG },
        undefined,
        undefined,
        missing
      )
    ).rejects.toThrow()
    expect(existsSync(join(root, 'de_mirage'))).toBe(false)
  })

  it('rejects a bad map id before pinning', async () => {
    await expect(saveSpots(root, '../x', [windowSpot], pin())).rejects.toThrow('Invalid map id')
    await expect(
      saveLineupWithSpot(
        root,
        '../x',
        fields,
        newSpot,
        { position: IMG, aim: IMG },
        undefined,
        undefined,
        pin()
      )
    ).rejects.toThrow('Invalid map id')
    expect(await readdir(root)).toEqual([])
  })

  it.skipIf(process.platform === 'win32')(
    'does not fall back for a radar.png that cannot be read',
    async () => {
      await mkdir(join(root, 'de_mirage'))
      // A link to itself: stat fails with ELOOP, which is not "missing".
      await symlink('radar.png', radarFile())
      const snap = await loadLibrary(root, builtins)
      expect(snap.maps.de_mirage).toMatchObject({ radarVersion: null, radarBuiltIn: false })
      expect(snap.problems).toContainEqual({
        path: 'de_mirage/radar.png',
        message: expect.stringMatching(/^cannot read/)
      })
    }
  )

  it('without built-ins, loading works as before', async () => {
    expect((await loadLibrary(root)).maps.de_mirage).toBeUndefined()
    await saveCallouts(root, 'de_mirage', Buffer.from('png'))
    expect((await loadLibrary(root)).maps.de_mirage).toMatchObject({
      radarVersion: null,
      radarBuiltIn: false
    })
  })
})

describe('built-in callout maps', () => {
  let builtinDir: string
  let radars: BuiltinImages
  let callouts: BuiltinImages

  beforeEach(async () => {
    builtinDir = await mkdtemp(join(tmpdir(), 'cs2callouts-'))
    await writeFile(join(builtinDir, 'radar.png'), 'radar')
    await writeFile(join(builtinDir, 'callouts.png'), 'callouts')
    radars = { de_mirage: { file: join(builtinDir, 'radar.png'), version: 42 } }
    callouts = { de_mirage: { file: join(builtinDir, 'callouts.png'), version: 77 } }
  })

  afterEach(async () => {
    await rm(builtinDir, { recursive: true, force: true })
  })

  it('falls back to the built-in callout map when the map has no callouts.png', async () => {
    await saveRadar(root, 'de_mirage', Buffer.from('own radar'))
    const m = (await loadLibrary(root, {}, callouts)).maps.de_mirage
    expect(m).toMatchObject({ calloutsVersion: 77, calloutsBuiltIn: true, radarBuiltIn: false })
  })

  it('prefers the own callout map, and falls back again once it is removed', async () => {
    await saveCallouts(root, 'de_mirage', Buffer.from('own'))
    let m = (await loadLibrary(root, radars, callouts)).maps.de_mirage
    expect(m.calloutsBuiltIn).toBe(false)
    expect(m.calloutsVersion).not.toBe(77)
    await removeCallouts(root, 'de_mirage')
    m = (await loadLibrary(root, radars, callouts)).maps.de_mirage
    expect(m).toMatchObject({ calloutsVersion: 77, calloutsBuiltIn: true })
  })

  it('lists a known map that only has a built-in callout map', async () => {
    expect((await loadLibrary(root, {}, callouts)).maps).toEqual({
      de_mirage: {
        map: 'de_mirage',
        radarVersion: null,
        radarBuiltIn: false,
        calloutsVersion: 77,
        calloutsBuiltIn: true,
        spots: [],
        lineups: []
      }
    })
  })

  it('lists a map with both built-ins once, with both', async () => {
    const snap = await loadLibrary(root, radars, { ...callouts, de_nuke: callouts.de_mirage })
    expect(snap.maps.de_mirage).toMatchObject({
      radarVersion: 42,
      radarBuiltIn: true,
      calloutsVersion: 77,
      calloutsBuiltIn: true
    })
    expect(snap.maps.de_nuke).toMatchObject({ radarBuiltIn: false, calloutsBuiltIn: true })
  })

  it.skipIf(process.platform === 'win32')(
    'does not fall back for a callouts.png that cannot be read',
    async () => {
      await mkdir(join(root, 'de_mirage'))
      // A link to itself: stat fails with ELOOP, which is not "missing".
      await symlink('callouts.png', join(root, 'de_mirage', 'callouts.png'))
      const snap = await loadLibrary(root, {}, callouts)
      expect(snap.maps.de_mirage).toMatchObject({ calloutsVersion: null, calloutsBuiltIn: false })
      expect(snap.problems).toContainEqual({
        path: 'de_mirage/callouts.png',
        message: expect.stringMatching(/^cannot read/)
      })
    }
  )

  it('flags no built-in callout map without one', async () => {
    await saveCallouts(root, 'de_nuke', Buffer.from('own'))
    await saveRadar(root, 'de_mirage', Buffer.from('own radar'))
    const snap = await loadLibrary(root, radars)
    expect(snap.maps.de_nuke.calloutsBuiltIn).toBe(false)
    expect(snap.maps.de_mirage).toMatchObject({ calloutsVersion: null, calloutsBuiltIn: false })
  })
})
