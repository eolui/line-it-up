import { pluralizer } from './plural'

const plural = pluralizer<'one'>('en')

/**
 * Every text in the app. Other languages have the same shape, so a missing text fails the type
 * check. In rich texts, <c> marks code and <a> the link.
 */
export const en = {
  common: {
    loading: 'Loading...',
    cancel: 'Cancel',
    yes: 'Yes',
    no: 'No',
    edit: 'Edit',
    delete: 'Delete',
    remove: 'Remove',
    clear: 'Clear',
    name: 'Name',
    chooseImage: 'Choose image',
    dragFromComputer: 'Drag an image file from your computer.',
    noMap: 'No map',
    newSpot: 'New spot'
  },
  nav: { lineups: 'Lineups', setup: 'Setup', settings: 'Settings' },
  tray: {
    openEditor: 'Open editor',
    togglePanel: 'Show / hide panel',
    quit: 'Quit Line It Up'
  },
  utility: { smoke: 'Smoke', flash: 'Flash', molly: 'Molly', he: 'HE' },
  movement: { stand: 'Standing', walk: 'Walking', run: 'Running', crouch: 'Crouching' },
  click: { left: 'Left click', right: 'Right click', both: 'Left + right click' },
  jumpThrow: 'Jump throw',
  statusPill: {
    never: 'No game data yet',
    live: 'Receiving game data',
    stale: 'CS2 not sending data',
    restart: 'Restart CS2 to finish setup'
  },
  time: {
    now: 'just now',
    minutes: (n: number) => `${n} min ago`,
    hours: (n: number) => `${n} h ago`,
    days: (n: number) => plural(n, { one: `${n} day ago`, other: `${n} days ago` })
  },
  listOfNames: (first: string, last: string) => `${first} and ${last}`,
  overlay: {
    // Short: the badge shares the panel's top line with the map, the side and the spot name.
    badge: { 'no-game-data': 'no game data', stale: 'CS2 not sending data' },
    standHere: 'Stand here',
    aimHere: (zoom: number) => `Aim here (zoomed ${zoom}x)`,
    noPosition: 'no position',
    more: (n: number) => `+${n} more`,
    page: (n: number, total: number) => `page ${n} of ${total}`,
    index: (n: number, total: number) => `${n} of ${total}`,
    lineups: (n: number) => plural(n, { one: `${n} lineup`, other: `${n} lineups` }),
    callouts: 'callouts',
    hints: {
      type: 'type',
      open: 'open',
      morePins: 'more pins',
      more: 'more',
      back: 'back',
      callouts: 'callouts',
      lineups: 'lineups',
      otherLineups: 'other lineups',
      hide: 'hide'
    },
    waiting: 'Waiting for CS2. You can also pick a map in the editor.',
    noCalloutMap: (map: string) => `No callout map for ${map}. Add one in the editor.`,
    noRadar: (map: string) => `No radar for ${map}. Add one in the editor.`,
    noLineups: (map: string, side: string, type: string) =>
      `No lineups for ${map} \u00b7 ${side} \u00b7 ${type}`
  },
  calloutMap: {
    show: 'Show callouts',
    // One short word: it sits in the map's corner.
    upper: 'Upper',
    lower: 'Lower',
    tab: 'Callout map',
    alt: (map: string) => `Callout map for ${map}`,
    credit: 'Callout map by CSNADES.gg',
    brokenOwn: "This callout map can't be shown. Replace or remove it.",
    brokenBuiltin: "This callout map can't be shown. Replace it with your own.",
    dropReplace: 'Drop a new callout map image here to replace it, or',
    dropOwn: 'Drop your own callout map image here to use it instead, or',
    dropFirst: (map: string) => `Drop a callout map image for ${map} here, or choose one.`,
    working: 'Working...',
    confirmRemove: 'Remove?'
  },
  lineups: {
    title: 'Lineups',
    landingSpots: 'Landing spots',
    bothSides: 'Both sides',
    allTypes: 'All types',
    add: 'Add lineup',
    empty:
      'No lineups here yet. In a practice server, press F12 where you stand and again where you aim, then click Add lineup.',
    colTitle: 'Title',
    colSide: 'Side',
    colType: 'Type',
    colSpot: 'Landing spot',
    colThrow: 'Throw',
    noThrowPosition: 'no throw position',
    jump: 'Jump',
    confirmDelete: 'Delete?',
    problems: 'Problems',
    problemsHelp: 'These files were skipped. Fix or delete them in the library folder.'
  },
  form: {
    editTitle: (map: string) => `Edit lineup - ${map}`,
    addTitle: (map: string) => `Add lineup - ${map}`,
    title: 'Title',
    titleExample: 'For example: Window from T spawn',
    side: 'Side',
    type: 'Type',
    movement: 'Movement',
    click: 'Click',
    note: 'Note (optional)',
    screenshots: 'Screenshots',
    landingSpot: 'Landing spot',
    thrownFromOptional: 'Thrown from (optional)',
    thrownFrom: 'Thrown from',
    saving: 'Saving...',
    save: 'Save lineup',
    needTitle: 'Add a title.',
    needSpot: 'Pick a landing spot on the radar.',
    needSpotName: 'Name the new landing spot.',
    needPosition: 'Pick a position screenshot.',
    needAim: 'Pick an aim screenshot.',
    moveThrow: 'Click the radar again to move it.',
    pickThrow: 'Click where you stand when you throw. This is optional.'
  },
  shots: {
    position: 'Position',
    aim: 'Aim',
    positionSlot: 'Position (where to stand)',
    aimSlot: 'Aim (where to point the crosshair)',
    slotLabel: (slot: string) => `${slot} slot`,
    slotEmptyLabel: (slot: string) => `${slot} slot, empty`,
    pick: 'Pick a screenshot',
    help: 'Click a screenshot to put it in the highlighted slot. Drag in any image to use it.',
    browse: 'Browse...',
    none: 'No CS2 screenshots found. Press F12 in CS2 (the Steam overlay must be on), or drag an image here.',
    label: (ago: string) => `Screenshot, ${ago}`,
    usedLabel: (ago: string, slot: string) => `Screenshot, ${ago}, used as: ${slot}`
  },
  spots: {
    newTitle: 'New landing spot',
    example: 'For example: Jungle',
    duplicate: 'Another spot already has this name.',
    add: 'Add spot',
    usedBy: (n: number) =>
      plural(n, { one: `Used by ${n} lineup.`, other: `Used by ${n} lineups.` }),
    deleteBlocked: 'Delete or move its lineups first',
    delete: 'Delete spot',
    pickerName: 'Name for the new landing spot',
    pickerExample: 'For example: Window',
    selected: (name: string) => `Landing spot: ${name}`,
    pickerHelp: 'Click a pin where the grenade lands, or click empty space to add a new spot.',
    finishNew: 'Add or cancel the new spot first.',
    help: 'Click a spot to rename or delete it. Drag a spot to move it. Click empty space on the radar to add one.'
  },
  radar: {
    dropReplace: 'Drop a new radar image here to replace it, or',
    noneTitle: (map: string) => `No radar for ${map} yet`,
    noneHelp:
      'Drop the radar image for this map here, or choose the file. The Setup page explains how to get radar images from your CS2 files.',
    importing: 'Importing...',
    choose: 'Choose radar image'
  },
  setup: {
    title: 'Setup',
    step1: '1. Steam and CS2',
    cs2Folder: 'CS2 folder',
    notFound: 'Not found',
    chooseCs2: 'Choose CS2 folder...',
    chooseCs2Dialog: 'Choose the "Counter-Strike Global Offensive" folder',
    usually: 'It is usually <c>...\\steamapps\\common\\Counter-Strike Global Offensive</c>.',
    step2: '2. Game data from CS2',
    gameDataHelp:
      "CS2 can send the current map and your side to this app (Valve's Game State Integration). Nothing is injected into the game.",
    configFile: 'Config file',
    status: 'Status',
    gsi: {
      'no-cs2': 'CS2 folder not found yet.',
      'not-installed': 'Not installed.',
      outdated: 'Installed, but out of date. Install it again.',
      installed: 'Installed.'
    },
    game: {
      never: 'No game data received yet.',
      live: 'Receiving game data from CS2.',
      stale: 'CS2 stopped sending data.'
    },
    install: 'Install game data config',
    installAgain: 'Install again',
    restart: 'Restart CS2 once so it picks up the config.',
    step3: '3. Radar images',
    ownRadar: 'Use your own radar image',
    ownRadarHelp: "To replace a radar, or for a map that isn't built in:",
    noBuiltIn:
      'No built-in radar images were found, so each map needs its radar image once. Radar images come with CS2. One way to get them:',
    radarSteps: [
      'Install Source 2 Viewer (a free community tool, not made by Valve) from <a>valveresourceformat.github.io</a>.',
      'Open <c>game\\csgo\\pak01_dir.vpk</c> inside your CS2 folder.',
      "Find the map's radar image (usually under <c>panorama/images/overheadmaps</c>, named like <c>de_mirage_radar</c>) and export it as PNG.",
      'On the Lineups page, pick the map and drop the PNG on it. A map that already has a radar takes the new one on its Landing spots tab.'
    ] as readonly string[],
    radarStatus: { library: 'radar added', builtin: 'built-in radar', none: 'no radar' },
    builtInRadars: (maps: string) =>
      `Radars for ${maps} are built in, so you can add lineups right away.`,
    drawnCallouts: (maps: string) =>
      `Callout maps are built in for ${maps}. You can use your own image for any map on the Lineups page (Callout map tab).`,
    builtInCallouts: (maps: string) =>
      `Callout maps by CSNADES.gg are built in for ${maps}. You can add your own for any map on the Lineups page (Callout map tab).`,
    step4: '4. Panel',
    panelHelp:
      'In Settings, choose the panel mode (overlay on top of the game, or always visible on a second monitor), then its display, corner, size and opacity. In overlay mode, Settings can show the panel for 5 seconds so you can check where it appears.',
    openSettings: 'Open Settings',
    step5: '5. Tips',
    tips: [
      "If the panel doesn't appear over the game (common when you play stretched or at a non-native resolution in Fullscreen), use second-monitor mode (Settings) or set CS2 to Fullscreen Windowed.",
      'F12 screenshots need the Steam overlay on: Steam, Settings, In Game, Enable the Steam Overlay while in-game.',
      'Numpad hotkeys only work with Num Lock on.',
      'Choose hotkeys that are not bound in CS2 (for example numpad buy binds).',
      'Closing this window keeps the app running in the tray. To quit, right-click the tray icon and choose Quit Line It Up.'
    ] as readonly string[]
  },
  settings: {
    title: 'Settings',
    general: 'Appearance and language',
    theme: 'Theme',
    themes: { system: 'Match Windows', light: 'Light', dark: 'Dark' },
    themeHelp: 'The in-game panel is always dark.',
    language: 'Language',
    languageSystem: (name: string) => `Match Windows (${name})`,
    languageHelp:
      'Your titles, spot names and notes stay as you wrote them. Callouts are in English.',
    hotkeys: 'Hotkeys',
    hotkeysHelp:
      "Pick keys that are not bound in CS2. The defaults use Alt plus the number row; the numpad preset needs Num Lock on. Only the show/hide key is active while the panel is hidden. Function keys, Alt+number-row keys and numpad keys also work while you hold Ctrl or Shift (crouch or walk). Num 0-9 and Num . can't work while Shift is held; that's a Windows limitation.",
    usedTwice: 'Used twice',
    inUse: 'In use by another app',
    blocksKeyRunning: 'This key will stop working in other apps while Line It Up is running.',
    blocksKeyVisible: 'This key will stop working in other apps while the panel is visible.',
    blocksVariantsRunning:
      'Its Ctrl/Shift versions (used by browsers and other apps) are also taken while Line It Up is running.',
    blocksVariantsVisible:
      'Its Ctrl/Shift versions (used by browsers and other apps) are also taken while the panel is visible.',
    variantNote: (mods: string, key: string, action: string) =>
      `Won't fire while holding ${mods}: ${key} is bound to ${action}.`,
    numberRow: 'Use number-row keys (Alt+1-9, default)',
    numpad: 'Use numpad keys',
    panel: 'Panel',
    mode: 'Mode',
    modeOverlay: 'Overlay on the game screen (show and hide with the hotkey)',
    modeSecond: 'Second monitor (always visible)',
    display: 'Display',
    primaryDisplay: 'Primary display',
    primary: 'primary',
    displayNumber: (n: number) => `Display ${n}`,
    positions: {
      left: 'Left',
      center: 'Center',
      right: 'Right',
      top: 'Top',
      middle: 'Middle',
      bottom: 'Bottom'
    },
    corner: 'Corner',
    corners: {
      'top-left': 'Top left',
      'top-right': 'Top right',
      'bottom-left': 'Bottom left',
      'bottom-right': 'Bottom right'
    },
    width: (px: number) => `Width: ${px} px`,
    opacity: (percent: number) => `Background opacity: ${percent}%`,
    aimZoom: 'Aim zoom',
    aimMarker: 'Show a marker on the aim point (turn off to see only your crosshair)',
    preview: 'Show the panel for 5 seconds',
    alwaysVisible: 'The panel is always visible in second-monitor mode.',
    startup: 'Startup',
    startWithWindows: 'Start with Windows',
    startupHelp:
      'Line It Up waits in the tray and shows the panel when you join a match. It hides the panel again a couple of minutes after you close CS2.',
    library: 'Lineup library',
    changeFolder: 'Change folder...',
    chooseLibraryDialog: 'Choose the lineup library folder',
    screenshotFolders: 'Screenshot folders',
    screenshotFoldersHelp: 'The editor lists the newest images from these folders.',
    removeFolder: (path: string) => `Remove ${path}`,
    noFolders: 'No folders yet.',
    addFolder: 'Add folder...',
    chooseScreenshotsDialog: 'Choose a screenshot folder',
    alreadyListed: 'That folder is already listed.'
  },
  hotkeys: {
    toggle: 'Show / hide panel',
    cycleType: 'Cycle utility type',
    toggleCallouts: 'Show / hide callout map',
    openNumber: (n: number) => `Open number ${n}`,
    nextPage: 'Next page',
    nextLineup: 'Next lineup at spot',
    prevLineup: 'Previous lineup at spot',
    back: 'Back',
    notSet: 'Not set',
    press: 'Press a key...',
    escCancels: 'Esc cancels',
    pressLabel: (action: string) => `${action}: press a key, Escape to cancel`,
    cantUse: "That key can't be used."
  },
  dialogs: {
    chooseImage: 'Choose an image',
    images: 'Images',
    startFailed: 'Line It Up could not start'
  },
  /** Errors from the main process, matched in errors.ts; {0} and {1} are the details. */
  errors: {
    cs2NotFound: 'CS2 folder not found. Pick it manually first.',
    cannotStartWithWindows: 'Only the installed Windows app can start with Windows.',
    invalidMap: 'Invalid map id: {0}',
    notImage: 'Choose a PNG or JPEG image.',
    radarNotSquare: 'Radar images must be square (this one is {0}).',
    noCfgFolder: 'CS2 cfg folder not found: {0}',
    unreadableImage: 'Not a readable image: {0}',
    brokenSpots: 'spots.json for {0} has a problem ({1}). Fix or remove it first.',
    cannotReadLibrary: 'cannot read library folder ({0})',
    cannotRead: 'cannot read ({0})',
    cannotReadFile: 'cannot read {0} ({1})',
    missingFile: 'missing {0}',
    invalidJson: 'invalid JSON',
    duplicateLineup: 'duplicate lineup id (also in {0})',
    lineupSpotMissing: 'landing spot "{0}" not found',
    mapFolderCase: 'map folder must be lowercase: {0}',
    needBothShots: 'A new lineup needs both a position and an aim screenshot',
    noFreeFolder: 'Could not find a free folder name for the new lineup',
    lineupNotFound: 'Lineup not found: {0}',
    lineupMissingFile: 'Lineup {0} is missing {1}',
    noSuchSpot: 'Landing spot "{0}" does not exist on {1}',
    cannotCheckUse: 'Cannot check which lineups use "{0}" ({1}). Try again.',
    spotInUse: (name: string, n: number) =>
      `Cannot delete "${name}": ${plural(n, { one: `${n} lineup still uses it`, other: `${n} lineups still use it` })}`,
    spotNotFound: 'Spot not found: {0}',
    notObject: 'not a JSON object',
    badVersion: 'unsupported schemaVersion',
    spotNumber: 'spot {0}: {1}',
    notAnObject: 'not an object',
    mustBeText: '{0} must be a non-empty string',
    mustBeOneOf: '{0} must be one of {1}',
    mustBeBoolean: '{0} must be true or false',
    mustBeString: '{0} must be a string',
    badFrom: 'from must be an object with x and y between 0 and 1',
    spotsNotList: 'spots must be a list',
    mustBeFraction: '{0} must be a number from 0 to 1',
    duplicateSpot: 'duplicate spot id "{0}"'
  }
}

export type Messages = typeof en
export type ErrorKey = keyof Messages['errors']
