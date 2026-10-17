import { createServer, Server } from 'http'
import type { AddressInfo } from 'net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { GsiUpdate } from './parse'
import { rateLimited, startGsiServer, type GsiServer } from './server'

const TOKEN = 'tok'
const ME = '1'
const servers: GsiServer[] = []
const blockers: Server[] = []

afterEach(async () => {
  await Promise.all(servers.splice(0).map((s) => s.close()))
  await Promise.all(blockers.splice(0).map((b) => new Promise((r) => b.close(() => r(null)))))
})

async function start(port = 0, fallbackToRandomPort = false) {
  const updates: GsiUpdate[] = []
  const server = await startGsiServer({
    port,
    token: TOKEN,
    fallbackToRandomPort,
    onUpdate: (u) => updates.push(u)
  })
  servers.push(server)
  return { server, updates }
}

function post(port: number, body: string, path = '/gsi') {
  return fetch(`http://127.0.0.1:${port}${path}`, {
    method: 'POST',
    body,
    headers: { 'content-type': 'application/json' }
  })
}

const valid = JSON.stringify({
  provider: { steamid: ME },
  map: { name: 'de_mirage' },
  player: { steamid: ME, team: 'CT' },
  auth: { token: TOKEN }
})

describe('startGsiServer', () => {
  it('accepts a valid payload', async () => {
    const { server, updates } = await start()
    const res = await post(server.port, valid)
    expect(res.status).toBe(200)
    expect(updates).toEqual([{ map: 'de_mirage', side: 'CT' }])
  })

  it('rejects a bad token, bad JSON and other routes', async () => {
    const { server, updates } = await start()
    expect((await post(server.port, JSON.stringify({ auth: { token: 'x' } }))).status).toBe(401)
    expect((await post(server.port, '{not json')).status).toBe(400)
    expect((await post(server.port, valid, '/other')).status).toBe(404)
    expect((await fetch(`http://127.0.0.1:${server.port}/gsi`)).status).toBe(404)
    expect(updates).toEqual([])
  })

  it('falls back to a free port when the port is taken', async () => {
    const blocker = createServer()
    blockers.push(blocker)
    await new Promise<void>((r) => blocker.listen(0, '127.0.0.1', () => r()))
    const taken = (blocker.address() as AddressInfo).port
    await expect(
      startGsiServer({ port: taken, token: TOKEN, onUpdate: () => {} })
    ).rejects.toThrow()
    const { server } = await start(taken, true)
    expect(server.port).not.toBe(taken)
  })

  it('falls back to a free port when the port is not permitted (EACCES)', async () => {
    const realListen = Server.prototype.listen
    let denied = false
    const spy = vi.spyOn(Server.prototype, 'listen').mockImplementation(function (
      this: Server,
      ...args: unknown[]
    ) {
      if (!denied) {
        denied = true
        const err = Object.assign(new Error('listen EACCES'), { code: 'EACCES' })
        queueMicrotask(() => this.emit('error', err))
        return this
      }
      return (realListen as (...a: unknown[]) => Server).apply(this, args)
    } as never)
    try {
      await expect(
        startGsiServer({ port: 31982, token: TOKEN, onUpdate: () => {} })
      ).rejects.toThrow('EACCES')
      denied = false
      const { server } = await start(31982, true)
      expect(denied).toBe(true)
      expect(server.port).not.toBe(0)
    } finally {
      spy.mockRestore()
    }
  })

  it('logs malformed payloads at most once a minute', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const { server } = await start()
      expect((await post(server.port, '{not json')).status).toBe(400)
      expect((await post(server.port, '{"also": not json')).status).toBe(400)
      const malformed = warn.mock.calls.filter((c) => String(c[0]).includes('malformed'))
      expect(malformed).toHaveLength(1)
    } finally {
      warn.mockRestore()
    }
  })

  it('answers 413 for an oversized body', async () => {
    const { server, updates } = await start()
    const res = await post(server.port, 'x'.repeat(1_000_001))
    expect(res.status).toBe(413)
    expect(updates).toEqual([])
  })

  it('survives a throwing onUpdate handler', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const server = await startGsiServer({
      port: 0,
      token: TOKEN,
      onUpdate: () => {
        throw new Error('boom')
      }
    })
    servers.push(server)
    expect((await post(server.port, valid)).status).toBe(200)
    expect((await post(server.port, valid)).status).toBe(200)
    expect(errSpy).toHaveBeenCalled()
    errSpy.mockRestore()
  })
})

describe('rateLimited', () => {
  it('drops calls within the interval and logs again after it', () => {
    let t = 1_000
    const seen: string[] = []
    const log = rateLimited(
      (m: string) => seen.push(m),
      60_000,
      () => t
    )
    log('a')
    t += 59_999
    log('b')
    t += 1
    log('c')
    expect(seen).toEqual(['a', 'c'])
  })
})
