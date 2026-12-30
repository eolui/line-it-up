import { useEffect, useState } from 'react'
import { messages } from '@shared/i18n'
import type { OverlayModel } from '@shared/overlay-model'
import { overlayText } from '@shared/overlay-text'
import { UTILITY_TYPES } from '@shared/types'
import { CalloutMap } from '../shared/CalloutMap'
import { LanguageProvider } from '../shared/i18n'
import { CalloutsView } from './CalloutsView'
import { LineupView } from './LineupView'
import { RadarView } from './RadarView'
import { ThrowsView } from './ThrowsView'

export function OverlayApp(): React.JSX.Element | null {
  const [model, setModel] = useState<OverlayModel | null>(null)

  useEffect(() => {
    const off = window.overlayApi.onModel(setModel)
    window.overlayApi.ready()
    return off
  }, [])

  if (!model) return null
  const { body } = model
  const t = messages(model.language)

  const { context, hints } = overlayText(model)

  return (
    <LanguageProvider language={model.language}>
      <div className="panel" style={{ '--panel-alpha': model.opacity } as React.CSSProperties}>
        <header className="head">
          <span className="where">
            {model.mapName ?? t.common.noMap} {'\u00b7'} {model.side}
          </span>
          {model.badge !== 'none' && <span className="badge">{t.overlay.badge[model.badge]}</span>}
          {context && (
            <span className="context muted">
              {context.label && (
                <>
                  <span className="ctx-label">{context.label}</span>
                  {context.count && <span className="ctx-sep">{'\u00b7'}</span>}
                </>
              )}
              {context.count && <span className="ctx-count">{context.count}</span>}
            </span>
          )}
        </header>
        {!model.callouts && (
          <nav className="types">
            {UTILITY_TYPES.map((u) => (
              <span key={u} className={u === model.type ? 'on' : ''}>
                {t.utility[u]}
              </span>
            ))}
          </nav>
        )}
        <main className="body">
          {body.kind === 'message' && <p className="message">{body.text}</p>}
          {body.kind === 'radar' && <RadarView radarUrl={body.radarUrl} pins={body.pins} />}
          {body.kind === 'callouts' && <CalloutsView imageUrl={body.imageUrl} />}
          {body.kind === 'calloutMap' && <CalloutMap map={body.map} />}
          {body.kind === 'throws' && <ThrowsView body={body} />}
          {body.kind === 'lineup' && (
            <LineupView lineup={body.lineup} aimZoom={model.aimZoom} aimMarker={model.aimMarker} />
          )}
        </main>
        <footer className="keys">
          {hints.map((h) => (
            <span key={h.label}>
              <kbd>{h.key}</kbd> {h.label}
            </span>
          ))}
        </footer>
      </div>
    </LanguageProvider>
  )
}
