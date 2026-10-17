export interface ClientRect {
  left: number
  top: number
  width: number
  height: number
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v))
const round4 = (v: number): number => Math.round(v * 10_000) / 10_000

export function clientToRadar(
  clientX: number,
  clientY: number,
  rect: ClientRect
): { x: number; y: number } | null {
  if (!(rect.width > 0) || !(rect.height > 0)) return null
  const x = round4(clamp01((clientX - rect.left) / rect.width))
  const y = round4(clamp01((clientY - rect.top) / rect.height))
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null
  return { x, y }
}
