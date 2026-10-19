import { nativeImage, type NativeImage } from 'electron'

function load(path: string): NativeImage {
  const img = nativeImage.createFromPath(path)
  if (img.isEmpty()) throw new Error(`Not a readable image: ${path}`)
  return img
}

/** Re-encodes an image as JPEG, at most maxWidth wide. */
export function toJpegBuffer(path: string, maxWidth = 1600, quality = 85): Buffer {
  let img = load(path)
  if (img.getSize().width > maxWidth) img = img.resize({ width: maxWidth, quality: 'best' })
  return img.toJPEG(quality)
}

/** Size after scaling the longest side down to maxSide; never upscales. */
export function fitWithin(
  width: number,
  height: number,
  maxSide: number
): { width: number; height: number } {
  const longest = Math.max(width, height)
  if (longest <= maxSide) return { width, height }
  const k = maxSide / longest
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) }
}

/** Loads an image once and returns its PNG bytes, optionally scaled down to maxSide. */
export function imagePng(path: string, maxSide?: number): Buffer {
  let img = load(path)
  if (maxSide !== undefined) {
    const { width, height } = img.getSize()
    const fit = fitWithin(width, height, maxSide)
    if (fit.width !== width || fit.height !== height) img = img.resize({ ...fit, quality: 'best' })
  }
  return img.toPNG()
}

/** Loads a radar image once: its size and PNG bytes. */
export function radarPng(path: string): { width: number; height: number; png: Buffer } {
  const img = load(path)
  const { width, height } = img.getSize()
  return { width, height, png: img.toPNG() }
}

/** Small JPEG thumbnail as a data: URL. */
export function thumbnailDataUrl(path: string, width = 320): string {
  const jpeg = load(path).resize({ width, quality: 'good' }).toJPEG(75)
  return 'data:image/jpeg;base64,' + jpeg.toString('base64')
}
