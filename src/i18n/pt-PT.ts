/** A cloud service, for the texts that name it. */
export interface CloudService {
  name: string;
  company: string;
  /** Where the app's folder is, as the service shows it. */
  folder: string;
}

/** "OneDrive, Google Drive ou Dropbox". */
export function orList(names: readonly string[]): string {
  return names.length < 2
    ? (names[0] ?? '')
    : `${names.slice(0, -1).join(', ')} ou ${names.at(-1)}`;
}

export const t = {
  appName: 'Faturómetro',
  tagline: 'As faturas da casa, sem os teus dados saírem do dispositivo.',
  privacyPage: {
    title: 'Privacidade',
    updated: 'Última atualização: 12 de dezembro de 2026.',
    intro:
      'O Faturómetro foi feito para que as tuas faturas fiquem contigo. Esta página explica, sem letra miudinha, que dados existem, onde ficam e quem os pode ver.',
    sections: [
      {
        title: 'Quem é responsável',
        body: [
          'O Faturómetro é um projeto pessoal e gratuito de Paulo Barbosa, com o código aberto no GitHub. Não tem publicidade nem vende dados.',
          'Para dúvidas ou pedidos, abre uma questão no repositório do projeto no GitHub (não escrevas lá dados pessoais: é público).',
        ],
      },
      {
        title: 'No teu dispositivo (sempre)',
        body: [
          'A conta, as faturas, os contratos, os alertas, os gastos e as receitas que registares, os bens da casa e as suas fotografias, os PDFs originais e os consumos da E-Redes que importares (só os totais por dia) ficam no armazenamento do browser deste dispositivo (IndexedDB), cifrados com uma chave que só a tua palavra-passe ou a tua chave de recuperação abrem.',
          'Se usares a app sem conta, os dados ficam cifrados com uma chave guardada no próprio browser, sem palavra-passe: quem usar este browser consegue vê-los. Sem conta não há sincronização nem IA com chave tua (a IA gratuita funciona). Podes criar uma conta a qualquer momento sem perder nada.',
          'Não há cookies, publicidade nem registos com os teus dados.',
          'A câmara só abre quando carregas em "Ler talão". As imagens são analisadas neste dispositivo, só para encontrar o código QR, e não são guardadas nem enviadas.',
          'Se limpares os dados do site ou desinstalares a app, esses dados desaparecem deste dispositivo. Por isso existe a exportação (Definições → Os teus dados).',
        ],
      },
      {
        title: 'Cópia automática (só se a ligares)',
        body: [
          'No Chrome e no Edge de computador, a app pode gravar sozinha uma cópia de segurança numa pasta que escolhes. A cópia vai só para essa pasta: a app não a envia para lado nenhum.',
          'Por omissão a cópia é cifrada e só abre com a palavra-passe da tua conta ou com a chave de recuperação. Se desligares a cifra, fica em claro, como a exportação manual.',
          'Se a pasta for de um serviço de cloud (OneDrive, Google Drive, Dropbox…), é o programa desse serviço no teu computador que envia o ficheiro, nos termos desse serviço.',
          'Se sincronizares pelo OneDrive, pelo Google Drive ou pelo Dropbox, podes também guardar a cópia automática na pasta da app nesse serviço (em qualquer browser).',
        ],
      },
      {
        title: 'Sincronização pela tua cloud: OneDrive, Google Drive ou Dropbox (só se a ligares)',
        body: [
          'A app leva-te à página do serviço que escolheres (Microsoft, Google ou Dropbox) para entrares na tua conta, e pede só acesso a uma pasta própria: no OneDrive, Aplicações/Faturómetro; no Dropbox, Aplicações/Faturometro; no Google Drive, a pasta Faturometro em O meu disco, vendo apenas os ficheiros que a app lá criou. Não vê os teus outros ficheiros.',
          'Nessa pasta ficam: o teu email e a chave das tuas faturas cifrada com a palavra-passe e com a chave de recuperação (ficheiro conta.json); e ficheiros cifrados no teu dispositivo com as alterações, os originais (se os ligares) e as cópias automáticas (se as guardares lá). O serviço guarda-os nos seus termos, mas não os consegue ler.',
          'A autorização que o serviço dá à app fica guardada neste browser, cifrada com a chave das tuas faturas no Google Drive e no Dropbox, e só é enviada a esse serviço.',
          'No Google Drive há uma exceção: a Google só dá uma autorização duradoura a quem tem o segredo da app, que fica no servidor do Faturómetro. Por isso, ao entrares e ao renovar o acesso (cerca de uma vez por hora com a app aberta), o pedido passa pelo servidor, que junta o segredo e o envia à Google. O servidor não guarda nem regista esse pedido nem a resposta, e nunca vê os teus ficheiros.',
          'Ao desligares, os ficheiros ficam no teu serviço até os apagares lá.',
        ],
      },
      {
        title: 'Sincronização entre dispositivos (só se a ligares)',
        body: [
          'Os dados são cifrados no teu dispositivo antes de saírem, e o servidor não tem a chave para os ler.',
          'O servidor guarda: o teu email e o dia em que sincronizaste pela última vez; um código derivado da palavra-passe para confirmar que és tu (só o seu hash); a chave das tuas faturas cifrada com chaves que ele não tem; e os registos cifrados, cada um com um identificador, o tipo (fatura, contrato…) e a data da última alteração. Se ligares a sincronização dos originais, guarda também os PDFs, cifrados da mesma forma.',
          'O servidor funciona na Cloudflare, com as bases de dados restritas à União Europeia. A Cloudflare processa os pedidos (por exemplo, o endereço IP) para entregar o serviço e protegê-lo de abusos, nos termos da sua política de privacidade; o Faturómetro não guarda registos de acesso.',
          'As sessões expiram ao fim de 30 dias. Os dados ficam no servidor até desligares a sincronização com a opção de apagar ou até apagares tudo (Definições).',
          'Se mudares do servidor para a tua cloud e escolheres apagar os dados do servidor, os registos e os originais saem logo; o email e o código da palavra-passe ficam mais 30 dias, para os teus outros dispositivos saberem da mudança, e depois são apagados.',
          'Para o serviço continuar gratuito há limites: os PDFs originais com mais de 12 meses saem do servidor e ficam só nos teus dispositivos; uma conta que não sincronize há 12 meses é apagada do servidor (os dados nos teus dispositivos ficam); e, quando o servidor está perto da lotação, não é possível ligar a sincronização em contas novas.',
        ],
      },
      {
        title: 'Partilhar com a família (só se a ligares)',
        body: [
          'Podes deixar alguém da tua casa ver os teus dados, só para consulta. Escolhes o que partilhas (faturas e contratos, gastos, receitas, bens da casa); com as faturas e os bens vão também os PDFs originais e as fotografias que tiveres neste dispositivo. As definições, as chaves da IA, os avisos e as correções nunca são partilhados.',
          'Os dados partilhados são cifrados no teu dispositivo com uma chave da partilha antes de saírem, e passam pelo servidor da sincronização, que não tem essa chave. O servidor guarda: cada registo cifrado, com um identificador, o tipo e a data da última alteração; os ficheiros cifrados, com um identificador ao acaso; e, de cada pessoa, a chave pública do dispositivo dela, a chave da partilha embrulhada para ela (que o servidor não consegue abrir), o nome que lhe deste (cifrado com a tua chave), a data em que entrou e a da última visita. Dos convites guarda só um resumo do código e a validade (7 dias). Conta para o espaço da tua conta.',
          'Quem convidas não precisa de conta nem de email: os dados ficam num perfil à parte no dispositivo dessa pessoa, cifrados com uma palavra-passe dela. Antes de aprovares, comparas um código de 12 algarismos que aparece nos dois ecrãs, para teres a certeza de que é quem convidaste.',
          'Quando retiras o acesso a alguém, a partilha passa a ter uma chave nova, que essa pessoa não recebe; o que ela já tinha descarregado fica no dispositivo dela até ela apagar o perfil, que se apaga sozinho na primeira vez que a app abre depois de passarem 30 dias. O servidor esquece essa pessoa 30 dias depois. Deixar de partilhar apaga a partilha do servidor, e apagar a conta também.',
        ],
      },
      {
        title: 'Contribuir com um layout (só se o fizeres)',
        body: [
          'Quando a app não conhece o layout de uma fatura, podes enviar a sua estrutura ao responsável do projeto para a app passar a lê-la. Antes de enviar vês exatamente o que sai: as posições do texto, as palavras típicas de faturas e números trocados ao acaso. As outras palavras vão tapadas (fica só o número de letras e a posição), e os dados pessoais lidos da fatura nunca se podem destapar.',
          'O envio vai cifrado com uma chave que só o responsável tem e passa pelo mesmo servidor da sincronização, que guarda só o conteúdo cifrado, o tamanho e a data. É apagado depois de usado e, no máximo, ao fim de 90 dias.',
        ],
      },
      {
        title: 'Inteligência artificial (só se a usares)',
        body: [
          'Podes pedir à IA que leia uma fatura, a explique ou escreva uma carta. Nas Definições escolhes qual: a IA gratuita do Faturómetro (por defeito), o Gemini ou o Claude com uma chave tua, ou nenhuma. Sem IA, nada sai do dispositivo.',
          'IA gratuita: o pedido vai para o servidor do Faturómetro, que o passa à IA da Cloudflare (Workers AI), onde o servidor já funciona. Não precisa de chave nem de conta. Antes de enviar, a app apaga do texto da fatura o teu nome, morada, NIF, IBAN, telefone, email e números de cliente e de contrato (o CPE fica, porque a leitura precisa dele); fotografias e PDFs digitalizados vão tal como estão, porque de uma imagem não se conseguem apagar. A Cloudflare não usa o pedido para treinar modelos e não o guarda depois de responder; nós também não o guardamos nem o registamos. Para contar o limite de 10 leituras por dia, a app cria um identificador aleatório neste dispositivo; o servidor guarda só uma versão cifrada dele, que muda todos os dias, com o número de leituras do dia, e apaga-a no dia seguinte.',
          'Com uma chave tua da Google (Gemini) ou da Anthropic (Claude): o pedido vai diretamente do teu dispositivo para essa empresa, sem passar por nenhum servidor do Faturómetro, e é regido pelos termos entre ti e ela.',
          'Antes de enviar, a app mostra o que vai ser enviado. Para ler uma fatura, envia o texto da fatura (ou o ficheiro, se não tiver texto). Para explicações e cartas, envia só valores, datas, linhas e consumos: nunca o teu nome, morada, NIF, número de cliente ou CPE.',
          'As chaves ficam guardadas cifradas com a tua conta e não são incluídas nas exportações.',
        ],
      },
      {
        title: 'O que a app descarrega',
        body: [
          'A própria app e as ofertas de eletricidade publicadas pela ERSE, a partir do site do Faturómetro. Estes pedidos não levam dados teus.',
        ],
      },
      {
        title: 'Estatísticas de visitas (só na página inicial)',
        body: [
          'Na página inicial e nesta página usamos o Cloudflare Web Analytics para saber quantas visitas há, a que páginas, de que país e de que site vieram. Não usa cookies nem identifica quem visita, e só vemos totais.',
          'Nas páginas de entrar e criar conta e dentro da app (as tuas faturas, contratos e definições) não há estatísticas de nenhum tipo.',
        ],
      },
      {
        title: 'Os teus direitos',
        body: [
          'Podes ver, exportar e apagar todos os teus dados a qualquer momento, sem pedir a ninguém: Definições → Os teus dados. Apagar a conta do servidor também está nas Definições.',
          'Podes ainda apresentar reclamação à Comissão Nacional de Proteção de Dados (CNPD).',
        ],
      },
    ],
    back: 'Voltar ao início',
  },
  backup: {
    title: 'Os teus dados',
    localOnlyWarning:
      'Sem sincronização, as faturas existem só neste dispositivo: se limpares os dados do browser ou perderes o telemóvel, perdem-se. Faz exportações regulares.',
    exportTitle: 'Exportar tudo',
    exportHint:
      'Descarrega um ficheiro ZIP com todas as faturas, contratos e definições (em JSON) e os PDFs originais. Fica em claro, para o poderes ler ou guardar onde quiseres: guarda-o num sítio seguro. A chave da IA não é incluída.',
    export: 'Exportar (ZIP)',
    exported: (records: number, files: number) =>
      `Exportados ${records} registos e ${files} ${files === 1 ? 'original' : 'originais'}.`,
    importTitle: 'Importar uma exportação',
    importHint:
      'Junta os dados de uma exportação a esta conta. Se um registo já existir aqui com uma versão mais recente, fica o daqui.',
    import: 'Escolher ficheiro ZIP',
    imported: (added: number, skipped: number, files: number) =>
      `Importados ${added} registos e ${files} ${files === 1 ? 'original' : 'originais'}` +
      (skipped > 0 ? ` (${skipped} já estavam atualizados).` : '.'),
    deleteTitle: 'Apagar tudo',
    deleteHint:
      'Apaga deste dispositivo a conta, as faturas, os contratos e os originais. Não há forma de desfazer: exporta antes, se quiseres guardar alguma coisa.',
    deleteRemote: 'Apagar também a conta e os dados no servidor de sincronização',
    deleteConfirm: 'Confirmo que quero apagar todos os dados desta conta.',
    delete: 'Apagar tudo',
    failed: 'Não foi possível concluir. Tenta outra vez.',
    errors: {
      not_a_backup: 'Este ficheiro não é uma exportação do Faturómetro.',
      too_large: 'O ficheiro é demasiado grande.',
      wrong_secret:
        'A palavra-passe ou a chave de recuperação não abre esta cópia. Usa a da conta que a fez (a palavra-passe que tinha nesse dia).',
    },
    encrypted: {
      intro: 'Esta cópia está cifrada. Escreve a palavra-passe da conta que a fez para a abrir.',
      password: 'Palavra-passe da conta',
      recoveryKey: 'Chave de recuperação',
      useRecoveryKey: 'Usar antes a chave de recuperação',
      usePassword: 'Usar antes a palavra-passe',
      open: 'Abrir e importar',
      cancel: 'Cancelar',
      opening: 'A abrir…',
    },
    auto: {
      title: 'Cópia automática',
      intro:
        'Grava sozinha uma cópia numa pasta à tua escolha, por exemplo uma pasta do OneDrive, do Google Drive ou do Dropbox no computador, que depois a envia para a cloud. Funciona com a app aberta: se estiver na hora, faz a cópia ao abrires a app.',
      unsupported:
        'A cópia automática para uma pasta precisa do Chrome ou do Edge num computador. Neste browser, liga a sincronização ao OneDrive, ao Google Drive ou ao Dropbox, ou usa “Exportar tudo”.',
      choose: 'Escolher pasta',
      chooseCloud: (s: CloudService) => `Guardar no meu ${s.name}`,
      useCloud: (s: CloudService) => `Usar o ${s.name}`,
      useFolder: 'Usar uma pasta deste computador',
      cloudFolder: (s: CloudService) => `Destino: o teu ${s.name} (${s.folder}/copias).`,
      cloudEncrypted: (s: CloudService) =>
        `No ${s.name}, a cópia vai sempre cifrada: abre com a palavra-passe da tua conta ou com a chave de recuperação.`,
      cloudNeedsReconnect: (s: CloudService) =>
        `A ligação ao ${s.name} terminou. Liga de novo na sincronização, acima; a cópia é feita a seguir.`,
      change: 'Mudar pasta',
      turnOff: 'Desligar a cópia automática',
      folder: (name: string) => `Pasta: ${name}`,
      every: 'Periodicidade',
      everyOptions: { day: 'Diária', week: 'Semanal', month: 'Mensal' },
      keep: 'Guardar as últimas',
      keepOption: (count: number) => `${count} cópias`,
      encrypt: 'Cifrar com a palavra-passe da conta (recomendado)',
      encryptHint:
        'Para abrir a cópia, num computador novo ou noutra conta, basta a palavra-passe da conta ou a chave de recuperação. Se mudares de palavra-passe, as cópias antigas abrem com a palavra-passe antiga ou com a chave de recuperação.',
      plainWarning:
        'Sem cifra, a cópia fica legível por quem tiver acesso à pasta, e à cloud se for uma pasta sincronizada.',
      guestPlain:
        'Sem conta não há palavra-passe para cifrar: a cópia fica em claro. Cria uma conta para a cifrar.',
      lastRun: (when: string) => `Última cópia automática: ${when}.`,
      never: 'Ainda não foi feita nenhuma cópia automática.',
      now: 'Fazer cópia agora',
      working: 'A fazer a cópia…',
      written: (name: string) => `Cópia gravada: ${name}.`,
      needsPermission:
        'O browser pede outra vez autorização para gravar na pasta. Carrega em “Fazer cópia agora”.',
      errors: {
        permission_denied:
          'O browser não deu autorização para gravar na pasta. Tenta outra vez ou escolhe outra pasta.',
        write_failed:
          'Não foi possível gravar a cópia na pasta (falta de espaço?). Tenta outra vez.',
        folder_missing: 'A pasta da cópia automática já não existe. Escolhe outra pasta.',
        cloud_full:
          'O espaço na tua cloud acabou: a cópia não foi gravada. Liberta espaço e tenta outra vez.',
        cloud_unavailable:
          'Não foi possível chegar à tua cloud (sem ligação?). A cópia é feita mais tarde.',
      },
    },
  },
  install: {
    title: 'Aplicação',
    intro:
      'Instala o Faturómetro no telemóvel ou no computador: abre pelo ícone, em ecrã inteiro, e funciona sem internet.',
    button: 'Instalar app',
    installed: 'O Faturómetro está instalado neste dispositivo.',
    version: (commit: string, built: string) => `Versão ${commit} · ${built}`,
    installedPhone:
      'O Faturómetro já está instalado neste telemóvel: abre-o pelo ícone no ecrã principal. Também podes continuar aqui no browser, com “Entrar”.',
    installedComputer:
      'O Faturómetro já está instalado neste computador: abre-o pelo ícone, ou pelo botão “Abrir na app” que o Chrome e o Edge mostram à direita da barra de endereço.',
    steps: {
      ios: [
        'Abre esta página no Safari.',
        'Toca no botão Partilhar (o quadrado com a seta para cima).',
        'Escolhe “Adicionar ao ecrã principal” e confirma.',
      ],
      'safari-mac': [
        'No Safari, abre o menu Ficheiro (ou o botão Partilhar).',
        'Escolhe “Adicionar à Dock” e confirma.',
      ],
      'firefox-android': [
        'Abre o menu do Firefox (⋮).',
        'Escolhe “Instalar” ou “Adicionar ao ecrã principal” e confirma.',
      ],
      'firefox-desktop': [
        'O Firefox para computador não instala apps web.',
        'Para instalar, abre esta página no Chrome ou no Edge. Também podes usar a app aqui no Firefox: funciona igual, só não tem ícone próprio.',
      ],
      samsung: [
        'Abre o menu do Samsung Internet (☰).',
        'Escolhe “Adicionar página a” → “Ecrã principal” e confirma.',
      ],
      chromium: [
        'No Chrome ou Edge: abre o menu do browser (⋮).',
        'Escolhe “Instalar app” ou “Adicionar ao ecrã principal”.',
        'Se o browser só oferecer “Criar atalho”, atualiza o Chrome e os Serviços do Google Play e tenta de novo; o atalho também funciona.',
      ],
    },
    dataNote:
      'Os dados ficam neste dispositivo: desinstalar a app ou limpar os dados do site apaga-os, a não ser que tenhas a sincronização ligada ou uma exportação recente.',
  },
  providerCoverage: {
    title: 'Que faturas a app lê sozinha?',
    intro:
      'Todas as faturas portuguesas têm um código QR com o fornecedor, a data, o IVA e o total: a app lê-o sempre. Para estes fornecedores, lê também o resto (linhas, consumos, períodos, contrato) sem IA.',
    provider: 'Fornecedor',
    type: 'Tipo',
    documents: 'O que lê',
    updated: 'Atualizado a',
    invoices: 'Faturas',
    documentsOf: {
      nos: 'Faturas de telecomunicações',
      meo: 'Faturas de telemóvel',
      digi: 'Faturas de fibra',
      repsol: 'Faturas de eletricidade e gás',
      indaqua: 'Faturas de água e saneamento, com a de resíduos urbanos',
      'aguas-porto': 'Faturas de água e saneamento, com a de resíduos urbanos',
      generali: 'Recibos, cartas de renovação e condições particulares',
      fidelidade: 'Recibos e condições particulares (Multicare)',
      'via-verde': 'Extratos mensais de portagens e estacionamento, num só contrato',
    },
    withoutTitle: 'Ainda sem leitor automático',
    withoutIntro:
      'Destes, a app lê o código QR (total, IVA, data). O resto podes pedir à IA (Definições) ou preencher à mão.',
    andOthers: ' e outros',
    waterNote:
      'a entidade gestora do teu concelho (por agora, só a Indaqua Matosinhos e a Águas do Porto têm leitor)',
    requestTitle: 'Pedir um leitor automático',
    request:
      'Ao carregar uma fatura de um fornecedor sem leitor, usa "Contribuir com este layout": envia só a estrutura da fatura, anonimizada e cifrada, e é o que permite fazer o leitor. Não envies faturas por email: têm o teu nome, morada e NIF.',
  },
  feedback: {
    title: 'Sugestões e problemas',
    intro:
      'Abre o teu programa de email com uma mensagem já endereçada ao Faturómetro. Não envies faturas nem dados pessoais: para um leitor automático, usa "Contribuir com este layout" ao carregar a fatura.',
    footer: 'Sugestões e problemas',
    links: {
      suggestion: 'Enviar uma sugestão',
      problem: 'Reportar um problema',
      parser: 'Pedir um leitor automático',
    },
    subjects: {
      general: 'Sugestão ou problema',
      suggestion: 'Sugestão',
      problem: 'Problema',
      parser: 'Pedido de leitor automático',
    },
    bodyStart: 'Escreve aqui a tua mensagem.',
    technical: '— Informação técnica (podes apagar) —',
    version: (commit: string, built: string) => `Versão: ${commit} (${built})`,
    page: (page: string) => `Página: ${page}`,
  },
  legal: {
    copyright: '© 2026 Paulo Barbosa',
    license: 'Código aberto, licença AGPL-3.0',
    source: 'Código no GitHub',
    privacy: 'Privacidade',
  },
  nav: {
    home: 'Início',
    month: 'Este mês',
    contracts: 'Contratos',
    invoices: 'Faturas',
    compare: 'Comparar',
    settings: 'Definições',
  },
  navToggle: {
    collapse: 'Recolher menu',
    expand: 'Expandir menu',
  },
  placeholder: 'Em construção.',
  loadingPage: 'A carregar…',
  update: {
    available: 'Há uma nova versão da app.',
    hint: 'A página vai recarregar: guarda primeiro o que estiveres a escrever.',
    apply: 'Atualizar',
  },
  signOut: 'Sair',
  password: {
    show: 'Mostrar palavra-passe',
    hide: 'Esconder palavra-passe',
  },
  adminBadge: 'Administrador',
  contribute: {
    offer:
      'A app ainda não conhece bem este layout. Queres ajudar? Envia só a estrutura da fatura, sem os teus dados, para que a próxima seja lida sozinha.',
    open: 'Contribuir com este layout',
    title: 'Contribuir com este layout',
    intro:
      'É isto que vai ser enviado. Os números são todos trocados por outros ao acaso. As palavras a cinzento estão tapadas; toca numa para a destapar ou tapar.',
    warning: 'Não destapes o teu nome, morada nem outros dados teus.',
    locked: 'Dados pessoais lidos da fatura: ficam sempre tapados.',
    consent:
      'Aceito enviar esta estrutura ao responsável do Faturómetro. Vai cifrada e só ele a consegue ler; serve só para a app passar a ler este layout e é apagada depois de usada (no servidor, no máximo ao fim de 90 dias).',
    send: 'Enviar',
    sending: 'A enviar…',
    sent: 'Obrigado! A contribuição foi enviada.',
    cancel: 'Cancelar',
    notPdf: 'Só é possível com faturas em PDF que tenham texto (não com fotografias).',
    errors: {
      too_large: 'Esta fatura é grande demais para enviar.',
      full: 'Não é possível receber contribuições agora. Tenta noutro dia.',
      too_many: 'Enviaste várias contribuições seguidas. Espera um minuto e tenta de novo.',
      offline: 'Sem ligação. Tenta outra vez quando estiveres online.',
      failed: 'Não foi possível enviar. Tenta outra vez.',
    },
  },
  guest: {
    badge: 'Sem conta',
    createAccount: 'Criar conta',
    aiNeedsAccount:
      'Para usar a IA com uma chave tua, cria uma conta: a chave fica protegida pela tua palavra-passe. A IA gratuita funciona sem conta (Definições).',
    syncNeedsAccount: 'Cria uma conta para sincronizar entre dispositivos.',
    signOutLabel: 'Sair para a página de entrada (os dados ficam neste browser)',
    noticeTitle: 'Estás a usar a app sem conta',
    notice: [
      'Os teus dados ficam só neste browser e não estão protegidos por palavra-passe: quem usar este browser consegue vê-los.',
      'Se limpares os dados do site, perdes tudo. Faz uma cópia de segurança (mais abaixo) ou cria uma conta.',
    ],
    home: {
      summary: 'Os dados ficam só neste browser, sem palavra-passe nem sincronização.',
      more: 'O que isto quer dizer',
      limits: [
        'Os teus dados ficam só neste browser: perdem-se se limpares os dados do site ou perderes o dispositivo.',
        'O próprio browser pode apagá-los se faltar espaço ou, sobretudo no iPhone, depois de vários dias sem abrires a app. Faz cópias de segurança.',
        'Sem palavra-passe, quem usar este browser consegue vê-los.',
        'Não há sincronização entre dispositivos nem IA.',
        'Se criares uma conta, manténs tudo o que já tens aqui.',
      ],
      backup: 'Fazer cópia de segurança',
    },
  },
  demo: {
    badge: 'Exemplo',
    banner:
      'Estás a ver dados de exemplo: nada disto é verdadeiro e tudo desaparece quando saíres.',
    startOwn: 'Começar com os meus dados',
    leave: 'Sair do exemplo',
    leaveLabel: 'Sair do exemplo e apagar os dados de exemplo',
    importNotice:
      'Isto é o exemplo: o que importares aqui desaparece quando saíres. Para guardares as tuas faturas, começa com os teus dados.',
    aiOff:
      'No exemplo, a IA está desligada. Com os teus dados podes usar a IA gratuita ou uma chave tua.',
    syncOff: 'No exemplo não há sincronização nem ligação à nuvem.',
    autoBackupOff: 'No exemplo não há cópias automáticas.',
    noticeTitle: 'Estás a ver o exemplo',
    notice: [
      'Os dados deste exemplo são inventados: servem para veres como a app fica com alguns meses de faturas, despesas e alertas.',
      'Podes mexer à vontade. Quando saíres, o exemplo é apagado; da próxima vez começa de novo.',
    ],
  },
  signOutLabel: 'Sair da conta (a app fica bloqueada até voltares a entrar)',
  insurance: {
    section: {
      renewalTitle: (date: string) => `Renovação de ${date}`,
      premium: (current: string, next: string, pct: string) =>
        `O prémio passa de ${current} para ${next} (${pct} %).`,
      factors: 'Segundo a seguradora, o que mudou o prémio:',
      coveragesTitle: 'Coberturas',
      coverage: 'Cobertura',
      capital: 'Capital seguro',
      deductible: 'Franquia',
      network: 'Na rede',
      reimbursement: 'Por reembolso',
      waiting: 'Carência',
      coveragesNote:
        'Das condições particulares da apólice. Usa esta lista para pedir propostas com as mesmas coberturas a outras seguradoras.',
    },
    proposals: {
      title: 'Comparar propostas',
      intro:
        'Escreve aqui as propostas que outras seguradoras te enviarem: comparamos cada cobertura com a tua apólice e o preço com o que pagas. Ficam guardadas neste contrato.',
      summary: 'Copiar o resumo das coberturas',
      summaryHint:
        'Para preencheres os simuladores das seguradoras ou para pedires propostas com as mesmas coberturas.',
      copied: 'Resumo copiado.',
      summaryPremium: (amount: string) => `Prémio anual atual: ${amount}`,
      add: 'Acrescentar proposta',
      insurer: 'Seguradora',
      premium: 'Prémio anual, em euros',
      included: 'Incluída',
      capital: 'Capital (€)',
      deductible: 'Franquia (€)',
      save: 'Guardar proposta',
      cancel: 'Cancelar',
      remove: 'Apagar proposta',
      errors: {
        insurer: 'Escreve o nome da seguradora.',
        amount: 'Escreve um valor em euros, por exemplo 250,00.',
      },
      header: (insurer: string, premium: string) => `${insurer}: ${premium} por ano`,
      cheaper: (amount: string) => `${amount} mais barata do que o que pagas.`,
      dearer: (amount: string) => `${amount} mais cara do que o que pagas.`,
      samePrice: 'O mesmo preço que pagas.',
      worse: (count: number) =>
        count === 0
          ? 'Nas coberturas que dá para comparar, nenhuma fica pior.'
          : count === 1
            ? '1 cobertura fica pior ou falta.'
            : `${count} coberturas ficam piores ou faltam.`,
      current: 'Agora',
      proposed: 'Proposta',
      result: 'Resultado',
      verdicts: {
        missing: 'Não incluída',
        lower_capital: 'Capital mais baixo',
        higher_deductible: 'Franquia mais alta',
        ok: 'Igual ou melhor',
      } as Record<string, string>,
      note: 'Compara também as exclusões e as condições gerais de cada proposta: aqui só entram capitais e franquias.',
      ai: {
        choose: 'Ler o PDF da proposta com IA',
        intro:
          'A IA lê a seguradora, o prémio anual e cada cobertura, e preenche o formulário. Revês os valores antes de guardar. Além da proposta, só vão os nomes das coberturas da tua apólice, para as fazer corresponder.',
        noKey:
          'Com a IA ligada (Definições), a IA pode ler o PDF da proposta e preencher o formulário por ti.',
        sendText: (chars: number) =>
          `o texto da proposta (${chars.toLocaleString('pt-PT')} carateres) e os nomes das coberturas da tua apólice`,
        sendPdf:
          'o PDF da proposta (não tem texto, é uma digitalização) e os nomes das coberturas da tua apólice',
        sendImage: 'a fotografia da proposta e os nomes das coberturas da tua apólice',
        sendScan:
          'as páginas da proposta, como imagens (o PDF não tem texto), e os nomes das coberturas da tua apólice',
        send: 'Ler com IA',
        sending: 'A ler com IA…',
        done: 'A IA preencheu o formulário. Confirma cada valor com a proposta antes de guardar: as coberturas que não encontrou ficam desmarcadas.',
        extra: (names: string) => `Na proposta há também: ${names}.`,
        unreadable:
          'Não foi possível abrir este PDF (pode ter palavra-passe). Preenche à mão ou usa uma fotografia.',
        cannotSend:
          'Este ficheiro não pode ser enviado: usa um PDF, ou uma fotografia em JPEG ou PNG.',
      },
    },
    document: {
      renewalTitle: 'Carta de renovação',
      conditionsTitle: 'Condições particulares',
      proposalTitle: 'Proposta de seguro',
      notInvoice: (issuer: string) =>
        `Documento da ${issuer} sem código QR: não é uma fatura. Os dados ficam no contrato do seguro.`,
      renewal: (date: string, current: string, next: string, pct: string) =>
        `Renova a ${date}: o prémio passa de ${current} para ${next} (${pct} %).`,
      factor: (name: string, pct: string) => `${name}: ${pct} %`,
      capital: (name: string, current: string, next: string) => `${name}: ${current} → ${next}`,
      conditions: (count: number, premium?: string) =>
        `${count === 1 ? '1 cobertura' : `${count} coberturas`}` +
        (premium ? `, prémio anual de ${premium}.` : '.'),
      contract: 'Contrato do seguro',
      choose: 'Escolhe o contrato',
      newContract: 'Novo contrato com este documento',
      newLabel: (issuer: string) => `Seguro ${issuer}`,
      save: 'Guardar no contrato',
      saved: (label: string) => `Guardado no contrato ${label}.`,
    },
  },
  priceNotices: {
    cardTitle: (date: string) => `Preços novos a partir de ${date}`,
    notInvoice: (issuer: string) =>
      `Carta da ${issuer} com alteração de preços: não é uma fatura. Os preços, sem IVA, ficam no contrato para conferir as próximas faturas. A carta não é guardada: fica com o original.`,
    noContract: (issuer: string) =>
      `Não encontrei um contrato da ${issuer} a que estes preços se apliquem. Adiciona primeiro uma fatura e volta a ler a carta.`,
    save: 'Guardar no contrato',
    saved: (labels: string) => `Preços guardados: ${labels}.`,
    sectionTitle: 'Preços anunciados pelo fornecedor',
    since: (date: string) =>
      `Preços sem IVA, em vigor a partir de ${date}, segundo a carta que leste.`,
    checked: (date: string) => `Comparação com a fatura de ${date}:`,
    waiting: 'Comparamos com a próxima fatura que já tenha estes preços.',
    remove: 'Apagar estes preços',
    networkNote:
      'Os preços anunciados incluem as tarifas de acesso às redes, que a ERSE pode alterar entretanto. Se a diferença não vier daí, pede uma explicação ao fornecedor.',
    items: {
      power: 'Potência',
      fixedGas: 'Termo fixo',
      simple: 'Energia',
      off_empty: 'Energia fora de vazio',
      empty: 'Energia em vazio',
    },
    same: (label: string, price: string) => `${label}: ${price}, como anunciado.`,
    different: (
      label: string,
      announced: string,
      billed: string,
      above: boolean,
      amount?: string,
    ) =>
      `${label}: a fatura cobra ${billed}, ${above ? 'acima' : 'abaixo'} dos ${announced} anunciados` +
      (amount ? ` (${above ? 'mais' : 'menos'} ${amount} nesta fatura, sem IVA).` : '.'),
    announced: (date: string) => `A subida de preços foi anunciada na carta com efeitos a ${date}.`,
    aboveAnnounced: (names: string) =>
      `Mas a fatura cobra acima do anunciado (${names}): se não concordares com essa diferença, usa a carta "Contestar um aumento" mais abaixo.`,
    checkOthers:
      'As outras alterações, como o fim de um desconto, confirma-as na carta: a app só guarda os preços.',
    unknown: (label: string, announced: string) =>
      `${label}: anunciado ${announced}; não consegui confirmar o preço nesta fatura.`,
  },
  spending: {
    intro:
      'Para onde vai o dinheiro de cada mês: as faturas, as despesas periódicas sem fatura e os gastos e despesas pontuais, ao longo do mês e do ano e por categoria. Com as receitas, vês também o saldo.',
    add: 'Registar gasto',
    scan: 'Ler talão',
    pickFile: 'Escolher fotografia ou PDF',
    scanHint: 'O talão é lido neste dispositivo e as imagens da câmara não ficam guardadas.',
    chartsHint:
      'Os gráficos só contam valores reais: faturas guardadas, despesas sem fatura, gastos e despesas pontuais. As faturas previstas ficam de fora até chegarem.',
    empty: 'Ainda não há gastos neste mês.',
    byCategory: 'Por categoria',
    byCategoryHint: 'Carrega numa categoria para veres o que tem.',
    progress: {
      title: 'Ao longo do mês',
      summary: (day: number, current: string, previous: string) =>
        `Até ao dia ${day}: ${current}. No mês anterior, até ao mesmo dia: ${previous}.`,
      incomeLeft: (amount: string) =>
        `Até hoje, faltam ${amount} para chegares às receitas do mês.`,
      incomeOver: (amount: string) => `Até hoje já gastaste ${amount} acima das receitas do mês.`,
      closes: (still: string, balance: string) =>
        `Com os ${still} que ainda faltam este mês, fecha com um saldo de ${balance}.`,
      incomeBelow: (amount: string) => `Ficaste ${amount} abaixo das receitas do mês.`,
      incomeAbove: (amount: string) => `Ficaste ${amount} acima das receitas do mês.`,
      incomeLabel: 'Receitas',
      incomeKey: 'Receitas do mês',
      day: 'Dia',
      dayLabel: (day: number) => `Dia ${day}`,
      table: 'Ver os valores em tabela',
    },
    year: {
      title: 'Ao longo do ano',
      viewsLabel: 'Período do gráfico',
      views: { month: 'Mês' },
      months: [
        'janeiro',
        'fevereiro',
        'março',
        'abril',
        'maio',
        'junho',
        'julho',
        'agosto',
        'setembro',
        'outubro',
        'novembro',
        'dezembro',
      ],
      spent: (month: string, total: string) => `Até ${month}: ${total}.`,
      nothing: (year: string) => `Ainda não há gastos em ${year}.`,
      samePeriod: (year: string, total: string) => `No mesmo período de ${year}: ${total}.`,
      inBoth: (year: string, total: string, previousYear: string, previous: string) =>
        `Nos meses com dados nos dois anos: ${total} em ${year} e ${previous} em ${previousYear}.`,
      purchasesNote: (month: string) =>
        `As compras só contam desde que as registas (desde ${month}).`,
      month: 'Mês',
      incomeKey: 'Receitas de cada mês',
      otherYear: {
        previous: (year: string) => `← Ver ${year}`,
      },
      totals: {
        label: (year: string) => `Totais de ${year}`,
        current: (month: string) =>
          `De janeiro até ao fim de ${month}, como no mês: com o que ainda vence e as faturas previstas.`,
        past: (year: string) => `Todo o ano de ${year}, de janeiro a dezembro.`,
        income: 'Receitas',
        total: 'Despesas',
        balance: 'Saldo',
        saved: 'Sobrou',
        savedShare: (pct: string) => `${pct} % das receitas`,
        balanceMonths: (months: number) =>
          `O saldo conta só ${months === 1 ? 'o mês' : `os ${months} meses`} com receitas registadas.`,
        unpaid: (count: number, total: string) =>
          `${count === 1 ? '1 despesa já vencida está' : `${count} despesas já vencidas estão`} por marcar como paga${count === 1 ? '' : 's'} (${total}).`,
        forecast: (amount: string) => `Inclui ${amount} em faturas previstas.`,
      },
    },
    category: 'Categoria',
    categories: {
      food: 'Alimentação',
      home: 'Casa',
      bills: 'Contas da casa',
      transport: 'Transportes',
      health: 'Saúde',
      education: 'Educação',
      leisure: 'Lazer',
      shopping: 'Compras',
      insurance: 'Seguros',
      other: 'Outros',
    },
    help: {
      spendingTitle: 'Onde registar cada gasto?',
      incomeTitle: 'Onde registar cada receita?',
      category: {
        food: 'Supermercado, talho, padaria.',
        home: 'Ter e manter a casa: renda, condomínio, obras, reparações, eletrodomésticos, mobília.',
        bills: 'Luz, gás, água e telecomunicações.',
        transport: 'Combustível, portagens, passes, oficina.',
        health: 'Farmácia, consultas, exames.',
        education: 'Propinas, explicações, material escolar.',
        leisure: 'Restaurantes, cinema, férias, apostas.',
        shopping: 'Compras pessoais: roupa, calçado, eletrónica, prendas.',
        insurance: 'Seguros da casa, do carro, de saúde ou de vida.',
        other: 'O que não couber nas restantes.',
      },
      invoices:
        'As faturas entram sozinhas: luz, gás, água e telecomunicações em Contas da casa, seguros em Seguros; noutra categoria, se a escolheres no contrato. Nas despesas periódicas sem fatura, escolhes a categoria ao acrescentá-las ou alterá-las. Podes acrescentar as tuas categorias nas Definições.',
      income: {
        salary: 'O que recebes do trabalho ou da reforma, todos os meses.',
        rent: 'Rendas pagas pelos teus inquilinos.',
        interest: 'Juros de depósitos, certificados e semelhantes.',
        dividends: 'Dividendos de ações, ETF ou fundos, e as mais-valias da venda de ações ou ETF.',
        bonus: 'Prémios de trabalho e subsídios de férias e de Natal.',
        other: 'O resto, como ganhos em apostas ou a venda de um objeto usado.',
      },
    },
    saved: 'Guardado.',
    cancel: 'Cancelar',
    form: {
      amount: 'Valor, em euros',
      description: 'Descrição (opcional)',
      descriptionPlaceholder: 'Ex.: Supermercado',
      date: 'Data',
      dueDate: 'Vence a',
      toPay: 'Ainda não está paga',
      toPayHint:
        'Fica por pagar em "Este mês" até a marcares, como uma obra que pagas mais tarde. O que pagas todos os meses vai para as despesas periódicas.',
      save: 'Guardar',
      errors: {
        amount: 'Escreve um valor diferente de zero, por exemplo 12,50.',
        date: 'Escolhe a data.',
      },
    },
    receipt: {
      reading: 'A ler o código QR…',
      read: 'Lido do código QR do talão. Confirma e guarda.',
      noQr: 'Não foi possível encontrar o código QR neste documento. Escreve o gasto à mão.',
      invoice: 'Este documento já está guardado nas faturas.',
      known: 'Este talão já está registado.',
      live: {
        title: 'Aponta a câmara ao código QR do talão.',
        slow: 'Ainda sem leitura. Aproxima o talão com boa luz ou tira uma fotografia.',
        unavailable:
          'Não foi possível abrir a câmara aqui, talvez por falta de permissão. Podes tirar uma fotografia ao talão.',
        takePhoto: 'Tirar fotografia',
        close: 'Fechar',
      },
    },
    income: {
      title: 'Receitas',
      intro:
        'O que entra em casa, como o vencimento, rendas de inquilinos, juros ou dividendos e mais-valias da bolsa. Escreves uma vez e aparece nos meses em que entra, no mês da data de entrada.',
      balanceHint:
        'O saldo, em cima, conta todo o mês: as receitas e os gastos que ainda vão acontecer. A linha do gráfico vai só até hoje.',
      empty: 'Ainda não acrescentaste nenhuma receita.',
      emptyMonth: 'Nenhuma receita neste mês.',
      add: 'Acrescentar receita',
      listTitle: 'Receitas deste mês',
      listSummary: (count: number, total: string) =>
        `${count === 1 ? '1 receita' : `${count} receitas`} · ${total}`,
      kind: 'Tipo',
      kinds: {
        salary: 'Vencimento ou pensão',
        rent: 'Rendas recebidas',
        interest: 'Juros',
        dividends: 'Bolsa',
        bonus: 'Prémio ou subsídio',
        other: 'Outra receita',
      },
      name: 'Descrição (opcional)',
      namePlaceholder: 'Ex.: Apartamento de Braga',
      amount: 'Valor líquido, em euros',
      amountHint: 'O que entra mesmo na conta, depois de impostos e descontos.',
      amountHintStock:
        'Depois de impostos e comissões. Numa venda com perda (menos-valia), escreve o valor e escolhe "Perda": desconta nas receitas do mês.',
      sign: { legend: 'Ganho ou perda', gain: 'Ganho', loss: 'Perda' },
      lossLabel: (amount: string) => `perda de ${amount}`,
      every: 'Periodicidade',
      oneOff: 'Pontual',
      oneOffHint: 'Entra uma vez, como um prémio. Se entra todos os anos, escolhe "Anual".',
      month: 'Mês',
      inMonth: (month: string) => `em ${month}`,
      dueDay: 'Dia em que entra',
      dueDayHint: 'Nos meses mais curtos, conta o último dia.',
      day: (day: number) => `dia ${day}`,
      startMonth: 'Primeiro mês',
      startMonthHint:
        'Por exemplo 2026-10. Nas receitas que não são mensais, também define os meses.',
      endMonth: 'Último mês (opcional)',
      endMonthHint: 'Deixa em branco se continua a entrar.',
      fromMonth: 'Novo valor a partir de',
      fromMonthHint: 'Os meses anteriores ficam com o valor antigo.',
      save: 'Guardar receita',
      cancel: 'Cancelar',
      edit: 'Alterar',
      stop: 'Já não recebo',
      stopLabel: (name: string, month: string) => `${name}: deixar de receber a partir de ${month}`,
      remove: 'Apagar',
      since: (month: string) => `desde ${month}`,
      between: (start: string, end: string) => `de ${start} a ${end}`,
      confirmRemove: (name: string) =>
        `Apagar "${name}" de todos os meses? Se só deixaste de a receber, usa "Já não recebo".`,
      confirm: 'Apagar de vez',
      errors: {
        amount: 'Escreve um valor maior que zero, por exemplo 1 200,00.',
        dueDay: 'Escolhe um dia entre 1 e 31.',
        startMonth: 'Escreve o mês como 2026-10.',
        endMonth: 'Escreve o mês como 2026-12, igual ou depois do primeiro mês.',
        fromMonth: 'Escreve o mês como 2027-01, igual ou depois do primeiro mês.',
      },
    },
  },
  overview: {
    remaining: (days: number) =>
      days === 0 ? 'hoje' : days === 1 ? 'falta 1 dia' : `faltam ${days} dias`,
    contracts: {
      label: 'Resumo dos contratos',
      active: 'Contratos ativos',
      activeCount: (count: number) =>
        count === 0 ? 'Nenhum' : count === 1 ? '1 contrato' : `${count} contratos`,
      monthly: (amount: string) => `≈ ${amount} por mês em faturas, média dos últimos 12 meses`,
      noInvoices: 'Ainda sem faturas nos últimos 12 meses.',
      loyalty: 'Próximo fim de fidelização',
      ends: (date: string, left: string) => `Termina a ${date} (${left})`,
      loyaltyEnded: 'Já terminaram todas',
      loyaltyEndedHint: 'Nenhuma fidelização registada está por terminar.',
      loyaltyNone: 'Nenhuma registada',
      loyaltyNoneHint: 'A data vem da fatura ou escreves-a no contrato.',
      warranty: 'Próxima garantia a acabar',
      warrantyNone: 'Nenhuma em curso',
      warrantyNoneHint: 'As garantias dos bens aparecem aqui.',
      seeItems: 'Ver bens e garantias',
      seeContract: 'Ver o contrato',
    },
    invoices: {
      label: 'Resumo das faturas',
      year: (year: string) => `Guardadas em ${year}`,
      count: (count: number) =>
        count === 0 ? 'Nenhuma' : count === 1 ? '1 fatura' : `${count} faturas`,
      yearHint: 'Pela data de emissão.',
      last: 'Última carregada',
      lastNone: 'Ainda nenhuma',
      lastOn: (date: string) => `Carregada a ${date}`,
      missing: 'Faturas em falta',
      missingNone: 'Nenhuma',
      missingNoneHint: 'Chegaram todas as previstas deste mês e do anterior.',
      missingHint: 'Previstas para este mês ou o anterior, ainda não carregadas.',
      show: 'Ver quais',
      hide: 'Esconder',
      missingItem: (name: string, date: string, amount: string) =>
        `${name}: prevista a ${date}, ≈ ${amount}`,
    },
  },
  month: {
    cards: {
      label: 'O mês por tipo',
      income: 'Receitas',
      invoices: 'Periódicas com fatura',
      expenses: 'Periódicas sem fatura',
      oneOff: 'Gastos e pontuais',
      incomeCount: (count: number) =>
        count === 0 ? 'Nenhuma' : count === 1 ? '1 receita' : `${count} receitas`,
      count: (count: number) =>
        count === 0 ? 'Nenhuma' : count === 1 ? '1 despesa' : `${count} despesas`,
      addIncome: '+ Receita',
      addInvoice: '+ Fatura',
      addExpense: '+ Despesa',
      addOneOff: '+ Gasto',
    },
    gauge: {
      label: 'Termómetro do mês',
      spentOf: (spent: string, income: string) => `${spent} de ${income}`,
      spent: (spent: string) => `${spent} em despesas`,
      empty: 'Ainda não há despesas nem receitas neste mês.',
      paid: 'Pago',
      due: 'Por pagar',
      forecast: 'Previsto',
      balance: 'Saldo',
      over: (amount: string) => `${amount} acima das receitas`,
      overKey: 'Acima das receitas',
      today: (day: number) => `hoje, dia ${day}`,
      help: [
        'A barra inteira são as receitas do mês; dentro dela, as despesas: o que já pagaste, o que falta pagar e as faturas previstas (a tracejado), que só contam até chegar a fatura. O que sobra é o saldo.',
        'Se as despesas passarem as receitas, a barra passa a contar as despesas: uma linha vermelha marca onde acabam as receitas e um traço vermelho por baixo da barra mostra a parte a mais. Sem receitas registadas, a barra conta só as despesas.',
        'No mês corrente, a marca "hoje" mostra quanto das receitas terias gasto até hoje se gastasses o mesmo todos os dias. As despesas grandes do início do mês (renda, prestação) passam-na cedo; o que conta é chegar ao fim do mês dentro da barra.',
      ],
    },
    soon: {
      title: 'Próximos pagamentos',
      hint: 'Nos próximos 7 dias e em atraso',
      none: 'Nada a pagar nos próximos 7 dias.',
      overdue: 'Em atraso',
      on: (date: string) => `a ${date}`,
    },
    chartsTitle: 'Gráficos',
    search: {
      label: 'Pesquisar despesas e receitas',
      placeholder: 'Pesquisar por nome, categoria ou valor',
      clear: 'Limpar a pesquisa',
      filters: 'Filtros',
      category: 'Categoria',
      allCategories: 'Todas',
      type: 'Tipo',
      types: { all: 'Despesas e receitas', expense: 'Só despesas', income: 'Só receitas' },
      period: 'Período',
      periods: { all: 'Todo o histórico', last12: 'Últimos 12 meses' },
      loading: 'A procurar…',
      summary: (count: number, expenses: string | null, incomes: string | null) =>
        [
          count === 1 ? '1 resultado' : `${count} resultados`,
          expenses && `despesas: ${expenses}`,
          incomes && `receitas: ${incomes}`,
        ]
          .filter(Boolean)
          .join(' · '),
      none: 'Nada encontrado com estes critérios.',
      openMonth: 'Abrir o mês',
      openMonthOf: (month: string) => `Abrir ${month}`,
      showInMonth: 'Ver no mês',
      groupTotal: (expenses: string | null, incomes: string | null) =>
        [expenses && `Despesas: ${expenses}`, incomes && `Receitas: ${incomes}`]
          .filter(Boolean)
          .join(' · '),
      kinds: {
        invoice: 'Fatura',
        expense: 'Despesa periódica',
        transaction: 'Gasto',
        income: 'Receita',
      },
    },
    order: {
      label: 'Ordenar por',
      date: 'Data',
      amount: 'Valor',
      type: 'Tipo',
      unpaid: 'Por pagar primeiro',
    },
    intro:
      'O que a casa paga em cada mês: as faturas, no mês em que vencem, as que ainda vão chegar, com data e valor previstos, as despesas periódicas sem fatura (renda, condomínio, escola) e os gastos e despesas pontuais. Marca o que já pagaste.',
    income: 'Receitas',
    balance: 'Saldo',
    list: {
      title: 'Despesas deste mês',
      summary: (count: number, total: string) =>
        `${count === 1 ? '1 despesa' : `${count} despesas`} · ${total}`,
    },
    invoices: {
      title: 'Despesas periódicas com fatura',
      summary: (count: number, total: string) =>
        `${count === 1 ? '1 despesa' : `${count} despesas`} · ${total}`,
      emptyMonth: 'Nenhuma neste mês.',
      intro:
        'Luz, gás, água, telecomunicações, seguros e outras despesas que chegam com fatura. Acrescentas as faturas e os contratos na página Faturas. As previstas (≈) são substituídas pela fatura quando a carregares. As compras e as despesas de uma só vez, mesmo com fatura, ficam em Gastos e despesas pontuais.',
      add: 'Acrescentar fatura',
      all: 'Ver todas as faturas',
    },
    oneOff: {
      title: 'Gastos e despesas pontuais',
      summary: (count: number, total: string) =>
        count === 0 ? 'Nenhum neste mês.' : `${count} neste mês · ${total}`,
      intro:
        'Compras já feitas, frequentes (combustível, farmácia, prendas) ou de uma só vez (uma máquina de lavar), e despesas que ainda tens de pagar uma vez, como uma obra. Se a compra tem garantia, guarda a fatura com ela.',
      aiIntro:
        'A app leu o código QR (valor, data e NIF da loja) e, num PDF com texto, o nome da loja. A IA pode ler também o produto.',
      aiOff:
        'Com a IA ligada nas Definições, a app lê também o produto da fatura. Sem ela, escreve-o tu.',
      aiDone: 'A IA leu o produto e a loja. Confirma antes de guardar.',
      aiNothing: 'A IA não encontrou o produto nesta fatura. Escreve-o tu.',
      purchaseTag: 'Gasto',
      oneOffTag: 'Pontual',
      warrantyTag: 'Com garantia',
      spentOn: (date: string) => `A ${date}`,
      confirmRemove: (name: string) => `Apagar "${name}"? Se tem garantia, a garantia fica.`,
    },
    help: 'Como funciona?',
    previous: 'Mês anterior',
    next: 'Mês seguinte',
    total: 'Total',
    paid: 'Pago',
    toPay: 'Por pagar',
    empty: 'Não há nada a pagar neste mês.',
    paidCheck: 'Paga',
    paidLabel: (name: string) => `${name}: paga`,
    paidOn: (date: string) => `paga a ${date}`,
    due: (date: string) => `Vence a ${date}`,
    debit: (date: string) => `Débito direto a ${date}`,
    autoPaid: 'paga por débito direto (automático; desmarca se o débito falhou)',
    issued: (date: string) => `Emitida a ${date}, sem data de pagamento`,
    issuedOn: (date: string) => `Emitida a ${date}`,
    receiptPaid: (date: string) => `paga a ${date} (recibo; desmarca se não foi paga)`,
    statement: (label: string) => `${label} — extrato`,
    statementShow: (count: number) => `Ver as ${count} faturas`,
    statementHide: 'Esconder as faturas',
    kinds: {
      invoice: 'Fatura',
      forecast: 'Fatura prevista',
      expense: 'Periódica sem fatura',
      oneOff: 'Pontual',
    },
    forecastAmount: (amount: string) => `≈ ${amount}`,
    forecastDue: (date: string) => `Vence por volta de ${date}`,
    forecastDebit: (date: string) => `Débito direto por volta de ${date}`,
    forecastIssued: (date: string) => `Chega por volta de ${date}`,
    forecastLate: 'ainda não chegou',
    forecastIncluded: (amount: string) =>
      `Inclui ${amount} em faturas previstas a partir das anteriores. Cada uma é substituída pela fatura quando a carregares.`,
    expenses: {
      title: 'Despesas periódicas sem fatura',
      intro:
        'Despesas certas que não passam pela app, como a renda, o condomínio ou o IMI. Escreves uma vez e aparecem nos meses em que vencem. As de uma só vez (uma obra) e as compras ficam em Gastos e despesas pontuais.',
      category: 'Categoria (para o gráfico Por categoria)',
      empty: 'Ainda não acrescentaste nenhuma.',
      emptyMonth: 'Nenhuma neste mês.',
      groups: {
        thisMonth: 'Neste mês',
        otherMonths: 'Noutros meses',
        inactive: (count: number) =>
          count === 1
            ? '1 terminada ou ainda por começar'
            : `${count} terminadas ou ainda por começar`,
      },
      next: (month: string) => `Próxima em ${month}`,
      noNext: 'Não volta a vencer',
      ended: 'Terminada',
      add: 'Acrescentar despesa',
      listSummary: (count: number, total: string) =>
        `${count === 1 ? '1 despesa' : `${count} despesas`} · ${total}`,
      name: 'Nome',
      namePlaceholder: 'Ex.: Renda',
      amount: 'Valor, em euros',
      every: 'Periodicidade',
      fourMonthly: 'Quadrimestral',
      oneOff: 'Pontual',
      alreadyPaidMonths: 'Já paguei os meses anteriores',
      directDebit: 'Pago por débito direto ou transferência automática',
      directDebitHint:
        'Fica marcada como paga no dia de pagamento. Se o débito falhar, desmarca-a nesse mês.',
      directDebitTag: 'débito direto',
      dueDay: 'Dia de pagamento',
      dueDayHint: 'Nos meses mais curtos, conta o último dia.',
      startMonth: 'Primeiro mês',
      startMonthHint:
        'Por exemplo 2026-10. Nas despesas que não são mensais, também define os meses.',
      endMonth: 'Último mês (opcional)',
      endMonthHint: 'Deixa em branco se continua a ser paga.',
      fromMonth: 'Novo valor a partir de',
      fromMonthHint: 'Os meses anteriores ficam com o valor antigo.',
      save: 'Guardar despesa',
      cancel: 'Cancelar',
      edit: 'Alterar',
      stop: 'Já não pago',
      stopLabel: (name: string, month: string) => `${name}: deixar de pagar a partir de ${month}`,
      remove: 'Apagar',
      summary: (amount: string, every: string, day: number) => `${amount} · ${every} · dia ${day}`,
      terms: (every: string, day: number) => `${every} · dia ${day}`,
      since: (month: string) => `desde ${month}`,
      between: (start: string, end: string) => `de ${start} a ${end}`,
      confirmRemove: (name: string) =>
        `Apagar "${name}" de todos os meses? As marcas "Paga" desta despesa também se perdem. Se só deixaste de a pagar, usa "Já não pago".`,
      confirm: 'Apagar de vez',
      errors: {
        name: 'Escreve um nome.',
        amount: 'Escreve um valor maior que zero, por exemplo 650,00.',
        dueDay: 'Escolhe um dia entre 1 e 31.',
        startMonth: 'Escreve o mês como 2026-10.',
        endMonth: 'Escreve o mês como 2026-12, igual ou depois do primeiro mês.',
        fromMonth: 'Escreve o mês como 2027-01, igual ou depois do primeiro mês.',
      },
    },
  },
  categories: {
    title: 'Categorias',
    status: (count: number) =>
      count === 0 ? 'Só as da app' : count === 1 ? '1 categoria tua' : `${count} categorias tuas`,
    intro:
      'As categorias arrumam as despesas no gráfico Por categoria de "Este mês". Às da app podes juntar as tuas, com uma nota a dizer o que lá cabe: aparece como ajuda quando escolhes a categoria.',
    appTitle: 'As categorias da app e o que cabe em cada uma',
    ownTitle: 'As tuas categorias',
    empty: 'Ainda não acrescentaste nenhuma.',
    add: 'Acrescentar categoria',
    name: 'Nome',
    namePlaceholder: 'Ex.: Animais',
    note: 'Nota (opcional)',
    noteHint: 'O que deve ir para esta categoria.',
    notePlaceholder: 'Ex.: Ração, veterinário, seguro do cão.',
    save: 'Guardar categoria',
    cancel: 'Cancelar',
    edit: 'Alterar',
    remove: 'Apagar',
    confirm: 'Apagar categoria',
    confirmRemove: (name: string, uses: number) =>
      uses === 0
        ? `Apagar a categoria "${name}"? Nenhuma despesa a usa.`
        : `Apagar a categoria "${name}"? ${uses === 1 ? 'A despesa ou o contrato que a usa passa' : `As ${uses} despesas e contratos que a usam passam`} para "Outros" (os contratos voltam à categoria do setor).`,
    errors: {
      name: 'Escreve o nome da categoria.',
      long: (max: number) => `Usa no máximo ${max} carateres.`,
      taken: 'Já existe uma categoria com este nome.',
    },
    contract: {
      label: 'Categoria das faturas (no gráfico Por categoria)',
      fromSector: (name: string) => `A do setor (${name})`,
    },
  },
  warranties: {
    pageTitle: 'Contratos, bens e garantias',
    tabs: { contracts: 'Contratos', warranties: 'Bens e garantias' },
    itemsIntro:
      'Os bens da casa (eletrodomésticos, eletrónica, mobiliário…), com ou sem garantia. Ficam guardados até os retirares, com a fatura: servem de prova numa reclamação de garantia ou num sinistro do seguro da casa.',
    intro:
      'A garantia legal das compras feitas a lojas e empresas: 3 anos a contar da entrega, para bens novos e recondicionados; num bem usado, pode ter ficado combinado um prazo de 18 meses. Guarda a fatura ou o talão, que é a prova da compra. Recebes um aviso no Início 60 dias antes do fim e 30 dias antes de deixares de beneficiar da presunção do defeito.',
    source: 'Decreto-Lei n.º 84/2021, artigo 12.º',
    empty:
      'Ainda não guardaste nenhum bem. Podes acrescentá-lo aqui ou ao registar um gasto em "Este mês".',
    emptyFilter: 'Nenhum bem neste filtro.',
    add: 'Acrescentar bem',
    keep: 'Guardar nos bens da casa, com a garantia',
    filterLabel: 'Mostrar',
    filters: {
      inUse: 'Em uso',
      underWarranty: 'Com garantia',
      outOfWarranty: 'Sem garantia',
      retired: 'Retirados',
    },
    itemProduct: 'Nome do bem',
    category: 'Categoria (opcional)',
    noCategory: 'Sem categoria',
    categories: {
      large_appliance: 'Eletrodomésticos grandes',
      small_appliance: 'Pequenos eletrodomésticos',
      electronics: 'Imagem, som e eletrónica',
      computing: 'Informática e telemóveis',
      furniture: 'Mobiliário',
      other: 'Outro',
    },
    brand: 'Marca (opcional)',
    model: 'Modelo (opcional)',
    serialNumber: 'N.º de série (opcional)',
    serialHint: 'Está na etiqueta do aparelho. Ajuda a loja ou a seguradora a identificá-lo.',
    room: 'Divisão (opcional)',
    roomPlaceholder: 'Ex.: Cozinha',
    purchaseDateOptional: 'Data da compra (opcional)',
    currentValue: 'Quanto vale hoje, em euros (opcional)',
    currentValueHint: 'A tua estimativa, para o inventário do seguro. A app não a calcula.',
    hasWarranty: 'Tem garantia',
    hasWarrantyHint:
      'Desliga se o prazo já passou ou se não sabes as datas: o bem fica guardado na mesma.',
    saveItem: 'Guardar bem',
    retire: 'Retirar',
    retireTitle: (product: string) => `Retirar "${product}"`,
    retireHint:
      'Fica guardado, com a fatura, mas sai dos avisos e da lista dos bens em uso. Podes voltar a pô-lo em uso.',
    retiredDate: 'Data',
    retiredReasonLabel: 'Motivo',
    reasons: { broken: 'Avariou', sold: 'Vendido', given: 'Dado', other: 'Outro' },
    restore: 'Voltar a pôr em uso',
    photos: {
      title: 'Fotografias',
      add: 'Acrescentar fotografias',
      take: 'Tirar fotografia',
      choose: 'Escolher fotografias',
      kindLabel: 'O que mostram',
      kinds: {
        item: 'O aparelho',
        label: 'A etiqueta (marca, modelo, n.º de série)',
        other: 'Outra coisa',
      },
      kindShort: { item: 'Aparelho', label: 'Etiqueta', other: 'Outra' },
      hint: 'Servem de prova numa reclamação ou num sinistro do seguro. Ficam cifradas, como as faturas, e mais pequenas (até 1600 píxeis); a localização GPS da fotografia é apagada.',
      quotaHint: 'Se sincronizas pelo servidor do Faturómetro, contam para o espaço dos originais.',
      preparing: 'A preparar as fotografias…',
      takenExif: (date: string) => `Tirada a ${date}`,
      takenFile: (date: string) => `Data do ficheiro: ${date}`,
      noDate: 'Sem data',
      unreadable: 'Não foi possível ler esta imagem. Experimenta uma fotografia em JPEG ou PNG.',
      failed: 'Não foi possível guardar as fotografias. Tenta outra vez.',
      open: (n: number, total: number) => `Abrir a fotografia ${n} de ${total}`,
      viewerTitle: (product: string) => `Fotografias de "${product}"`,
      position: (n: number, total: number) => `${n} de ${total}`,
      previous: 'Anterior',
      next: 'Seguinte',
      close: 'Fechar',
      remove: 'Apagar esta fotografia',
      confirmRemove: 'Apagar esta fotografia do bem?',
      notHere: 'Noutro dispositivo',
      notHereHint:
        'Esta fotografia está noutro dispositivo. Liga a sincronização dos originais para a teres aqui.',
      pending: (n: number) =>
        n === 1 ? '1 fotografia, guardada com o bem' : `${n} fotografias, guardadas com o bem`,
      dropPending: 'Não guardar',
      crop: {
        open: 'Recortar',
        saving: 'A guardar o recorte…',
        title: 'Recortar a fotografia',
        hint: 'Arrasta os cantos da moldura (ou a moldura inteira) para ficares só com o que interessa, por exemplo a etiqueta.',
        photoAlt: 'A fotografia a recortar',
        frame: 'Parte a guardar. Usa as setas para a mover.',
        corners: {
          nw: 'Canto de cima, à esquerda. Usa as setas para o mover.',
          ne: 'Canto de cima, à direita. Usa as setas para o mover.',
          sw: 'Canto de baixo, à esquerda. Usa as setas para o mover.',
          se: 'Canto de baixo, à direita. Usa as setas para o mover.',
        },
        keepCrop: 'Guardar o recorte',
        keepWhole: 'Guardar inteira',
        reset: 'Repor',
        cannotShow:
          'Não é possível mostrar esta fotografia para a recortar. Podes guardá-la inteira.',
      },
    },
    detailCategory: 'Categoria',
    detailBrand: 'Marca',
    detailModel: 'Modelo',
    detailSerial: 'N.º de série',
    detailRoom: 'Divisão',
    detailSeller: 'Loja',
    detailCurrentValue: 'Vale hoje (a tua estimativa)',
    product: 'O que compraste',
    productPlaceholder: 'Ex.: Máquina de lavar',
    seller: 'Loja (opcional)',
    purchaseDate: 'Data da compra',
    deliveryDate: 'Data da entrega',
    deliveryHint: 'A garantia conta a partir do dia em que recebeste o bem.',
    price: 'Preço, em euros (opcional)',
    term: 'Prazo',
    terms: {
      new: '3 anos (bem novo ou recondicionado)',
      usedAgreed: '18 meses (bem usado, se ficou combinado)',
      other: 'Outro prazo',
    },
    otherMonths: 'Prazo, em meses',
    otherHint: 'Por exemplo, uma garantia comercial mais longa dada pela marca.',
    file: 'Fatura ou talão (PDF ou fotografia, opcional)',
    fileHint: 'Fica guardado cifrado, como os originais das faturas.',
    fileFromReading: (name: string) =>
      `Fatura ou talão: ${name}, o ficheiro que leste. Fica guardado cifrado com a garantia.`,
    otherFile: 'Usar outro ficheiro',
    fileKept: 'O documento já está guardado. Escolhe outro só se o quiseres substituir.',
    notes: 'Notas (opcional)',
    save: 'Guardar garantia',
    saved: 'Bem guardado.',
    cancel: 'Cancelar',
    edit: 'Alterar',
    remove: 'Apagar',
    confirmRemove: (product: string) => `Apagar "${product}" dos bens da casa?`,
    confirm: 'Apagar de vez',
    states: {
      active: 'Dentro da garantia',
      ending: 'A terminar',
      ended: 'Terminada',
      none: 'Sem garantia registada',
      retired: 'Retirado',
    },
    retiredOn: (date: string, reason?: string) =>
      reason ? `Retirado a ${date} (${reason.toLocaleLowerCase('pt')}).` : `Retirado a ${date}.`,
    until: (date: string) => `Até ${date}.`,
    endedOn: (date: string) => `Terminou a ${date}.`,
    daysLeft: (days: number) =>
      days === 0 ? 'Último dia.' : days === 1 ? 'Falta 1 dia.' : `Faltam ${days} dias.`,
    progressLabel: (percent: number) => `Já passou ${percent} % do prazo da garantia.`,
    delivered: (date: string) => `recebido a ${date}`,
    termLabels: {
      new: 'Novo ou recondicionado (3 anos)',
      usedAgreed: 'Usado (18 meses combinados)',
      other: (months: number) => `Outro prazo (${months} meses)`,
    },
    more: 'Datas importantes e detalhes',
    datesTitle: 'Datas importantes',
    past: '(já passou)',
    milestones: {
      rejection:
        'Até esta data, se o defeito aparecer, podes pedir logo a troca do bem ou a devolução do dinheiro, sem teres de aceitar uma reparação.',
      presumption:
        'A partir desta data, se aparecer um defeito, podes ter de provar que ele já existia quando recebeste o bem.',
      end: 'Último dia da garantia legal. Se compraste a uma loja ou empresa, para uso pessoal, a loja responde por qualquer defeito que apareça até esta data.',
      endOther:
        'Último dia do prazo que escreveste (por exemplo, uma garantia da marca). A app não sabe se este prazo é legal.',
    },
    details: 'Detalhes',
    detailTerm: 'Garantia',
    detailPurchase: 'Comprado a',
    detailDelivery: 'Recebido a',
    detailPrice: 'Preço',
    detailNotes: 'Notas',
    sourcesTitle: 'De onde vêm estas datas',
    sources: [
      'Prazo de 3 anos (18 meses num usado, se ficou combinado), a contar da entrega: artigo 12.º, n.os 1 e 3.',
      'O defeito presume-se de origem durante 2 anos (1 ano com o prazo de 18 meses): artigo 13.º, n.os 1, 3 e 4.',
      'Troca ou devolução do dinheiro nos primeiros 30 dias: artigo 16.º.',
    ],
    sourceLink: 'Decreto-Lei n.º 84/2021, no Diário da República',
    repairsNote:
      'As datas são as mais cedo possíveis: enquanto o bem está a ser reparado, a garantia fica parada, e cada reparação acrescenta 6 meses. A app ainda não soma esse tempo.',
    disclaimer: 'Informação geral, não é aconselhamento jurídico.',
    noDocument: 'sem fatura guardada',
    errors: {
      product: 'Escreve o que compraste.',
      itemProduct: 'Escreve o nome do bem.',
      date: 'Escolhe a data.',
      deliveryBefore: 'A entrega não pode ser antes da compra.',
      months: 'Escreve um número inteiro de meses, de 1 a 600.',
      price: 'Escreve um valor, por exemplo 499,00.',
      file: 'Não foi possível ler este ficheiro. Experimenta outro.',
    },
    documents: {
      title: 'Faturas dos bens',
      summary: (count: number) => (count === 1 ? '1 documento' : `${count} documentos`),
      intro:
        'As faturas e os talões guardados com os bens da casa. Para os alterar, vai a Contratos, separador Bens e garantias.',
      link: 'Ver os bens',
    },
  },
  inventory: {
    title: 'Inventário do recheio',
    open: 'Inventário do recheio',
    back: 'Voltar aos bens',
    intro:
      'A lista dos bens da casa, com fotografias e valores, para guardares ou mandares à seguradora num sinistro do seguro da casa ou do recheio. Faz uma nova de vez em quando: uma fotografia antiga também é prova de que o bem existia.',
    groupBy: 'Agrupar por',
    groupByOptions: { room: 'Divisão', category: 'Categoria' },
    includeRetired: 'Incluir os bens retirados',
    roomsLegend: 'Divisões',
    noRoom: 'Sem divisão',
    noCategory: 'Sem categoria',
    print: 'Imprimir ou guardar em PDF',
    printHint: 'Na janela de impressão, escolhe "Guardar como PDF" para ficares com um ficheiro.',
    csv: 'Exportar CSV',
    csvHint: 'Para uma folha de cálculo, sem as fotografias.',
    empty: 'Nenhum bem para mostrar. Escolhe outras divisões ou acrescenta bens.',
    madeOn: (date: string) => `Feito a ${date} com o Faturómetro.`,
    count: (n: number) => (n === 1 ? '1 bem' : `${n} bens`),
    totalPrice: 'Total do preço de compra',
    totalValue: 'Total do valor de hoje (a tua estimativa)',
    missing: (n: number) => (n === 1 ? '1 bem sem valor' : `${n} bens sem valor`),
    noValues: 'Nenhum valor escrito',
    disclaimer:
      'Não é uma avaliação: os valores são os que escreveste. Confirma com a tua seguradora o capital do recheio e o que a apólice cobre.',
    photos: (n: number) => (n === 1 ? '1 fotografia na app' : `${n} fotografias na app`),
    noPhoto: 'Sem fotografia',
    photoElsewhere: 'Fotografia noutro dispositivo',
    fields: {
      category: 'Categoria',
      brandModel: 'Marca e modelo',
      serial: 'N.º de série',
      seller: 'Loja',
      purchase: 'Comprado a',
      price: 'Preço',
      value: 'Vale hoje',
      warranty: 'Garantia',
      photo: 'Fotografia',
      notes: 'Notas',
    },
    csvHeaders: [
      'Divisão',
      'Categoria',
      'Nome',
      'Marca',
      'Modelo',
      'N.º de série',
      'Loja',
      'Data da compra',
      'Preço (€)',
      'Vale hoje (€)',
      'Garantia',
      'Fotografias',
      'Notas',
    ],
    fileName: (date: string) => `inventario-recheio-${date}.csv`,
  },
  socialTariff: {
    title: 'Tarifa social',
    homeLink: 'Tens direito à tarifa social da luz, do gás ou da Internet? Verifica aqui.',
    back: 'Voltar ao início',
    intro:
      'Responde às perguntas para saber se a tua casa pode ter a tarifa social da luz, do gás natural e da Internet. As respostas ficam só neste ecrã: não são guardadas nem enviadas.',
    benefitsLegend: 'Recebes (ou podes receber) alguma destas prestações sociais?',
    benefits: {
      csi: 'Complemento solidário para idosos',
      rsi: 'Rendimento social de inserção',
      unemployment: 'Prestação de desemprego',
      family_allowance_1: 'Abono de família, 1.º escalão',
      family_allowance_other: 'Abono de família, outro escalão',
      invalidity:
        'Pensão social de invalidez (regime especial de proteção na invalidez ou complemento da prestação social para a inclusão)',
      old_age: 'Pensão social de velhice',
    },
    income: 'Rendimento anual do agregado, em euros (opcional)',
    incomeHint: 'Só conta para a luz e a Internet, se ninguém receber as prestações acima.',
    incomeError: 'Escreve um valor em euros, por exemplo 6500.',
    members: 'Pessoas do agregado sem nenhum rendimento (contigo, se for o caso)',
    membersHint: 'Cada uma aumenta o limite de rendimento em 50 %, até 10 pessoas.',
    services: { electricity: 'Luz', gas: 'Gás natural', internet: 'Internet' },
    eligibleBenefit:
      'Pelas tuas respostas, tens direito: recebes uma das prestações que dão acesso.',
    eligibleIncome: (limit: string) =>
      `Pelas tuas respostas, tens direito: o rendimento está dentro do limite para a tua casa (${limit} por ano).`,
    notEligible: (limit: string) =>
      `Pelas tuas respostas, não tens direito. Sem prestações, o limite de rendimento para a tua casa é ${limit} por ano.`,
    notEligibleGas:
      'Pelas tuas respostas, não tens direito: no gás natural só contam as prestações sociais.',
    conditions: {
      electricity:
        'Condições: o contrato tem de estar em teu nome, ser só para consumo doméstico na habitação permanente e ter potência até 6,9 kVA. O desconto médio é de 33,8 % (sem taxas e impostos), com isenção do IEC.',
      gas: 'Condições: o contrato tem de estar em teu nome, ser só para consumo doméstico na habitação permanente, em baixa pressão, com consumo até 500 m³ por ano (1.º e 2.º escalão). O desconto médio é de 31,2 % (sem taxas e impostos), com isenção do ISPGN.',
      internet: (price: string, activation: string) =>
        `Custa ${price} + IVA por mês, com pelo menos 15 GB de tráfego; a ativação ou o equipamento podem custar até ${activation} + IVA. Só uma por agregado.`,
    },
    how: {
      energy:
        'É atribuída automaticamente pela DGEG e o teu comercializador avisa-te. Se achas que tens direito e não recebeste nada, pede um comprovativo à Segurança Social ou às Finanças e entrega-o ao comercializador.',
      internet:
        'Pede-a a um operador de Internet. A ANACOM confirma se tens direito e o operador tem até 10 dias para ativar o serviço.',
    },
    notes: {
      already: 'A tua última fatura já mostra o desconto da tarifa social.',
      power_too_high:
        'O teu contrato de luz tem mais de 6,9 kVA: com esta potência não há tarifa social.',
      gas_tier_too_high:
        'O teu contrato de gás está acima do 2.º escalão: a tarifa social só cobre consumos até 500 m³ por ano.',
    } as Record<string, string>,
    water:
      'Água e resíduos: não há uma tarifa social nacional. Cada município decide se a tem, para quem e como se pede (Decreto-Lei n.º 147/2017): pergunta à entidade que te fatura a água ou à câmara municipal.',
    sources: 'Critérios da ERSE (outubro de 2026) e da ANACOM. Confirma sempre junto de:',
    links: {
      dgeg: 'DGEG, tarifa social de energia',
      energy: 'Folheto da ERSE',
      internet: 'ANACOM, tarifa social de Internet',
      water: 'Decreto-Lei n.º 147/2017 (água)',
    },
    badge: 'Tarifa social?',
    advice: {
      title: 'Podes ter direito à tarifa social',
      why: {
        electricity_missing:
          'O teu contrato de gás tem a tarifa social e este não. As prestações sociais que dão direito no gás também dão direito na luz. Se fores o titular deste contrato, se a casa for a tua habitação permanente e se a potência for até 6,9 kVA, devias ter o desconto também aqui.',
        gas_missing:
          'O teu contrato de luz tem a tarifa social e este não. No gás as regras são mais estreitas: só contam o complemento solidário para idosos, o rendimento social de inserção, a prestação de desemprego, o 1.º escalão do abono de família e a pensão social de invalidez. O rendimento e a pensão social de velhice não contam, e o consumo tem de ser até 500 m³ por ano (1.º e 2.º escalão).',
        internet:
          'Tens tarifa social na energia. A tarifa social de Internet conta as mesmas prestações sociais, ou um rendimento anual até 5 808 €, mas não é automática: tens de a pedir. É um tarifário próprio, de 5 € + IVA por mês com pelo menos 15 GB, e só há uma por agregado; vê se te serve antes de mudar.',
        water:
          'Na água não há uma tarifa social igual em todo o país: cada município decide se a tem, para quem e como se pede (Decreto-Lei n.º 147/2017). Muitos usam critérios parecidos com os da energia, como as mesmas prestações sociais ou um limite de rendimento, mas costuma ser preciso fazer um pedido.',
      } as Record<string, string>,
      steps: {
        energy: [
          'Pede um comprovativo à Segurança Social (da prestação social) ou às Finanças (do rendimento).',
          'Envia-o ao fornecedor com a carta "Pedir a tarifa social", em Cartas, mais abaixo.',
          'Se não resolverem, contacta a DGEG, Tarifa Social: 210 308 536, nos dias úteis, ou o formulário da página da DGEG.',
        ],
        internet: [
          'Confirma as condições na página da ANACOM.',
          'Pede a tarifa social de Internet a um operador, que pode ser o teu. A ANACOM confirma se tens direito e o operador tem até 10 dias para a ativar.',
        ],
        water: [
          'Pergunta à entidade que te fatura a água, ou à câmara municipal, se há tarifa social no teu município e como se pede.',
          'Podem pedir a declaração de IRS do agregado ou o comprovativo da prestação social. Pergunta também se há tarifa para famílias numerosas.',
          'Guarda a data do pedido: em alguns municípios tem de ser renovado todos os anos.',
        ],
      },
      holder:
        'A app não sabe quem é o titular de cada contrato: a tarifa social só se aplica ao titular, na habitação permanente. Se não for o teu caso, dispensa o aviso no Início.',
      more: 'Mais informação:',
    },
  },
  household: {
    periodsLabel: 'Período',
    periods: {
      last12: () => '12 meses',
      thisYear: (year: string) => year,
      lastYear: (year: string) => year,
    },
    /** What the period is compared with; `year` is the year before the one shown. */
    against: {
      last12: () => 'nos 12 meses anteriores',
      thisYear: (year: string) => `no mesmo período de ${year}`,
      lastYear: (year: string) => `em ${year}`,
    },
    previous: (difference: string, pct: string, up: boolean, against: string) =>
      `${up ? '+' : '−'}${difference} (${up ? '+' : '−'}${pct} %) do que ${against}`,
    same: (against: string) => `O mesmo que ${against}`,
    month: 'Mês',
    withExpenses: 'Incluir despesas periódicas sem fatura',
    withOneOff: 'Incluir gastos e despesas pontuais',
    expensesSeries: 'Periódicas sem fatura',
    oneOffSeries: 'Gastos e pontuais',
    /** Table header for Telecomunicações, which is too wide for a phone. */
    telecomShort: 'Telecom.',
    /** The same, with their articles ("os gastos e as despesas pontuais"). */
    extrasNamed: (expenses: boolean, oneOff: boolean) =>
      expenses && oneOff
        ? 'as despesas periódicas sem fatura, os gastos e as despesas pontuais'
        : oneOff
          ? 'os gastos e as despesas pontuais'
          : 'as despesas periódicas sem fatura',
    previousInvoicesOnly: (extras: string) =>
      `Esta comparação conta só as faturas: ${extras} não entram.`,
    expensesNote:
      'As despesas periódicas sem fatura contam no mês em que vencem, com os valores e o último mês que escreveste em "Este mês".',
    oneOffNote:
      'Os gastos e as despesas pontuais contam no mês do seu dia; nos próximos 12 meses, só os que já escreveste em "Este mês".',
    switchSaving: (amount: string) =>
      `Com as mudanças de fornecedor, poupaste cerca de ${amount} até agora (estimativa).`,
    switchCost: (amount: string) =>
      `As mudanças de fornecedor custaram até agora mais ${amount} (estimativa).`,
    forecastNote:
      'Para cada contrato ativo: na luz, gás e água com um ano de faturas, o mesmo que no último ano; nos outros, o custo por dia das últimas faturas. Não conta com aumentos futuros. Cada fatura conta no mês em que foi emitida.',
  },
  home: {
    alerts: {
      urgent: (n: number) => (n === 1 ? '1 urgente' : `${n} urgentes`),
      attention: (n: number) => `${n} de atenção`,
      ok: 'Está tudo em dia',
      okInfo: (n: number) => (n === 1 ? '1 aviso para saberes' : `${n} avisos para saberes`),
      position: (i: number, n: number) => `${i} de ${n}`,
      previous: 'Aviso anterior',
      next: 'Aviso seguinte',
      pause: 'Pausar os avisos',
      openAll: (n: number) => (n === 1 ? 'Ver o aviso' : `Ver os ${n} avisos`),
      stripLabel: (summary: string) => `Avisos: ${summary}. Abrir a lista`,
      stripRegion: 'Avisos',
      panelTitle: (n: number) => `Avisos (${n})`,
      groups: {
        urgent: 'Urgente: até 7 dias',
        attention: 'Atenção',
        info: 'Para saberes',
      },
      dismiss: 'Dispensar aviso',
      dismissInfo: 'Dispensar os informativos',
      close: 'Fechar',
    },
    cards: {
      open: 'Abrir Este mês',
      toPay: 'Por pagar',
      paidOf: (paid: string, total: string) => `Pago ${paid} de ${total}`,
      income: (amount: string) => `Receitas ${amount}`,
      balance: 'Saldo',
      negativeBalance: (amount: string) => `Saldo negativo: ${amount}`,
      next: (name: string, date: string) => `Próximo: ${name}, ${date}`,
      upcoming: 'Próximos pagamentos',
      upcomingNone: 'Nada por pagar até ao fim do mês.',
      seeAll: 'Ver todos',
      year: 'Últimos 12 meses',
      /** The year card's title, by the period chosen on the chart. */
      periodTitle: {
        last12: () => 'Últimos 12 meses',
        thisYear: (year: string) => `${year}, até hoje`,
        lastYear: (year: string) => year,
      },
      total: 'Total',
      forecast: 'Próximos 12 meses',
      includesLine: (expenses: boolean, oneOff: boolean) =>
        expenses && oneOff
          ? 'Faturas, despesas sem fatura e gastos pontuais'
          : expenses
            ? 'Faturas e despesas sem fatura'
            : oneOff
              ? 'Faturas e gastos pontuais'
              : 'Só faturas',
      change: 'mudar',
      changeLabel: 'Mudar o que os totais contam',
      byType: 'Por tipo de despesa',
      chartTitle: (anyIncluded: boolean) =>
        anyIncluded ? 'Despesas de cada mês' : 'Faturas de cada mês',
      chartLabel: (title: string, from: string, to: string) => `${title}, de ${from} a ${to}`,
      thisMonth: (month: string) => `${month}: `,
      legendLabel: (month: string) => `Por tipo de despesa, em ${month}`,
      barLabel: (month: string, amount: string) => `${month}: ${amount}`,
      firstInvoice: 'Carrega a primeira fatura para veres os últimos 12 meses.',
      firstInvoiceAction: 'Carregar fatura',
    },
  },
  alerts: {
    title: 'Avisos',
    empty: 'Sem avisos. Quando algo mudar nos teus contratos, aparece aqui.',
    dismiss: 'Dispensar',
    backup: {
      never:
        'Ainda não fizeste nenhuma cópia de segurança. Sem ela, se os dados deste browser se perderem, não os consegues repor.',
      overdue: (date: string) =>
        `A tua última cópia de segurança é de ${date}. Faz uma nova para guardares o que mudou desde então.`,
      recent: (date: string) => `Última cópia de segurança: ${date}.`,
      banner: 'Os teus dados estão só neste browser e não têm uma cópia de segurança recente.',
      bannerAction: 'Fazer cópia',
      autoWaiting:
        'A cópia automática está por fazer: o browser pede outra vez autorização para gravar na pasta.',
      autoFailed: (reason: string) => `A cópia automática falhou. ${reason}`,
    },
    admin: {
      contributions: (count: number) =>
        `${count === 1 ? 'Há 1 contribuição de layout' : `Há ${count} contribuições de layout`} por recolher no servidor. No PC, abre o projeto no Claude Code e escreve /novo-leitor: recolhe-as, cria o leitor com testes e pergunta antes de publicar. O aviso desaparece na sincronização seguinte.`,
      comEscolhaStale: (date: string) =>
        `Administrador: as ligações ao COM.escolha não são verificadas desde ${date}. Vê em Definições como correr a verificação agora.`,
    },
    messages: {
      loyaltyEnding: (label: string, date: string, days: number) =>
        `${label}: a fidelização termina a ${date} (daqui a ${days} ${days === 1 ? 'dia' : 'dias'}). Bom momento para comparar ou renegociar.`,
      baseFeeIncrease: (label: string, before: string, after: string) =>
        `${label}: a mensalidade subiu de ${before} para ${after}.`,
      totalIncrease: (label: string, before: string, after: string, pct: string) =>
        `${label}: a última fatura (${after}) está ${pct}% acima da média das três anteriores (${before}).`,
      unitPriceIncrease: (label: string, pct: string) =>
        `${label}: o preço da energia subiu ${pct}% em relação à fatura anterior.`,
      eredesMismatch: (label: string, date: string, billed: string, eredes: string) =>
        `${label}: a fatura de ${date} cobrou ${billed} kWh com leitura estimada, mas a E-Redes registou ${eredes} kWh no mesmo período. Podes reclamar.`,
      periods2027: (label: string, weekly: boolean, kwh?: string) =>
        (weekly
          ? `${label}: no 2.º semestre de 2027 a E-Redes muda os horários do teu contador: nos dias úteis o vazio passa a ser das 00:30 às 07:30 e ao sábado deixa de haver vazio a partir das 17:00.`
          : `${label}: no 2.º semestre de 2027 a E-Redes muda os horários do teu contador e o vazio passa a ser das 22:30 às 08:30. Se programas máquinas para as 22:00, muda-as para depois das 22:30.`) +
        (kwh ? ` Com o teu consumo, cerca de ${kwh} kWh por ano deixariam de ser vazio.` : ''),
      estimatedReadings: (label: string, count: number) =>
        `${label}: ${count} faturas seguidas com leituras estimadas. Comunica uma leitura real para evitar acertos.`,
      oldCharges: (
        label: string,
        date: string,
        start: string,
        oldUntil: string,
        debitDate?: string,
      ) =>
        `${label}: a fatura de ${date} cobra consumos de ${start} a ${oldUntil}, com mais de 6 meses. Segundo o regulador, podes invocar a prescrição antes de pagar; se pagares, perdes esse direito. Usa a carta "Invocar a prescrição" na página do contrato.` +
        (debitDate
          ? ` Esta fatura é paga por débito direto a ${debitDate}: envia a carta antes dessa data. Um débito direto já feito pode ser devolvido pelo banco até 8 semanas depois (Banco de Portugal).`
          : ' Se já pagaste, podes dispensar este aviso.'),
      socialTariffSuggestion: {
        electricity_missing: (label: string) =>
          `${label}: o gás tem tarifa social e a luz não. Quem tem direito no gás tem também na luz, se for o titular dos dois contratos. Vê como pedir na página do contrato.`,
        gas_missing: (label: string) =>
          `${label}: a luz tem tarifa social e o gás não. No gás só contam algumas prestações sociais (não conta o rendimento): vê na página do contrato se tens direito e como pedir.`,
        internet: (label: string) =>
          `${label}: tens tarifa social na energia, por isso podes ter direito à tarifa social de Internet. Não é automática: vê na página do contrato as condições e como pedir.`,
        water: (label: string) =>
          `${label}: a tarifa social da água depende do município e muitas vezes tem de ser pedida. Vê na página do contrato como saber se o teu tem.`,
      } as Record<string, ((label: string) => string) | undefined>,
      warrantyEnding: (product: string, date: string, daysLeft: number) =>
        `A garantia de ${product} termina ${daysLeft === 0 ? 'hoje' : daysLeft === 1 ? 'amanhã' : `a ${date}, daqui a ${daysLeft} dias`}. Se tem algum defeito, comunica-o à loja antes dessa data.`,
      warrantyProof: (product: string, date: string, daysLeft: number) =>
        `${product}: ${daysLeft === 0 ? 'hoje' : daysLeft === 1 ? 'amanhã' : `a ${date}`} acaba o prazo em que um defeito se presume de origem. Se tem algum problema, comunica-o à loja antes, enquanto não tens de provar que já existia.`,
      paymentDue: (label: string, total: string, date: string, daysLeft: number) =>
        `${label}: a fatura de ${total} vence ${daysLeft === 0 ? 'hoje' : daysLeft === 1 ? 'amanhã' : `a ${date}`} e ainda não está marcada como paga. Se já pagaste, marca-a em "Este mês".`,
      socialTariffLost: (label: string, date: string, previousDate: string, discount: string) =>
        `${label}: a fatura de ${date} já não tem o desconto da tarifa social (na de ${previousDate} foi de ${discount}). Confirma com o fornecedor se a tarifa social se mantém.`,
      directDebitSoon: (label: string, total: string, date: string, daysLeft: number) =>
        `${label}: a fatura de ${total} vai ser debitada na tua conta ${daysLeft === 0 ? 'hoje' : daysLeft === 1 ? 'amanhã' : `a ${date}`} (débito direto). Confirma que tens saldo.`,
      meterReading: (label: string, start: string, end: string) =>
        `${label}: comunica a leitura do contador entre ${start} e ${end}, como pede a última fatura. Assim a próxima é feita com o consumo real.`,
      missingInvoice: (label: string, date: string, days: number) =>
        `${label}: a última fatura é de ${date}, há ${days} dias. Confirma se chegou alguma nova.`,
      missingUsual: (label: string, expected: string, due?: string) =>
        `${label}: a fatura costuma chegar por volta de ${expected}${due ? ` e o pagamento costuma ser até ${due}` : ''}. Ainda não está na app: vê se chegou por email ou na área de cliente e acrescenta-a.`,
      cheaperOffer: (label: string, saving: string, offer?: string) =>
        `${label}: ${offer ? `a oferta «${offer}»` : 'há uma oferta que'} pode poupar cerca de ${saving} por ano (estimativa, só eletricidade). Vê-a em Comparar, no separador Luz.`,
      premiumIncrease: (label: string, before: string, after: string, pct: string) =>
        `${label}: o prémio subiu de ${before} para ${after} (+${pct}%).`,
      premiumNotice: (label: string, date: string, before: string, after: string, pct: string) =>
        `${label}: a ${date} o prémio passa de ${before} para ${after} (+${pct}%). Ainda podes pedir propostas a outras seguradoras antes de renovar.`,
      renewal: (label: string, date: string, days: number) =>
        `${label}: o seguro renova a ${date} (daqui a ${days} ${days === 1 ? 'dia' : 'dias'}). Bom momento para pedir propostas com as mesmas coberturas.`,
      invoiceAudit: (label: string, date: string, parts: string[]) =>
        `${label}: na fatura de ${date}, ${parts.join(', ')}. Vê o detalhe na página do contrato.`,
      auditParts: {
        discount_ended: 'deixou de aparecer um desconto',
        discount_reduced: 'um desconto ficou mais pequeno',
        new_charge: 'há uma cobrança nova',
        above_contracted: 'pagas mais do que a mensalidade contratada',
        extra_usage: 'há consumos fora do pacote',
      } as Record<string, string>,
    },
  },
  compare: {
    title: 'Comparar',
    intro:
      'Estimativa do custo anual com os preços de cada oferta publicada pela ERSE, para o teu consumo real. Inclui IVA e as taxas da tua fatura.',
    tabs: { electricity: 'Luz', gas: 'Gás', both: 'Luz + gás' },
    gas: {
      noContract:
        'Para comparar o gás, adiciona uma fatura de gás lida automaticamente (por agora, da Repsol), com período e consumo em kWh.',
      noKwh:
        'As tuas faturas de gás não trazem o consumo em kWh: sem o fator de conversão da fatura, não é possível estimar.',
      escalao: 'Escalão de consumo',
      escalaoHint: 'Vem na tua fatura de gás (ex.: "Escalão 1").',
      escalaoChoose: 'Escolhe o escalão',
      distributor: 'Distribuidor de gás da tua zona',
      distributorHint:
        'Aparece no contrato ou na área de cliente. Serve só para mostrar a tarifa regulada da tua zona.',
      distributorChoose: 'Escolhe o distribuidor',
      distributorUnknown: 'Não sei',
      usage: (value: string) => `Consumo anual estimado: ${value} kWh de gás`,
      seasonal:
        'O gás varia muito entre inverno e verão: com menos de um ano de faturas, a estimativa pode falhar bastante.',
      regulated: (name: string, value: string) => `Tarifa regulada (${name}): ${value}/ano`,
      missingTaxes:
        'A tua última fatura não traz a taxa de ocupação do subsolo nem o imposto especial: não estão incluídos.',
      needsEscalao: 'Escolhe o escalão para ver a estimativa e as ofertas.',
      cannotEstimate:
        'Não foi possível estimar com as tuas faturas de gás: falta o preço da energia em kWh na última fatura lida.',
    },
    both: {
      current: 'Os teus contratos atuais (luz + gás, estimativa anual)',
      separate: 'Melhor combinação de ofertas separadas',
      duals: 'Ofertas conjuntas de luz e gás mais baratas',
      noneDual: 'Nenhuma oferta conjunta é mais barata do que os teus contratos atuais.',
      needsBoth:
        'Para comparar luz e gás juntos, precisas de um contrato de cada com faturas lidas.',
      incomplete:
        'Para comparar luz e gás juntos, completa primeiro os separadores Luz e Gás (por exemplo, o escalão do gás).',
    },
    loading: 'A carregar as ofertas da ERSE…',
    offersUnavailable: 'Não foi possível carregar as ofertas da ERSE. Tenta mais tarde.',
    noContract:
      'Para comparar, adiciona uma fatura de eletricidade lida automaticamente (por agora, da Repsol), com período e leituras.',
    contract: 'Contrato',
    dataDate: (date: string) => `Ofertas da ERSE atualizadas a ${date}.`,
    usage: (kwh: string) => `Consumo anual estimado: ${kwh} kWh`,
    usageExtrapolated: (days: number) =>
      `Calculado a partir de ${days} dias de leituras e extrapolado para um ano: o valor pode mudar com as estações.`,
    current: 'O teu contrato atual (estimativa anual)',
    best: 'Ofertas mais baratas',
    none: 'Nenhuma oferta é mais barata do que o teu contrato atual, para o teu consumo.',
    perYear: '/ano',
    saving: (value: string) => `Poupança estimada: ${value}/ano`,
    moreExpensive: (value: string) => `Mais cara: ${value}/ano`,
    cycles: { '1': 'Simples', '2': 'Bi-horária', '3': 'Tri-horária' } as Record<string, string>,
    meterCycles: { daily: 'ciclo diário', weekly: 'ciclo semanal' },
    usageEredes: (from: string, to: string) =>
      `Consumo real, quarto de hora a quarto de hora, dos consumos da E-Redes de ${from} a ${to}.`,
    eredesStale: (days: number) =>
      `Os teus consumos da E-Redes só cobrem ${days} dos últimos 365 dias: a estimativa usa as faturas. Pede um ficheiro novo à E-Redes e importa-o na página do contrato.`,
    eredesHint:
      'Tens o ficheiro de consumos a 15 minutos da E-Redes? Importa-o na página do contrato para comparar também a bi-horária e a tri-horária com o teu consumo real.',
    eredesHintLink: 'Ir para o contrato',
    periodsMap: {
      label: 'Horários de vazio, cheias e ponta',
      options: { 'pre-2027': 'Atuais', '2027': 'Novos, de 2027' },
      hint: 'Os contadores bi e tri-horários passam aos novos horários entre julho e dezembro de 2027 (Diretiva ERSE n.º 3/2026); a E-Redes avisa-te da data.',
    },
    conditions: {
      loyalty: 'Com fidelização',
      indexed: 'Preços indexados (variam)',
      requiredServices: 'Serviços adicionais obrigatórios',
      restrictions: 'Com restrições',
      directDebitOnly: 'Só débito direto',
      electronicOnly: 'Só fatura eletrónica',
      newClients: 'Descontos extra só para novos clientes (não incluídos)',
    },
    sheet: 'Ficha da oferta',
    sharedSheet: (supplier: string, name: string) =>
      `Esta página tem várias ofertas da ${supplier}: procura «${name}».`,
    showFewer: (count: number) => `Mostrar só ${count} ofertas`,
    showMore: (count: number) =>
      count === 1 ? 'Mostrar mais 1 oferta' : `Mostrar mais ${count} ofertas`,
    summary: {
      prices: 'Preços',
      electricity: 'Luz',
      gas: 'Gás',
      power: 'Potência',
      gasFixed: 'Termo fixo',
      perDay: (label: string, value: string) => `${label} ${value} €/dia`,
      perKwh: (label: string, value: string) => `${label} ${value} €/kWh`,
      periods: {
        simple: 'Energia',
        offEmpty: 'Fora do vazio',
        peak: 'Ponta',
        full: 'Cheias',
        empty: 'Vazio',
      },
      withoutVat:
        'Os preços de cada oferta são sem IVA nem taxas, como no detalhe da fatura, para a tua potência e opção horária (no gás, para o teu escalão).',
      current: 'Preços da tua última fatura, sem IVA nem taxas e antes de descontos.',
      currentGas:
        'No gás, o termo fixo inclui o de acesso às redes, que nas ofertas da ERSE já vem incluído.',
      more: 'Mais detalhes',
      discounts: 'Descontos incluídos na estimativa',
      electricityPrefix: 'Luz: ',
      gasPrefix: 'Gás: ',
      discountPerYear: (value: string) => `${value} € por ano`,
      discountFixed: (pct: string) => `${pct} % no termo fixo`,
      discountEnergy: (pct: string) => `${pct} % na energia`,
      discountPerKwh: (value: string) => `${value} €/kWh na energia`,
      available: 'Disponível',
      until: (date: string) => `até ${date}`,
      loyalty: 'Fidelização',
      restrictions: 'Restrições',
      priceUpdates: 'Atualização de preços',
      source: 'Textos e valores tal como o comercializador os deu à ERSE.',
    },
    glossary: {
      title: 'O que querem dizer as siglas e termos das ofertas?',
      items: [
        [
          'DD',
          'Débito direto: pagamento automático pela conta bancária. Muitas ofertas só têm este preço com débito direto.',
        ],
        ['FE', 'Fatura eletrónica: a fatura chega por email ou na área de cliente, sem papel.'],
        [
          'Dual / Gás + Eletricidade',
          'Oferta conjunta: a luz e o gás são contratados ao mesmo comercializador.',
        ],
        [
          'Simples, bi-horária, tri-horária',
          'Simples: o mesmo preço a qualquer hora. Bi-horária e tri-horária: preços diferentes consoante a hora (vazio, cheias, ponta).',
        ],
        [
          'Preços indexados',
          'O preço da energia acompanha o mercado e muda ao longo do tempo: a estimativa usa o valor publicado hoje.',
        ],
        ['Fidelização', 'Período mínimo de contrato; sair antes pode ter custos.'],
        [
          'Escalão',
          'Nível de consumo anual de gás (1 a 4) definido pelo distribuidor; os preços das ofertas dependem dele.',
        ],
        [
          'Distribuidor',
          'Empresa dona da rede de gás da tua zona (ex.: Lisboagás). É a mesma, seja qual for o comercializador.',
        ],
        [
          'Tarifa regulada',
          'Preço fixado pela ERSE para quem fica no mercado regulado; serve de referência.',
        ],
        ['TOS', 'Taxa de ocupação do subsolo: cobrada pelo município, igual em todas as ofertas.'],
        ['IEC', 'Imposto especial sobre o consumo de gás natural, igual em todas as ofertas.'],
      ] as [string, string][],
      source:
        'Os significados de DD e FE foram confirmados nas condições publicadas pela ERSE para cada oferta.',
    },
    disclaimer:
      'Estimativa, não poupança garantida. Confirma sempre a ficha padronizada da oferta antes de mudar de comercializador.',
    lowPowerNote:
      'Até 3,45 kVA, parte do termo fixo tem IVA a 6 %, mas as ofertas não separam essa parte: as estimativas ficam ligeiramente acima.',
  },
  familyShare: {
    title: 'Partilhar com a família',
    statusOff: 'Desligada',
    statusOn: (members: number) =>
      members === 0
        ? 'Ligada, sem ninguém ainda'
        : members === 1
          ? 'Ligada, com 1 pessoa'
          : `Ligada, com ${members} pessoas`,
    statusRequests: (count: number) =>
      count === 1 ? '1 pedido de acesso à espera' : `${count} pedidos de acesso à espera`,
    intro:
      'Dá a alguém da tua casa acesso só de consulta às tuas faturas, gastos e bens, no telemóvel dele, sem lhe dares a tua palavra-passe. Pode ver tudo o que escolheres, mas não pode alterar nada.',
    howItWorks: [
      'Os dados são cifrados neste dispositivo com uma chave da partilha e passam pelo servidor do Faturómetro, que só guarda conteúdo cifrado e não consegue ler. Funciona seja qual for a tua sincronização (servidor, OneDrive, Dropbox, Google Drive ou nenhuma).',
      'Quem convidares fica com uma cópia dos dados no dispositivo dele. Se lhe retirares o acesso, deixa de receber o que mudar a partir daí, mas o que já tinha descarregado fica com ele.',
      'As chaves de IA, as definições e as tuas correções nunca são partilhadas.',
    ],
    demo: 'A partilha com a família não está disponível no exemplo.',
    guest: 'Para partilhar com a família, cria primeiro uma conta.',
    password: 'A tua palavra-passe',
    passwordHint:
      'A partilha usa uma conta no servidor do Faturómetro com o teu email e esta palavra-passe (criada agora se ainda não existir). Não liga a sincronização: os teus dados continuam onde estão.',
    enable: 'Ativar a partilha',
    enabling: 'A ativar…',
    linkTitle: 'Ligar este dispositivo à partilha',
    linkIntro:
      'A partilha está ativa (foi ligada noutro dispositivo). Para a gerires a partir daqui, confirma a palavra-passe.',
    link: 'Ligar este dispositivo',
    whatTitle: 'O que partilhas',
    groups: {
      bills: 'Faturas, contratos e consumos',
      spending: 'Despesas, pagamentos e gastos',
      incomes: 'Receitas',
      items: 'Bens da casa e garantias',
    },
    groupsHint:
      'Se deixares de partilhar alguma coisa, desaparece também dos dispositivos de quem convidaste, na próxima vez que abrirem a app.',
    lastSent: (when: string) => `Última atualização da partilha: ${when}.`,
    sending: 'A atualizar a partilha…',
    sendNow: 'Atualizar agora',
    inviteTitle: 'Convidar',
    inviteName: 'Nome de quem convidas',
    inviteNameHint: 'Só para ti: aparece na tua lista. Não é enviado em claro.',
    invite: 'Criar convite',
    inviting: 'A criar…',
    inviteReady: (name: string) => (name ? `Convite para ${name}` : 'Convite'),
    inviteHowTo:
      'Envia esta ligação (ou mostra o código QR) a quem convidas. Só serve uma vez e é válida durante 7 dias. Quando a abrir, aparece aqui um pedido com um código para confirmares.',
    copyLink: 'Copiar ligação',
    copied: 'Ligação copiada.',
    qrAlt: 'Código QR do convite',
    expires: (date: string) => `Válido até ${date}.`,
    openInvites: 'Convites por usar',
    cancelInvite: 'Cancelar',
    noName: 'Sem nome',
    requestsTitle: 'Pedidos de acesso',
    requestCode: (name: string) =>
      `Confirma que o código no telemóvel de ${name} é igual a este. Se não for, recusa.`,
    requestCodeNoName:
      'Confirma que o código no telemóvel de quem convidaste é igual a este. Se não for, recusa.',
    approve: 'Aprovar',
    refuse: 'Recusar',
    membersTitle: 'Com acesso',
    noMembers: 'Ainda ninguém tem acesso.',
    lastSeen: (date: string) => `Última visita: ${date}`,
    neverSeen: 'Ainda não abriu',
    revoke: 'Retirar acesso',
    revokeConfirm: (name: string) =>
      `Retirar o acesso a ${name}? Deixa de receber os teus dados a partir de agora: a partilha passa a ter uma chave nova, que só quem fica recebe, e a app volta a enviar tudo com ela. O que ${name} já tinha descarregado fica no dispositivo dessa pessoa.`,
    revokeYes: 'Sim, retirar',
    keep: 'Manter',
    stopTitle: 'Deixar de partilhar',
    stop: 'Deixar de partilhar',
    stopConfirm:
      'Apagar a partilha do servidor? Ninguém volta a receber os teus dados. O que já tinham descarregado fica nos dispositivos deles.',
    stopYes: 'Sim, deixar de partilhar',
    stopped: 'Deixaste de partilhar.',
    banner: (count: number) =>
      count === 1
        ? 'Alguém pediu acesso aos teus dados partilhados.'
        : `${count} pessoas pediram acesso aos teus dados partilhados.`,
    bannerAction: 'Ver pedido',
    errors: {
      wrong_password: 'A palavra-passe não está certa.',
      wrong_credentials:
        'O servidor não aceitou esta palavra-passe. Se a mudaste noutro dispositivo, usa a nova.',
      locked: 'Demasiadas tentativas. Espera alguns minutos.',
      offline: 'Sem ligação à internet. Tenta de novo quando tiveres rede.',
      session_expired: 'A sessão no servidor terminou. Confirma de novo a palavra-passe.',
      needs_link: 'Confirma a palavra-passe para ligar este dispositivo à partilha.',
      key_changed:
        'A chave da partilha mudou noutro dispositivo. Sincroniza este dispositivo e tenta de novo.',
      gone: 'A partilha já não existe no servidor (foi desligada noutro dispositivo).',
      full: 'Chegaste ao limite: até 5 pessoas e 3 convites por usar, e um espaço próprio no servidor.',
      capacity: 'O servidor não está a aceitar contas novas de momento.',
      too_many: 'Demasiados pedidos. Tenta daqui a um minuto.',
      unexpected: 'Não foi possível. Tenta de novo.',
    },
  },
  sharedProfile: {
    joinTitle: 'Ver os dados partilhados contigo',
    joinIntro:
      'Alguém da tua casa convidou-te para veres as faturas, gastos e bens dele no Faturómetro, só para consulta. Os dados ficam num perfil à parte neste dispositivo, protegido por uma palavra-passe tua.',
    joinFacts: [
      'Podes ver tudo o que for partilhado contigo, mas não alterar nada.',
      'Os dados chegam cifrados: o servidor do Faturómetro não os consegue ler.',
      'Não precisas de conta. Esta palavra-passe é só deste perfil, neste dispositivo.',
    ],
    name: 'Nome deste perfil',
    nameHint: 'Por exemplo, “Casa da família Silva”. Escreves este nome para entrar.',
    password: 'Palavra-passe para este perfil',
    join: 'Pedir acesso',
    joining: 'A pedir…',
    noInvite:
      'Esta ligação não tem um convite válido. Pede a quem te convidou que crie um novo em Definições → Partilhar com a família.',
    openApp: 'Abrir o Faturómetro',
    pending: (code: string) =>
      `À espera que quem te convidou aprove. Mostra-lhe este código, que tem de ser igual ao do ecrã dele: ${code}`,
    active: (when: string) => `Só consulta · dados partilhados contigo · atualizados ${when}`,
    neverReceived: 'Só consulta · à espera dos primeiros dados',
    revoked: (end: string) =>
      `Deixaste de ter acesso a estes dados. O que já tinhas recebido continua neste dispositivo até ${end}; nesse dia, este perfil apaga-se sozinho.`,
    deleteProfile: 'Apagar este perfil',
    deleteConfirm: 'Apagar este perfil e todos os dados que recebeste? Não se pode desfazer.',
    deleting: 'A apagar…',
    receiving: 'A atualizar…',
    justNow: 'agora mesmo',
    minutesAgo: (minutes: number) => (minutes === 1 ? 'há 1 minuto' : `há ${minutes} minutos`),
    at: (time: string) => `às ${time}`,
    loginTag: '(só consulta)',
    settingsIntro: [
      'Este perfil mostra os dados que alguém da tua casa partilhou contigo, só para consulta: não podes alterar nada, e os dados chegam sozinhos quando ele os muda.',
      'A palavra-passe abaixo é só deste perfil, neste dispositivo. Se a esqueceres, pede um convite novo a quem partilhou.',
    ],
    errors: {
      name_taken: 'Já há um perfil com este nome neste dispositivo. Escolhe outro.',
      invalid_name: 'Escreve um nome (sem @, até 60 carateres).',
      invalid_invite:
        'Este convite já foi usado ou expirou. Pede a quem te convidou que crie um novo.',
      full: 'Esta partilha já tem o número máximo de pessoas.',
      offline: 'Sem ligação à internet. Tenta de novo quando tiveres rede.',
      unexpected: 'Não foi possível. Tenta de novo.',
    },
  },
  comEscolhaCheck: {
    title: 'Verificação do COM.escolha (administrador)',
    ok: (date: string) => `Última verificação: ${date}`,
    late: (date: string) => `Atrasada: a última passou a ${date}`,
    intro:
      'Uma vez por semana, um script confirma que as ligações da app ao comparador da ANACOM ainda abrem as pesquisas com os filtros certos. A ANACOM só responde a um browser a sério, por isso o script corre no PC do responsável, com o Microsoft Edge, e não na app nem no servidor.',
    whereLabel: 'Onde e quando',
    where:
      'Agendador de Tarefas do Windows, tarefa "Faturometro COM.escolha": às terças às 10:00. Se o PC estiver desligado, corre quando ligar.',
    lastLabel: 'Última verificação que passou',
    runLabel: 'Correr agora',
    run: 'No PC do responsável, cola este comando no PowerShell. A app não o pode correr: um browser não lança programas no computador.',
    copy: 'Copiar o comando',
    copied: 'Copiado.',
    after:
      'Se passar, o script publica a nova data e a app atualiza-se em poucos minutos. Se um filtro deixar de funcionar, abre uma issue no GitHub.',
    logLabel: 'Registo',
  },
  adminStats: {
    title: 'Utilização do servidor (administrador)',
    intro:
      'Totais do servidor de sincronização. As contas, os dados e os originais só contam quem tem a sincronização ligada; quem usa a app sem conta, ou sem sincronização, não é contado. A IA gratuita conta todos os que a usam, com ou sem conta.',
    failed: 'Não foi possível obter os números do servidor.',
    offline: 'Sem ligação à Internet: não foi possível obter os números do servidor.',
    expired: 'A sessão no servidor expirou. Volta a entrar na sincronização para veres os números.',
    accounts: 'Contas',
    ofMax: (count: number, max: number) => `${count} de ${max} possíveis`,
    newAccounts: 'Contas novas',
    period: (days7: number, days30: number) => `${days7} em 7 dias · ${days30} em 30 dias`,
    active: 'Contas ativas',
    activeValue: (today: number, days7: number, days30: number) =>
      `${today} hoje · ${days7} em 7 dias · ${days30} em 30 dias`,
    devices: 'Dispositivos com sessão',
    removed: 'Removidas por inatividade',
    removedValue: (count: number) => `${count} em 30 dias`,
    records: 'Dados',
    files: 'Originais',
    ofTotal: (used: string, total: string, percent: string) => `${used} de ${total} (${percent} %)`,
    spaceNote:
      'Dados: faturas, contratos e definições, cifrados. Originais: PDF e fotografias das faturas, só de quem ligou a sincronização dos originais. Quando um dos dois passa de 80 %, o servidor deixa de aceitar contas novas.',
    contributions: 'Contribuições por recolher',
    freeAi: 'IA gratuita hoje',
    freeAiValue: (neurons: string, cap: string, percent: string, calls: number, devices: number) =>
      `≈ ${neurons} de ${cap} neurons (${percent} %) · ${calls} ${calls === 1 ? 'leitura' : 'leituras'} · ${devices} ${devices === 1 ? 'dispositivo' : 'dispositivos'}`,
    freeAiOff: 'Desligada (o servidor não tem o Workers AI)',
    freeAiNote: (free: string) =>
      `IA gratuita: neurons estimados a partir dos tokens de cada leitura (a Cloudflare conta os seus, que podem diferir um pouco). O dia conta-se em UTC, por isso recomeça à 0h ou à 1h de Lisboa. A Cloudflare dá ${free} neurons gratuitos por dia; a IA gratuita para 1 000 antes, para nenhuma leitura falhar a meio, e volta no dia seguinte.`,
  },
  settings: {
    title: 'Definições',
    preferences: 'Preferências',
    largeFamily:
      'Família numerosa (5 ou mais pessoas): IVA reduzido até 300 kWh por mês na eletricidade',
    keepOriginalFiles: 'Guardar o PDF ou a fotografia original de cada fatura (cifrado)',
    saved: 'Guardado.',
    /** The line next to each closed block of the page. */
    status: {
      syncNeedsAccount: 'Precisa de uma conta',
      syncOff: 'Desligada',
      syncCloud: (name: string) => `Ligada ao ${name}`,
      syncServer: 'Ligada ao servidor do Faturómetro',
      syncEnded: (name: string) => `A ligação ao ${name} terminou`,
      attention: 'Precisa de atenção',
      noBackups: 'Sem cópias',
      lastExport: (date: string) => `Última exportação: ${date}`,
      autoBackupOn: 'Cópia automática ligada',
      autoBackupLast: (date: string) => `Cópia automática · última ${date}`,
      autoBackupFailed: 'A última cópia automática falhou',
    },
    account: {
      title: 'Conta',
      signedInAs: (email: string) => `Email: ${email}`,
      admin: 'Esta conta é de administrador: tem limites próprios no servidor de sincronização.',
      changePassword: 'Mudar a palavra-passe',
      current: 'Palavra-passe atual',
      next: 'Palavra-passe nova',
      confirm: 'Repete a palavra-passe nova',
      syncNote:
        'A sincronização está ligada: a palavra-passe muda também no servidor e os outros dispositivos vão pedir a nova na próxima sincronização.',
      submit: 'Mudar a palavra-passe',
      working: 'A mudar…',
      done: 'Palavra-passe alterada.',
      recoveryNote: 'A chave de recuperação continua a mesma.',
    },
  },
  sync: {
    title: 'Sincronização entre dispositivos',
    offIntro:
      'Desligada: as faturas existem só neste dispositivo. Se ligares, os dados são cifrados aqui antes de saírem e o servidor guarda apenas conteúdo cifrado, que não consegue ler.',
    serverSees:
      'O servidor fica a saber: o teu email, o dia em que sincronizaste pela última vez, quando cada registo foi alterado e de que tipo é (fatura, contrato…). Não vê nomes, valores, datas das faturas, NIF nem moradas.',
    serverUrl: 'Endereço do servidor de sincronização',
    password: 'A tua palavra-passe',
    passwordHint:
      'Confirma a palavra-passe desta conta. É usada para criar a chave de acesso ao servidor e não é enviada.',
    enable: 'Ligar sincronização',
    enabling: 'A ligar…',
    onIntro: (server: string) => `Ligada a ${server}.`,
    lastSync: (when: string) => `Última sincronização: ${when}.`,
    never: 'Ainda não sincronizou.',
    syncing: 'A sincronizar…',
    syncNow: 'Sincronizar agora',
    received: (count: number) =>
      count === 0
        ? 'Sem novidades dos outros dispositivos.'
        : `Recebidos ${count} registos dos outros dispositivos.`,
    conflicts: (count: number) =>
      `${count} registos não foram aplicados (por exemplo, a mesma fatura importada em dois dispositivos).`,
    disableTitle: 'Desligar',
    disableLocal: 'Desligar só neste dispositivo',
    disableDelete: 'Desligar e apagar todos os dados do servidor',
    disableConfirm:
      'Confirmo que quero apagar a conta e todos os dados no servidor. Os dados neste dispositivo ficam.',
    disabled: 'Sincronização desligada.',
    files: {
      label: 'Sincronizar também os PDFs e fotografias originais neste dispositivo',
      hint: 'Cifrados aqui, como o resto. Liga-a em cada dispositivo cujos originais queres enviar. Sem esta opção, os originais dos outros dispositivos descarregam-se só quando os abrires.',
      needsKeep:
        'Para enviar originais, liga também “Guardar o PDF ou a fotografia original” nas preferências.',
      usage: (used: string, quota: string) => `Espaço usado no servidor: ${used} de ${quota}.`,
      full: 'O espaço para originais no servidor está cheio: os novos ficam só neste dispositivo. As faturas continuam a sincronizar.',
      keep: (months: number) =>
        `Os originais com mais de ${months} meses ficam só nos teus dispositivos (saem do servidor).`,
      pruned: (count: number) =>
        count === 1
          ? '1 original antigo saiu do servidor (continua neste dispositivo).'
          : `${count} originais antigos saíram do servidor (continuam neste dispositivo).`,
      sent: (count: number) =>
        count === 1 ? 'Enviado 1 original.' : `Enviados ${count} originais.`,
      received: (count: number) =>
        count === 1 ? 'Recebido 1 original.' : `Recebidos ${count} originais.`,
      remove: {
        button: 'Retirar os originais do servidor',
        confirm:
          'Os originais saem do servidor e ficam só nos dispositivos que os têm; os que só estão no servidor descarregam-se primeiro para este. Os dispositivos com esta opção ligada continuam a enviar os originais novos.',
        confirmButton: 'Retirar',
        cancel: 'Cancelar',
        working: 'A retirar…',
        done: (count: number) =>
          count === 1
            ? '1 original saiu do servidor (continua neste dispositivo).'
            : `${count} originais saíram do servidor (continuam neste dispositivo).`,
      },
    },
    reconnect: {
      password: 'Palavra-passe (a mais recente)',
      hint: 'Se a mudaste noutro dispositivo, usa a nova: passa também a ser a palavra-passe deste.',
      submit: 'Voltar a ligar',
      working: 'A ligar…',
    },
    connect: {
      question: 'Já usas o Faturómetro noutro dispositivo com sincronização?',
      link: 'Entrar com essa conta',
      title: 'Entrar com conta sincronizada',
      intro:
        'Traz para este dispositivo as faturas que já tens sincronizadas. Usa o mesmo email e a mesma palavra-passe.',
      submit: 'Entrar e sincronizar',
      // The server cannot say which (no account enumeration).
      wrongCredentials:
        'Email ou palavra-passe errados, ou esta conta ainda não tem a sincronização ligada. Liga-a primeiro no outro dispositivo (Definições).',
      working: 'A preparar…',
    },
    errors: {
      wrong_password: 'A palavra-passe não está correta.',
      account_exists:
        'Já existe uma conta sincronizada com este email. Para a usar aqui, entra com ela num perfil novo (“Entrar com conta sincronizada”).',
      wrong_credentials: 'Email ou palavra-passe errados.',
      locked: 'Demasiadas tentativas. Espera 15 minutos e tenta de novo.',
      too_many:
        'Foram criadas várias contas a partir desta ligação. Espera um minuto e tenta de novo.',
      email_taken_locally: 'Já existe um perfil com este email neste dispositivo.',
      offline: 'Sem ligação ao servidor. Verifica a internet ou o endereço do servidor.',
      session_expired:
        'A sessão no servidor terminou (por exemplo, porque a palavra-passe foi mudada noutro dispositivo). Volta a introduzir a palavra-passe.',
      different_account: 'Esta conta no servidor não corresponde aos dados deste dispositivo.',
      unexpected: 'Não foi possível sincronizar. Tenta mais tarde.',
      capacity:
        'A sincronização está lotada de momento. Os teus dados continuam neste dispositivo; tenta mais tarde.',
      records_full:
        'Atingiste o espaço para registos no servidor. Os novos dados ficam só neste dispositivo.',
      account_removed:
        'A tua conta de sincronização foi removida por inatividade (12 meses sem sincronizar). Os teus dados estão neste dispositivo; podes voltar a ligar a sincronização.',
      serverUrl: 'Escreve um endereço https:// válido.',
      moved_to_cloud:
        'Esta conta passou a sincronizar por uma cloud (OneDrive, Google Drive ou Dropbox) noutro dispositivo. Liga-a também aqui.',
      not_admin: 'Esta conta não é de administrador.',
      needs_reconnect:
        'A ligação à tua cloud terminou (acontece de vez em quando). As alterações ficam guardadas neste dispositivo até voltares a ligar.',
      quota_full: 'O espaço na tua cloud acabou: as alterações novas ficam só neste dispositivo.',
      throttled:
        'A tua cloud pediu para esperar um pouco. A sincronização continua daqui a minutos.',
      conflict: 'Outro dispositivo alterou o mesmo ficheiro ao mesmo tempo. Tenta outra vez.',
      other_account:
        'Essa pasta na cloud é de outra conta do Faturómetro. Entra com a conta certa.',
      no_account:
        'Esta cloud ainda não tem uma conta do Faturómetro. Liga-a primeiro no outro dispositivo (Definições → Sincronização).',
    },
    cloud: {
      services: {
        onedrive: { name: 'OneDrive', company: 'Microsoft', folder: 'Aplicações/Faturómetro' },
        gdrive: { name: 'Google Drive', company: 'Google', folder: 'O meu disco/Faturometro' },
        dropbox: { name: 'Dropbox', company: 'Dropbox', folder: 'Aplicações/Faturometro' },
      } satisfies Record<string, CloudService>,
      title: 'Na minha cloud (recomendado)',
      intro: (names: string) =>
        `Os dados ficam numa pasta da app no teu ${names}, cifrados aqui antes de saírem. A app só vê essa pasta, e o serviço guarda apenas conteúdo cifrado, que não consegue ler.`,
      sees: 'Na pasta fica o teu email (no ficheiro da conta) e ficheiros cifrados: as alterações, os originais se os ligares e as cópias automáticas se as guardares lá. O Faturómetro não recebe nada.',
      connect: (s: CloudService) => `Ligar ao ${s.name}`,
      redirecting: (s: CloudService) => `A abrir a página da ${s.company}…`,
      confirmIntro: (s: CloudService) =>
        `Já entraste na ${s.company}. Confirma a palavra-passe desta conta do Faturómetro para ligar o ${s.name}.`,
      confirm: (s: CloudService) => `Ligar o ${s.name}`,
      confirming: 'A ligar…',
      cancel: 'Cancelar',
      signInFailed: (s: CloudService) =>
        `Não foi possível entrar na ${s.company}. Tenta outra vez.`,
      signInLost:
        'A entrada na cloud não terminou (abriu noutra janela ou separador). Tenta outra vez a partir daqui.',
      serverTitle: 'Servidor do Faturómetro (espaço limitado)',
      serverIntro:
        'Para quem não usa nenhum destes serviços. O espaço é limitado e as contas sem uso durante 12 meses são apagadas.',
      onIntro: (s: CloudService, account: string | undefined) =>
        account ? `Ligada ao ${s.name} de ${account}.` : `Ligada ao teu ${s.name}.`,
      reconnect: (s: CloudService) => `Ligar de novo ao ${s.name}`,
      offlineAny:
        'Sem ligação à tua cloud. Verifica a internet; a sincronização continua quando voltar.',
      offline: (s: CloudService) =>
        `Sem ligação ao ${s.name}. Verifica a internet; a sincronização continua quando voltar.`,
      files: {
        label: 'Sincronizar também os PDFs e fotografias originais neste dispositivo',
        hint: (s: CloudService) => `Cifrados aqui, como o resto. Ocupam espaço no teu ${s.name}.`,
        full: (s: CloudService) =>
          `O teu ${s.name} está cheio: os originais novos ficam só neste dispositivo.`,
      },
      disable: (s: CloudService) => `Desligar o ${s.name} neste dispositivo`,
      disableHint: (s: CloudService) =>
        `Os ficheiros na pasta do ${s.name} ficam; podes apagá-los no ${s.name}, em ${s.folder}.`,
      disabled: (s: CloudService) => `${s.name} desligado neste dispositivo.`,
      moved: {
        intro: 'Escolhe a cloud que os outros dispositivos usam:',
        action: (s: CloudService) => `Ligar o ${s.name} neste dispositivo`,
      },
      move: {
        title: 'Mudar para a minha cloud',
        intro:
          'Copia tudo o que está no servidor e neste dispositivo para a tua cloud e passa a sincronizar por lá. Os outros dispositivos desta conta são avisados para a ligarem.',
        button: (s: CloudService) => `Mudar para o meu ${s.name}`,
        working: (s: CloudService) => `A copiar tudo para o ${s.name}…`,
        done: (s: CloudService) => `Já sincronizas pelo ${s.name}.`,
        missing: (count: number) =>
          count === 1
            ? '1 original que só estava no servidor não foi possível descarregar.'
            : `${count} originais que só estavam no servidor não foi possível descarregar.`,
        question: 'E os dados que estão no servidor do Faturómetro?',
        delete: 'Apagar os dados do servidor',
        keep: 'Manter no servidor por agora',
        deleteHint:
          'Apagar: os registos e os originais saem já do servidor. O email fica lá mais 30 dias, para avisar os outros dispositivos da mudança, e depois é apagado.',
        keepHint:
          'Manter: os dados ficam no servidor, que deixa de os atualizar. Uma conta sem uso durante 12 meses é apagada.',
        admin:
          'Como administrador, continuas ligado ao servidor só para as contribuições e as estatísticas. A tua conta no servidor nunca é apagada, escolhas o que escolheres.',
        adminDeleteHint:
          'Apagar: os registos e os originais saem já do servidor. Os outros dispositivos desta conta são avisados da mudança.',
        adminKeepHint:
          'Manter: os dados ficam no servidor como estão agora, sem serem atualizados.',
        deleted: 'Os dados saíram do servidor.',
        kept: 'Os dados ficam no servidor.',
        close: 'Fechar',
      },
      admin: {
        summary: 'Administrador do Faturómetro',
        intro:
          'Liga-te ao servidor só para veres as contribuições e as estatísticas. Não são enviados dados.',
        password: 'Palavra-passe da conta no servidor',
        submit: 'Ligar como administrador',
        relink: 'Voltar a ligar',
        expired:
          'A ligação de administrador expirou: dura 30 dias. Escreve a palavra-passe da conta para voltar a ligar. Não são enviados dados.',
        working: 'A ligar…',
        linked: 'Ligação de administrador ativa.',
      },
      enter: {
        button: (s: CloudService) => `Entrar com o ${s.name}`,
        or: 'Ou com o servidor do Faturómetro:',
        intro: (s: CloudService) =>
          `Já entraste na ${s.company}. Escreve a palavra-passe da tua conta do Faturómetro para trazer os dados para este dispositivo.`,
        submit: 'Entrar e sincronizar',
        working: 'A preparar…',
      },
      banner: {
        reconnect: (s: CloudService) =>
          `A ligação ao ${s.name} terminou: a sincronização está em pausa.`,
        moved: 'Esta conta passou a sincronizar por uma cloud.',
        action: 'Resolver',
      },
    },
  },
  ai: {
    settings: {
      title: 'Inteligência artificial (opcional)',
      intro:
        'A IA lê faturas de fornecedores que a app ainda não conhece, explica faturas e escreve cartas. Sem IA, tudo o resto funciona igual.',
      chooseLegend: 'Que IA usar',
      modes: {
        free: 'Gratuita (IA do Faturómetro)',
        gemini: 'Gemini, com a minha chave',
        anthropic: 'Claude, com a minha chave',
        none: 'Sem IA',
      },
      modeHints: {
        free: 'Sem chave nem conta, com um limite de 10 leituras por dia neste dispositivo.',
        gemini: 'A tua chave da Google, paga por ti à Google.',
        anthropic: 'A tua chave da Anthropic, paga por ti à Anthropic.',
        none: 'Só os leitores automáticos e o preenchimento à mão: as faturas nunca saem do dispositivo.',
      },
      privacy: {
        free: 'Só envia algo quando pedes (ou quando ligas o envio automático). O texto da fatura vai sem os teus dados pessoais (nome, morada, NIF, IBAN, n.º de cliente), que a app apaga antes de enviar; fotografias e PDFs digitalizados vão tal como estão. Passa pelo servidor do Faturómetro até à IA da Cloudflare (Workers AI), que responde sem guardar o pedido; nós também não guardamos nem registamos o conteúdo.',
        gemini:
          'Só envia algo quando pedes (ou quando ligas o envio automático), diretamente do teu dispositivo para a Google (generativelanguage.googleapis.com). Antes de enviar mostra o quê e quanto deve custar. Os custos são cobrados pela Google na tua conta.',
        anthropic:
          'Só envia algo quando pedes (ou quando ligas o envio automático), diretamente do teu dispositivo para api.anthropic.com. Antes de enviar mostra o quê e quanto deve custar. Os custos são cobrados pela Anthropic na tua conta.',
        none: 'Nada é enviado para nenhuma IA.',
      },
      geminiBilling:
        'Atenção: na União Europeia, os termos da Google só permitem usar o Gemini numa app como esta com a faturação ativa (paga) num projeto do Google Cloud. A chave gratuita do Google AI Studio não serve. Se não tiveres faturação ativa, usa a IA gratuita.',
      getKey: {
        gemini: 'Criar uma chave em aistudio.google.com',
        anthropic: 'Criar uma chave em console.anthropic.com',
      },
      key: {
        gemini: 'Chave da API da Google (Gemini)',
        anthropic: 'Chave da API da Anthropic',
      },
      newKey: {
        gemini: 'Nova chave da API da Google (Gemini)',
        anthropic: 'Nova chave da API da Anthropic',
      },
      keyHint:
        'Guardada cifrada com a tua palavra-passe. Com a sincronização ligada, vai também (cifrada) para os teus outros dispositivos.',
      keySaved: 'Chave guardada.',
      keyChanged: 'Chave alterada.',
      keyCurrent: 'Chave guardada:',
      change: 'Alterar chave',
      saveNew: 'Guardar nova chave',
      cancel: 'Cancelar',
      model: 'Modelo',
      modelOption: (label: string, input: string, output: string) =>
        `${label} — ${input} / ${output} US$ por milhão de tokens (entrada / saída)`,
      recommended: ' (recomendado)',
      autoSend: 'Enviar automaticamente as faturas que nenhum leitor reconhece (sem perguntar)',
      save: 'Guardar',
      test: 'Testar ligação',
      testing: 'A testar…',
      testOk: (cost: string) => `Ligação a funcionar. Este teste custou cerca de ${cost}.`,
      testOkFree: 'Ligação a funcionar. O teste não gasta leituras.',
      freeLeft: (left: number, limit: number) =>
        left === 0
          ? `Hoje já usaste as ${limit} leituras gratuitas neste dispositivo. Amanhã há mais.`
          : `Hoje restam ${left} de ${limit} leituras gratuitas neste dispositivo.`,
      freePaused:
        'A IA gratuita não está disponível hoje (o limite de todos foi atingido ou o serviço está em pausa). Tenta amanhã, ou usa a tua chave.',
      remove: 'Apagar a chave',
      removed: 'Chave apagada.',
      usage: (requests: number, cost: string) =>
        requests === 0
          ? 'Este mês ainda não usaste a IA neste dispositivo.'
          : `Este mês, neste dispositivo: ${requests} ${requests === 1 ? 'pedido' : 'pedidos'}, cerca de ${cost} nas tuas chaves.`,
      pricesNote: (date: string) => `Preços de tabela, verificados em ${date}.`,
      needsAccount:
        'Para usar uma chave tua, cria uma conta: a chave fica protegida pela tua palavra-passe. A IA gratuita funciona sem conta.',
    },
    destinations: {
      free: 'o servidor do Faturómetro e a IA da Cloudflare',
      gemini: 'a Google (Gemini)',
      anthropic: 'api.anthropic.com',
      none: '',
    },
    free: {
      cost: 'Gratuito: conta como uma das 10 leituras de hoje neste dispositivo.',
      removed: (what: string) => `Antes de enviar, a app apagou do texto: ${what}.`,
      nothingRemoved: 'A app não encontrou dados pessoais no texto.',
      imagesAsIs:
        'As imagens vão tal como estão: a app não consegue apagar dados pessoais de uma fotografia. Se preferires, preenche à mão.',
      kinds: {
        NIF: ['NIF', 'NIF'],
        NISS: ['NISS', 'NISS'],
        IBAN: ['IBAN', 'IBAN'],
        TELEFONE: ['telefone', 'telefones'],
        EMAIL: ['email', 'emails'],
        MATRÍCULA: ['matrícula', 'matrículas'],
        REFERÊNCIA: [
          'referência (n.º de cliente, contrato…)',
          'referências (n.º de cliente, contrato…)',
        ],
        NÚMERO: ['outro número', 'outros números'],
        MORADA: ['morada', 'moradas'],
        'CÓDIGO POSTAL': ['código postal', 'códigos postais'],
        NOME: ['nome', 'nomes'],
      } as Record<string, [string, string]>,
    },
    extract: {
      noKey:
        'Este fornecedor ainda não tem leitor automático: a app leu o código QR (total, IVA, data). O resto preenches à mão, ou, com a IA ligada (Definições), a IA pode lê-lo por ti. Para pedir um leitor, usa "Contribuir com este layout".',
      intro:
        'Este fornecedor ainda não tem leitor automático: a app leu o código QR (total, IVA, data). Podes pedir à IA que leia o resto.',
      noKeyNoQr:
        'Sem código QR nem leitor automático: preenche os dados à mão, ou, com a IA ligada (Definições), a IA pode lê-los por ti.',
      introNoQr: 'Sem código QR nem leitor automático: podes pedir à IA que leia a fatura.',
      willSend: (destination: string) => `Vai ser enviado para ${destination}:`,
      sendText: (chars: number) => `o texto da fatura (${chars.toLocaleString('pt-PT')} carateres)`,
      sendPdf: 'o PDF da fatura (não tem texto, é uma digitalização)',
      sendScan: 'as páginas da fatura, como imagens (o PDF não tem texto, é uma digitalização)',
      sendImage: 'a fotografia da fatura',
      sendImages: (count: number) => `as ${count} fotografias da fatura`,
      showText: 'Ver o texto que vai ser enviado',
      model: (label: string) => `Modelo: ${label}.`,
      cost: (cost: string) => `Custo estimado: cerca de ${cost} (no máximo).`,
      send: 'Ler com IA',
      sending: 'A ler com IA…',
      done: 'A IA leu a fatura. Confirma os dados antes de guardar.',
      cannotSend:
        'Esta fatura não pode ser enviada: é um PDF protegido sem texto, ou uma imagem num formato que a IA não lê (usa JPEG ou PNG).',
    },
    assistant: {
      title: 'Ajuda da IA',
      intro:
        'Envia só valores, datas, linhas e consumos guardados na app. Nunca o teu nome, morada, NIF, n.º de cliente ou CPE.',
      noKey: 'Para usar, liga a IA nas Definições.',
      noInvoices: 'Ainda não há faturas neste contrato.',
      explain: 'Explica-me a última fatura',
      letters: {
        renegotiate: 'Carta: pedir um preço melhor',
        request_quote: 'Carta: pedir proposta a outro fornecedor',
        cancel: 'Carta: denunciar o contrato',
        estimated_reading: 'Carta: reclamar de leituras estimadas',
      },
      confirm: (destination: string, model: string, cost: string) =>
        `Enviar para ${destination} (${model})? Custo estimado: cerca de ${cost}.`,
      confirmFree: (destination: string) =>
        `Enviar para ${destination}? Gratuito: conta como uma das 10 leituras de hoje neste dispositivo.`,
      send: 'Enviar',
      cancel: 'Cancelar',
      working: 'A pensar…',
      showData: 'Ver o que vai ser enviado',
      copy: 'Copiar',
      copied: 'Copiado',
      placeholdersNote:
        'Os campos entre parênteses retos ([NOME], [MORADA], [NIF]…) ficam para preencheres tu. O n.º de cliente e o CPE foram preenchidos aqui, sem os enviar.',
      cost: (cost: string) => `Custou cerca de ${cost}.`,
      free: 'Feito com a IA gratuita.',
    },
    errors: {
      no_key: 'Falta a chave da API (Definições).',
      invalid_key: 'A chave da API não é válida ou foi revogada.',
      no_credit:
        'A conta não tem crédito ou faturação ativa. Carrega-a na consola da Anthropic ou ativa a faturação no Google Cloud.',
      rate_limited: 'Demasiados pedidos seguidos. Espera um minuto e tenta de novo.',
      unavailable: 'O serviço de IA não respondeu. Tenta mais tarde.',
      offline: 'Sem ligação à internet.',
      invalid_output: 'A IA não devolveu dados utilizáveis. Preenche à mão ou tenta outro modelo.',
      refused: 'A IA recusou este pedido.',
      too_large: 'O documento é demasiado grande para enviar.',
      free_limit:
        'Já usaste as 10 leituras gratuitas de hoje neste dispositivo. Amanhã há mais, ou usa a tua chave (Definições).',
      free_quota:
        'Hoje já se esgotaram as leituras gratuitas para todos. Tenta amanhã, ou usa a tua chave (Definições).',
    },
  },
  groups: {
    energy: 'Energia',
    telecom: 'Telecomunicações',
    water: 'Água e resíduos',
    insurance: 'Seguros',
    transport: 'Transportes',
    other: 'Outras despesas',
    invoices: (count: number, total: string) =>
      `${count === 1 ? '1 fatura' : `${count} faturas`} · ${total} nos últimos 12 meses`,
    contracts: (count: number) => (count === 1 ? '1 contrato' : `${count} contratos`),
    openAll: 'Abrir todos',
    closeAll: 'Fechar todos',
    showMore: (count: number, left: number) =>
      count === left
        ? left === 1
          ? 'Mostrar a que falta'
          : `Mostrar as ${left} que faltam`
        : `Mostrar mais ${count} (faltam ${left})`,
  },
  frequency: {
    monthly: 'Mensal',
    bimonthly: 'Bimestral',
    quarterly: 'Trimestral',
    semiannual: 'Semestral',
    annual: 'Anual',
  },
  sectors: {
    electricity: 'Eletricidade',
    gas: 'Gás',
    water: 'Água',
    telecom: 'Telecomunicações',
    insurance: 'Seguros',
    transport: 'Transportes',
    other: 'Outras despesas',
  },
  invoices: {
    reparse: {
      button: (name: string) => `Ler de novo com o leitor da ${name}`,
      working: 'A ler…',
      done: (name: string) =>
        `Lida de novo com o leitor da ${name}: linhas, período e contrato atualizados.`,
      failed: {
        no_original: 'O original já não está neste dispositivo.',
        unreadable: 'Não foi possível abrir o original.',
        not_found: 'O leitor não reconheceu esta fatura.',
      },
    },
    empty: 'Ainda não tens faturas. Adiciona a primeira acima.',
    listTitle: 'Faturas guardadas',
    socialDiscount: (discount: string) => `Tarifa social −${discount}`,
    original: {
      open: 'Abrir original',
      openRemote: 'Abrir original (descarregar)',
      opening: 'A abrir…',
      unavailable: 'O original já não está no servidor.',
      failed: 'Não foi possível abrir o original. Verifica a ligação e tenta de novo.',
      gone: 'Este original já só está guardado nos dispositivos que o tinham.',
    },
    review: {
      title: 'Confirma e guarda',
      fromQr: 'Os campos marcados vêm do código QR e não podem ser alterados.',
      manualTitle: 'Introduzir à mão',
      manualIntro: 'Preenche os dados que estão na fatura.',
      manual: 'Introduzir à mão',
      save: 'Guardar fatura',
      saved: 'Fatura guardada.',
      skip: 'Não guardar',
      saving: 'A guardar…',
      checkPassed: 'Os valores lidos da fatura batem com o código QR.',
      checkFailed: 'Alguns valores lidos não batem com o código QR: confirma-os antes de guardar.',
      checkNone: 'Sem código QR para confirmar os valores lidos: confirma-os antes de guardar.',
      readCounts: (lines: number, readings: number) =>
        'Lido da fatura: ' +
        [
          lines === 1 ? '1 linha' : `${lines} linhas`,
          readings > 0 ? (readings === 1 ? '1 leitura' : `${readings} leituras`) : '',
        ]
          .filter(Boolean)
          .join(' e ') +
        '.',
    },
    fields: {
      issuerNif: 'NIF do fornecedor',
      providerName: 'Nome do fornecedor',
      providerNameHint: 'Como aparece na fatura (por exemplo, “NOS”).',
      sector: 'Tipo de despesa',
      contract: 'Contrato',
      newContract: 'Novo contrato',
      contractLabel: 'Nome do contrato',
      contractLabelHint: 'Para o reconheceres, por exemplo “Luz de casa” ou “Internet”.',
      customerNumber: 'N.º de cliente (opcional)',
      docId: 'N.º do documento',
      issueDate: 'Data da fatura',
      periodStart: 'Início do período (opcional)',
      periodEnd: 'Fim do período (opcional)',
      dueDate: 'Data-limite de pagamento (opcional)',
      total: 'Total (€)',
      vat: 'IVA (€)',
    },
    errors: {
      required: 'Preenche este campo.',
      nif: 'Escreve um NIF com 9 dígitos válido.',
      date: 'Escolhe uma data válida.',
      periodOrder: 'O fim do período tem de ser depois do início.',
      amount: 'Escreve um valor como 42,79.',
      duplicate: 'Já tens esta fatura guardada.',
      unexpected: 'Não foi possível guardar. Tenta outra vez.',
    },
  },
  contracts: {
    empty:
      'Ainda não tens contratos. São criados quando guardas a primeira fatura de cada fornecedor.',
    invoiceCount: (count: number) => (count === 1 ? '1 fatura' : `${count} faturas`),
    lastInvoice: 'Última fatura',
    socialBadge: 'Tarifa social',
    socialLostBadge: 'Tarifa social em falta',
    back: 'Contratos',
    notFound: 'Este contrato não existe.',
    facts: {
      provider: 'Fornecedor',
      sector: 'Tipo de despesa',
      customerNumber: 'N.º de cliente',
      supplyPoint: 'CPE / CUI',
      tariff: 'Tarifa',
      billing: 'Faturação',
      power: 'Potência contratada',
      cycle: 'Ciclo horário',
      loyaltyEnd: 'Fim da fidelização',
      socialTariff: 'Tarifa social',
      socialActive: (discount: string) => `Sim (desconto de ${discount} na última fatura)`,
      socialLost: 'Não aparece na última fatura',
      product: 'Produto',
      policy: 'N.º da apólice',
      insuredPersons: 'Pessoas seguras',
      insuredObject: 'Objeto seguro',
      capital: (name: string) => `Capital: ${name}`,
      renewal: 'Renova a',
      annualPremium: 'Prémio anual',
      bonusMalus: 'Bónus/malus',
    },
    cycles: { simple: 'Simples', bi: 'Bi-horário', tri: 'Tri-horário' },
    directDebit: {
      label: 'Pago por débito direto',
      hint: 'As faturas deste contrato não dizem a data do débito: a app conta-as como pagas na data-limite de pagamento.',
    },
    loyalty: {
      title: 'Fim da fidelização',
      hint: 'Normalmente não vem na fatura: vê no contrato ou na área de cliente. Avisamos 60, 30 e 7 dias antes.',
      save: 'Guardar data',
      clear: 'Sem fidelização',
      saved: 'Data guardada.',
    },
    charts: {
      cost: 'Valor de cada fatura',
      consumption: 'Consumo faturado (kWh)',
      consumptionM3: 'Consumo de água (m³)',
      table: 'Ver como tabela',
      invoice: 'Fatura',
      value: 'Valor',
      invoiceOf: (date: string) => `Fatura de ${date}`,
    },
    invoicesTitle: 'Faturas deste contrato',
    earlyExit: {
      title: 'Vale a pena sair já?',
      intro:
        'Compara o que uma oferta mais barata te poupa até ao fim da fidelização com o máximo que o operador pode cobrar por saíres antes. É uma estimativa: confirma o valor com o operador antes de decidir.',
      start: 'Início da fidelização',
      startHint: 'Se não souberes, contamos 24 meses antes do fim.',
      kind: 'Tipo de fidelização',
      kinds: {
        initial: 'Primeira, ou nova com mudança na instalação',
        renewal_same_installation: 'Nova, sem mudança na instalação',
      },
      monthly: 'O que pagas por mês, com IVA',
      monthlyHint: 'Preenchido com a mensalidade contratada ou a média das últimas faturas.',
      newMonthly: 'Mensalidade da oferta nova, com IVA',
      stated: 'Valor para sair agora, se a fatura ou o operador o indicar (opcional)',
      amountError: 'Escreve um valor em euros, por exemplo 25,90.',
      monthsLeft: (count: number, fees: string) =>
        `Faltam ${count === 1 ? '1 mensalidade' : `${count} mensalidades`} até ao fim da fidelização (${fees}).`,
      cap: (year: number, pct: number, max: string) =>
        `No ${year}.º ano da fidelização, o operador pode cobrar no máximo ${pct} % das mensalidades que faltam: ${max}.`,
      oldContract:
        'A fidelização começou antes de 14-11-2022: o valor a pagar é o da vantagem que falta recuperar, como diz o contrato. Escreve-o acima para comparar.',
      usingStated: (amount: string) => `Na comparação usamos o valor indicado: ${amount}.`,
      saving: (amount: string) => `Com a oferta nova poupas ${amount} até ao fim da fidelização.`,
      noSaving: 'A oferta nova não é mais barata do que o que pagas agora.',
      worth: (amount: string) =>
        `Sair já compensa: mesmo pagando para sair, ficas com cerca de ${amount} a mais.`,
      notWorth: (amount: string, date: string) =>
        `Sair já não compensa: perdes cerca de ${amount}. Pondera mudar quando a fidelização acabar, a ${date}.`,
      source: 'Limites da ANACOM para os encargos de saída antecipada',
    },
    telecom: {
      title: 'Comparar com outras ofertas',
      services: 'Serviços incluídos',
      serviceNames: {
        internet: 'Internet',
        tv: 'Televisão',
        landline: 'Telefone fixo',
        mobile: 'Telemóvel',
      },
      fromInvoice: 'Lidos da tua última fatura. Confirma ou corrige.',
      confirm: 'Confirmar serviços',
      save: 'Guardar serviços',
      saved: 'Serviços guardados.',
      average: (amount: string, count: number) =>
        count === 1
          ? `Pagaste ${amount} na última fatura.`
          : `Pagas em média ${amount} por mês (últimas ${count} faturas).`,
      cheaperOnly: (euros: number) => `Só ofertas até ${euros} € por mês`,
      postal: 'Código postal (4 primeiros dígitos, opcional)',
      postalHint: 'Para veres só as ofertas com cobertura na tua zona. Não fica guardado.',
      postalInvalid: 'Escreve os 4 primeiros dígitos (ex.: 4000).',
      chooseServices: 'Escolhe os serviços que tens para comparar.',
      open: 'Ver ofertas no COM.escolha (ANACOM)',
      unavailable: 'A ligação ao COM.escolha não está disponível nesta versão.',
      note: 'Abre o comparador oficial da ANACOM noutra janela: a app não envia nada para lá. Os tarifários são introduzidos pelos operadores. A média inclui extras (chamadas, roaming, aluguer de equipamentos), por isso pode ficar acima do preço do pacote. Se não houver ofertas até esse valor, o COM.escolha diz que não encontrou ofertas compatíveis.',
    },
    eredes: {
      title: 'Consumos da E-Redes',
      intro:
        'Opcional. Com o ficheiro dos teus consumos a 15 minutos, o comparador usa o teu consumo real hora a hora: compara também a bi-horária e a tri-horária, em ciclo diário e semanal, mesmo que hoje tenhas a simples, e mostra o efeito dos novos horários de 2027.',
      privacy:
        'O ficheiro é lido neste dispositivo e não é guardado: ficam só os totais por dia, cifrados como o resto dos teus dados.',
      stepsTitle: 'Como obter o ficheiro',
      steps: [
        'Entra no Balcão Digital da E-Redes com a tua conta.',
        'Em "Consultar histórico", escolhe os consumos a 15 minutos, estado real e estimado, e o período mais longo possível (12 meses).',
        'Exporta: o ficheiro .xlsx fica pronto até 24 horas depois (o portal avisa).',
        'Escolhe-o aqui, sem o abrir nem gravar no Excel antes.',
      ],
      choose: 'Escolher o ficheiro da E-Redes (.xlsx)',
      chooseAgain: 'Importar um ficheiro novo',
      replaceHint: 'Um ficheiro novo substitui o anterior. Pede-o uma vez por ano.',
      reading: 'A ler o ficheiro…',
      stored: (from: string, to: string) => `Consumos de ${from} a ${to}`,
      storedDetail: (kwh: string, days: number) => `${kwh} kWh em ${days} dias.`,
      estimated: (percent: string) =>
        `${percent} % do consumo foi estimado pela E-Redes (o contador não comunicou).`,
      emptyShare: (now: string, next: string) =>
        `Na bi-horária (ciclo diário), ${now} % do teu consumo cai em vazio; com os horários de 2027, ${next} %.`,
      used: 'O comparador usa estes consumos em vez das faturas.',
      periods2027Title: 'Horários de 2027',
      periods2027Daily:
        'No 2.º semestre de 2027 a E-Redes muda os horários do teu contador (avisa-te da data): o vazio passa a ser das 22:30 às 08:30. Se programas máquinas para as 22:00, muda-as para depois das 22:30.',
      periods2027Weekly:
        'No 2.º semestre de 2027 a E-Redes muda os horários do teu contador (avisa-te da data): nos dias úteis o vazio passa a ser das 00:30 às 07:30 e ao sábado deixa de haver vazio a partir das 17:00.',
      periods2027PeakDaily: 'A ponta passa a ser das 17:30 às 21:30.',
      periods2027PeakWeekly:
        'Nos dias úteis, a ponta passa a ser das 17:00 às 22:00 no inverno e das 19:30 às 22:30 no verão.',
      periods2027Kwh: (kwh: string) =>
        `Com o teu consumo do último ano, cerca de ${kwh} kWh por ano deixariam de ser vazio.`,
      invoicesTitle: 'Faturas e consumos da E-Redes',
      invoicesNote:
        'Só as faturas cujo período está todo no ficheiro. Numa fatura com leitura real, a diferença pode vir de acertos de meses anteriores.',
      columns: {
        period: 'Período',
        billed: 'Faturado',
        eredes: 'E-Redes',
        difference: 'Diferença',
      },
      estimatedMark: 'leitura estimada',
      overbilled: 'Cobrou mais do que a E-Redes registou: podes reclamar (carta abaixo).',
      catchUp: (kwh: string) => `Vem aí um acerto de cerca de ${kwh} kWh.`,
      stale: (days: number) =>
        `Só ${days} dos últimos 365 dias têm consumos: o comparador volta a usar as faturas. Pede um ficheiro novo à E-Redes.`,
      imported: 'Consumos importados.',
      remove: 'Apagar os consumos',
      removeConfirm: 'Apagar os consumos da E-Redes deste CPE? Podes voltar a importá-los.',
      removed: 'Consumos apagados.',
      errors: {
        not_xlsx: 'Não consegui ler o ficheiro: tem de ser o .xlsx exportado da E-Redes.',
        not_eredes:
          'Este .xlsx não é a exportação de consumos da E-Redes (cabeçalho, unidade ou CPE diferentes).',
        bad_row: (row: number) => `Linha ${row} do ficheiro com valores que não consigo ler.`,
        duplicate: (row: number) => `A linha ${row} repete um quarto de hora já lido.`,
        empty: 'O ficheiro não tem consumos.',
        otherSupplyPoint: (cpe: string) =>
          `Este ficheiro é do CPE ${cpe}, que não é o deste contrato.`,
      },
    },
    switch: {
      title: 'Mudança de fornecedor',
      start: 'Mudei de fornecedor',
      intro:
        'Regista a data em que passaste para outro fornecedor. Este contrato fica terminado (sem avisos nem previsões) e a app compara o que pagas agora com o que pagarias aqui.',
      date: 'Data da mudança',
      newContract: 'Contrato novo',
      notYet: 'Ainda não tenho fatura do novo fornecedor',
      notYetHint:
        'O contrato novo liga-se sozinho quando guardares a primeira fatura de outro fornecedor deste tipo.',
      save: 'Guardar mudança',
      cancel: 'Cancelar',
      ended: (date: string) => `Contrato terminado a ${date}.`,
      replacedBy: 'Substituído por',
      waiting: 'O contrato novo liga-se quando guardares a primeira fatura do novo fornecedor.',
      reactivate: 'Reativar contrato',
      replaces: 'Substitui',
      since: (date: string) => `desde ${date}.`,
      saving: (amount: string, count: number) =>
        `Poupança estimada até agora: ${amount} (${count === 1 ? '1 fatura' : `${count} faturas`}).`,
      costMore: (amount: string, count: number) =>
        `Até agora pagaste mais ${amount} do que pagarias com o contrato antigo (${count === 1 ? '1 fatura' : `${count} faturas`}).`,
      noData: 'Ainda não há faturas deste contrato depois da mudança para comparar.',
      methods: {
        prices:
          'Calculado com os preços da última fatura do contrato antigo aplicados ao teu consumo real em cada fatura nova, com os mesmos impostos e taxas.',
        perDay:
          'Calculado com o custo por dia das últimas faturas do contrato antigo, multiplicado pelos dias de cada fatura nova.',
        mixed:
          'Calculado com os preços do contrato antigo e o teu consumo real nas faturas com detalhe, e pelo custo por dia nas outras.',
      },
      note: 'Estimativa: não conta com aumentos que o contrato antigo teria tido entretanto.',
      listEnded: (date: string) => `Terminado a ${date}`,
    },
    monthlyPrice: {
      title: 'Mensalidade contratada (com IVA)',
      hint: 'O preço mensal que te prometeram no contrato, com descontos. Comparamos cada fatura com este valor.',
      save: 'Guardar mensalidade',
      clear: 'Apagar',
      saved: 'Mensalidade guardada.',
      invalid: 'Escreve um valor como 39,99.',
    },
    audit: {
      title: 'O que mudou na última fatura',
      intro: (date: string, previous?: string) =>
        previous
          ? `Fatura de ${date} comparada com a de ${previous}, linha a linha.`
          : `Fatura de ${date}.`,
      noDetail:
        'Esta fatura só tem o total (lida pelo código QR), por isso não há linhas para comparar. Com a mensalidade contratada guardada, comparamos o total.',
      onlyOne: 'Ainda só há uma fatura: a comparação começa na próxima.',
      nothing: 'Não encontrámos alterações de preços, descontos ou cobranças.',
      priceChanged: (
        description: string,
        before: string,
        after: string,
        since?: string,
        duringPrevious?: boolean,
      ) =>
        `${description}: o preço passou de ${before} para ${after}` +
        (since ? ` a partir de ${since}` : '') +
        (duringPrevious ? ', a meio da fatura anterior.' : '.'),
      feeChanged: (description: string, before: string, after: string) =>
        `${description}: passou de ${before} para ${after}.`,
      discountEnded: (description: string, amount: string) =>
        `${description}: o desconto de ${amount} deixou de aparecer.`,
      discountReduced: (description: string, before: string, after: string) =>
        `${description}: o desconto passou de ${before} para ${after}.`,
      newCharge: (description: string, amount: string) =>
        `${description}: cobrança nova de ${amount}.`,
      aboveContracted: (charged: string, contracted: string) =>
        `Pagas ${charged} de mensalidade, acima dos ${contracted} contratados.`,
      extraUsage: (description: string, amount: string) =>
        `${description}: ${amount} sem IVA, fora do pacote.`,
      duringLoyalty:
        'Esta fatura é do período de fidelização. Confirma no contrato se estas alterações estão previstas.',
      letter: 'Se não concordares, usa a carta "Contestar um aumento" mais abaixo.',
      units: { kWh: 'kWh', m3: 'm³', day: 'dia', month: 'mês', min: 'min', GB: 'GB' } as Record<
        string,
        string
      >,
    },
    letters: {
      title: 'Cartas',
      intro:
        'Modelos de cartas preenchidos com os dados deste contrato. Revê e completa o texto antes de o enviares.',
      kinds: {
        renegotiate: 'Pedir um preço melhor',
        request_quote: 'Pedir proposta a outro fornecedor',
        price_increase: 'Contestar um aumento',
        estimated_reading: 'Reclamar de leituras estimadas',
        block_extras: 'Bloquear serviços pagos à parte',
        prescription: 'Invocar a prescrição',
        social_tariff: 'Pedir a tarifa social',
        cancel: 'Denunciar o contrato',
      },
      textLabel: 'Texto da carta (podes editar)',
      copy: 'Copiar',
      copied: 'Copiado',
      email: 'Abrir no email',
      placeholdersNote:
        'Completa o que está entre parênteses retos ([NOME], [MORADA]…). Envia pelo email ou pelo formulário da área de cliente do fornecedor e guarda uma cópia.',
      complaint:
        'Se não te responderem ou não concordares com a resposta, podes reclamar no Livro de Reclamações Eletrónico. A reclamação segue também para a entidade reguladora do setor.',
      complaintLink: 'Livro de Reclamações Eletrónico',
      prescriptionNote:
        'Envia a carta antes de pagares e guarda o comprovativo: a prescrição só conta se a invocares, e o que já pagaste não é devolvido. Explicação do regulador:',
      regulators: {
        energy: 'ERSE, as faturas prescrevem?',
        telecom: 'ANACOM, faturas com mais de 6 meses',
      },
      complaintUrl: 'https://www.livroreclamacoes.pt/',
      placeholders: {
        name: '[NOME]',
        address: '[MORADA]',
        nif: '[NIF]',
        customerNumber: '[N.º DE CLIENTE]',
        endDate: '[DATA DE FIM]',
        reading: '[LEITURA]',
        readingDate: '[DATA DA LEITURA]',
        invoiceNumber: '[N.º DA FATURA]',
        date: '[DATA]',
        amount: '[VALOR]',
        provider: '[FORNECEDOR]',
        annualKwh: '[CONSUMO ANUAL]',
        power: '[POTÊNCIA]',
        services: '[SERVIÇOS]',
      },
      recipient: 'A quem pedes a proposta',
      recipientHint: 'O nome do fornecedor ou da seguradora; fica no topo da carta.',
      quoteNote:
        'A carta não leva o teu n.º de cliente, o CPE nem o n.º de apólice: o outro fornecedor não precisa deles para fazer a proposta.',
      quoteInsuranceNote:
        'Quando receberes a proposta, escreve-a em “Comparar propostas” para a comparares cobertura a cobertura.',
      quote: {
        header: (provider: string, date: string) => `[NOME]\n[MORADA]\n\n${provider}\n${date}`,
        intro: (service: string) =>
          `Estou a ponderar mudar de fornecedor de ${service} e gostaria de receber uma proposta vossa para um serviço equivalente ao que tenho hoje.`,
        introInsurance:
          'Estou a ponderar mudar de seguradora e gostaria de receber uma proposta vossa para um seguro equivalente ao que tenho hoje.',
        current: 'O que tenho atualmente:',
        power: (kva: string) => `Potência contratada: ${kva} kVA`,
        cycle: (cycle: string) => `Opção horária: ${cycle}`,
        escalao: (escalao: number) => `Escalão de consumo: ${escalao}`,
        annualKwh: (value: string) => `Consumo anual: cerca de ${value} kWh`,
        services: (services: string) => `Serviços: ${services}`,
        average: (amount: string) => `Pago em média ${amount} por mês`,
        product: (product: string) => `Seguro: ${product}`,
        insuredObject: (object: string) => `Objeto seguro: ${object}`,
        insuredPersons: (count: number) => `Pessoas seguras: ${count}`,
        coverages: 'Coberturas:',
        coverage: (name: string, capital?: string, deductible?: string) =>
          `  - ${name}` +
          (capital ? `: capital ${capital}` : '') +
          (deductible ? `${capital ? ',' : ':'} franquia ${deductible}` : ''),
        capital: (name: string, amount: string) => `${name}: capital ${amount}`,
        premium: (amount: string) => `Prémio anual atual: ${amount}`,
        placeholderInsurance: '[TIPO DE SEGURO, OBJETO SEGURO E COBERTURAS]',
        placeholderService: '[DESCRIÇÃO DO SERVIÇO]',
        loyalty: (date: string) =>
          `O meu contrato atual tem fidelização até ${date}; a mudança seria a partir dessa data.`,
        ask: 'Peço que me enviem por escrito uma proposta com o preço mensal, o que está incluído, a duração do contrato e as condições de fidelização, se as houver.',
        askInsurance:
          'Peço que me enviem por escrito uma proposta com o prémio anual, as coberturas, os capitais seguros e as franquias, para a poder comparar com a apólice atual.',
      },
      services: {
        electricity: 'fornecimento de eletricidade',
        gas: 'fornecimento de gás natural',
        water: 'fornecimento de água',
        telecom: 'serviços de telecomunicações',
        insurance: 'seguros',
        transport: 'serviço de portagens e estacionamento',
        other: 'serviço',
      },
      header: (nif: string, provider: string, date: string) =>
        `[NOME]\n[MORADA]\nNIF: ${nif}\n\n${provider}\n${date}`,
      reference: (customerNumber: string, supplyPoint?: string) =>
        `N.º de cliente: ${customerNumber}` + (supplyPoint ? `\nCPE/CUI: ${supplyPoint}` : ''),
      greeting: 'Exmos. Senhores,',
      closing: 'Com os melhores cumprimentos,\n[NOME]',
      subjects: {
        renegotiate: 'Pedido de revisão do preço',
        request_quote: 'Pedido de proposta',
        price_increase: 'Pedido de esclarecimento sobre aumento de preço',
        estimated_reading: 'Reclamação: faturação com leituras estimadas',
        block_extras: 'Pedido de barramento de serviços de valor acrescentado',
        prescription: 'Invocação da prescrição de consumos com mais de seis meses',
        social_tariff: 'Pedido de aplicação da tarifa social',
        cancel: 'Denúncia do contrato',
      },
      subjectLine: (subject: string) => `Assunto: ${subject}`,
      client: (service: string, tariff?: string) =>
        `Sou vosso cliente de ${service}` + (tariff ? `, com o tarifário ${tariff}.` : '.'),
      average: (amount: string, count: number) =>
        count === 1
          ? `Na última fatura paguei ${amount}.`
          : `Nas últimas ${count} faturas paguei em média ${amount} por mês.`,
      loyaltyEnded: (date: string) => `O meu período de fidelização terminou a ${date}.`,
      loyaltyEnds: (date: string) => `O meu período de fidelização termina a ${date}.`,
      cheaperOffer: (offer: string, saving: string) =>
        `No simulador da ERSE encontrei uma oferta mais económica (${offer}), com uma poupança estimada de ${saving} por ano.`,
      renegotiateAsk:
        'Gostaria de continuar como vosso cliente, mas a um preço mais competitivo. Peço que me enviem por escrito uma proposta com um preço mais baixo para o mesmo serviço, com o preço mensal, a duração e as condições de fidelização, se as houver.',
      renegotiateElse: 'Se não for possível, vou ponderar mudar de fornecedor.',
      increaseBaseFee: (date: string, before: string, after: string) =>
        `Na fatura de ${date}, a mensalidade passou de ${before} para ${after}.`,
      increaseTotal: (date: string, before: string, after: string) =>
        `A fatura de ${date} tem o valor de ${after}, acima da média de ${before} das faturas anteriores, sem que eu tenha alterado o serviço.`,
      increaseUnitPrice: (date: string, pct: string) =>
        `Na fatura de ${date}, o preço da energia subiu ${pct} % em relação à fatura anterior.`,
      increaseUnknown: (date: string, amount: string) =>
        `Na fatura de ${date}, no valor de ${amount}, verifiquei um aumento do preço que pago.`,
      auditDetails: 'Comparando com a fatura anterior:',
      extraUsage: (date: string) => `Na fatura de ${date} foram cobrados consumos fora do pacote:`,
      extraUsageItem: (description: string, amount: string) => `${description}: ${amount} sem IVA`,
      prescriptionInvoice: (
        number: string,
        date: string,
        amount: string,
        start: string,
        end: string,
      ) =>
        `Recebi a fatura n.º ${number}, de ${date}, no valor de ${amount}, que cobra consumos do período de ${start} a ${end}.`,
      prescriptionInvoke: (start: string, end: string) =>
        `Os serviços prestados de ${start} a ${end} foram-no há mais de seis meses. Ao abrigo do artigo 10.º, n.º 1, da Lei n.º 23/96, de 26 de julho, invoco expressamente a prescrição do direito ao pagamento desses consumos.`,
      socialTariffHolder: (gas: boolean) =>
        `Sou titular deste contrato, para consumo doméstico na minha habitação permanente, e sou beneficiário(a) de [PRESTAÇÃO SOCIAL]${gas ? '' : ' (ou tenho um rendimento anual dentro do limite da tarifa social)'}.`,
      socialTariffAsk: (gas: boolean) =>
        `Junto o comprovativo emitido pela [SEGURANÇA SOCIAL / AUTORIDADE TRIBUTÁRIA]. Peço que apliquem a tarifa social a este contrato, nos termos do Decreto-Lei n.º ${gas ? '101/2011' : '138-A/2010'}, e que me confirmem por escrito a data a partir da qual o desconto é aplicado.`,
      prescriptionAsk:
        'Peço que anulem a cobrança desses valores e me enviem uma fatura corrigida, só com os consumos dos últimos seis meses. Até lá, não pagarei a parte prescrita.',
      blockAsk:
        'Peço que barrem nas minhas linhas o acesso a serviços de valor acrescentado (chamadas e mensagens para números de valor acrescentado e subscrições de conteúdos) e, se for possível, o roaming de dados, e que me confirmem por escrito quando o barramento estiver ativo.',
      increaseAsk:
        'Peço que me expliquem o motivo deste aumento e a cláusula do contrato em que se baseia. Se o aumento não estiver previsto no contrato, peço que o corrijam e que me devolvam a diferença já cobrada.',
      estimatedCount: (count: number) =>
        `As últimas ${count} faturas foram emitidas com leituras estimadas e não com a leitura real do contador.`,
      estimatedSome:
        'As últimas faturas foram emitidas com leituras estimadas e não com a leitura real do contador.',
      estimatedLatest: (date: string, amount: string) =>
        `A mais recente, de ${date}, tem o valor de ${amount}.`,
      eredesMismatch: (date: string, start: string, end: string, billed: string, eredes: string) =>
        `A fatura de ${date}, do período de ${start} a ${end}, cobrou ${billed} kWh com base numa leitura estimada. Segundo os consumos registados pelo contador e disponibilizados pela E-Redes, o consumo real nesse período foi de ${eredes} kWh.`,
      estimatedAsk:
        'Peço que corrijam a faturação com base na leitura real e que emitam uma nova fatura. A leitura atual do contador é [LEITURA], em [DATA DA LEITURA]. Peço também que me informem quando será feita a próxima leitura real.',
      cancelStatement: (service: string) =>
        `Venho por este meio denunciar o contrato de ${service} identificado acima, com efeitos a partir de [DATA DE FIM].`,
      cancelAsk: (telecom: boolean) =>
        'Peço que me confirmem por escrito a data em que o contrato termina, o valor da última fatura e se há algum encargo associado à cessação' +
        (telecom ? ', bem como as instruções para devolver os equipamentos, se for o caso.' : '.'),
    },
    calendar: {
      title: 'Datas no teu calendário',
      intro:
        'Descarrega um ficheiro com o fim das fidelizações, as renovações dos seguros, as datas-limite de pagamento e os dias para comunicar a leitura do contador, com lembretes, e abre-o no calendário do telemóvel ou do PC.',
      export: 'Adicionar ao calendário',
      exported: (count: number) =>
        count === 1
          ? 'Ficheiro com 1 data descarregado.'
          : `Ficheiro com ${count} datas descarregado.`,
      empty:
        'Ainda não há datas para o calendário. Guarda o fim da fidelização na página de cada contrato.',
      note: 'O ficheiro é criado neste dispositivo e tem o nome dos contratos e o valor das faturas. Se o abrires num calendário online (Google, Outlook, iCloud), estes dados passam a estar lá. Quando mudares uma data ou guardares faturas novas, descarrega-o outra vez. Alguns calendários usam os teus lembretes habituais em vez dos do ficheiro.',
      fileName: 'faturometro-datas.ics',
      calendarName: 'Faturómetro',
      name: (label: string, provider: string) => (provider ? `${label}, ${provider}` : label),
      loyaltySummary: (name: string) => `Fim da fidelização: ${name}`,
      loyaltyDescription:
        'A fidelização deste contrato termina hoje. A partir daqui podes mudar de tarifário ou de operador sem penalização. Compara as ofertas no Faturómetro antes de aceitar uma renovação.',
      loyaltyReminder: (name: string) => `A fidelização de ${name} está a acabar`,
      renewalSummary: (name: string) => `Renovação do seguro: ${name}`,
      renewalDescription:
        'O seguro renova hoje por mais um período. Antes disso, podes pedir propostas a outras seguradoras com as mesmas coberturas e comparar no Faturómetro.',
      renewalReminder: (name: string) => `O seguro ${name} está a renovar`,
      readingSummary: (name: string) => `Comunicar a leitura do contador: ${name}`,
      readingDescription:
        'Período para comunicar a leitura do contador, indicado na última fatura. Com a leitura real, a próxima fatura não usa uma estimativa.',
      readingReminder: (name: string) => `Comunica hoje a leitura do contador de ${name}`,
      paymentSummary: (name: string, amount: string) => `Pagar fatura: ${name} (${amount})`,
      paymentDescription: (issueDate: string) =>
        `Data-limite de pagamento da fatura de ${issueDate}. Se pagas por débito direto, não precisas de fazer nada.`,
      paymentReminder: (name: string, amount: string) =>
        `Fatura de ${name} (${amount}) a pagar em breve`,
    },
  },
  ingest: {
    title: 'Adicionar fatura',
    intro:
      'Escolhe o PDF descarregado da área de cliente ou tira uma fotografia à fatura em papel. Nos seguros, podes carregar também a carta de renovação, as condições particulares ou uma proposta: os dados ficam no contrato.',
    chooseFile: 'Escolher ficheiro',
    pages: {
      hint: 'A fatura tem mais páginas? Fotografa-as antes de pedir à IA, para que leia tudo.',
      hintNoQr:
        'O código QR não estava nesta fotografia. Se a fatura tiver mais páginas, fotografa a página onde ele está.',
      add: 'Acrescentar outra página desta fatura',
      count: (count: number) => `${count} páginas desta fatura.`,
    },
    nextFile: (count: number) =>
      count === 1 ? 'Ler o ficheiro que falta' : `Ler o próximo ficheiro (faltam ${count})`,
    dropHint:
      'Podes escolher vários ficheiros de uma vez. No computador, também os podes arrastar para aqui ou, com a app instalada, abrir um PDF com o Faturómetro.',
    dropHere: 'Larga os ficheiros para os ler',
    takePhoto: 'Tirar fotografia',
    reading: 'A ler a fatura…',
    another: 'Adicionar outra',
    unsupported: 'Este ficheiro não é um PDF nem uma imagem.',
    failed: 'Não foi possível ler este ficheiro. Experimenta outro ou tira uma fotografia.',
    duplicateFile: 'Já adicionaste este ficheiro.',
    duplicateInvoice: 'Já tens esta fatura guardada.',
    attachOriginal: {
      hint: 'Esta fatura ainda não tem o original guardado.',
      button: 'Guardar este ficheiro como original',
      saved: 'Guardado como original desta fatura.',
      failed: 'Não foi possível guardar o original.',
    },
    noQr: 'Não encontrei o código QR desta fatura. Preenche os dados à mão.',
    invalidQr: 'Encontrei um código QR, mas não o consegui interpretar.',
    foundCount: (count: number) =>
      count === 1 ? 'Encontrei 1 documento.' : `Encontrei ${count} documentos neste ficheiro.`,
    saveAll: (count: number) => `Guardar todas (${count})`,
    savingAll: 'A guardar…',
    saveAllStopped:
      'Guardei as anteriores. A primeira que ficou por guardar precisa de dados: completa-a e carrega em "Guardar fatura" ou outra vez em "Guardar todas".',
    password: {
      title: 'Este PDF tem palavra-passe',
      needed: 'Em muitas faturas (por exemplo, da Repsol) a palavra-passe é o NIF do titular.',
      incorrect: 'A palavra-passe não abriu o PDF. Confirma e tenta outra vez.',
      label: 'Palavra-passe do PDF',
      remember: 'É o meu NIF: guardar nas definições para abrir estes PDFs automaticamente.',
      submit: 'Abrir',
      cancel: 'Cancelar',
    },
    fields: {
      issuer: 'NIF do fornecedor',
      docType: 'Tipo',
      docId: 'Documento',
      date: 'Data',
      vat: 'IVA',
      total: 'Total',
      page: 'Página',
    },
    docTypes: {
      FT: 'Fatura',
      FS: 'Fatura simplificada',
      ND: 'Nota de débito',
      PF: 'Fatura pró-forma',
      GT: 'Guia de transporte',
    } as Record<string, string>,
  },
  auth: {
    email: 'Email',
    emailHint: 'Serve só para identificar a tua conta neste dispositivo.',
    password: 'Palavra-passe',
    passwordHint:
      'Pelo menos 10 carateres. Não há forma de a recuperar sem a chave de recuperação.',
    confirmPassword: 'Repete a palavra-passe',
    working: 'A preparar a cifra…',
    register: {
      title: 'Criar conta',
      intro:
        'A conta fica só neste dispositivo. A palavra-passe cifra as tuas faturas: sem ela, ninguém as consegue ler, nem nós.',
      submit: 'Criar conta',
      haveAccount: 'Já tens conta neste dispositivo?',
      convertIntro:
        'Os dados que já tens passam para a conta. A palavra-passe passa a cifrá-los: sem ela, ninguém os consegue ler, nem nós.',
    },
    recoveryKey: {
      title: 'Guarda a tua chave de recuperação',
      intro:
        'Se te esqueceres da palavra-passe, esta chave é a única forma de voltar a abrir os teus dados. Guarda-a fora deste dispositivo: num gestor de palavras-passe ou impressa.',
      copy: 'Copiar',
      copied: 'Copiada',
      download: 'Descarregar ficheiro',
      fileName: 'faturometro-chave-de-recuperacao.txt',
      fileIntro:
        'Chave de recuperação do Faturómetro. Guarda este ficheiro num sítio seguro e apaga-o deste dispositivo.',
      confirm: 'Guardei a chave de recuperação num sítio seguro.',
      continue: 'Continuar',
    },
    login: {
      title: 'Entrar',
      intro: 'As contas do Faturómetro ficam no dispositivo onde as crias.',
      returningTitle: 'Olá de novo',
      introOne: 'Escreve a palavra-passe para abrir os teus dados.',
      introMany: 'Escolhe o email e escreve a palavra-passe.',
      submit: 'Entrar',
      noAccounts: 'Ainda não há contas neste dispositivo.',
      createAccount: 'Criar conta',
      forgot: 'Esqueceste-te da palavra-passe?',
      continueGuest: 'Continuar sem conta',
      startGuest: 'Começar sem conta',
    },
    recover: {
      title: 'Recuperar acesso',
      intro:
        'Usa a chave de recuperação que guardaste ao criar a conta e escolhe uma palavra-passe nova.',
      recoveryKey: 'Chave de recuperação',
      newPassword: 'Palavra-passe nova',
      submit: 'Recuperar e entrar',
      back: 'Voltar a entrar',
    },
    errors: {
      email: 'Escreve um email válido.',
      passwordShort: 'A palavra-passe tem de ter pelo menos 10 carateres.',
      passwordMismatch: 'As palavras-passe não coincidem.',
      required: 'Preenche este campo.',
      email_taken: 'Já existe uma conta com este email neste dispositivo.',
      not_found: 'Não há nenhuma conta com este email neste dispositivo.',
      wrong_secret: 'A palavra-passe não está correta.',
      wrong_recovery: 'A chave de recuperação não está correta.',
      unexpected: 'Não foi possível concluir. Tenta outra vez.',
    },
  },
  notFound: {
    title: 'Esta página não existe',
    body: 'Verifica o endereço ou volta ao início.',
    back: 'Voltar ao início',
  },
  landing: {
    signIn: 'Entrar',
    createAccount: 'Criar conta',
    startGuest: 'Começar sem conta',
    continueGuest: 'Continuar sem conta',
    openApp: 'Abrir a app',
    tryDemo: 'Ver um exemplo',
    tryDemoHint: 'Abre a app com dados inventados de uma casa: faturas, despesas e alertas.',
    preparingDemo: 'A preparar o exemplo…',
    demoFailed: 'Não foi possível preparar o exemplo. Tenta outra vez.',
    hero: {
      title: 'Quanto custa a tua casa, todos os meses.',
      lead: 'O Faturómetro junta tudo o que a casa paga: lê as faturas de luz, gás, água e telecomunicações, regista a renda, o ginásio e os gastos do dia a dia, e avisa-te quando um preço sobe, uma fidelização acaba ou uma garantia está a terminar.',
    },
    qr: {
      title: 'O que está no código QR de uma fatura',
      hint: 'Passa o cursor ou o foco por cada linha para ver de onde vem.',
      source: 'Exemplo da especificação técnica do código QR da Autoridade Tributária.',
      fields: {
        A: { label: 'NIF de quem emite', value: '123456789' },
        D: { label: 'Tipo de documento', value: 'Fatura simplificada' },
        F: { label: 'Data', value: '12-08-2019' },
        I7: { label: 'Base tributável', value: '0,65 €' },
        I8: { label: 'IVA à taxa normal', value: '0,15 €' },
        O: { label: 'Total', value: '0,80 €' },
      },
    },
    features: {
      title: 'O que faz por ti',
      items: [
        {
          title: 'Lê qualquer fatura portuguesa',
          body: 'As faturas emitidas em Portugal têm um código QR com o NIF do fornecedor, a data, o IVA e o total. A app lê-o do PDF ou de uma fotografia.',
        },
        {
          title: 'O mês num só sítio',
          body: 'Faturas, despesas sem fatura (renda, condomínio, explicações), gastos pontuais e receitas, com o que está pago, o que falta pagar e o saldo.',
        },
        {
          title: 'Avisa a tempo',
          body: 'Fim da fidelização, aumentos de preço, faturas por pagar ou que não chegaram, e garantias a terminar.',
        },
        {
          title: 'Compara a eletricidade',
          body: 'Calcula quanto pagarias com cada oferta publicada pela ERSE, com base no teu consumo real.',
        },
      ],
    },
    privacy: {
      title: 'Os teus dados ficam contigo',
      items: [
        'As faturas e as despesas ficam cifradas no teu dispositivo. Com conta, ficam protegidas pela tua palavra-passe; sem conta, quem usar o mesmo browser consegue vê-las.',
        'Sem publicidade e sem comissões dos fornecedores.',
        'Se quiseres os mesmos dados no telemóvel e no computador, ativas a sincronização: os dados saem cifrados e o servidor não os consegue ler.',
        'A inteligência artificial é opcional: gratuita, com os teus dados pessoais apagados do texto antes de enviar, ou com uma chave tua.',
      ],
    },
    steps: {
      title: 'Como funciona',
      items: [
        {
          title: 'Carrega uma fatura ou regista uma despesa',
          body: 'Um PDF descarregado da área de cliente, uma fotografia da fatura em papel, ou uma despesa sem fatura escrita à mão.',
        },
        {
          title: 'Confirma o que foi lido',
          body: 'A app mostra o fornecedor, o período, os consumos e o total. Corriges o que for preciso.',
        },
        {
          title: 'Acompanha',
          body: 'Vês a evolução de cada contrato, o mês e o ano por categoria, e recebes avisos quando algo muda.',
        },
      ],
    },
    install: {
      title: 'Instalar no telemóvel',
      android: {
        title: 'Android',
        body: 'No Chrome, abre o menu ⋮ e escolhe “Instalar aplicação”.',
      },
      iphone: {
        title: 'iPhone',
        body: 'No Safari, toca em Partilhar e depois em “Adicionar ao ecrã principal”.',
      },
      desktop: { title: 'Computador', body: 'Funciona no browser, sem instalar nada.' },
    },
    footer: {
      free: 'O Faturómetro é gratuito.',
    },
  },
} as const;
