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
): { x: number; y: number } {
  return {
    x: round4(clamp01((clientX - rect.left) / rect.width)),
    y: round4(clamp01((clientY - rect.top) / rect.height))
  }
}
