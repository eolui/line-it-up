import { createServer, type Server } from 'http'
import type { AddressInfo } from 'net'
import { parseGsiPayload, type GsiUpdate } from './parse'

const MAX_BODY_BYTES = 1_000_000

export interface GsiServer {
  port: number
  close(): Promise<void>
}

export interface GsiServerOptions {
  port: number
  token: string
  onUpdate: (update: GsiUpdate) => void
  /** When the port is in use, listen on a random free port instead of failing. */
  fallbackToRandomPort?: boolean
}

function listen(server: Server, port: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const onError = (err: Error): void => {
      server.off('listening', onListening)
      reject(err)
    }
    const onListening = (): void => {
      server.off('error', onError)
      resolve((server.address() as AddressInfo).port)
    }
    server.once('error', onError)
    server.once('listening', onListening)
    server.listen(port, '127.0.0.1')
  })
}

export async function startGsiServer(opts: GsiServerOptions): Promise<GsiServer> {
  const server = createServer((req, res) => {
    if (req.method !== 'POST' || req.url !== '/gsi') {
      res.writeHead(404).end()
      return
    }
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        res.writeHead(413).end()
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      let body: unknown
      try {
        body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      } catch {
        res.writeHead(400).end()
        return
      }
      const update = parseGsiPayload(body, opts.token)
      if (!update) {
        console.warn('[gsi] ignored payload with a bad or missing token')
        res.writeHead(401).end()
        return
      }
      res.writeHead(200).end()
      opts.onUpdate(update)
    })
  })

  let port: number
  try {
    port = await listen(server, opts.port)
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'EADDRINUSE' || !opts.fallbackToRandomPort)
      throw err
    port = await listen(server, 0)
  }

  return {
    port,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve())
        server.closeAllConnections()
      })
  }
}
