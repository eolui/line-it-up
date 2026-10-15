import { describe, expect, it } from 'vitest'
import { parseGsiPayload } from './parse'

const TOKEN = 'abc123'
const ME = '76561198000000001'

function payload(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    provider: { name: 'Counter-Strike 2', appid: 730, steamid: ME },
    map: { name: 'de_mirage', phase: 'live' },
    player: { steamid: ME, team: 'T' },
    auth: { token: TOKEN },
    ...extra
  }
}

describe('parseGsiPayload', () => {
  it('reads map and own side', () => {
    expect(parseGsiPayload(payload(), TOKEN)).toEqual({ map: 'de_mirage', side: 'T' })
  })

  it('rejects a wrong or missing token', () => {
    expect(parseGsiPayload(payload({ auth: { token: 'nope' } }), TOKEN)).toBeNull()
    expect(parseGsiPayload(payload({ auth: undefined }), TOKEN)).toBeNull()
  })

  it('rejects non-objects', () => {
    expect(parseGsiPayload(null, TOKEN)).toBeNull()
    expect(parseGsiPayload('x', TOKEN)).toBeNull()
  })

  it('ignores the side of a spectated player', () => {
    const p = payload({ player: { steamid: '76561198000000999', team: 'CT' } })
    expect(parseGsiPayload(p, TOKEN)).toEqual({ map: 'de_mirage', side: null })
  })

  it('returns null map in the main menu', () => {
    const p = payload({ map: undefined, player: { steamid: ME } })
    expect(parseGsiPayload(p, TOKEN)).toEqual({ map: null, side: null })
  })

  it('ignores map names that are not plain ids', () => {
    const p = payload({ map: { name: 'workshop/123/de_x' } })
    expect(parseGsiPayload(p, TOKEN)).toEqual({ map: null, side: 'T' })
  })

  it('gives no side when the provider has no steamid', () => {
    const p = payload({ provider: { name: 'Counter-Strike 2' } })
    expect(parseGsiPayload(p, TOKEN)).toEqual({ map: 'de_mirage', side: null })
  })

  it('gives no side for a spectator team', () => {
    const p = payload({ player: { steamid: ME, team: 'Spectator' } })
    expect(parseGsiPayload(p, TOKEN)).toEqual({ map: 'de_mirage', side: null })
  })
})
