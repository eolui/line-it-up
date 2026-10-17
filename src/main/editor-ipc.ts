import { dialog, ipcMain, type OpenDialogOptions } from 'electron'
import { IPC, type SaveLineupRequest, type ScreenshotInfo } from '@shared/ipc'
import type { Settings } from '@shared/settings'
import type { Side, Spot } from '@shared/types'
import type { AppController } from './controller'
import { listDisplays } from './displays'
import { imageSize, thumbnailDataUrl, toJpegBuffer, toPngBuffer } from './images'
import { deleteLineup, saveLineupWithSpot, saveRadar, saveSpots } from './library/library'
import { listRecentImages } from './screenshots'
import { normalizeSettings } from './settings'

const RECENT_SCREENSHOTS = 20

export function registerEditorIpc(c: AppController): void {
  const root = (): string => c.currentSettings.libraryPath

  const showOpen = async (options: OpenDialogOptions): Promise<string | null> => {
    const owner = c.getEditorWindow()
    const result = owner
      ? await dialog.showOpenDialog(owner, options)
      : await dialog.showOpenDialog(options)
    return result.canceled ? null : (result.filePaths[0] ?? null)
  }

  ipcMain.handle(IPC.libraryGet, () => c.librarySnapshot)
  ipcMain.handle(IPC.settingsGet, () => c.currentSettings)

  ipcMain.handle(IPC.settingsSave, async (_e, raw: Settings) => {
    await c.updateSettings(normalizeSettings(raw, c.currentSettings))
    return c.currentSettings
  })

  ipcMain.handle(IPC.lineupSave, async (_e, req: SaveLineupRequest) => {
    // Convert images before touching the library so a bad image changes nothing.
    const images = {
      position: req.positionPath ? toJpegBuffer(req.positionPath) : undefined,
      aim: req.aimPath ? toJpegBuffer(req.aimPath) : undefined
    }
    try {
      return await saveLineupWithSpot(root(), req.map, req.lineup, req.spot, images, req.id)
    } finally {
      await c.reloadLibrary()
    }
  })

  ipcMain.handle(IPC.lineupDelete, async (_e, map: string, id: string) => {
    try {
      await deleteLineup(root(), map, id)
    } finally {
      await c.reloadLibrary()
    }
  })

  ipcMain.handle(IPC.spotsSave, async (_e, map: string, spots: Spot[]) => {
    try {
      await saveSpots(root(), map, spots)
    } finally {
      await c.reloadLibrary()
    }
  })

  ipcMain.handle(IPC.radarImport, async (_e, map: string, filePath: string) => {
    const { width, height } = imageSize(filePath)
    if (Math.abs(width - height) > 0.02 * Math.max(width, height)) {
      throw new Error(`Radar images must be square (this one is ${width}x${height}).`)
    }
    try {
      await saveRadar(root(), map, toPngBuffer(filePath))
    } finally {
      await c.reloadLibrary()
    }
  })

  ipcMain.handle(IPC.screenshotsRecent, async (): Promise<ScreenshotInfo[]> => {
    const files = await listRecentImages(c.screenshotFolders, RECENT_SCREENSHOTS)
    const out: ScreenshotInfo[] = []
    for (const f of files) {
      try {
        out.push({ ...f, thumbUrl: thumbnailDataUrl(f.path) })
      } catch {
        // unreadable image: leave it out of the picker
      }
    }
    return out
  })

  ipcMain.handle(IPC.imageThumbnail, (_e, filePath: string) => thumbnailDataUrl(filePath))

  ipcMain.handle(IPC.gsiInstall, async () => {
    await c.installGsiConfig()
    return c.status()
  })

  ipcMain.handle(IPC.pickFolder, (_e, title: string) =>
    showOpen({ title, properties: ['openDirectory', 'createDirectory'] })
  )

  ipcMain.handle(IPC.pickImage, () =>
    showOpen({
      title: 'Choose an image',
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg'] }]
    })
  )

  ipcMain.handle(IPC.displaysList, () => listDisplays())
  ipcMain.handle(IPC.fallbackSet, (_e, map: string, side: Side) => c.setFallback(map, side))
  ipcMain.handle(IPC.hotkeysSuspend, (_e, suspended: boolean) => c.setHotkeysSuspended(suspended))
  ipcMain.handle(IPC.panelPreview, () => c.previewPanel())
}
