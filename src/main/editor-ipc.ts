import { isAbsolute } from 'path'
import { dialog, ipcMain, type IpcMainInvokeEvent, type OpenDialogOptions } from 'electron'
import { IPC, type SaveLineupRequest, type ScreenshotInfo } from '@shared/ipc'
import type { Settings } from '@shared/settings'
import type { Side, Spot } from '@shared/types'
import type { AppController } from './controller'
import { listDisplays } from './displays'
import { isValidMapId } from '@shared/maps'
import { imagePng, radarPng, thumbnailDataUrl, toJpegBuffer } from './images'
import {
  deleteLineup,
  pinBuiltinRadar,
  removeCallouts,
  saveCallouts,
  saveLineupWithSpot,
  saveRadar,
  saveSpots
} from './library/library'
import { listRecentImages } from './screenshots'
import { createThumbnailCache } from './thumbnails'
import { normalizeSettings } from './settings'

const RECENT_SCREENSHOTS = 20
const IMAGE_PATH = /\.(png|jpe?g)$/i
/** Callout maps are downscaled to this on import: plenty for the overlay panel. */
const CALLOUTS_MAX_SIDE = 2048

function imagePath(value: unknown): string {
  if (typeof value !== 'string' || !isAbsolute(value) || !IMAGE_PATH.test(value)) {
    throw new Error('Choose a PNG or JPEG image.')
  }
  return value
}

export function registerEditorIpc(c: AppController): void {
  const thumbs = createThumbnailCache(thumbnailDataUrl)
  let recentInFlight: Promise<ScreenshotInfo[]> | null = null

  /** Only the editor's main frame may call these handlers. */
  const handle = <A extends unknown[], R>(
    channel: string,
    fn: (e: IpcMainInvokeEvent, ...args: A) => R | Promise<R>
  ): void => {
    ipcMain.handle(channel, (e, ...args) => {
      if (e.sender !== c.getEditorWindow()?.webContents || e.senderFrame !== e.sender.mainFrame) {
        throw new Error('Not allowed.')
      }
      return fn(e, ...(args as A))
    })
  }

  const root = (): string => c.currentSettings.libraryPath

  /**
   * Before a write adds a landing spot, copies the built-in radar into the library as the map's
   * radar.png (if it has none), so the spots stay on the image they were placed on. A bad map id
   * is left to the write, which rejects it.
   */
  const pinRadar = async (map: unknown): Promise<void> => {
    if (typeof map !== 'string' || !isValidMapId(map)) return
    const builtin = c.builtinRadar(map)
    if (builtin) await pinBuiltinRadar(root(), map, builtin.file)
  }

  const showOpen = async (options: OpenDialogOptions): Promise<string | null> => {
    const owner = c.getEditorWindow()
    const result = owner
      ? await dialog.showOpenDialog(owner, options)
      : await dialog.showOpenDialog(options)
    return result.canceled ? null : (result.filePaths[0] ?? null)
  }

  handle(IPC.statusGet, () => c.status())
  handle(IPC.libraryGet, () => c.librarySnapshot)
  handle(IPC.settingsGet, () => c.currentSettings)

  handle(IPC.settingsSave, async (_e, raw: Settings) => {
    await c.updateSettings(normalizeSettings(raw, c.currentSettings))
    return c.currentSettings
  })

  handle(IPC.lineupSave, async (_e, req: SaveLineupRequest) => {
    // Convert images before touching the library so a bad image changes nothing.
    const images = {
      position: req.positionPath ? toJpegBuffer(imagePath(req.positionPath)) : undefined,
      aim: req.aimPath ? toJpegBuffer(imagePath(req.aimPath)) : undefined
    }
    try {
      if (req.spot?.kind === 'new') await pinRadar(req.map)
      return await saveLineupWithSpot(root(), req.map, req.lineup, req.spot, images, req.id)
    } finally {
      await c.reloadLibrary()
    }
  })

  handle(IPC.lineupDelete, async (_e, map: string, id: string) => {
    try {
      await deleteLineup(root(), map, id)
    } finally {
      await c.reloadLibrary()
    }
  })

  handle(IPC.spotsSave, async (_e, map: string, spots: Spot[]) => {
    try {
      if (Array.isArray(spots) && spots.length > 0) await pinRadar(map)
      await saveSpots(root(), map, spots)
    } finally {
      await c.reloadLibrary()
    }
  })

  handle(IPC.radarImport, async (_e, map: string, filePath: string) => {
    if (typeof map !== 'string' || !isValidMapId(map)) throw new Error(`Invalid map id: ${map}`)
    const { width, height, png } = radarPng(imagePath(filePath))
    if (Math.abs(width - height) > 0.02 * Math.max(width, height)) {
      throw new Error(`Radar images must be square (this one is ${width}x${height}).`)
    }
    try {
      await saveRadar(root(), map, png)
    } finally {
      await c.reloadLibrary()
    }
  })

  handle(IPC.calloutsImport, async (_e, map: string, filePath: string) => {
    if (typeof map !== 'string' || !isValidMapId(map)) throw new Error(`Invalid map id: ${map}`)
    const png = imagePng(imagePath(filePath), CALLOUTS_MAX_SIDE)
    try {
      await saveCallouts(root(), map, png)
    } finally {
      await c.reloadLibrary()
    }
  })

  handle(IPC.calloutsRemove, async (_e, map: string) => {
    if (typeof map !== 'string' || !isValidMapId(map)) throw new Error(`Invalid map id: ${map}`)
    try {
      await removeCallouts(root(), map)
    } finally {
      await c.reloadLibrary()
    }
  })

  const loadRecent = async (): Promise<ScreenshotInfo[]> => {
    try {
      await c.refreshScreenshotDirs()
    } catch (err) {
      console.error('[screenshots] looking for Steam accounts failed', err)
    }
    const files = await listRecentImages(c.screenshotFolders, RECENT_SCREENSHOTS)
    const out: ScreenshotInfo[] = []
    for (const f of files) {
      try {
        const { url, fresh } = thumbs.get(f.path, f.mtimeMs)
        out.push({ ...f, thumbUrl: url })
        // Let the main process breathe between fresh decodes.
        if (fresh) await new Promise((r) => setImmediate(r))
      } catch {
        // unreadable image: leave it out of the picker
      }
    }
    return out
  }

  handle(IPC.screenshotsRecent, (): Promise<ScreenshotInfo[]> => {
    recentInFlight ??= loadRecent().finally(() => {
      recentInFlight = null
    })
    return recentInFlight
  })

  handle(IPC.imageThumbnail, (_e, filePath: string) => thumbnailDataUrl(imagePath(filePath)))

  handle(IPC.gsiInstall, async () => {
    await c.installGsiConfig()
    return c.status()
  })

  handle(IPC.pickFolder, (_e, title: string) =>
    showOpen({ title, properties: ['openDirectory', 'createDirectory'] })
  )

  handle(IPC.pickImage, () =>
    showOpen({
      title: 'Choose an image',
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg'] }]
    })
  )

  handle(IPC.displaysList, () => listDisplays())
  handle(IPC.fallbackSet, (_e, map: string, side: Side) => c.setFallback(map, side))
  handle(IPC.hotkeysSuspend, (_e, suspended: boolean) => c.setHotkeysSuspended(suspended === true))
  handle(IPC.panelPreview, () => c.previewPanel())
}
