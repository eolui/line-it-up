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

export function toPngBuffer(path: string): Buffer {
  return load(path).toPNG()
}

export function thumbnailDataUrl(path: string, width = 320): string {
  return load(path).resize({ width, quality: 'good' }).toDataURL()
}

export function imageSize(path: string): { width: number; height: number } {
  return load(path).getSize()
}
