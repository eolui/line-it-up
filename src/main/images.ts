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

/** Loads an image once and returns its PNG bytes. */
export function imagePng(path: string): Buffer {
  return load(path).toPNG()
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
