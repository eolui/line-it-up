// Usage: npm run fake-gsi -- <map> <T|CT> [--spectating]
// Posts one fake CS2 Game State Integration payload to the running app.
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

// The app keeps its settings folder from before the rename to Line It Up (see src/main/index.ts).
function userDataDir() {
  if (process.platform === 'win32')
    return join(process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'), 'cs2-lineups')
  if (process.platform === 'darwin')
    return join(homedir(), 'Library', 'Application Support', 'cs2-lineups')
  return join(process.env.XDG_CONFIG_HOME ?? join(homedir(), '.config'), 'cs2-lineups')
}

const [map = 'de_mirage', side = 'T'] = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const spectating = process.argv.includes('--spectating')
const settings = JSON.parse(readFileSync(join(userDataDir(), 'settings.json'), 'utf8'))
const me = '76561198000000001'

const payload = {
  provider: { name: 'Counter-Strike 2', appid: 730, steamid: me },
  map: { name: map, phase: 'live' },
  player: { steamid: spectating ? '76561198000000999' : me, team: side },
  auth: { token: settings.gsi.token }
}

const res = await fetch(`http://127.0.0.1:${settings.gsi.port}/gsi`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(payload)
})
console.log(`POST ${map} ${side}${spectating ? ' (spectating)' : ''} -> ${res.status}`)
