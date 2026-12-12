# Bens da casa e partilha familiar só de consulta

Aprovado no chat a 2026-12-12, com as questões em aberto decididas (fim do documento). Duas partes independentes, feitas por esta ordem: A (bens da casa) e depois B (partilha).

---

# Parte A — Bens da casa (garantias alargadas)

## Porquê

Hoje uma garantia (`Warranty`, tabela `warranties`, Dexie v10) é uma compra com prazo legal e um documento (fatura ou talão em `documents`). O utilizador quer guardar **todos os bens relevantes da casa** (robô de cozinha, micro-ondas, frigorífico, televisão…), com fotografias, estejam ou não na garantia, até ao fim de vida. Num sinistro do seguro multirriscos/recheio (ou numa reclamação de garantia), a seguradora pede prova de que o bem existia, do estado em que estava e do valor; hoje isso faz-se à pressa e sem provas.

## Objetivos

- Uma garantia passa a ser **um dado opcional de um bem**. Um bem pode ter garantia a decorrer, garantia acabada ou nenhuma registada (por exemplo um bem antigo).
- Acabar a garantia não apaga nem esconde o bem: só muda a etiqueta. O bem fica até o utilizador o **retirar** (avariou, vendeu, deu) ou o apagar.
- **Várias fotografias por bem**: o aparelho, a etiqueta com o n.º de série e outras. Cifradas no dispositivo, como as faturas.
- **Inventário do recheio** para imprimir/guardar em PDF e exportar em CSV, com fotografias e valores, para mandar à seguradora.

## Fora de âmbito

- Calcular o valor a indemnizar, a depreciação ou se o capital do recheio chega: dependem das condições de cada apólice (regra 6). A app mostra só o total do preço de compra e, se o utilizador o escrever, o valor atual estimado por ele.
- Ler fotografias com IA (marca, modelo, n.º de série): pode vir depois, sempre opcional (regra 4).
- Cartas de reclamação de garantia: continuam no Prazómetro (decisão de 2026-11-25).

## Modelo de dados

A tabela continua a ser `warranties`: muda só o conteúdo cifrado e os índices ficam iguais (`id, updatedAt`), por isso **não há versão nova do Dexie**. Mudar o nome da tabela obrigava a mexer nas tabelas sincronizadas do servidor e das nuvens sem ganho nenhum. No código, o tipo passa a chamar-se `HouseholdItem` e `Warranty` fica como alias durante a transição.

```ts
export type ItemCategory =
  | 'large_appliance'   // Eletrodomésticos grandes
  | 'small_appliance'   // Pequenos eletrodomésticos
  | 'electronics'       // Imagem, som e eletrónica
  | 'computing'         // Informática e telemóveis
  | 'furniture'         // Mobiliário
  | 'other';

export type RetiredReason = 'broken' | 'sold' | 'given' | 'other';

export interface ItemPhoto {
  /** The photo, in `documents` (encrypted, like invoices). */
  fileHash: string;
  kind: 'item' | 'label' | 'other';
  /** When it was taken (EXIF DateTimeOriginal, else the file date). */
  takenAt?: IsoDateTime;
  takenAtSource?: 'exif' | 'file';
}

export interface HouseholdItem extends SyncMeta {
  product: string;
  category?: ItemCategory;
  brand?: string;
  model?: string;
  serialNumber?: string;
  /** Free text, with the names already used as suggestions (Cozinha, Sala…). */
  room?: string;
  seller?: string;
  /** Optional now: an old item may have no known date. */
  purchaseDate?: IsoDate;
  /** Warranty: both present, or both absent (no warranty recorded). */
  deliveryDate?: IsoDate;
  months?: number;
  priceCents?: Cents;
  /** The user's own estimate of what it is worth today (never computed by the app). */
  currentValueCents?: Cents;
  fileHash?: string;          // invoice or receipt, as today
  photos?: ItemPhoto[];
  transactionId?: string;
  notes?: string;
  retiredOn?: IsoDate;
  retiredReason?: RetiredReason;
  createdAt: IsoDateTime;
}
```

- **Registos antigos continuam válidos tal como estão** (todos têm `deliveryDate` e `months`): não é preciso migração. Teste: um registo com a forma de hoje é lido e mostrado como antes.
- `warrantyStatus` (`src/domain/warranty.ts`) passa a devolver `'none'` quando não há garantia, e `'retired'` passa à frente de tudo. O alerta `warranty_ending` só existe para bens com garantia a decorrer e não retirados.
- Dispositivos com a versão antiga da app: um bem sem garantia que chegue por sincronização pode partir o ecrã das garantias até a app atualizar. O deploy já obriga a recarregar a página, por isso a janela é curta. Ainda assim, o primeiro passo da implementação é **tornar a leitura tolerante** (ignorar bens sem `deliveryDate`) e publicá-lo antes de deixar criar bens sem garantia.

## Fotografias

- Entrada com dois botões: "Tirar fotografia" (`<input type="file" accept="image/*" capture="environment">`) e "Escolher ficheiro" (galeria, ficheiros, também PDF para a fatura).
- **Reduzidas no dispositivo** antes de guardar: lado maior até 1600 px, JPEG com qualidade 0,8 (`createImageBitmap` + `OffscreenCanvas`/`canvas`), cerca de 200–400 kB cada. Novo `src/lib/image.ts`.
- **A data da fotografia lê-se antes de reduzir**: leitor mínimo do EXIF `DateTimeOriginal` em `src/lib/exif.ts`, sem dependência nova, testado com bytes sintéticos. Sem EXIF, usa-se a data do ficheiro e fica dito ("data do ficheiro"). Para a seguradora, uma fotografia anterior ao sinistro vale mais.
- Ao reduzir, o EXIF é descartado, **incluindo o GPS** (a morada da casa): vantagem de privacidade, que fica escrita no ecrã.
- Guardadas em `documents` por `fileHash`, como as faturas: cifradas, nas cópias de segurança (`src/features/backup/backup.ts` passa a juntar também `photos[].fileHash`) e na sincronização de originais quando está ligada.
- **Quota do servidor**: os originais no servidor do Faturómetro têm 30 MB por conta (`FILE_QUOTA_BYTES`). Com cerca de 300 kB por fotografia, dá para umas 100. O ecrã mostra o espaço usado quando a sincronização é pelo servidor e recomenda a própria nuvem, que não tem este limite.
- Esta decisão substitui, só para os bens, a de 2026-11-25 ("as fotografias da câmara continuam a não ficar", que era sobre talões).

## Ecrãs

- **Contratos → separador "Bens e garantias"** (antes "Garantias"; o nome do menu continua "Contratos"). O parâmetro `?separador=garantias` continua a funcionar.
- Filtros: **Todos · Com garantia · Fora de garantia · Retirados** (lembrado no dispositivo), e agrupamento opcional por divisão.
- Cada linha mostra a miniatura da primeira fotografia, o nome, marca/modelo, divisão e uma etiqueta de estado: "Garantia até dd-mm-aaaa", "Garantia acabou a…", "Sem garantia registada" ou "Retirado a…". A etiqueta tem sempre texto e nunca é só cor; os tokens de cor ficam em `src/index.css`.
- **Adicionar bem**: nome (obrigatório), categoria, marca, modelo, n.º de série, divisão, data de compra, preço, valor atual (opcional), vendedor, fatura, fotografias, notas e o interruptor **"Tem garantia"**. O interruptor vem ligado se a data de compra tiver menos de 36 meses. Com garantia, os campos são os de hoje (entrega e prazo de 36/18/outro).
- **Detalhe do bem**: galeria (abre em grande e tem setas), acrescentar ou apagar fotografias, "Abrir fatura", "Retirar este bem" (data e motivo; desfaz-se com "Voltar a pôr em uso") e "Apagar".
- Formulário do gasto: "Guardar a garantia desta compra" passa a **"Guardar nos bens da casa"**, com a garantia ligada por omissão.
- Faturas → bloco "Faturas das garantias" passa a "Faturas dos bens" e mostra todos os bens com fatura.
- Demonstração (`src/demo/seed.ts`): mais dois bens, um fora de garantia e um retirado. As fotografias de exemplo são desenhadas por código (nada de imagens reais).

## Inventário do recheio

- Botão **"Inventário do recheio"** no separador. Abre uma página própria (`/app/inventario`) feita para imprimir (CSS `@media print`), com "Imprimir ou guardar em PDF" (`window.print()`). Não junta dependências e funciona no telemóvel.
- Conteúdo: data do inventário, bens em uso agrupados por divisão (ou por categoria) e, para cada bem, a fotografia principal, marca/modelo/n.º de série, data e preço de compra, valor atual se houver, o estado da garantia e a data da fotografia. No fim: o total do preço de compra e o total do valor atual escrito pelo utilizador, com a frase "não é uma avaliação; confirma com a tua seguradora".
- Opções: incluir os retirados (não, por omissão) e escolher só algumas divisões.
- **"Exportar CSV"** com os mesmos campos, sem fotografias, para quem quiser usar uma folha de cálculo.
- Lembrete opcional, uma vez por ano: "Atualiza as fotografias do recheio". Fica para depois se não couber na primeira versão.

## Testes

- `src/domain/warranty.test.ts`: estados `none`/`retired`, alerta só com garantia a decorrer, registos antigos.
- Domínio do inventário (`src/domain/inventory.ts`): agrupamento, totais em cêntimos, filtros.
- `src/lib/exif.test.ts` com bytes sintéticos; redução de imagem com um canvas falso.
- Gravar e apagar fotografias (sem documentos órfãos), cópia de segurança de ida e volta com fotografias, sincronização de ida e volta.
- Demonstração (`src/demo/demo.test.ts`).
- e2e mínimo: adicionar um bem sem garantia com fotografia e vê-lo no inventário.

---

# Parte B — Partilha familiar só de consulta

## Porquê

O utilizador quer que o cônjuge ou outro familiar veja os dados da casa no próprio telemóvel, sem lhe dar a palavra-passe. Na primeira versão a partilha é **só de consulta**. A partilha tem de funcionar **seja qual for a sincronização do dono** (servidor, OneDrive, Dropbox, Google Drive ou nenhuma).

## Objetivos

- O dono convida um familiar, decide o que partilha, vê quem tem acesso e retira-o quando quiser.
- O familiar vê os dados num **perfil à parte, só de leitura**, que nunca se mistura com os seus próprios dados.
- **Cifra ponta a ponta**: o servidor só guarda dados cifrados no dispositivo do dono e nunca tem a chave.
- Independente da sincronização do dono: a cópia partilhada é um canal próprio, alimentado por qualquer dispositivo do dono.

## Fora de âmbito (primeira versão)

- O familiar alterar dados. Fica para uma fase seguinte, que reaproveita o canal e as chaves.
- Partilha através da nuvem do dono: as pastas da app (`Files.ReadWrite.AppFolder`, `drive.file`) não se partilham com outra conta sem permissões mais largas, e o familiar teria de ter conta na mesma nuvem.
- Partilhar a partir de um convidado (sem palavra-passe) ou da demonstração.

## Anti-objetivos

- O servidor ver dados em claro ou a chave da partilha.
- Um link de convite que, se for parar às mãos erradas, dê acesso sem o dono reparar.
- Partilhar as chaves de IA, os tokens das nuvens ou outras definições secretas.

## Arquitetura

```
Dispositivos do dono ──(cifra com a chave da partilha)──► servidor: espaço da partilha ──► dispositivo do familiar
   (qualquer sincronização)                                  (só dados cifrados)             (decifra, perfil só de leitura)
```

### Servidor (`server/`, migração `0007_shares.sql`)

O dono precisa de uma conta no servidor, com o mesmo email e palavra-passe, mesmo que sincronize por uma nuvem. Se ainda não a tiver, a app cria-a ao ativar a partilha **sem ligar a sincronização dos registos dele**, à maneira da ligação de administrador (`adminLink`). Isso reaproveita o registo, a autenticação, os limites de tentativas e o "apagar conta".

```sql
CREATE TABLE shares (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE, -- one share per account
  key_version INTEGER NOT NULL DEFAULT 1,
  seq INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE share_records (
  share_id TEXT NOT NULL REFERENCES shares(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  tbl TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  key_version INTEGER NOT NULL,
  enc TEXT NOT NULL,              -- AES-GCM with the share key, made on the owner's device
  seq INTEGER NOT NULL,
  PRIMARY KEY (share_id, id)
);
CREATE TABLE share_invites (
  code_hash TEXT PRIMARY KEY,     -- sha256 of the invite code; single use
  share_id TEXT NOT NULL REFERENCES shares(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL        -- 7 days
);
CREATE TABLE share_members (
  id TEXT PRIMARY KEY,
  share_id TEXT NOT NULL REFERENCES shares(id) ON DELETE CASCADE,
  status TEXT NOT NULL,           -- 'pending' | 'active'
  public_key TEXT NOT NULL,       -- member's ECDH P-256 public key (JWK)
  wrapped_key TEXT,               -- share key wrapped for this member, by the owner's device
  read_token_hash TEXT NOT NULL,
  label_enc TEXT,                 -- the name the owner gave, encrypted with the owner's master key
  created_at TEXT NOT NULL,
  last_seen_at TEXT
);
```

Rotas novas:

| Rota | Quem | O quê |
|---|---|---|
| `POST /v1/shares` | dono | cria a partilha |
| `DELETE /v1/shares` | dono | deixa de partilhar: apaga tudo, incluindo os ficheiros |
| `POST /v1/shares/changes` | dono | envia registos cifrados (mesmos limites de `/v1/changes`) |
| `DELETE /v1/shares/tables/:tbl` | dono | retira um tipo de dados da partilha |
| `POST /v1/shares/invites` | dono | cria um código de convite (só uma vez, 7 dias) |
| `POST /v1/shares/join` | familiar | `{code, publicKey}` → `{memberId, readToken}`, fica `pending` |
| `GET /v1/shares/members` | dono | membros, pedidos pendentes, última visita |
| `PUT /v1/shares/members/:id` | dono | aprova (`wrapped_key`) ou atualiza a chave depois de uma rotação |
| `DELETE /v1/shares/members/:id` | dono | retira o acesso (o token deixa de valer) |
| `GET /v1/shares/me` | familiar | estado, `wrapped_key`, `key_version` |
| `GET /v1/shares/pull?since=` | familiar ativo | registos desde `seq` (403 se retirado) |
| `PUT/GET /v1/shares/files/...` | dono escreve / familiar lê | originais partilhados (opcional) |

- O token do familiar **só lê**: qualquer escrita com ele é recusada no servidor. Esta é a garantia real de "só consulta", e não os botões escondidos.
- Limites: 1 partilha por conta, até 5 membros e 3 convites pendentes. Os registos partilhados contam para a capacidade da base, e os ficheiros contam para a quota de originais do dono.
- Teste automático: o servidor nunca recebe dados em claro (estende o teste de dois dispositivos com um dono e um familiar).

### Chaves

- **Chave da partilha**: AES-GCM de 256 bits, aleatória, criada pelo dono. Fica guardada nas definições sincronizadas do dono (já cifradas com a chave mestra), para **qualquer dispositivo do dono** poder enviar alterações.
- **Familiar**: ao aceitar o convite, o dispositivo dele cria um par ECDH P-256. A chave privada fica no perfil local, cifrada com a palavra-passe dele. A pública vai para o servidor.
- **Aprovação com código de verificação**: o pedido aparece ao dono na próxima vez que abrir a app ("Pedido de acesso: confirma que o código no telemóvel do teu familiar é **4821-0937-5520**"). O código é uma impressão digital curta da chave pública (12 algarismos: com 8, quem controlasse o servidor fabricava em segundos uma chave com o mesmo código; com 12 custa cerca de 2^40 tentativas) e aparece nos dois ecrãs. Só depois de o dono confirmar é que o dispositivo dele embrulha a chave da partilha para aquele membro (ECDH com uma chave nova do dispositivo do dono + HKDF-SHA-256 ligado à partilha e à versão da chave → AES-KW). Cada registo partilhado vai selado com a chave da partilha e ligado à sua tabela, id e versão da chave (dados adicionais do AES-GCM), para o servidor não o poder mudar de sítio nem fazer passar um antigo por novo. Assim, um link que vá parar às mãos erradas não dá acesso sem o dono ver e aprovar.
- O link de convite (`/app/partilha#c=<código>`) leva só o código, e na parte depois do `#`, que não chega ao servidor da app estática. **Não leva a chave.**
- **Retirar o acesso**: o servidor invalida o token. O dispositivo do dono cria uma chave nova (`key_version + 1`), embrulha-a para os membros que ficam e volta a cifrar e enviar todos os registos partilhados. Os registos da versão anterior são apagados. Quem saiu fica sem acesso a tudo o que mudar a partir daí. O que já tinha descarregado fica no dispositivo dele, e a app diz isto com clareza.

### O que se partilha

Interruptores no ecrã da partilha. Por omissão está tudo ligado, exceto os originais.

| Opção | Tabelas |
|---|---|
| Faturas, contratos e consumos | `providers`, `contracts`, `invoices`, `invoiceLines`, `readings`, `consumptionProfiles` |
| Despesas e pagamentos | `expenses`, `payments`, `transactions`, `categories` |
| Receitas | `incomes` (há quem não as queira partilhar) |
| Bens e garantias | `warranties` |
| Originais (PDF e fotografias) | `documents`, à parte e opcional, conta para a quota |

**Nunca se partilham**: `settings` (chaves de IA, tokens, preferências), `fieldCorrections`, `alerts` (o familiar calcula os seus localmente), `pendingPush` e o uso de IA.

### Envio pelo dono (`src/share/`)

- `src/share/push.ts`: com o seu próprio cursor (`lastSharedAt` por tabela), recolhe as alterações com a lógica de `collectOutgoing`/`batches` (`src/sync/engine.ts`). Decifra cada uma com a chave mestra, volta a cifrá-la com a chave da partilha e envia-a. Os apagamentos seguem como tombstones.
- Corre nos mesmos momentos que a sincronização (abrir a app, de 5 em 5 minutos, ao voltar a ligação), **antes ou depois dela e independentemente dela**. Um dispositivo do dono que receba dados por qualquer nuvem envia-os para a partilha.
- Também trata os pedidos pendentes (mostra a aprovação) e as rotações de chave que tenham ficado a meio. A rotação é retomável e guarda o seu estado.

### Familiar: perfil só de leitura

- Abre o link no seu dispositivo, dá-lhe um nome ("Casa da família Silva") e uma **palavra-passe para este perfil**. É criado um perfil local novo, marcado como partilhado:

  ```ts
  /** Profile with someone else's data, read only. */
  shared?: {
    serverUrl: string;
    memberId: string;
    readToken: EncryptedBlob;      // with this profile's master key
    privateKey: EncryptedBlob;     // ECDH, with this profile's master key
    keyVersion?: number;
    lastPulledSeq: number;
    status: 'pending' | 'active' | 'revoked';
  };
  ```

  Os dados recebidos são guardados como os de qualquer perfil, cifrados com a chave mestra local.
- Enquanto está `pending`: "À espera que <nome> aprove. Mostra-lhe este código: 4821-0937-5520".
- **Receção**: abrir, de 5 em 5 minutos e ao voltar a ligação, sempre de `/v1/shares/pull`. Faixa fixa no topo: "Só consulta · dados de <nome> · atualizados há 12 min".
- **Só leitura em duas camadas**: (1) os repositórios (`src/db/repositories.ts`) recusam escritas num perfil partilhado, exceto nas tabelas só locais (alertas calculados, preferências do ecrã); (2) a interface lê um contexto `useReadOnly()` e esconde adicionar, editar, apagar, importar, IA, sincronização, nuvens e cópias automáticas. Os gráficos, o comparador, as cartas, o calendário `.ics` e "Abrir original" ficam disponíveis.
- **Acesso retirado** (403): "<nome> deixou de partilhar estes dados contigo", com "Apagar este perfil". Proposta: apagar sozinho ao fim de 30 dias (ver as questões em aberto).
- Na lista de perfis à entrada, o perfil aparece com a etiqueta "Só consulta".

### Ecrã do dono: Definições → "Partilhar com a família"

1. Explicação curta e honesta: o que é partilhado, que passa pelo servidor do Faturómetro cifrado no dispositivo, que quem vê tem os dados no dispositivo dele, e que retirar o acesso não apaga o que ele já descarregou.
2. "Ativar a partilha" (cria a conta no servidor se for preciso, sem ligar a sincronização).
3. O que partilhar (os interruptores acima).
4. "Convidar": nome do familiar, depois QR e "Copiar ligação", válido 7 dias e só uma vez. O QR é gerado com o escritor do `zxing-wasm`, já nas dependências, carregado só aqui.
5. Pedidos pendentes, com o código de verificação, e os botões "Aprovar" e "Recusar".
6. Membros com a última visita e "Retirar acesso".
7. "Deixar de partilhar" (apaga tudo no servidor).

## Privacidade e documentação

- **CLAUDE.md, regra 1**: o servidor de sincronização passa a ser contactado também "se o utilizador ativar a partilha familiar", sempre só com dados cifrados no dispositivo.
- `/privacidade`, secção 11 do `PLAN.md` e decisão na secção 16.
- Nada de novo na CSP (o servidor já está em `connect-src`).

## Testes

- Servidor: rotas, permissões (o token de leitura não escreve; um membro `pending` ou retirado não lê), convite de uso único e expirado, limites, apagar a conta apaga a partilha, nunca há dados em claro.
- Chaves: embrulhar e desembrulhar, impressão digital igual nos dois lados, rotação (quem saiu não decifra os novos, quem fica decifra).
- Envio: só as tabelas escolhidas, tombstones, retirar uma tabela, dono com sincronização por nuvem e por nenhuma, dois dispositivos do dono.
- Familiar: receção, repositórios recusam escritas, perfil retirado.
- e2e (Playwright, dois contextos): o dono convida, o familiar aceita, o dono aprova, o familiar vê uma fatura nova e não tem botões para a alterar.

---

# Ordem de trabalho

**Parte A**
1. Leitura tolerante de bens sem garantia (publicar primeiro).
2. Modelo, `warrantyStatus`, alertas e testes de domínio.
3. Fotografias: `image.ts`, `exif.ts`, gravar e apagar, cópias de segurança.
4. Ecrãs: separador, filtros, formulário, detalhe, retirar; formulário do gasto e bloco em Faturas.
5. Inventário do recheio (impressão e CSV).
6. Demonstração, e2e, documentação (`PLAN.md`, decisões).
7. Libertar o espaço das fotografias (e faturas) apagadas: apagar o ficheiro cifrado quando nenhum registo o usa, também no servidor, na nuvem e nos outros dispositivos (pedido a 2026-12-12; hoje só se tira a ligação).

**Parte B**
1. Servidor: migração, rotas, permissões e testes.
2. Chaves e protocolo (`src/share/crypto.ts`), com testes.
3. Envio pelo dono e ecrã "Partilhar com a família" (convite, aprovação, membros).
4. Familiar: aceitar o convite, perfil partilhado e receção.
5. Só leitura: guarda nos repositórios e passagem por todas as páginas (`useReadOnly`).
6. Retirar o acesso com rotação de chave; deixar de partilhar.
7. Privacidade (regra 1, `/privacidade`), e2e e decisões.

# Decisões (2026-12-12)

1. **Aprovação pelo dono obrigatória**, com o código de verificação nos dois ecrãs.
2. **Acesso retirado**: o perfil do familiar apaga-se sozinho ao fim de 30 dias (ou antes, se ele carregar em "Apagar este perfil").
3. **Receitas partilhadas por omissão**, como o resto; o dono pode desligá-las.
4. **Originais partilhados contam para a quota de originais do dono.**
5. **Categorias dos bens**: as seis da lista; acrescentam-se outras quando for preciso.
