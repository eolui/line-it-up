import './callout-map.css'
import { useMemo, useRef } from 'react'
import { calloutLevels, type CalloutArea, type CalloutLevel } from '@shared/callouts'
import { fitLevels, layoutCallouts, LINE_HEIGHT } from '@shared/callouts/layout'
import { radarUrl } from '@shared/urls'
import { useT } from './i18n'
import { textWidth, useSize } from './measure'

/** Must match .callout-names in callout-map.css. */
const FAMILY = "'Segoe UI', system-ui, sans-serif"
const WEIGHT = { area: 700, place: 700, spot: 600 } as const
const LEVEL_GAP_PX = 12
const WHOLE_RADAR: CalloutArea = { x: 0, y: 0, w: 100, h: 100 }

/** The names of one level, for a shown area at a zoom. */
function CalloutNames(props: {
  level: CalloutLevel
  area: CalloutArea
  pxPerUnit: number
}): React.JSX.Element {
  const { level, area, pxPerUnit } = props
  const placed = useMemo(
    () =>
      layoutCallouts(level.callouts, area, pxPerUnit, (text, px, size) =>
        textWidth(text, `${WEIGHT[size]} ${px}px ${FAMILY}`, px)
      ),
    [level, area, pxPerUnit]
  )
  return (
    <svg className="callout-names" aria-hidden="true">
      {placed.map(({ callout, x, y, fontPx }) => {
        const lines = callout.name.split('\n')
        return (
          <text
            key={`${callout.name}:${callout.x}:${callout.y}`}
            className={callout.size}
            fontSize={fontPx}
            fontWeight={WEIGHT[callout.size]}
            transform={`translate(${x} ${y}) rotate(${callout.rotate})`}
          >
            {lines.map((line, i) => (
              <tspan key={line} x={0} y={(i - (lines.length - 1) / 2) * fontPx * LINE_HEIGHT}>
                {line}
              </tspan>
            ))}
          </text>
        )
      })}
    </svg>
  )
}

/** The app's own callout map, every level as large as fits in the parent. */
export function CalloutMap({ map }: { map: string }): React.JSX.Element | null {
  const boxRef = useRef<HTMLDivElement>(null)
  const box = useSize(boxRef)
  const levels = calloutLevels(map)
  const t = useT()
  const levelNames: Record<string, string> = {
    Upper: t.calloutMap.upper,
    Lower: t.calloutMap.lower
  }
  if (!levels) return null
  const fit = fitLevels(
    levels.map((l) => l.area),
    box.w,
    box.h,
    LEVEL_GAP_PX
  )
  const px = fit.pxPerUnit
  return (
    <div
      className="callout-map"
      ref={boxRef}
      style={{ flexDirection: fit.direction, gap: LEVEL_GAP_PX }}
    >
      {px > 0 &&
        levels.map((level) => (
          <div
            key={level.radar}
            className="callout-level"
            style={{ width: level.area.w * px, height: level.area.h * px }}
          >
            <img
              src={radarUrl(level.radar, 1, true)}
              alt=""
              draggable={false}
              style={{
                width: 100 * px,
                height: 100 * px,
                left: -level.area.x * px,
                top: -level.area.y * px
              }}
            />
            <CalloutNames level={level} area={level.area} pxPerUnit={px} />
            {levels.length > 1 && (
              <span className="callout-level-name">{levelNames[level.label] ?? level.label}</span>
            )}
          </div>
        ))}
    </div>
  )
}

/** The names of the map's main level over a square radar image that fills the parent. */
export function CalloutOverlay({ map }: { map: string }): React.JSX.Element | null {
  const boxRef = useRef<HTMLDivElement>(null)
  const box = useSize(boxRef)
  const level = calloutLevels(map)?.[0]
  if (!level) return null
  return (
    <div className="callout-overlay" ref={boxRef}>
      {box.w > 0 && <CalloutNames level={level} area={WHOLE_RADAR} pxPerUnit={box.w / 100} />}
    </div>
  )
}
