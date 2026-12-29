import { useLayoutEffect, useState } from 'react'

export interface Size {
  w: number
  h: number
}

/** An element's size, measured before the first paint and again whenever it changes. */
export function useSize(ref: React.RefObject<HTMLElement | null>, remount?: unknown): Size {
  const [size, setSize] = useState<Size>({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    const update = (): void => {
      const r = el?.getBoundingClientRect()
      const next = { w: r?.width ?? 0, h: r?.height ?? 0 }
      setSize((s) => (s.w === next.w && s.h === next.h ? s : next))
    }
    update()
    if (!el) return
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
    // remount: pass a value that changes when the element is created again.
  }, [ref, remount])
  return size
}

let canvas: CanvasRenderingContext2D | null | undefined

/** Text width in px for a CSS font shorthand; fontPx is only for the fallback estimate. */
export function textWidth(text: string, font: string, fontPx: number): number {
  if (canvas === undefined) canvas = document.createElement('canvas').getContext('2d')
  if (!canvas) return text.length * 0.6 * fontPx
  canvas.font = font
  return canvas.measureText(text).width
}
