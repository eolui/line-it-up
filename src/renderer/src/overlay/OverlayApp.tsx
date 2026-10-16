import { useEffect, useState } from 'react'
import type { OverlayModel } from '@shared/overlay-model'
import { UTILITY_LABELS, UTILITY_TYPES } from '@shared/types'
import { LineupView } from './LineupView'
import { RadarView } from './RadarView'

const BADGE_TEXT = { 'no-game-data': 'no game data', stale: 'CS2 not sending data' } as const

export function OverlayApp(): React.JSX.Element | null {
  const [model, setModel] = useState<OverlayModel | null>(null)

  useEffect(() => {
    const off = window.overlayApi.onModel(setModel)
    window.overlayApi.ready()
    return off
  }, [])

  if (!model) return null
  const { body, hints } = model

  let right = ''
  if (model.badge !== 'none') right = BADGE_TEXT[model.badge]
  else if (body.kind === 'radar' && body.pageCount > 1)
    right = `page ${body.page + 1} of ${body.pageCount}`
  else if (body.kind === 'lineup')
    right = `${body.lineup.spotName} - ${body.index + 1} of ${body.total}`

  let keys = `${hints.cycleType} type - ${hints.toggle} hide`
  if (body.kind === 'radar') {
    keys = `${hints.cycleType} type - ${hints.pins} open${body.pageCount > 1 ? ` - ${hints.nextPage} more pins` : ''} - ${hints.toggle} hide`
  } else if (body.kind === 'lineup') {
    keys = `${body.total > 1 ? `${hints.nextLineup}/${hints.prevLineup} other lineups - ` : ''}${hints.back} back - ${hints.toggle} hide`
  }

  return (
    <div className="panel" style={{ '--panel-alpha': model.opacity } as React.CSSProperties}>
      <header className="head">
        <span>
          {model.mapName ?? 'No map'} - {model.side}
        </span>
        <span className={model.badge !== 'none' ? 'badge' : 'muted'}>{right}</span>
      </header>
      <nav className="types">
        {UTILITY_TYPES.map((t) => (
          <span key={t} className={t === model.type ? 'on' : ''}>
            {UTILITY_LABELS[t]}
          </span>
        ))}
      </nav>
      <main className="body">
        {body.kind === 'message' && <p className="message">{body.text}</p>}
        {body.kind === 'radar' && <RadarView radarUrl={body.radarUrl} pins={body.pins} />}
        {body.kind === 'lineup' && <LineupView lineup={body.lineup} />}
      </main>
      <footer className="keys">{keys}</footer>
    </div>
  )
}
