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
  /** When the port is in use or not permitted, listen on a random free port instead of failing. */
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
    req.on('error', () => {})
    const declared = Number(req.headers['content-length'])
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
      // Drain the upload first so the client sees the 413 instead of a reset.
      let answered = false
      const answer = (): void => {
        if (answered || res.headersSent) return
        answered = true
        res.writeHead(413, { Connection: 'close' }).end()
      }
      req.on('end', answer)
      req.on('aborted', answer)
      req.on('close', answer)
      req.resume()
      return
    }
    const chunks: Buffer[] = []
    let size = 0
    let tooLarge = false
    req.on('data', (chunk: Buffer) => {
      if (tooLarge) return
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        tooLarge = true
        chunks.length = 0
        res.writeHead(413, { Connection: 'close' })
        res.end(() => req.destroy())
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (tooLarge) return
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
      try {
        opts.onUpdate(update)
      } catch (err) {
        console.error('[gsi] onUpdate failed', err)
      }
    })
  })

  let port: number
  try {
    port = await listen(server, opts.port)
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code
    // EACCES: Windows reserves some port ranges (Hyper-V, WSL), which fails like a taken port.
    if ((code !== 'EADDRINUSE' && code !== 'EACCES') || !opts.fallbackToRandomPort) throw err
    port = await listen(server, 0)
  }

  server.on('error', (err) => console.error('[gsi] server error', err))

  return {
    port,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve())
        server.closeAllConnections()
      })
  }
}
