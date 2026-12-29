import type { DisplayInfo } from './displays'
import type { OverlayModel } from './overlay-model'
import type { Settings } from './settings'
import type { AppStatus } from './status'
import type { Lineup, LibrarySnapshot, LineupRecord, Side, Spot } from './types'

export const IPC = {
  overlayModel: 'overlay:model',
  overlayReady: 'overlay:ready',
  statusGet: 'status:get',
  statusChanged: 'status:changed',
  libraryGet: 'library:get',
  libraryChanged: 'library:changed',
  settingsGet: 'settings:get',
  settingsSave: 'settings:save',
  settingsChanged: 'settings:changed',
  lineupSave: 'lineup:save',
  lineupDelete: 'lineup:delete',
  spotsSave: 'spots:save',
  radarImport: 'radar:import',
  calloutsImport: 'callouts:import',
  calloutsRemove: 'callouts:remove',
  screenshotsRecent: 'screenshots:recent',
  imageThumbnail: 'image:thumbnail',
  gsiInstall: 'gsi:install',
  pickFolder: 'dialog:pick-folder',
  pickImage: 'dialog:pick-image',
  displaysList: 'displays:list',
  fallbackSet: 'fallback:set',
  hotkeysSuspend: 'hotkeys:suspend',
  panelPreview: 'panel:preview',
  startWithWindowsSet: 'start-with-windows:set'
} as const

export type SpotChoice =
  { kind: 'existing'; id: string } | { kind: 'new'; name: string; x: number; y: number }

/** Lineup fields the form edits (the spot is chosen separately). */
export type LineupFields = Omit<Lineup, 'schemaVersion' | 'id' | 'spotId'>

export interface SaveLineupRequest {
  map: string
  /** Set when editing an existing lineup. */
  id?: string
  lineup: LineupFields
  spot: SpotChoice
  /** Source image paths. Required for a new lineup; omit to keep the current image when editing. */
  positionPath?: string
  aimPath?: string
}

export interface ScreenshotInfo {
  path: string
  mtimeMs: number
  /** data: URL of a small thumbnail. */
  thumbUrl: string
}

export interface OverlayApi {
  ready(): void
  onModel(cb: (model: OverlayModel) => void): () => void
}

export interface EditorApi {
  getStatus(): Promise<AppStatus>
  onStatus(cb: (status: AppStatus) => void): () => void
  getLibrary(): Promise<LibrarySnapshot>
  onLibrary(cb: (library: LibrarySnapshot) => void): () => void
  getSettings(): Promise<Settings>
  onSettings(cb: (settings: Settings) => void): () => void
  /** Saves and applies settings; resolves with the settings actually applied. */
  saveSettings(settings: Settings): Promise<Settings>
  saveLineup(request: SaveLineupRequest): Promise<LineupRecord>
  deleteLineup(map: string, id: string): Promise<void>
  saveSpots(map: string, spots: Spot[]): Promise<void>
  importRadar(map: string, filePath: string): Promise<void>
  importCallouts(map: string, filePath: string): Promise<void>
  removeCallouts(map: string): Promise<void>
  recentScreenshots(): Promise<ScreenshotInfo[]>
  thumbnail(filePath: string): Promise<string>
  installGsiConfig(): Promise<AppStatus>
  pickFolder(title: string): Promise<string | null>
  pickImage(): Promise<string | null>
  listDisplays(): Promise<DisplayInfo[]>
  setFallback(map: string, side: Side): Promise<void>
  setHotkeysSuspended(suspended: boolean): Promise<void>
  previewPanel(): Promise<void>
  setStartWithWindows(on: boolean): Promise<void>
  /** Absolute path of a file dropped onto the page. */
  getPathForFile(file: File): string
}
