# Line It Up

A Windows app that shows your CS2 grenade lineups on top of the game. You control it with hotkeys,
so CS2 never loses focus. It does not read or modify the game; the only game integration is Valve's
Game State Integration, which tells the app the current map and your side.

![The Line It Up panel over CS2 on Mirage, showing where to stand and where to aim for a Market Window smoke](docs/screenshots/overlay.jpg)

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/editor.png" alt="The lineup editor: title, side, type and throw details, the two screenshots, and the landing spot on the radar"></td>
    <td width="50%"><img src="docs/screenshots/landing-spots.png" alt="Landing spots placed on the built-in Mirage radar"></td>
  </tr>
  <tr>
    <td>Add a lineup from two F12 screenshots and click where it lands.</td>
    <td>Landing spots on the built-in radar.</td>
  </tr>
</table>

## Install

1. Copy `Line-It-Up-<version>-win.zip` to your PC and unzip it anywhere, for example to
   `C:\Games\Line It Up` (not into `Documents\Line It Up`, which holds your lineups). There is no
   installer; keep the unzipped files together.
2. Run `line-it-up.exe` from that folder. On first launch Windows SmartScreen may warn that the
   app is unrecognized (it is not code-signed): click **More info**, then **Run anyway**.
3. The editor window opens. Go to the **Setup** page and follow it:
   - Check that the CS2 folder was found (or choose it).
   - Click **Install game data config**, then restart CS2 once.
   - Radars are built in for these maps, so there is nothing to add for them:
     Ancient, Anubis, Cache, Cobblestone, Dust II, Inferno, Mirage, Nuke, Overpass, Train, Vertigo.
     For other maps, or to replace a radar, see **Use your own radar image** on the Setup page.
   - In **Settings**, pick the panel mode (overlay or second monitor), display, corner, size and
     opacity.

   <img src="docs/screenshots/setup.png" alt="The Setup page: CS2 folder found, game data config installed and receiving data, built-in radars" width="640">

4. Optional: tick **Start with Windows** in **Settings** so you don't have to open the app before
   you play. It waits in the tray, shows the panel when you join a match, and hides it a couple of
   minutes after you close CS2. If you move the app's folder, open it once from the new place.
   Untick it before you delete the app.
5. The app keeps running in the tray when you close the editor. To quit, right-click the tray icon
   and choose **Quit Line It Up**.

## Theme and language

In **Settings > Appearance and language**:

- **Theme**: light, dark, or the same as Windows (default). The in-game panel is always dark.
- **Language**: English, Portuguese (Brazil), Spanish or Russian. It starts in your Windows language,
  or in English if that isn't one of them. Your lineup titles, spot names and notes stay as you wrote
  them, and callouts are in English for now.

Found a bad translation? Open an issue. The texts are in `src/shared/i18n`, one file per language.

## Adding a lineup

1. In a practice server, stand on the spot and press **F12** (Steam screenshot). Aim and press
   **F12** again. Throw it to check it lands.
2. Alt-tab to the editor, pick the map, click **Add lineup**. The two newest screenshots are already
   filled in as position and aim.
3. Give it a title (saving needs one), fill in side, type and throw details, click where it lands
   on the radar and, optionally, where you throw from, and save.

F12 needs the Steam overlay enabled. You can also drag any image into the editor. Screenshots and
radar images must be PNG or JPEG.

### Callout maps

Callout maps are built in for every map with a built-in radar. In game, press **F8** to flip the
panel to the callout map, and **F8** again to go back to the lineups. Nuke, Train and Vertigo show
both levels. A small panel leaves out some of the smaller names; a bigger one shows more.

To use your own image instead, or to add one for another map, open the **Callout map** tab on the
Lineups page and drop or choose an image. Remove it there to go back to the built-in one.

Tick **Show callouts** in the editor to see the names on the radar while you place landing spots
and throw positions (upper level only on Nuke, Train and Vertigo).

The aim screenshot is shown zoomed in on your crosshair (always the center of a CS2 screenshot),
with a marker on the exact aim point and the full screenshot as a small inset. Change the zoom
(2x to 5x) or turn the marker off (to see only your own crosshair) in **Settings > Panel**.

### Several lineups for one spot

With 2 or more lineups for a landing spot, Alt+number first shows where each one is thrown from:
numbered throw positions on the radar with lines to the landing spot (lineups without a position
are listed under the radar). Press the number of the one you're standing at. **Alt+0** shows more
when there are more than 9, and **Alt+Backspace** goes back. A spot with one lineup opens it
directly.

Set a lineup's throw position in the editor's optional **Thrown from** step; the lineup list tags
lineups that don't have one.

## In-game hotkeys (defaults)

| Key            | Action                                     |
| -------------- | ------------------------------------------ |
| F6             | Show / hide the panel                      |
| F7             | Cycle smoke, flash, molly, HE              |
| F8             | Callout map / back to lineups              |
| Alt+1 to Alt+9 | Open a landing spot, then a throw position |
| Alt+0          | Next page                                  |
| Alt+= / Alt+-  | Other lineups for the same spot            |
| Alt+Backspace  | Back                                       |

The defaults use the number row, so no numpad is needed. If you have a numpad, **Settings >
Hotkeys > Use numpad keys** switches to Num 1-9, Num 0, Num + / Num -, Num . (needs Num Lock on).
Change any key in **Settings**; avoid keys bound in CS2.

Function keys, Alt+number-row keys and numpad keys also work while you hold Ctrl or Shift (crouch
or walk). With the numpad preset, Num 0-9 and Num . can't work while Shift is held; that's a
Windows limitation.

If the panel doesn't appear over the game (common when you play stretched or at a non-native
resolution in Fullscreen), use second-monitor mode (Settings) or set CS2 to **Fullscreen Windowed**.

## Your data

Lineups live in `Documents\Line It Up` (older installs keep `Documents\CS2 Lineups`; changeable in
Settings) as plain folders of JSON and images. Back them up or share them by zipping that folder.
App settings (hotkeys, panel placement, folders) are stored separately in `%APPDATA%\cs2-lineups`.

Radar images are Valve's, from Counter-Strike 2. When you add the first landing spot on a map that
uses a built-in radar, the app copies that radar into the map's folder, so a shared lineup folder
keeps the image its spots were placed on.

## First run checklist

Check these the first time you play with the app:

1. The panel shows over CS2 in Fullscreen (native resolution) and in Fullscreen Windowed.
2. CS2 never loses focus when the panel shows, hides, or changes.
3. All hotkeys fire while CS2 has focus, including while holding Ctrl or Shift (except Shift with
   Num 0-9 and Num . if you use the numpad preset).
4. Alt+number-row keys (or the numpad) work normally in other apps while the panel is hidden.
5. Second-monitor mode works.
6. The side flips at halftime.
7. F12 screenshots appear in the editor.

## Development

```bash
npm install
npm run dev              # run on macOS/Windows with hot reload
npm test                 # unit tests
npm run fake-gsi -- de_mirage T    # send fake game data to the running app
npm run sample-library -- --use    # generate a sample library and point the app at it
npm run dist:win         # build the Windows release zip into dist/
npm run dist:win:private # build a private zip that includes resources/callouts
```

`resources/callouts/` is git-ignored and only for private builds: it holds CSNADES.gg callout maps
(`<map>.png` and a `NOTICE.md`), which a build includes whenever the folder is present.
`npm run dist:win` refuses to build while the folder holds anything, so move it away for a public
build. In a private build those images replace the built-in callout maps, which are names and
positions in `src/shared/callouts/` drawn over the radar. `npm run dist:win:private` needs at least one callout map there and names the zip
`Line-It-Up-<version>-private-win.zip`.

## License

Line It Up is released under the [MIT License](LICENSE).

The built-in radar images in `resources/radars/` are Valve's, from Counter-Strike 2, and are not
covered by the MIT License; see [`resources/radars/NOTICE.md`](resources/radars/NOTICE.md).
