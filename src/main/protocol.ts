import { net, protocol } from 'electron'
import { pathToFileURL } from 'url'
import { LINEUP_SCHEME } from '@shared/urls'
import { resolveLineupUrl } from './protocol-path'

/** Must run before app 'ready'. */
export function registerLineupScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: LINEUP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }
  ])
}

export function handleLineupProtocol(getRoot: () => string): void {
  protocol.handle(LINEUP_SCHEME, async (request) => {
    const file = resolveLineupUrl(getRoot(), request.url)
    if (!file || !/\.(png|jpe?g)$/i.test(file)) return new Response('Not found', { status: 404 })
    try {
      return await net.fetch(pathToFileURL(file).toString())
    } catch {
      return new Response('Not found', { status: 404 })
    }
  })
}
