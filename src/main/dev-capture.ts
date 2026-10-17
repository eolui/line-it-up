import { app } from 'electron'
import { mkdir, writeFile } from 'fs/promises'
import { join } from 'path'
import { hotkeyToEvent, HOTKEY_ACTIONS, type HotkeyAction } from '@shared/hotkeys'
import type { Side } from '@shared/types'
import type { AppController } from './controller'

/**
 * CS2L_CAPTURE_DIR=<dir>          enable; writes overlay.png and editor.png there, then quits
 * CS2L_CAPTURE_GAME=de_mirage:T   optional fake game state
 * CS2L_CAPTURE_ACTIONS=pin2,nextLineup   optional hotkey actions to run before capturing
 * CS2L_CAPTURE_EDITOR_PAGE=lineups|setup|settings   optional editor page to open (read by the controller)
 */
export function maybeRunDevCapture(controller: AppController): void {
  const dir = process.env['CS2L_CAPTURE_DIR']
  if (!dir || app.isPackaged) return
  setTimeout(async () => {
    try {
      controller.dispatch({ kind: 'setVisible', visible: true })
      const game = process.env['CS2L_CAPTURE_GAME']
      if (game) {
        const [map, side] = game.split(':')
        controller.simulateGsi({ map, side: side === 'CT' ? 'CT' : ('T' as Side) })
      }
      for (const raw of (process.env['CS2L_CAPTURE_ACTIONS'] ?? '').split(',').filter(Boolean)) {
        if ((HOTKEY_ACTIONS as readonly string[]).includes(raw)) {
          controller.dispatch(hotkeyToEvent(raw as HotkeyAction))
        }
      }
      await new Promise((r) => setTimeout(r, 1500))
      await mkdir(dir, { recursive: true })
      const overlay = controller.getOverlayWindow()
      if (overlay) {
        await writeFile(join(dir, 'overlay.png'), (await overlay.webContents.capturePage()).toPNG())
      }
      const editor = controller.getEditorWindow()
      if (editor) {
        await writeFile(join(dir, 'editor.png'), (await editor.webContents.capturePage()).toPNG())
      }
    } catch (err) {
      console.error('[dev-capture]', err)
    } finally {
      app.quit()
    }
  }, 3000)
}
