// Usage: npm run sample-library -- [--use]
// Writes a sample library (Mirage, generated images) to <userData>/sample-library.
// --use also points settings.json at it. Images are PNG data saved with .jpg names;
// browsers and Electron sniff the real format, which is fine for development.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { deflateSync, crc32 } from 'node:zlib'

// The app keeps its settings folder from before the rename to Line It Up (see src/main/index.ts).
function userDataDir() {
  if (process.platform === 'win32')
    return join(process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'), 'cs2-lineups')
  if (process.platform === 'darwin')
    return join(homedir(), 'Library', 'Application Support', 'cs2-lineups')
  return join(process.env.XDG_CONFIG_HOME ?? join(homedir(), '.config'), 'cs2-lineups')
}

function png(width, height, pixel) {
  const raw = Buffer.alloc((width * 3 + 1) * height)
  let o = 0
  for (let y = 0; y < height; y++) {
    raw[o++] = 0
    for (let x = 0; x < width; x++) {
      const [r, g, b] = pixel(x, y)
      raw[o++] = r
      raw[o++] = g
      raw[o++] = b
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(td) >>> 0)
    return Buffer.concat([len, td, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 2
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ])
}

const radar = png(512, 512, (x, y) => {
  const grid = x % 64 === 0 || y % 64 === 0
  const shade = 40 + Math.round((x + y) / 32)
  return grid ? [90, 98, 106] : [shade, shade + 6, shade + 12]
})
const callouts = png(640, 400, (x, y) => {
  const grid = x % 40 === 0 || y % 40 === 0
  const box = (x0, y0, x1, y1) => x >= x0 && x < x1 && y >= y0 && y < y1
  if (box(80, 60, 200, 140) || box(300, 200, 460, 300)) return [200, 120, 60]
  if (box(480, 80, 580, 160)) return [70, 150, 110]
  return grid ? [190, 195, 200] : [225, 228, 230]
})
const shot = (r, g, b) =>
  png(320, 180, (x, y) =>
    Math.abs(x - 160) < 2 || Math.abs(y - 90) < 2 ? [255, 255, 255] : [r, g, b]
  )

const spots = [
  { id: 'jungle', name: 'Jungle', x: 0.22, y: 0.18 },
  { id: 'ct', name: 'CT', x: 0.12, y: 0.32 },
  { id: 'stairs', name: 'Stairs', x: 0.4, y: 0.2 },
  { id: 'window', name: 'Window', x: 0.5, y: 0.45 },
  { id: 'short', name: 'Short', x: 0.62, y: 0.6 },
  { id: 'market', name: 'Market', x: 0.78, y: 0.82 },
  { id: 'kitchen', name: 'Kitchen', x: 0.86, y: 0.7 },
  { id: 'arches', name: 'Arches', x: 0.75, y: 0.5 },
  { id: 'connector', name: 'Connector', x: 0.35, y: 0.38 },
  { id: 'top-mid', name: 'Top mid', x: 0.6, y: 0.3 },
  { id: 'palace', name: 'Palace', x: 0.3, y: 0.05 }
]

// `from` is the optional throw point. Window has four lineups for the throw view: two close
// together (they share one chip), one apart, and one without a point.
const lineups = [
  ...spots.map((s, i) => ({
    spotId: s.id,
    title: `${s.name} smoke`,
    side: 'T',
    type: 'smoke',
    color: [60 + i * 15, 80, 120],
    ...(s.id === 'window' ? { from: { x: 0.62, y: 0.32 } } : {})
  })),
  {
    spotId: 'window',
    title: 'Window from top mid',
    side: 'T',
    type: 'smoke',
    color: [140, 70, 70],
    from: { x: 0.63, y: 0.33 }
  },
  { spotId: 'ct', title: 'CT pop flash', side: 'T', type: 'flash', color: [150, 150, 60] },
  { spotId: 'short', title: 'Short molly', side: 'CT', type: 'molly', color: [170, 90, 40] },
  // Appended so the ids of the lineups above stay the same.
  {
    spotId: 'window',
    title: 'Window from spawn',
    side: 'T',
    type: 'smoke',
    color: [70, 140, 90],
    from: { x: 0.85, y: 0.36 }
  },
  { spotId: 'window', title: 'Window from palace', side: 'T', type: 'smoke', color: [90, 90, 150] }
]

const root = join(userDataDir(), 'sample-library')
const mapDir = join(root, 'de_mirage')
mkdirSync(join(mapDir, 'lineups'), { recursive: true })
writeFileSync(join(mapDir, 'radar.png'), radar)
writeFileSync(join(mapDir, 'callouts.png'), callouts)
writeFileSync(
  join(mapDir, 'spots.json'),
  JSON.stringify({ schemaVersion: 1, spots }, null, 2) + '\n'
)

lineups.forEach((l, i) => {
  const id = `sample-${String(i).padStart(4, '0')}-0000-0000-000000000000`
  const folder = `${l.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${id.slice(0, 4)}`
  const dir = join(mapDir, 'lineups', folder)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'position.jpg'), shot(...l.color))
  writeFileSync(join(dir, 'aim.jpg'), shot(l.color[2], l.color[1], l.color[0]))
  const lineup = {
    schemaVersion: 1,
    id,
    title: l.title,
    side: l.side,
    type: l.type,
    spotId: l.spotId,
    movement: 'stand',
    jump: i % 2 === 0,
    click: 'left',
    note: i % 3 === 0 ? 'Sample note: line the crosshair up with the corner.' : '',
    ...(l.from ? { from: l.from } : {})
  }
  writeFileSync(join(dir, 'lineup.json'), JSON.stringify(lineup, null, 2) + '\n')
})

console.log(`Sample library written to ${root}`)

if (process.argv.includes('--use')) {
  const file = join(userDataDir(), 'settings.json')
  if (!existsSync(file)) {
    console.log('Run the app once first so settings.json exists, then re-run with --use.')
    process.exit(1)
  }
  const settings = JSON.parse(readFileSync(file, 'utf8'))
  settings.libraryPath = root
  writeFileSync(file, JSON.stringify(settings, null, 2) + '\n')
  console.log('settings.json now points at the sample library. Restart the app.')
}
