import type { Messages } from './en'
import { pluralizer } from './plural'

const plural = pluralizer<'one'>('es')

export const es: Messages = {
  common: {
    loading: 'Cargando...',
    cancel: 'Cancelar',
    yes: 'Sí',
    no: 'No',
    edit: 'Editar',
    delete: 'Eliminar',
    remove: 'Quitar',
    clear: 'Borrar',
    name: 'Nombre',
    chooseImage: 'Elegir imagen',
    dragFromComputer: 'Arrastra un archivo de imagen desde tu equipo.',
    noMap: 'Sin mapa',
    newSpot: 'Punto nuevo'
  },
  nav: { lineups: 'Lineups', setup: 'Instalación', settings: 'Ajustes' },
  tray: {
    openEditor: 'Abrir editor',
    togglePanel: 'Mostrar / ocultar panel',
    quit: 'Salir de Line It Up'
  },
  utility: { smoke: 'Smoke', flash: 'Flash', molly: 'Molotov', he: 'HE' },
  movement: { stand: 'Quieto', walk: 'Caminando', run: 'Corriendo', crouch: 'Agachado' },
  click: { left: 'Clic izquierdo', right: 'Clic derecho', both: 'Izquierdo + derecho' },
  jumpThrow: 'Lanzamiento con salto',
  statusPill: {
    never: 'Aún no hay datos del juego',
    live: 'Recibiendo datos del juego',
    stale: 'CS2 no está enviando datos',
    restart: 'Reinicia CS2 para terminar la instalación'
  },
  time: {
    now: 'ahora mismo',
    minutes: (n) => `hace ${n} min`,
    hours: (n) => `hace ${n} h`,
    days: (n) => plural(n, { one: `hace ${n} día`, other: `hace ${n} días` })
  },
  listOfNames: (first, last) => `${first} ${/^h?i/i.test(last) ? 'e' : 'y'} ${last}`,
  overlay: {
    badge: { 'no-game-data': 'sin datos', stale: 'CS2 sin respuesta' },
    standHere: 'Colócate aquí',
    aimHere: (zoom) => `Apunta aquí (zoom ${zoom}x)`,
    noPosition: 'sin posición',
    more: (n) => `+${n} más`,
    page: (n, total) => `página ${n} de ${total}`,
    index: (n, total) => `${n} de ${total}`,
    lineups: (n) => plural(n, { one: `${n} lineup`, other: `${n} lineups` }),
    callouts: 'callouts',
    hints: {
      type: 'tipo',
      open: 'abrir',
      morePins: 'más puntos',
      more: 'más',
      back: 'volver',
      callouts: 'callouts',
      lineups: 'lineups',
      otherLineups: 'otros lineups',
      hide: 'ocultar'
    },
    waiting: 'Esperando a CS2. También puedes elegir un mapa en el editor.',
    noCalloutMap: (map) => `${map} no tiene mapa de callouts. Añade uno en el editor.`,
    noRadar: (map) => `${map} no tiene radar. Añade uno en el editor.`,
    noLineups: (map, side, type) => `No hay lineups en ${map} \u00b7 ${side} \u00b7 ${type}`
  },
  calloutMap: {
    show: 'Mostrar callouts',
    upper: 'Arriba',
    lower: 'Abajo',
    tab: 'Mapa de callouts',
    alt: (map) => `Mapa de callouts: ${map}`,
    credit: 'Mapa de callouts de CSNADES.gg',
    brokenOwn: 'No se puede mostrar este mapa de callouts. Reemplázalo o quítalo.',
    brokenBuiltin: 'No se puede mostrar este mapa de callouts. Reemplázalo por el tuyo.',
    dropReplace: 'Suelta aquí una imagen nueva para reemplazar el mapa de callouts, o',
    dropOwn: 'Suelta aquí tu propia imagen de mapa de callouts para usarla en su lugar, o',
    dropFirst: (map) => `Suelta aquí una imagen de mapa de callouts (${map}) o elige una.`,
    working: 'Procesando...',
    confirmRemove: '¿Quitar?'
  },
  lineups: {
    title: 'Lineups',
    landingSpots: 'Puntos de caída',
    bothSides: 'Ambos lados',
    allTypes: 'Todos los tipos',
    add: 'Añadir lineup',
    empty:
      'Aún no hay lineups aquí. En un servidor de práctica, pulsa F12 donde te colocas y otra vez donde apuntas. Después haz clic en Añadir lineup.',
    colTitle: 'Título',
    colSide: 'Lado',
    colType: 'Tipo',
    colSpot: 'Punto de caída',
    colThrow: 'Lanzamiento',
    noThrowPosition: 'sin posición de lanzamiento',
    jump: 'Salto',
    confirmDelete: '¿Eliminar?',
    problems: 'Problemas',
    problemsHelp:
      'Estos archivos se han omitido. Corrígelos o elimínalos en la carpeta de la biblioteca.'
  },
  form: {
    editTitle: (map) => `Editar lineup - ${map}`,
    addTitle: (map) => `Añadir lineup - ${map}`,
    title: 'Título',
    titleExample: 'Por ejemplo: Window desde la base T',
    side: 'Lado',
    type: 'Tipo',
    movement: 'Movimiento',
    click: 'Clic',
    note: 'Nota (opcional)',
    screenshots: 'Capturas de pantalla',
    landingSpot: 'Punto de caída',
    thrownFromOptional: 'Desde dónde se lanza (opcional)',
    thrownFrom: 'Lanzamiento',
    saving: 'Guardando...',
    save: 'Guardar lineup',
    needTitle: 'Añade un título.',
    needSpot: 'Elige un punto de caída en el radar.',
    needSpotName: 'Ponle nombre al nuevo punto de caída.',
    needPosition: 'Elige una captura de la posición.',
    needAim: 'Elige una captura de la mira.',
    moveThrow: 'Haz clic otra vez en el radar para moverla.',
    pickThrow: 'Haz clic donde te colocas al lanzar. Es opcional.'
  },
  shots: {
    position: 'Posición',
    aim: 'Mira',
    positionSlot: 'Posición (dónde colocarte)',
    aimSlot: 'Mira (hacia dónde apuntar)',
    slotLabel: (slot) => `Espacio: ${slot}`,
    slotEmptyLabel: (slot) => `Espacio: ${slot}, vacío`,
    pick: 'Elige una captura',
    help: 'Haz clic en una captura para ponerla en el espacio resaltado. También puedes arrastrar cualquier imagen.',
    browse: 'Examinar...',
    none: 'No se encontraron capturas de CS2. Pulsa F12 en CS2 (la interfaz de Steam debe estar activada) o arrastra una imagen aquí.',
    label: (ago) => `Captura de pantalla, ${ago}`,
    usedLabel: (ago, slot) => `Captura de pantalla, ${ago}, usada como: ${slot}`
  },
  spots: {
    newTitle: 'Nuevo punto de caída',
    example: 'Por ejemplo: Jungle',
    duplicate: 'Otro punto ya tiene este nombre.',
    add: 'Añadir punto',
    usedBy: (n) => plural(n, { one: `Lo usa ${n} lineup.`, other: `Lo usan ${n} lineups.` }),
    deleteBlocked: 'Primero elimina o mueve sus lineups',
    delete: 'Eliminar punto',
    pickerName: 'Nombre del nuevo punto de caída',
    pickerExample: 'Por ejemplo: Window',
    selected: (name) => `Punto de caída: ${name}`,
    pickerHelp:
      'Haz clic en el punto donde cae la granada o en un espacio vacío para añadir un punto nuevo.',
    finishNew: 'Primero añade o cancela el punto nuevo.',
    help: 'Haz clic en un punto para cambiarle el nombre o eliminarlo. Arrástralo para moverlo. Haz clic en un espacio vacío del radar para añadir uno.'
  },
  radar: {
    dropReplace: 'Suelta aquí una imagen nueva para reemplazar el radar, o',
    noneTitle: (map) => `${map} aún no tiene radar`,
    noneHelp:
      'Suelta aquí la imagen del radar de este mapa o elige el archivo. La página Instalación explica cómo obtener las imágenes de radar de los archivos de CS2.',
    importing: 'Importando...',
    choose: 'Elegir imagen de radar'
  },
  setup: {
    title: 'Instalación',
    step1: '1. Steam y CS2',
    cs2Folder: 'Carpeta de CS2',
    notFound: 'No encontrada',
    chooseCs2: 'Elegir carpeta de CS2...',
    chooseCs2Dialog: 'Elige la carpeta "Counter-Strike Global Offensive"',
    usually: 'Normalmente es <c>...\\steamapps\\common\\Counter-Strike Global Offensive</c>.',
    step2: '2. Datos del juego',
    gameDataHelp:
      'CS2 puede enviar el mapa actual y tu lado a esta aplicación (Game State Integration, de Valve). No se inyecta nada en el juego.',
    configFile: 'Archivo de configuración',
    status: 'Estado',
    gsi: {
      'no-cs2': 'Aún no se encontró la carpeta de CS2.',
      'not-installed': 'No instalado.',
      outdated: 'Instalado, pero desactualizado. Instálalo de nuevo.',
      installed: 'Instalado.'
    },
    game: {
      never: 'Aún no se han recibido datos del juego.',
      live: 'Recibiendo datos de CS2.',
      stale: 'CS2 dejó de enviar datos.'
    },
    install: 'Instalar configuración de datos del juego',
    installAgain: 'Instalar de nuevo',
    restart: 'Reinicia CS2 una vez para que cargue la configuración.',
    step3: '3. Imágenes de radar',
    ownRadar: 'Usar tu propia imagen de radar',
    ownRadarHelp: 'Para reemplazar un radar o para un mapa que no viene incluido:',
    noBuiltIn:
      'No se encontraron imágenes de radar incluidas, así que cada mapa necesita su imagen una vez. Las imágenes de radar vienen con CS2. Una forma de obtenerlas:',
    radarSteps: [
      'Instala Source 2 Viewer (una herramienta gratuita de la comunidad, no hecha por Valve) desde <a>valveresourceformat.github.io</a>.',
      'Abre <c>game\\csgo\\pak01_dir.vpk</c> dentro de la carpeta de CS2.',
      'Busca la imagen del radar del mapa (normalmente en <c>panorama/images/overheadmaps</c>, con un nombre como <c>de_mirage_radar</c>) y expórtala como PNG.',
      'En la página Lineups, elige el mapa y suelta el PNG sobre él. Si el mapa ya tiene radar, cámbialo en la pestaña Puntos de caída.'
    ],
    radarStatus: { library: 'radar añadido', builtin: 'radar incluido', none: 'sin radar' },
    builtInRadars: (maps) =>
      `Los radares de ${maps} vienen incluidos, así que puedes añadir lineups ahora mismo.`,
    drawnCallouts: (maps) =>
      `Los mapas de callouts de ${maps} vienen incluidos. Puedes usar tu propia imagen en cualquier mapa desde la página Lineups (pestaña Mapa de callouts).`,
    builtInCallouts: (maps) =>
      `Los mapas de callouts de ${maps}, de CSNADES.gg, vienen incluidos. Puedes añadir el tuyo en cualquier mapa desde la página Lineups (pestaña Mapa de callouts).`,
    step4: '4. Panel',
    panelHelp:
      'En Ajustes, elige el modo del panel (sobre el juego o siempre visible en un segundo monitor) y después el monitor, la esquina, el tamaño y la opacidad. En el modo sobre el juego, puedes mostrar el panel durante 5 segundos desde Ajustes para ver dónde aparece.',
    openSettings: 'Abrir Ajustes',
    step5: '5. Consejos',
    tips: [
      'Si el panel no aparece sobre el juego (es habitual al jugar con la imagen estirada o con una resolución no nativa en Pantalla completa), usa el modo de segundo monitor (Ajustes) o pon CS2 en Pantalla completa en ventana.',
      'Las capturas con F12 necesitan la interfaz de Steam: Steam, Parámetros, En la partida, activa la interfaz de Steam durante la partida.',
      'Los atajos del teclado numérico solo funcionan con Bloq Num activado.',
      'Elige atajos que no estén asignados en CS2 (por ejemplo, compras en el teclado numérico).',
      'Al cerrar esta ventana, la aplicación sigue en la bandeja del sistema. Para salir, haz clic derecho en el icono de la bandeja y elige Salir de Line It Up.'
    ]
  },
  settings: {
    title: 'Ajustes',
    general: 'Apariencia e idioma',
    theme: 'Tema',
    themes: { system: 'Igual que Windows', light: 'Claro', dark: 'Oscuro' },
    themeHelp: 'El panel dentro del juego siempre es oscuro.',
    language: 'Idioma',
    languageSystem: (name) => `Igual que Windows (${name})`,
    languageHelp:
      'Tus títulos, nombres de puntos y notas se quedan como los escribiste. Los callouts están en inglés.',
    hotkeys: 'Atajos',
    hotkeysHelp:
      'Elige teclas que no estén asignadas en CS2. Por defecto se usa Alt más la fila de números; la opción de teclado numérico necesita Bloq Num activado. Con el panel oculto, solo funciona la tecla de mostrar/ocultar. Las teclas de función, Alt+número y las del teclado numérico también funcionan mientras mantienes Ctrl o Mayús (agacharte o caminar). Num 0-9 y Num . no funcionan con Mayús pulsada; es una limitación de Windows.',
    usedTwice: 'Usada dos veces',
    inUse: 'En uso por otra aplicación',
    blocksKeyRunning:
      'Esta tecla dejará de funcionar en otras aplicaciones mientras Line It Up esté abierto.',
    blocksKeyVisible:
      'Esta tecla dejará de funcionar en otras aplicaciones mientras el panel esté visible.',
    blocksVariantsRunning:
      'Sus combinaciones con Ctrl/Mayús (usadas por navegadores y otras aplicaciones) también quedan ocupadas mientras Line It Up esté abierto.',
    blocksVariantsVisible:
      'Sus combinaciones con Ctrl/Mayús (usadas por navegadores y otras aplicaciones) también quedan ocupadas mientras el panel esté visible.',
    variantNote: (mods, key, action) =>
      `No funciona mientras mantienes ${mods}: ${key} está asignada a "${action}".`,
    numberRow: 'Usar la fila de números (Alt+1-9, por defecto)',
    numpad: 'Usar el teclado numérico',
    panel: 'Panel',
    mode: 'Modo',
    modeOverlay: 'Sobre la pantalla del juego (se muestra y oculta con el atajo)',
    modeSecond: 'Segundo monitor (siempre visible)',
    display: 'Monitor',
    primaryDisplay: 'Monitor principal',
    primary: 'principal',
    displayNumber: (n) => `Monitor ${n}`,
    positions: {
      left: 'Izquierda',
      center: 'Centro',
      right: 'Derecha',
      top: 'Arriba',
      middle: 'Medio',
      bottom: 'Abajo'
    },
    corner: 'Esquina',
    corners: {
      'top-left': 'Superior izquierda',
      'top-right': 'Superior derecha',
      'bottom-left': 'Inferior izquierda',
      'bottom-right': 'Inferior derecha'
    },
    width: (px) => `Ancho: ${px} px`,
    opacity: (percent) => `Opacidad del fondo: ${percent}%`,
    aimZoom: 'Zoom de la mira',
    aimMarker: 'Mostrar un marcador en el punto de mira (desactívalo para ver solo tu mira)',
    preview: 'Mostrar el panel durante 5 segundos',
    alwaysVisible: 'El panel siempre está visible en el modo de segundo monitor.',
    startup: 'Inicio',
    startWithWindows: 'Iniciar con Windows',
    startupHelp:
      'Line It Up espera en la bandeja y muestra el panel cuando entras en una partida. Lo oculta un par de minutos después de cerrar CS2.',
    library: 'Biblioteca de lineups',
    changeFolder: 'Cambiar carpeta...',
    chooseLibraryDialog: 'Elige la carpeta de la biblioteca de lineups',
    screenshotFolders: 'Carpetas de capturas',
    screenshotFoldersHelp: 'El editor muestra las imágenes más recientes de estas carpetas.',
    removeFolder: (path) => `Quitar ${path}`,
    noFolders: 'Aún no hay carpetas.',
    addFolder: 'Añadir carpeta...',
    chooseScreenshotsDialog: 'Elige una carpeta de capturas',
    alreadyListed: 'Esa carpeta ya está en la lista.'
  },
  hotkeys: {
    toggle: 'Mostrar / ocultar panel',
    cycleType: 'Cambiar tipo de granada',
    toggleCallouts: 'Mostrar / ocultar mapa de callouts',
    openNumber: (n) => `Abrir número ${n}`,
    nextPage: 'Página siguiente',
    nextLineup: 'Lineup siguiente del punto',
    prevLineup: 'Lineup anterior del punto',
    back: 'Volver',
    notSet: 'Sin asignar',
    press: 'Pulsa una tecla...',
    escCancels: 'Esc cancela',
    pressLabel: (action) => `${action}: pulsa una tecla, Escape para cancelar`,
    cantUse: 'Esa tecla no se puede usar.'
  },
  dialogs: {
    chooseImage: 'Elige una imagen',
    images: 'Imágenes',
    startFailed: 'No se pudo iniciar Line It Up'
  },
  errors: {
    cs2NotFound: 'No se encontró la carpeta de CS2. Elígela manualmente primero.',
    cannotStartWithWindows: 'Solo la aplicación instalada en Windows puede iniciarse con Windows.',
    invalidMap: 'Identificador de mapa no válido: {0}',
    notImage: 'Elige una imagen PNG o JPEG.',
    radarNotSquare: 'Las imágenes de radar deben ser cuadradas (esta mide {0}).',
    noCfgFolder: 'No se encontró la carpeta cfg de CS2: {0}',
    unreadableImage: 'No se puede leer la imagen: {0}',
    brokenSpots:
      'El archivo spots.json de {0} tiene un problema ({1}). Corrígelo o quítalo primero.',
    cannotReadLibrary: 'no se puede leer la carpeta de la biblioteca ({0})',
    cannotRead: 'no se puede leer ({0})',
    cannotReadFile: 'no se puede leer {0} ({1})',
    missingFile: 'falta el archivo {0}',
    invalidJson: 'JSON no válido',
    duplicateLineup: 'id de lineup duplicado (también en {0})',
    lineupSpotMissing: 'no se encontró el punto de caída "{0}"',
    mapFolderCase: 'la carpeta del mapa debe estar en minúsculas: {0}',
    needBothShots: 'Un lineup nuevo necesita una captura de la posición y otra de la mira',
    noFreeFolder: 'No se encontró un nombre de carpeta libre para el lineup nuevo',
    lineupNotFound: 'No se encontró el lineup: {0}',
    lineupMissingFile: 'Falta el archivo {1} en el lineup {0}',
    noSuchSpot: 'El punto de caída "{0}" no existe en {1}',
    cannotCheckUse: 'No se puede comprobar qué lineups usan "{0}" ({1}). Inténtalo de nuevo.',
    spotInUse: (name, n) =>
      `No se puede eliminar "${name}": ${plural(n, { one: `${n} lineup aún lo usa`, other: `${n} lineups aún lo usan` })}`,
    spotNotFound: 'No se encontró el punto: {0}',
    notObject: 'no es un objeto JSON',
    badVersion: 'schemaVersion no compatible',
    spotNumber: 'punto {0}: {1}',
    notAnObject: 'no es un objeto',
    mustBeText: '{0} debe ser un texto no vacío',
    mustBeOneOf: '{0} debe ser uno de estos valores: {1}',
    mustBeBoolean: '{0} debe ser true o false',
    mustBeString: '{0} debe ser un texto',
    badFrom: 'from debe ser un objeto con x e y entre 0 y 1',
    spotsNotList: 'spots debe ser una lista',
    mustBeFraction: '{0} debe ser un número de 0 a 1',
    duplicateSpot: 'id de punto duplicado: "{0}"'
  }
}
