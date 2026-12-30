import type { Messages } from './en'
import { pluralizer } from './plural'

const plural = pluralizer<'one'>('pt-BR')

export const ptBR: Messages = {
  common: {
    loading: 'Carregando...',
    cancel: 'Cancelar',
    yes: 'Sim',
    no: 'Não',
    edit: 'Editar',
    delete: 'Excluir',
    remove: 'Remover',
    clear: 'Limpar',
    name: 'Nome',
    chooseImage: 'Escolher imagem',
    dragFromComputer: 'Arraste um arquivo de imagem do seu computador.',
    noMap: 'Sem mapa',
    newSpot: 'Novo ponto'
  },
  nav: { lineups: 'Lineups', setup: 'Instalação', settings: 'Configurações' },
  tray: {
    openEditor: 'Abrir editor',
    togglePanel: 'Mostrar / ocultar painel',
    quit: 'Sair do Line It Up'
  },
  utility: { smoke: 'Smoke', flash: 'Flash', molly: 'Molotov', he: 'HE' },
  movement: { stand: 'Parado', walk: 'Andando', run: 'Correndo', crouch: 'Agachado' },
  click: { left: 'Botão esquerdo', right: 'Botão direito', both: 'Esquerdo + direito' },
  jumpThrow: 'Arremesso com pulo',
  statusPill: {
    never: 'Ainda sem dados do jogo',
    live: 'Recebendo dados do jogo',
    stale: 'O CS2 não está enviando dados',
    restart: 'Reinicie o CS2 para concluir a instalação'
  },
  time: {
    now: 'agora mesmo',
    minutes: (n) => `há ${n} min`,
    hours: (n) => `há ${n} h`,
    days: (n) => plural(n, { one: `há ${n} dia`, other: `há ${n} dias` })
  },
  listOfNames: (first, last) => `${first} e ${last}`,
  overlay: {
    badge: { 'no-game-data': 'sem dados', stale: 'CS2 sem resposta' },
    standHere: 'Fique aqui',
    aimHere: (zoom) => `Mire aqui (zoom de ${zoom}x)`,
    noPosition: 'sem posição',
    more: (n) => `+${n}`,
    page: (n, total) => `página ${n} de ${total}`,
    index: (n, total) => `${n} de ${total}`,
    lineups: (n) => plural(n, { one: `${n} lineup`, other: `${n} lineups` }),
    callouts: 'callouts',
    hints: {
      type: 'tipo',
      open: 'abrir',
      morePins: 'mais pontos',
      more: 'mais',
      back: 'voltar',
      callouts: 'callouts',
      lineups: 'lineups',
      otherLineups: 'outros lineups',
      hide: 'ocultar'
    },
    waiting: 'Esperando o CS2. Você também pode escolher um mapa no editor.',
    noCalloutMap: (map) => `${map} não tem mapa de callouts. Adicione um no editor.`,
    noRadar: (map) => `${map} não tem radar. Adicione um no editor.`,
    noLineups: (map, side, type) => `Nenhum lineup em ${map} \u00b7 ${side} \u00b7 ${type}`
  },
  calloutMap: {
    show: 'Mostrar callouts',
    upper: 'Cima',
    lower: 'Baixo',
    tab: 'Mapa de callouts',
    alt: (map) => `Mapa de callouts: ${map}`,
    credit: 'Mapa de callouts por CSNADES.gg',
    brokenOwn: 'Não foi possível mostrar este mapa de callouts. Substitua ou remova.',
    brokenBuiltin: 'Não foi possível mostrar este mapa de callouts. Substitua pelo seu.',
    dropReplace: 'Solte aqui uma nova imagem para substituir o mapa de callouts, ou',
    dropOwn: 'Solte aqui sua própria imagem de mapa de callouts para usá-la no lugar, ou',
    dropFirst: (map) => `Solte aqui uma imagem de mapa de callouts (${map}) ou escolha uma.`,
    working: 'Processando...',
    confirmRemove: 'Remover?'
  },
  lineups: {
    title: 'Lineups',
    landingSpots: 'Pontos de queda',
    bothSides: 'Os dois lados',
    allTypes: 'Todos os tipos',
    add: 'Adicionar lineup',
    empty:
      'Nenhum lineup aqui ainda. Em um servidor de treino, aperte F12 onde você se posiciona e de novo onde você mira. Depois clique em Adicionar lineup.',
    colTitle: 'Título',
    colSide: 'Lado',
    colType: 'Tipo',
    colSpot: 'Ponto de queda',
    colThrow: 'Arremesso',
    noThrowPosition: 'sem posição de arremesso',
    jump: 'Pulo',
    confirmDelete: 'Excluir?',
    problems: 'Problemas',
    problemsHelp:
      'Estes arquivos foram ignorados. Corrija ou exclua os arquivos na pasta da biblioteca.'
  },
  form: {
    editTitle: (map) => `Editar lineup - ${map}`,
    addTitle: (map) => `Adicionar lineup - ${map}`,
    title: 'Título',
    titleExample: 'Por exemplo: Window da base T',
    side: 'Lado',
    type: 'Tipo',
    movement: 'Movimento',
    click: 'Clique',
    note: 'Observação (opcional)',
    screenshots: 'Capturas de tela',
    landingSpot: 'Ponto de queda',
    thrownFromOptional: 'De onde arremessar (opcional)',
    thrownFrom: 'Arremesso',
    saving: 'Salvando...',
    save: 'Salvar lineup',
    needTitle: 'Adicione um título.',
    needSpot: 'Escolha um ponto de queda no radar.',
    needSpotName: 'Dê um nome ao novo ponto de queda.',
    needPosition: 'Escolha uma captura da posição.',
    needAim: 'Escolha uma captura da mira.',
    moveThrow: 'Clique de novo no radar para mudar a posição.',
    pickThrow: 'Clique onde você fica ao arremessar. Isto é opcional.'
  },
  shots: {
    position: 'Posição',
    aim: 'Mira',
    positionSlot: 'Posição (onde ficar)',
    aimSlot: 'Mira (para onde apontar)',
    slotLabel: (slot) => `Espaço: ${slot}`,
    slotEmptyLabel: (slot) => `Espaço: ${slot}, vazio`,
    pick: 'Escolha uma captura',
    help: 'Clique em uma captura para colocá-la no espaço destacado. Você também pode arrastar qualquer imagem.',
    browse: 'Procurar...',
    none: 'Nenhuma captura do CS2 encontrada. Aperte F12 no CS2 (o painel da Steam precisa estar ativado) ou arraste uma imagem para cá.',
    label: (ago) => `Captura de tela, ${ago}`,
    usedLabel: (ago, slot) => `Captura de tela, ${ago}, usada como: ${slot}`
  },
  spots: {
    newTitle: 'Novo ponto de queda',
    example: 'Por exemplo: Jungle',
    duplicate: 'Outro ponto já tem este nome.',
    add: 'Adicionar ponto',
    usedBy: (n) => plural(n, { one: `Usado por ${n} lineup.`, other: `Usado por ${n} lineups.` }),
    deleteBlocked: 'Exclua ou mova os lineups dele primeiro',
    delete: 'Excluir ponto',
    pickerName: 'Nome do novo ponto de queda',
    pickerExample: 'Por exemplo: Window',
    selected: (name) => `Ponto de queda: ${name}`,
    pickerHelp:
      'Clique no ponto onde a granada cai ou em um espaço vazio para adicionar um novo ponto.',
    finishNew: 'Adicione ou cancele o novo ponto primeiro.',
    help: 'Clique em um ponto para renomear ou excluir. Arraste para mover. Clique em um espaço vazio do radar para adicionar um ponto.'
  },
  radar: {
    dropReplace: 'Solte aqui uma nova imagem para substituir o radar, ou',
    noneTitle: (map) => `${map} ainda não tem radar`,
    noneHelp:
      'Solte aqui a imagem do radar deste mapa ou escolha o arquivo. A página Instalação explica como obter as imagens de radar dos arquivos do CS2.',
    importing: 'Importando...',
    choose: 'Escolher imagem do radar'
  },
  setup: {
    title: 'Instalação',
    step1: '1. Steam e CS2',
    cs2Folder: 'Pasta do CS2',
    notFound: 'Não encontrada',
    chooseCs2: 'Escolher pasta do CS2...',
    chooseCs2Dialog: 'Escolha a pasta "Counter-Strike Global Offensive"',
    usually: 'Normalmente é <c>...\\steamapps\\common\\Counter-Strike Global Offensive</c>.',
    step2: '2. Dados do jogo',
    gameDataHelp:
      'O CS2 pode enviar o mapa atual e o seu lado para este app (Game State Integration, da Valve). Nada é injetado no jogo.',
    configFile: 'Arquivo de configuração',
    status: 'Status',
    gsi: {
      'no-cs2': 'A pasta do CS2 ainda não foi encontrada.',
      'not-installed': 'Não instalado.',
      outdated: 'Instalado, mas desatualizado. Instale de novo.',
      installed: 'Instalado.'
    },
    game: {
      never: 'Nenhum dado do jogo recebido ainda.',
      live: 'Recebendo dados do CS2.',
      stale: 'O CS2 parou de enviar dados.'
    },
    install: 'Instalar configuração de dados do jogo',
    installAgain: 'Instalar de novo',
    restart: 'Reinicie o CS2 uma vez para ele carregar a configuração.',
    step3: '3. Imagens de radar',
    ownRadar: 'Usar sua própria imagem de radar',
    ownRadarHelp: 'Para substituir um radar ou para um mapa que não vem incluído:',
    noBuiltIn:
      'Nenhuma imagem de radar incluída foi encontrada, então cada mapa precisa da sua imagem uma vez. As imagens de radar vêm com o CS2. Uma forma de obtê-las:',
    radarSteps: [
      'Instale o Source 2 Viewer (uma ferramenta gratuita da comunidade, não feita pela Valve) em <a>valveresourceformat.github.io</a>.',
      'Abra <c>game\\csgo\\pak01_dir.vpk</c> dentro da pasta do CS2.',
      'Encontre a imagem do radar do mapa (normalmente em <c>panorama/images/overheadmaps</c>, com um nome como <c>de_mirage_radar</c>) e exporte como PNG.',
      'Na página Lineups, escolha o mapa e solte o PNG nele. Se o mapa já tem radar, use a aba Pontos de queda para trocar.'
    ],
    radarStatus: { library: 'radar adicionado', builtin: 'radar incluído', none: 'sem radar' },
    builtInRadars: (maps) =>
      `Os radares de ${maps} já vêm incluídos, então você pode adicionar lineups agora mesmo.`,
    drawnCallouts: (maps) =>
      `Os mapas de callouts de ${maps} já vêm incluídos. Você pode usar sua própria imagem em qualquer mapa na página Lineups (aba Mapa de callouts).`,
    builtInCallouts: (maps) =>
      `Os mapas de callouts de ${maps}, por CSNADES.gg, já vêm incluídos. Você pode adicionar o seu em qualquer mapa na página Lineups (aba Mapa de callouts).`,
    step4: '4. Painel',
    panelHelp:
      'Em Configurações, escolha o modo do painel (sobre o jogo ou sempre visível em um segundo monitor) e depois o monitor, o canto, o tamanho e a opacidade. No modo sobre o jogo, dá para mostrar o painel por 5 segundos em Configurações e conferir onde ele aparece.',
    openSettings: 'Abrir Configurações',
    step5: '5. Dicas',
    tips: [
      'Se o painel não aparecer sobre o jogo (comum ao jogar com a tela esticada ou em resolução não nativa em Tela cheia), use o modo de segundo monitor (Configurações) ou coloque o CS2 em Tela cheia em janela.',
      'As capturas com F12 precisam do painel da Steam: Steam, Configurações, Em jogo, ative o Painel Steam durante o jogo.',
      'Os atalhos do teclado numérico só funcionam com o Num Lock ligado.',
      'Escolha atalhos que não estejam em uso no CS2 (por exemplo, binds de compra no teclado numérico).',
      'Ao fechar esta janela, o app continua rodando na bandeja. Para sair, clique com o botão direito no ícone da bandeja e escolha Sair do Line It Up.'
    ]
  },
  settings: {
    title: 'Configurações',
    general: 'Aparência e idioma',
    theme: 'Tema',
    themes: { system: 'Igual ao Windows', light: 'Claro', dark: 'Escuro' },
    themeHelp: 'O painel dentro do jogo é sempre escuro.',
    language: 'Idioma',
    languageSystem: (name) => `Igual ao Windows (${name})`,
    languageHelp:
      'Seus títulos, nomes de pontos e observações ficam como você escreveu. Os callouts estão em inglês.',
    hotkeys: 'Atalhos',
    hotkeysHelp:
      'Escolha teclas que não estejam em uso no CS2. O padrão usa Alt mais os números de cima do teclado; a opção de teclado numérico precisa do Num Lock ligado. Com o painel oculto, só a tecla de mostrar/ocultar fica ativa. Teclas de função, Alt+número e teclas do teclado numérico também funcionam enquanto você segura Ctrl ou Shift (agachar ou andar). Num 0-9 e Num . não funcionam com Shift pressionado; é uma limitação do Windows.',
    usedTwice: 'Usada duas vezes',
    inUse: 'Em uso por outro app',
    blocksKeyRunning:
      'Esta tecla vai parar de funcionar em outros apps enquanto o Line It Up estiver aberto.',
    blocksKeyVisible:
      'Esta tecla vai parar de funcionar em outros apps enquanto o painel estiver visível.',
    blocksVariantsRunning:
      'As combinações dela com Ctrl/Shift (usadas por navegadores e outros apps) também ficam ocupadas enquanto o Line It Up estiver aberto.',
    blocksVariantsVisible:
      'As combinações dela com Ctrl/Shift (usadas por navegadores e outros apps) também ficam ocupadas enquanto o painel estiver visível.',
    variantNote: (mods, key, action) =>
      `Não funciona com ${mods} pressionado: ${key} está em uso por "${action}".`,
    numberRow: 'Usar os números de cima (Alt+1-9, padrão)',
    numpad: 'Usar o teclado numérico',
    panel: 'Painel',
    mode: 'Modo',
    modeOverlay: 'Sobre a tela do jogo (mostre e oculte com o atalho)',
    modeSecond: 'Segundo monitor (sempre visível)',
    display: 'Monitor',
    primaryDisplay: 'Monitor principal',
    primary: 'principal',
    displayNumber: (n) => `Monitor ${n}`,
    positions: {
      left: 'Esquerda',
      center: 'Centro',
      right: 'Direita',
      top: 'Em cima',
      middle: 'Meio',
      bottom: 'Embaixo'
    },
    corner: 'Canto',
    corners: {
      'top-left': 'Superior esquerdo',
      'top-right': 'Superior direito',
      'bottom-left': 'Inferior esquerdo',
      'bottom-right': 'Inferior direito'
    },
    width: (px) => `Largura: ${px} px`,
    opacity: (percent) => `Opacidade do fundo: ${percent}%`,
    aimZoom: 'Zoom da mira',
    aimMarker: 'Mostrar um marcador no ponto da mira (desative para ver só a sua mira)',
    preview: 'Mostrar o painel por 5 segundos',
    alwaysVisible: 'O painel fica sempre visível no modo de segundo monitor.',
    startup: 'Inicialização',
    startWithWindows: 'Iniciar com o Windows',
    startupHelp:
      'O Line It Up espera na bandeja e mostra o painel quando você entra em uma partida. O painel some alguns minutos depois que você fecha o CS2.',
    library: 'Biblioteca de lineups',
    changeFolder: 'Mudar pasta...',
    chooseLibraryDialog: 'Escolha a pasta da biblioteca de lineups',
    screenshotFolders: 'Pastas de capturas de tela',
    screenshotFoldersHelp: 'O editor lista as imagens mais recentes destas pastas.',
    removeFolder: (path) => `Remover ${path}`,
    noFolders: 'Nenhuma pasta ainda.',
    addFolder: 'Adicionar pasta...',
    chooseScreenshotsDialog: 'Escolha uma pasta de capturas de tela',
    alreadyListed: 'Esta pasta já está na lista.'
  },
  hotkeys: {
    toggle: 'Mostrar / ocultar painel',
    cycleType: 'Trocar tipo de granada',
    toggleCallouts: 'Mostrar / ocultar mapa de callouts',
    openNumber: (n) => `Abrir número ${n}`,
    nextPage: 'Próxima página',
    nextLineup: 'Próximo lineup do ponto',
    prevLineup: 'Lineup anterior do ponto',
    back: 'Voltar',
    notSet: 'Não definida',
    press: 'Aperte uma tecla...',
    escCancels: 'Esc cancela',
    pressLabel: (action) => `${action}: aperte uma tecla, Escape para cancelar`,
    cantUse: 'Esta tecla não pode ser usada.'
  },
  dialogs: {
    chooseImage: 'Escolha uma imagem',
    images: 'Imagens',
    startFailed: 'Não foi possível iniciar o Line It Up'
  },
  errors: {
    cs2NotFound: 'Pasta do CS2 não encontrada. Escolha a pasta manualmente primeiro.',
    cannotStartWithWindows: 'Só o app instalado no Windows pode iniciar com o Windows.',
    invalidMap: 'Identificador de mapa inválido: {0}',
    notImage: 'Escolha uma imagem PNG ou JPEG.',
    radarNotSquare: 'As imagens de radar precisam ser quadradas (esta tem {0}).',
    noCfgFolder: 'Pasta cfg do CS2 não encontrada: {0}',
    unreadableImage: 'Não foi possível ler a imagem: {0}',
    brokenSpots: 'O spots.json de {0} tem um problema ({1}). Corrija ou remova o arquivo primeiro.',
    cannotReadLibrary: 'não foi possível ler a pasta da biblioteca ({0})',
    cannotRead: 'não foi possível ler ({0})',
    cannotReadFile: 'não foi possível ler {0} ({1})',
    missingFile: 'falta o arquivo {0}',
    invalidJson: 'JSON inválido',
    duplicateLineup: 'id de lineup duplicado (também em {0})',
    lineupSpotMissing: 'ponto de queda "{0}" não encontrado',
    mapFolderCase: 'a pasta do mapa precisa estar em minúsculas: {0}',
    needBothShots: 'Um lineup novo precisa de uma captura da posição e uma da mira',
    noFreeFolder: 'Não foi possível encontrar um nome de pasta livre para o novo lineup',
    lineupNotFound: 'Lineup não encontrado: {0}',
    lineupMissingFile: 'Falta o arquivo {1} no lineup {0}',
    noSuchSpot: 'O ponto de queda "{0}" não existe em {1}',
    cannotCheckUse: 'Não foi possível verificar quais lineups usam "{0}" ({1}). Tente de novo.',
    spotInUse: (name, n) =>
      `Não é possível excluir "${name}": ${plural(n, { one: `${n} lineup ainda usa este ponto`, other: `${n} lineups ainda usam este ponto` })}`,
    spotNotFound: 'Ponto não encontrado: {0}',
    notObject: 'não é um objeto JSON',
    badVersion: 'schemaVersion não suportada',
    spotNumber: 'ponto {0}: {1}',
    notAnObject: 'não é um objeto',
    mustBeText: '{0} precisa ser um texto não vazio',
    mustBeOneOf: '{0} precisa ser um destes valores: {1}',
    mustBeBoolean: '{0} precisa ser true ou false',
    mustBeString: '{0} precisa ser um texto',
    badFrom: 'from precisa ser um objeto com x e y entre 0 e 1',
    spotsNotList: 'spots precisa ser uma lista',
    mustBeFraction: '{0} precisa ser um número de 0 a 1',
    duplicateSpot: 'id de ponto duplicado: "{0}"'
  }
}
