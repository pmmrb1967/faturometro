# PLAN.md — Faturómetro

> Plano do MVP. Documento vivo: atualizar as caixas de verificação e a secção "Decisões" à medida que o projeto avança.

---

## 1. Visão

Aplicação web gratuita (PWA), **local-first**, para uma família acompanhar as faturas domésticas — telecomunicações, eletricidade, gás e água —, detetar aumentos e fins de fidelização, e comparar a eletricidade com as ofertas de mercado publicadas pela ERSE.

A IA é **opcional** e funciona com a chave de API do próprio utilizador (BYOK). Sem chave, a app continua útil: leitura do QR fiscal, parsers determinísticos e introdução manual.

## 2. Princípios (não negociáveis)

1. **Os dados ficam no dispositivo.** IndexedDB no browser, cifrado com a palavra-passe da conta local. Só saem do dispositivo se o utilizador ativar a sincronização, e nesse caso cifrados ponta a ponta: o servidor nunca vê dados em claro.
2. **Útil sem IA.** QR fiscal → parser → formulário manual. A IA é um acelerador, não uma dependência.
3. **A IA escreve parsers; não lê todas as faturas.** Layouts conhecidos são extraídos por código determinístico e gratuito. A IA só entra em layouts desconhecidos ou quando a validação falha.
4. **Validação cruzada sempre.** Qualquer extração (parser ou IA) é confrontada com o total do QR fiscal.
5. **Nunca commitar faturas reais nem fixtures feitas a partir delas.** As fixtures reais anonimizadas ficam em `fixtures/private/` (só local); no repositório só entram fixtures sintéticas.
6. **Neutralidade.** Sem comissões, sem afiliados no MVP.

## 3. Âmbito do MVP

**Dentro**
- Upload de PDF e fotografia de fatura em papel
- Leitura do QR fiscal (todas as faturas portuguesas)
- Parsers para os layouts P1 (secção 4)
- Registo de contratos (fornecedor, serviço, fidelização)
- Histórico e gráficos por contrato
- Alertas: fim de fidelização, aumentos, leituras estimadas, fatura em falta
- Comparação de eletricidade com ofertas ERSE (ciclo simples e bi-horário)
- IA BYOK (Anthropic) para extração, explicação de faturas e redação de cartas
- Exportação/importação (ZIP com JSON + PDFs)
- PWA instalável, funciona offline
- Interface responsiva: instalável como app no telemóvel (Android e iOS) e utilizável como website no PC, com o mesmo código
- PDFs protegidos por palavra-passe (ex.: Repsol, cuja palavra-passe é o NIF do titular)
- Landing page pública que explica a app, com entrada e registo
- Conta local (email + palavra-passe) que cifra os dados no dispositivo; vários perfis no mesmo browser
- Sincronização opcional entre dispositivos (telemóvel ↔ PC), cifrada ponta a ponta, escolhida pelo utilizador (secção 11)

**Fora (pós-MVP)**
- Ingestão por email (desenho já definido — secção 12)
- Comparação de telecomunicações e gás com o mercado
- Seguros (auto, casa, vida, …): leitura de apólices, radar de renovações e sugestão de alternativas com coberturas semelhantes e mais económicas (ver secção 15 — fonte de ofertas por confirmar)
- Notificações push (exigem servidor)

## 4. Layouts a cobrir

> Os NIF dos fornecedores **não** devem ser escritos de memória: obtêm-se do campo `A` do QR das faturas reais recolhidas na Fase 0 e registam-se em `src/parsers/registry.ts`.

### P1 — MVP (11 layouts)

| # | Fornecedor | Setor | Porquê primeiro |
|---|---|---|---|
| 1 | MEO | Telecom | Maior quota; fidelizações 24 meses |
| 2 | NOS | Telecom | Idem |
| 3 | Vodafone | Telecom | Idem |
| 4 | DIGI | Telecom | Entrante recente; utilizadores sensíveis a preço |
| 5 | EDP Comercial | Eletricidade | Maior comercializador do mercado livre |
| 6 | SU Eletricidade | Eletricidade | Mercado regulado; referência de comparação |
| 7 | Endesa | Eletricidade | Quota relevante |
| 8 | Iberdrola | Eletricidade | Quota relevante |
| 9 | Galp | Eletricidade (+ gás) | Muitas ofertas duais |
| 10 | Goldenergy | Eletricidade (+ gás) | Quota relevante |
| 11 | Repsol | Eletricidade | Já há amostras reais; PDF protegido por palavra-passe |

### Outras despesas (setor `other`, só acompanhamento)
Despesas sem alternativas de mercado a comparar (ex.: portagens Via Verde): entram pelo QR fiscal (total, IVA, data, fornecedor) e aparecem no histórico e nos alertas de aumento/fatura em falta, mas ficam fora do comparador. Parser dedicado só se o QR não bastar. A Via Verde tem leitor e setor próprio, "Transportes" (`transport`): o extrato junta as faturas de vários emitentes num só contrato, por consumo (sem alerta de aumento; decisão de 2026-11-06).

### Amostras reais disponíveis (`samples/`)
- NOS (telecom, P1) — 3 faturas; QR na página 1; NIF emitente (campo A) `502604751`
- Repsol (eletricidade + gás, fatura dual, P1; PDF protegido por palavra-passe = NIF do titular) — 3 faturas; QR na página 2; NIF emitente `500246963`. Um documento traz duas faturas (luz e gás), cada uma com o seu ATCUD
- Via Verde (portagens e estacionamento, setor `transport` desde 2026-11-06; antes `other`) — 3 extratos + 3 detalhes. **Cada extrato agrupa várias faturas de emitentes diferentes** (Brisa, Infraestruturas de Portugal, AEDL, Empark, CPE, Placegar, Via Verde Portugal…), cada uma com QR desenhado com fonte de código de barras; a ingestão lê todos os QR do extrato. O detalhe não tem QR e contém o histórico de passagens (local, data, hora)

Faltam amostras dos restantes layouts P1.

### P2 — logo a seguir ao MVP
- Eletricidade: Plenitude, Coopérnico, Luzboa, outros com quota relevante
- Gás natural: layouts de gás de EDP, Galp e Goldenergy (se diferirem da eletricidade)
- Água: entidades gestoras dos utilizadores reais (só acompanhamento de consumo e custo — não há mercado)
  - [x] Indaqua Matosinhos (parser `indaqua`, 2026-10-14; inclui a fatura de resíduos do Município de Matosinhos no mesmo documento)

### P3 — futuro
- Apólices de seguro (auto, casa, vida associada a crédito)

### Campos a extrair por setor

**Comuns (todas as faturas)** — fornecedor, n.º de cliente/conta, n.º do documento, data de emissão, período de faturação (início/fim), data-limite de pagamento, total, IVA, referência MB/débito direto.

**Telecomunicações**
- Nome do tarifário/pacote
- Mensalidade base, serviços adicionais, equipamentos, descontos (cada um como linha)
- Consumos extra-plafond (chamadas, dados, roaming)
- Data de fim de fidelização (quando presente; senão, pedida ao utilizador uma vez por contrato)

**Eletricidade**
- CPE
- Potência contratada (kVA)
- Ciclo horário (simples, bi-horário, tri-horário) e tipo (diário/semanal)
- Consumo kWh por período (vazio, fora de vazio, cheias, ponta)
- Tipo de leitura (real, estimada, comunicada pelo cliente)
- Preço da energia €/kWh por período, preço da potência €/dia
- Taxas e contribuições (CAV, IEC, taxa DGEG) como linhas
- Indicação de tarifa social

**Gás natural** — CUI, escalão, consumo em m³ e kWh, fator de conversão, preços do termo fixo e da energia, tipo de leitura.

**Água** — consumo m³, escalões aplicados, linhas de água, saneamento e resíduos, tipo de leitura.

## 5. Arquitetura

```
┌──────────────────────── Browser (PWA) ────────────────────────┐
│                                                                │
│  Upload PDF / Foto ─► Pipeline de ingestão ─► Revisão ─► Dexie │
│                        │                                       │
│                        ├─ QR fiscal (zxing-wasm)               │
│                        ├─ Parsers determinísticos (pdf.js)     │
│                        └─ IA BYOK ──────────► api.anthropic.com│
│                                                                │
│  Motor de alertas ◄── Dexie ──► Comparador ERSE ◄── JSON ERSE  │
└────────────────────────────────────────────────────────────────┘
                                        ▲
Servidor estático (Cloudflare Pages) ───┘  app + /data/erse-offers.json
GitHub Action semanal ─► scripts/erse-sync.ts ─► atualiza o JSON
```

O único backend próprio é o servidor de sincronização opcional (secção 11), que só guarda contas e dados cifrados. Alojamento: plano gratuito da Cloudflare (Pages para a app e landing; Workers + D1 + R2 para a sincronização). A API não depende do fornecedor, para se poder mudar (ex.: Hetzner) se os limites gratuitos deixarem de chegar.

Limites do plano gratuito (2026-10, a reconfirmar na Fase 4): Workers 100 000 pedidos/dia e 10 ms de CPU por pedido; D1 5 GB, 5 M linhas lidas/dia, 100 000 linhas escritas/dia (acima disso os pedidos falham); R2 10 GB, 1 M escritas e 10 M leituras/mês, sem custos de saída. Consequências para o desenho:
- O servidor não faz hashing lento de palavras-passe (não cabe em 10 ms): o cliente deriva a chave de autenticação com KDF forte e o servidor guarda só SHA-256 dessa chave (alta entropia).
- Sincronização incremental e em lote, para poupar pedidos e escritas.
- PDFs sincronizados são opcionais (10 GB partilhados por todos os utilizadores).
- Localização dos dados na UE (jurisdição/localização de D1 e R2) a confirmar.

## 6. Pipeline de ingestão

### Etapa 0 — Entrada
- Upload de um ou vários PDFs (drag-and-drop)
- Fotografia com a câmara (`<input type="file" accept="image/*" capture>`)
- Android: Web Share Target ("Partilhar → Faturómetro")

### Etapa 0b — PDF protegido por palavra-passe
- pdf.js deteta a proteção (`PasswordException`).
- Se o utilizador tiver guardado o seu NIF nas definições (apenas local), tentar primeiro com ele; senão, ou se falhar, pedir a palavra-passe.
- A palavra-passe nunca é guardada além do NIF opcional nas definições; o hash de deduplicação é do ficheiro original.
- `scripts/anonymize-fixture.ts` recebe a palavra-passe por variável de ambiente (`FIXTURE_PDF_PASSWORD`), nunca por ficheiro commitado.

### Etapa 1 — Deduplicação
- SHA-256 do ficheiro. Se já existir, avisar e parar.
- Após o QR: chave secundária `NIF emitente + identificação do documento (campo G)`.

### Etapa 2 — QR fiscal
1. PDF: renderizar cada página com pdf.js a escala 2–3 para canvas; tentar descodificar com zxing-wasm. Parar na primeira página com QR válido.
2. Imagem: descodificar diretamente; se falhar, tentar com rotação e aumento de contraste.
3. Interpretar a string: campos `chave:valor` separados por `*`.
4. Validar: campos obrigatórios presentes, data válida, total numérico.
5. Se não houver QR (faturas antigas, digitalizações más), continuar sem ele e marcar `qrStatus = 'missing'`.

**Campos do QR fiscal relevantes** (confirmar contra a especificação técnica oficial da AT antes de implementar):

| Campo | Conteúdo |
|---|---|
| A | NIF do emitente |
| B | NIF do adquirente |
| D | Tipo de documento (FT, FR, NC, …) |
| E | Estado do documento |
| F | Data do documento (AAAAMMDD) |
| G | Identificação única do documento |
| H | ATCUD |
| I1–I8 | Espaço fiscal e bases/IVA por taxa (Continente) |
| J*, K* | Idem para Açores e Madeira |
| N | Total de impostos |
| O | Total do documento com impostos |

Notas de crédito (`D = NC`) entram como valores negativos.

### Etapa 3 — Identificação do fornecedor
1. NIF do emitente (campo A) → `registry.ts` → parser.
2. Sem QR: impressão digital do texto (expressões características do layout) → parser.
3. Sem correspondência → layout desconhecido → Etapa 6 (IA) ou Etapa 7 (manual).

### Etapa 4 — Parser determinístico
- Entrada: `TextItem[]` do pdf.js (`getTextContent`) com texto e coordenadas, normalizado (espaços, vírgula decimal, `€`).
- Cada parser exporta `detect()`, `parse()`, `version` e os setores suportados.
- Saída: `Partial<ExtractedInvoice>` com **confiança por campo** (`high` / `low`).
- Parser que lança exceção nunca bloqueia a ingestão: regista o erro e passa à etapa seguinte.

### Etapa 5 — Validação cruzada
- Total extraído = campo `O` do QR (tolerância 0,01 €)
- Soma de IVA extraída = campo `N` do QR (tolerância 0,01 €)
- Início do período ≤ fim do período ≤ data de emissão + 5 dias
- Eletricidade: soma dos consumos por período = consumo total, quando ambos existem

Falha em qualquer verificação → `validation = 'failed'` e os campos envolvidos passam a confiança `low`.

### Etapa 6 — IA (opcional)
Corre apenas se houver chave configurada **e**: layout desconhecido, validação falhada, ou campos obrigatórios em falta. Por defeito pede confirmação antes de enviar ("Enviar esta fatura para a Anthropic? Custo estimado: ~X cêntimos"). Definição opcional: "enviar automaticamente".

- Envia o PDF como bloco `document` (ou a imagem), com instruções e um esquema JSON via tool use.
- Resposta validada com zod. Inválida → uma nova tentativa com o erro; depois desiste.
- Resultado passa de novo pela Etapa 5 (validação com o QR).

### Etapa 7 — Formulário manual
Pré-preenchido com tudo o que já foi extraído. Pede só os campos em falta, por setor.

### Etapa 8 — Revisão
- Primeira fatura de cada contrato: revisão obrigatória.
- Seguintes: revisão só se houver campos com confiança `low`.
- Correções do utilizador ficam registadas em `fieldCorrections` (ajudam a melhorar parsers — apenas localmente).

### Etapa 9 — Pós-processamento
- Associar a contrato existente (NIF + n.º de cliente/CPE) ou criar novo
- Recalcular alertas
- Guardar o PDF original como Blob (opcional por definição, para poupar espaço)

## 7. Esquema de dados (Dexie)

Convenções: valores monetários em **cêntimos inteiros**; datas em ISO `YYYY-MM-DD`; IDs com `crypto.randomUUID()`.

```ts
type Sector = 'telecom' | 'electricity' | 'gas' | 'water' | 'other';
type Confidence = 'high' | 'low';
type Source = 'qr' | 'parser' | 'ai' | 'manual';

interface Provider {
  id: string;
  nif: string;                // campo A do QR
  name: string;
  sectors: Sector[];
  parserId?: string;
}

interface Contract {
  id: string;
  providerId: string;
  sector: Sector;
  label: string;              // "Internet casa", "Luz"
  customerNumber?: string;
  supplyPointId?: string;     // CPE (luz) ou CUI (gás)
  tariffName?: string;
  loyaltyEndDate?: string;    // fim de fidelização
  electricity?: {
    powerKva: number;
    cycle: 'simple' | 'bi' | 'tri';
    cycleType?: 'daily' | 'weekly';
    socialTariff: boolean;
  };
  active: boolean;
  createdAt: string;
}

interface Invoice {
  id: string;
  contractId: string;
  providerId: string;
  fileHash: string;
  docType: string;            // FT, FR, NC…
  docId?: string;             // campo G
  atcud?: string;
  issueDate: string;
  periodStart?: string;
  periodEnd?: string;
  dueDate?: string;
  totalCents: number;
  vatCents?: number;
  qrStatus: 'ok' | 'missing' | 'invalid';
  validation: 'passed' | 'failed' | 'not_checked';
  sources: Partial<Record<string, Source>>;          // origem de cada campo
  confidence: Partial<Record<string, Confidence>>;
  parserId?: string;
  parserVersion?: string;
  createdAt: string;
}

interface InvoiceLine {
  id: string;
  invoiceId: string;
  kind: 'base_fee' | 'addon' | 'equipment' | 'discount' | 'usage'
      | 'energy' | 'power' | 'tax' | 'other';
  description: string;
  amountCents: number;
  quantity?: number;
  unit?: 'kWh' | 'm3' | 'day' | 'month' | 'min' | 'GB';
  unitPrice?: number;         // €/unidade, até 6 casas decimais
  period?: 'empty' | 'off_empty' | 'full' | 'peak'; // vazio, fora vazio, cheias, ponta
}

interface Reading {           // energia, gás, água
  id: string;
  invoiceId: string;
  contractId: string;
  period?: InvoiceLine['period'];
  quantity: number;
  unit: 'kWh' | 'm3';
  readingType: 'real' | 'estimated' | 'customer';
  dateFrom: string;
  dateTo: string;
}

interface StoredDocument {
  id: string;
  invoiceId?: string;
  fileHash: string;
  mime: string;
  blob: Blob;
  addedAt: string;
}

interface Alert {
  id: string;
  contractId: string;
  kind: 'loyalty_ending' | 'price_increase' | 'estimated_readings'
      | 'missing_invoice' | 'cheaper_offer';
  severity: 'info' | 'warning';
  message: string;
  data?: Record<string, unknown>;
  createdAt: string;
  dismissedAt?: string;
}

interface FieldCorrection {
  id: string;
  invoiceId: string;
  field: string;
  extracted: unknown;
  corrected: unknown;
  source: Source;
  createdAt: string;
}

interface Settings {           // registo único, id = 'settings'
  id: 'settings';
  aiProvider?: 'anthropic';
  aiApiKey?: string;           // opcionalmente cifrada com passphrase
  aiModel?: string;
  aiAutoSend: boolean;
  ownNif?: string;             // NIF do titular, para abrir PDFs protegidos (só local)
  keepOriginalFiles: boolean;
  priceIncreaseThresholdPct: number;   // default 5
  loyaltyAlertDays: number[];          // default [60, 30, 7]
}
```

Índices Dexie (v1):

```ts
db.version(1).stores({
  providers: 'id, nif',
  contracts: 'id, providerId, sector, active',
  invoices: 'id, contractId, providerId, &fileHash, issueDate, [providerId+docId]',
  invoiceLines: 'id, invoiceId',
  readings: 'id, invoiceId, contractId, dateTo',
  documents: 'id, invoiceId, &fileHash',
  alerts: 'id, contractId, kind, dismissedAt',
  fieldCorrections: 'id, invoiceId',
  settings: 'id',
});
```

Qualquer alteração ao esquema = nova versão Dexie com migração e teste.

## 8. Comparador de eletricidade (ERSE)

- A ERSE disponibiliza as ofertas comerciais do simulador em formato de base de dados.
- **Fase 0:** confirmar URL, formato, frequência de atualização e condições de reutilização dos dados.
- `scripts/erse-sync.ts` descarrega, normaliza e grava `public/data/erse-offers.json` com data de versão. GitHub Action semanal faz commit se houver alterações.
- A app mostra sempre a data dos dados ("ofertas ERSE de AAAA-MM-DD").

**Cálculo anual estimado por oferta**
```
custo = preço_potência_dia × 365
      + Σ (consumo_anual_período × preço_energia_período)
      + taxas fixas
      + IVA (regras específicas da eletricidade — tabela configurável)
```
- Consumo anual: soma dos últimos 12 meses de `readings`; se houver menos, extrapolar e indicar a incerteza.
- Distribuição por período (vazio/fora de vazio): a real, se o ciclo atual for bi-horário; senão, perfil típico configurável com aviso.
- Com os consumos da E-Redes importados (pelo menos 330 dos últimos 365 dias), o consumo anual e a divisão por período vêm deles, para todos os ciclos (`docs/eredes-xlsx.md`).
- As regras de IVA e taxas em vigor têm de ser confirmadas e cobertas por testes com faturas reais (o cálculo da fatura atual tem de bater com o total real ± 2%).
- Mostrar: custo atual estimado, 5 ofertas mais baratas, poupança anual, condições relevantes (fidelização, débito direto, fatura eletrónica, descontos só para novos clientes).
- Linguagem: "estimativa", nunca "poupança garantida".

**Gás (2026-10-14):** ofertas `GN` e `DUAL` da ERSE por escalão (preços do mercado livre iguais em todo o país); tarifa regulada por distribuidor (ORD), escolhido pelo utilizador; IVA em `docs/gas-vat.md`; encargos comuns (termo fixo das redes, TOS, IEC, descontos sociais) da última fatura de gás sem acertos de estimativas anteriores; separador "Luz + gás" com a melhor combinação separada e as ofertas conjuntas.

## 9. Alertas

| Alerta | Regra |
|---|---|
| Fim de fidelização | 60, 30 e 7 dias antes de `loyaltyEndDate` |
| Aumento de preço | Mensalidade base > anterior, ou total > média dos 3 meses anteriores + limiar % |
| Leituras estimadas | 3 ou mais faturas seguidas com leitura estimada |
| Fatura em falta | Contrato ativo sem fatura há mais de 40 dias |
| Oferta mais barata | Poupança estimada ≥ 30 €/ano (configurável) |

Notificações apenas dentro da app no MVP; um contador no ícone da PWA via Badging API, quando suportada.

## 10. IA (BYOK)

- **Fornecedor inicial:** Anthropic. Abstração `AiProvider` para adicionar outros depois.
- **Desde 2026-11-14:** quatro opções nas Definições, como no Prazómetro: IA gratuita (Workers AI pelo servidor, por defeito, sem chave nem conta, 10 leituras por dispositivo e por dia), Gemini com chave própria, Claude com chave própria, ou sem IA. Ver a decisão de 2026-11-14 na secção 16.
- **Chamadas diretas do browser**, com `dangerouslyAllowBrowser: true` no SDK. A chave nunca passa por servidor nosso.
- **Guardar a chave:** IndexedDB, dentro dos dados do perfil, cifrada com a chave da conta local (secção 11).
- **Modelo configurável;** por defeito o modelo mais económico que extraia com fiabilidade (avaliar na Fase 5 com `pnpm ai:eval`). Candidatos e preços de tabela (USD por milhão de tokens, entrada/saída, verificados a 2026-10-13): Haiku 5.5 0,10/0,50; Sonnet 5.5 2/10; Opus 5.5 4/20.
- **Usos:**
  1. Extração estruturada (tool use + zod)
  2. "Explica-me esta fatura" / "porque subiu?" — com contexto das últimas faturas do contrato
  3. Redação de cartas: pedido de renegociação, denúncia de contrato, reclamação de leitura estimada
- **Transparência:** mostrar sempre o que vai ser enviado e o custo estimado; registar tokens usados por chamada (só localmente).
- **Ferramenta de desenvolvimento (não incluída na app):** `scripts/generate-parser.ts` — recebe uma fixture anonimizada de um layout novo e pede ao Claude uma proposta de parser + testes, para revisão humana.

## 11. Privacidade e segurança

- CSP restritiva: `connect-src 'self' https://api.anthropic.com https://generativelanguage.googleapis.com <origem do servidor de sincronização> https://cloudflareinsights.com` (este último só para as estatísticas da página inicial e da de privacidade).
- Sem analytics com dados pessoais; se houver métricas, apenas agregadas e sem cookies.
- `samples/` (faturas reais) está no `.gitignore`.
- `scripts/anonymize-fixture.ts`: converte um PDF real numa fixture JSON de `TextItem[]` com NIF, nomes, moradas, CPE, IBAN e n.º de cliente substituídos por valores fictícios coerentes (mesmo comprimento e formato).
- Exportação completa em ZIP; botão "apagar todos os dados".
- Aviso ao utilizador (sem sincronização): os dados vivem neste browser; limpar dados do site apaga tudo; fazer exportações regulares.

### Contas locais
- Registo com email (identificador) e palavra-passe; tudo no dispositivo, sem servidor.
- Chave derivada da palavra-passe (WebCrypto: PBKDF2-SHA256 com sal aleatório, ou Argon2id via WASM — decidir na Fase 1) → chave mestra aleatória AES-GCM que cifra os dados do perfil. Mudar a palavra-passe só re-cifra a chave mestra.
- Cada perfil tem a sua base Dexie. Os campos indexados ficam limitados a IDs, datas e hashes; o resto do registo vai cifrado.
- A chave só existe em memória; bloqueio automático após inatividade (configurável).
- Sem recuperação de palavra-passe: na criação, mostrar uma **chave de recuperação** para guardar e explicar que sem ela os dados se perdem.
- Esquema preparado para sincronizar desde a v1: `updatedAt` em todos os registos e tombstones (`deletedAt`) em vez de apagar.

### Sincronização opcional (cifrada ponta a ponta)
- Desligada por defeito; o utilizador escolhe "só neste dispositivo" ou "sincronizar entre dispositivos" e pode mudar a qualquer momento. Desligar apaga os dados do servidor.
- Da palavra-passe derivam-se duas chaves independentes: uma de autenticação (o servidor guarda só um hash dela) e uma de cifra (nunca sai do dispositivo).
- O servidor guarda: email, hash de autenticação, a chave mestra cifrada, e registos cifrados com ID, versão e data. Nunca dados em claro.
- PDFs originais: sincronização opcional, também cifrados (armazenamento de objetos compatível com S3).
- Conflitos: last-write-wins por registo, com `updatedAt` e versão do servidor.
- RGPD: política de privacidade, exportação e apagamento da conta pelo próprio utilizador.

### Partilha familiar (só consulta)
- Desligada por defeito; o dono escolhe os grupos de dados (faturas e contratos, gastos, receitas, bens). Definições, chaves da IA, avisos e correções nunca saem. Fotografias e originais dos registos partilhados vão selados com a chave da partilha, com o id do documento (aleatório) e não o hash do ficheiro.
- Canal próprio no servidor da sincronização, independente da sincronização do dono: registos selados no dispositivo com a chave da partilha (AES-GCM, AAD com tabela, id e versão da chave); o servidor guarda id, tipo, datas, versão da chave e o conteúdo cifrado. Conta para a cota do dono.
- Familiar sem conta nem email: perfil local com palavra-passe própria e um par de chaves ECDH P-256; a chave da partilha chega-lhe embrulhada para a chave pública dele. Token de leitura que não escreve.
- Convite de uso único (7 dias, só o hash do código no servidor); aprovação com um código de 12 algarismos tirado da chave pública, igual nos dois ecrãs.
- Retirar o acesso troca a chave (só quem fica a recebe); o servidor esquece o familiar 30 dias depois e o perfil dele apaga-se sozinho também ao fim de 30 dias. Deixar de partilhar e apagar a conta apagam a partilha do servidor.

## 12. Ingestão por email (pós-MVP — desenho de referência)

Opcional e desligada por defeito.
1. Ao ativar, o browser gera um par de chaves (WebCrypto). A privada fica no dispositivo; a pública vai para o servidor com um endereço aleatório (`x7k2p9@faturas.<domínio>`).
2. Cloudflare Email Routing + Email Worker: aceita só anexos PDF (limite de tamanho, opcionalmente só de domínios conhecidos), cifra em memória com a chave pública, guarda só o blob cifrado (R2/KV). O corpo do email nunca é gravado.
3. A app recolhe, decifra localmente, processa pelo pipeline normal, e o servidor apaga. Blobs não recolhidos expiram em 30 dias.
4. Endereço regenerável; texto claro na ativação sobre a passagem pelo servidor.
5. Não usar OAuth do Gmail nem IMAP.
6. Pedido do utilizador (2026-10-13): recolher automaticamente as faturas do(s) email(s) pessoal(ais), com autorização. Mantém-se o reencaminhamento (regra de reencaminhamento no email do utilizador para o endereço da app) em vez de acesso à caixa de correio: o acesso por OAuth ao Gmail exige uma auditoria de segurança paga às apps que leem email e daria acesso a todo o correio. Confirmar na altura se os fornecedores enviam o PDF em anexo ou só uma ligação para a área de cliente.

## 13. Fases e tarefas

### Fase 0 — Preparação
- [x] Criar repositório, `pnpm create vite` (React + TS), ESLint, Prettier, Vitest
- [x] Recolher faturas reais para `samples/` — NOS, Repsol, Via Verde (3 de cada); restantes P1 por obter (só com consentimento)
- [x] Confirmar especificação do QR fiscal (documento oficial da AT) e guardar resumo em `docs/qr-fiscal.md`
- [x] Confirmar fonte, formato e condições de reutilização dos dados da ERSE; resumo em `docs/erse-data.md` (em aberto: IVA nos preços, licença formal)
- [x] Escrever `scripts/anonymize-fixture.ts` (palavra-passe via `FIXTURE_PDF_PASSWORD`; termos sensíveis em `samples/anonymize.local.json`)
- **Concluída quando:** existem fixtures anonimizadas (locais) para os layouts com amostras disponíveis e os dois documentos de referência. Os layouts P1 sem amostras ficam cobertos por QR + manual (+ IA) até haver PDFs cedidos com consentimento.

### Fase 1 — Núcleo local + QR
- [x] Landing page (o que é, privacidade, como funciona, instalar no telemóvel) e rotas (`/` landing, `/app` aplicação)
- [x] Conta local: registo, entrada, bloqueio, chave de recuperação, vários perfis (secção 11)
- [x] Esquema Dexie v1 (com `updatedAt`/`deletedAt`, campos sensíveis cifrados) e camada de repositórios (`src/db/`)
- [x] Upload de PDF/imagem, hash e deduplicação (ficheiro e NIF emitente + campo G); PDFs com palavra-passe (NIF guardado nas definições)
- [x] Renderização com pdf.js e leitura de **todos** os QR de todas as páginas (zxing-wasm, WASM incluído na app, sem CDN)
- [x] Parser da string QR + testes (7 exemplos da AT; fixtures privadas localmente)
- [x] Formulário manual (o mesmo formulário serve de revisão; campos do QR bloqueados)
- [x] Ecrã de revisão (uma por documento/QR; fornecedor por NIF, contrato existente ou novo)
- [x] Lista de contratos e faturas
- **Concluída quando:** qualquer fatura portuguesa com QR entra na app com total, IVA, data e fornecedor corretos, sem IA.

### Fase 2 — Parsers P1
- [x] Infraestrutura: `ParserContext`, utilitários de texto/coordenadas, registo por NIF e fingerprint (guia em `docs/parsers.md`)
- [x] Validação cruzada (Etapa 5), ligada à entrada de faturas (linhas, leituras e dados do contrato guardados)
- [ ] Parsers telecom: MEO ✅, NOS ✅, DIGI ✅, Vodafone (sem amostras)
- [ ] Parsers eletricidade: EDP Comercial, SU Eletricidade, Endesa, Iberdrola, Galp, Goldenergy, Repsol ✅ (luz e gás) — restantes sem amostras
- [x] Fixtures sintéticas por layout em `fixtures/<providerId>/` (estrutura real, valores inventados e coerentes com o QR), para o CI — `scripts/synthetic-fixtures.ts`
- [x] Testes de cada parser contra todas as fixtures do layout (sintéticas + privadas, quando existem); `FIXTURES_PUBLIC_ONLY=1` simula o CI
- **Concluída quando:** ≥ 95% das fixtures P1 passam a validação cruzada com todos os campos obrigatórios.

### Fase 3 — Histórico, alertas e comparador
- [x] Gráficos por contrato (valor de cada fatura; kWh faturados na luz e no gás), página de contrato com data de fim de fidelização editável
- [x] Botão "Sair" visível (pedido do utilizador: antes chamava-se "Bloquear")
- [x] Motor de alertas (secção 9) + testes; avisos na página Início, dispensáveis
- [x] `scripts/erse-sync.ts` + GitHub Action semanal (e CI com typecheck, lint, testes e build)
- [x] Comparador de eletricidade (secção 8), validado contra faturas reais: as 3 faturas de luz reconstruídas a ± 2 %; alerta "oferta mais barata" (≥ 30 €/ano, configurável)
- **Concluída quando:** o custo estimado da oferta atual bate com as faturas reais ± 2% em todas as fixtures de eletricidade.

### Fase 4 — Sincronização opcional
- [x] Reconfirmar limites do plano gratuito da Cloudflare e localização dos dados na UE (2026-10-13, secção 15b)
- [x] Servidor: contas (email + hash de autenticação), API de sincronização de registos cifrados (`server/`, Worker + D1; testado em node:sqlite e no workerd local)
- [x] Sincronização dos PDFs cifrados, opcional por dispositivo: numa segunda base D1 (sem cartão, em vez de R2), em blocos de texto base64; quota de 50 MB por conta e 450 MB no total; "Abrir original" nas faturas (descarrega a pedido)
- [x] Cliente: ativar/desativar sincronização, envio e receção incrementais, resolução de conflitos (última alteração ganha), entrada num dispositivo novo, sincronização automática (abertura, 5 min, ao voltar a ligação)
- [x] Apagar conta e dados do servidor
- [x] Política de privacidade (página `/privacidade`, Fase 6)
- [x] Mudança de palavra-passe (Definições → Conta), local e no servidor; os outros dispositivos perdem a sessão e pedem a nova palavra-passe, que passa também a ser a local; a recuperação com a chave de recuperação atualiza o servidor quando possível
- [x] Publicar o servidor na Cloudflare (secção 15b)
- [x] Testes: o servidor nunca recebe dados em claro (teste automático com dois dispositivos; verificado também no D1 local)
- **Concluída quando:** uma fatura adicionada no telemóvel aparece no PC, e o servidor só contém dados cifrados.

### Fase 5 — IA BYOK
- [x] Ecrã de definições com chave, modelo, teste de ligação, envio automático e uso do mês (registo local, Dexie v4)
- [x] Extração por IA com saída estruturada (JSON schema da API) + zod + revalidação QR; mostra o que vai ser enviado e o custo estimado (calculado localmente) antes de enviar
- [x] Avaliação: comparar a extração por IA com os parsers nas fixtures; escolher modelo por defeito (2026-10-13, ver decisões)
- [x] "Explica-me esta fatura" e cartas (renegociação, denúncia, leituras estimadas), na página do contrato; só dados estruturados, sem identificadores
- [x] `scripts/generate-parser.ts` (`pnpm parser:generate`; propostas em `fixtures/private/proposals/`, para revisão)
- **Concluída quando:** uma fatura de layout desconhecido é extraída por IA e passa a validação com o QR.

### Fase 6 — Polimento e lançamento
- [x] PWA (vite-plugin-pwa): instalação (botão "Instalar app"; passos para Safari), offline, Web Share Target (`public/share-target.js`; ficheiros na cache do browser até serem lidos)
- [x] Exportar/importar ZIP (JSON em claro + originais, sem a chave da IA; o mais recente ganha); apagar tudo (e a conta do servidor, se escolhido)
- [x] CSP e cabeçalhos de segurança (`security-headers.ts` → `dist/_headers` na compilação; testado sem violações com a app completa)
- [x] Página "Privacidade" (`/privacidade`, no rodapé); "Como funciona" é a secção da página inicial
- [x] Deploy (app estática e servidor de sincronização) — antecipado na Fase 4, secção 15b
- [ ] Teste com 5–10 famílias (uso real durante 1 mês)

### Pós-MVP
- [ ] Layouts P2
- [ ] Ingestão por email (secção 12) — **adiada** (2026-10-14): o envio manual melhorado chega para 4–6 faturas por mês; retomar se o teste com famílias mostrar que é um obstáculo
- [x] Envio manual melhorado: vários ficheiros de uma vez (escolher ou arrastar, lidos em fila), arrastar e largar no computador e "Abrir com Faturómetro" (`file_handlers`, app instalada no Chrome/Edge; `src/app/opened-files.ts`, só em memória)
- [x] "Contribuir com este layout": o utilizador envia, com consentimento explícito, só a estrutura anonimizada de um layout desconhecido
- [x] Escolha da IA (2026-11-14): gratuita (Workers AI), Gemini ou Claude com chave própria, ou sem IA; modelo por fornecedor
- [ ] Medir a IA gratuita nas fixtures com o Workers AI verdadeiro (acerto e neurons por fatura), depois de publicar o servidor
- [x] Gás no comparador e total luz + gás (`docs/superpowers/specs/2026-10-14-gas-comparator-design.md`)
- [x] Telecom: comparar no COM.escolha da ANACOM, com a pesquisa preenchida (serviços lidos da fatura, limite = média do que pagas); verificação semanal das ligações no PC do responsável (`docs/anacom-comescolha.md`)
- [x] Seguros (P3) — fases 1 e 2 feitas (recibos; ata de renovação com aviso antes de pagar; condições particulares com coberturas e franquias) e comparação de propostas escritas à mão (2026-10-18)

### Próximas ações (seleção de 2026-10-14)

Escolhidas depois de comparar a app com os simuladores de energia (ERSE, DECO, Selectra, ComparaJá, Poupa Energia), com o COM.escolha, com as apps dos fornecedores e com as apps de finanças. O que distingue o Faturómetro: acompanha ao longo do tempo (não é uma consulta pontual), usa o consumo real, é neutro (sem comissões, código aberto) e os dados ficam no dispositivo. As ações abaixo reforçam isto. As que dependem de dados de referência ficam paradas até o utilizador os dar (regra 6 do `CLAUDE.md`).

**Onda 1 — assentam no que já existe**
- [x] Auditoria da fatura (`src/domain/audit.ts`, secção "O que mudou na última fatura", alerta `invoice_audit`, mensalidade contratada no contrato; a regra sobre aumentos na fidelização continua por confirmar, por isso só se diz "confirma no contrato") ("esta fatura está certa?"): preços cobrados contra os do contrato (`contract-prices.ts`); aumento durante a fidelização; desconto que deixou de aparecer; mensalidade diferente da contratada. *Dados a confirmar:* em que casos um aumento durante a fidelização é permitido
- [x] Acertos de consumos antigos (2026-10-18; `src/domain/prescription.ts`): aviso nas faturas dos últimos 60 dias de luz, gás e telecomunicações que cobram serviços com mais de 6 meses ("podes invocar a prescrição antes de pagar; se pagares, perdes esse direito") e carta "Invocar a prescrição", que cita o artigo 10.º, n.º 1, da Lei n.º 23/96 (exceção à regra das cartas sem leis: a prescrição só conta se for invocada). Fontes: páginas da ERSE (luz e gás) e da ANACOM; a água fica de fora até haver confirmação do regulador
- [x] Calendário sem servidor (`src/domain/calendar.ts`, botão na página Contratos; renovação de seguros entra quando houver seguros): exportar `.ics` com fim de fidelização, renovação de seguros e datas-limite de pagamento, com lembretes, para o calendário do telemóvel (compensa a falta de notificações push sem ligações novas)
- [x] Cartas sem IA (regra 4; `src/features/letters/`, na página de cada contrato; sem citar leis nem prazos): modelos preenchidos com os dados do contrato (renegociação, denúncia do contrato, reclamação de leitura estimada, contestação de aumento) e ligações ao Livro de Reclamações, à ERSE e à ANACOM. A IA continua a poder personalizar

**Onda 2 — diferenciação técnica**
- [x] "Vale a pena sair já?" (2026-10-18; `src/domain/early-exit.ts`, na página dos contratos de telecomunicações com fidelização a decorrer): mensalidades que faltam, máximo que o operador pode cobrar (ANACOM: 50 % no 1.º ano e 30 % no 2.º das mensalidades que faltam, para contratos desde 14-11-2022; 30 % numa nova fidelização sem mudança na instalação; antes disso, o valor do contrato) contra a poupança da oferta nova; o valor indicado pelo operador, se o utilizador o escrever, tem prioridade
- [x] Consumos da E-Redes — **reaberta** (2026-10-22), opcional: importar o ficheiro de 15 minutos do Balcão Digital na página do contrato de luz, com os passos para o obter (`docs/eredes-xlsx.md`); o comparador passa a dividir o consumo real por todas as opções horárias (bi e tri-horária em ciclo diário ou semanal, o mais barato), com os horários atuais ou os de 2027
- [x] Consumos da E-Redes, a seguir (2026-12-14; `src/domain/eredes-check.ts`, desenho em `docs/superpowers/specs/2026-12-14-eredes-invoice-check-design.md`): conferir os kWh de cada fatura com a soma da E-Redes no mesmo período (tabela na secção da E-Redes; alerta no Início com a carta de reclamação de leitura estimada já preenchida); aviso "a partir de 2027 o teu vazio muda" com o conselho de programar as máquinas para depois das 22:30
- [x] Visão anual da casa (`src/domain/household.ts`, secção no Início; "quanto já poupaste" fica para quando houver "mudei de fornecedor" no contrato): custo por mês e por setor, previsão dos próximos 12 meses e "quanto já poupaste" depois de uma mudança registada na app
- [x] "Mudei de fornecedor": terminar um contrato (data, contrato novo ou ligação automática com a primeira fatura de outro fornecedor do mesmo tipo; reativar) e "quanto já poupaste" no contrato novo e no Início (`src/domain/switch-savings.ts`)
- [ ] Ingestão por email (secção 12) — adiada, ver acima

- [x] Lembrete para comunicar a leitura do contador (2026-10-18): os leitores da Indaqua e da Águas do Porto leem o período impresso na fatura da água; aviso no Início 3 dias antes até ao fim do período e evento no calendário `.ics`. A Repsol não imprime o período

- [x] Consumos fora do pacote nas telecomunicações (2026-10-18): o leitor da NOS lê os "Consumos adicionais" (roaming, tráfego extra), que entram na auditoria da fatura e no alerta; carta "Bloquear serviços pagos à parte" (barramento de serviços de valor acrescentado e, se possível, do roaming de dados), sem citar leis. MEO e DIGI quando houver faturas com estes consumos
- [x] Cópia automática para uma pasta (2026-11-21): no Chrome e no Edge de computador, a app grava sozinha (diária, semanal ou mensal) a cópia de segurança numa pasta escolhida, guarda as últimas 3, 5 ou 10 e importa-as; cifrada por omissão com a chave da conta (abre com a palavra-passe ou a chave de recuperação). Desenho em `docs/superpowers/specs/2026-11-21-auto-backup-design.md`
- [x] Sincronização e cópias no OneDrive do utilizador (2026-11-21), a opção recomendada; o servidor do Faturómetro fica como alternativa com espaço limitado. Pasta da app (Aplicações/Faturómetro): `conta.json` com a chave embrulhada, ficheiros de alterações por dispositivo com compactação, originais e cópias automáticas, tudo cifrado no dispositivo. Mudança do servidor para o OneDrive com opção de apagar os dados do servidor; ligação de administrador. Desenho em `docs/superpowers/specs/2026-11-21-cloud-sync-onedrive-design.md`; registo da app na Microsoft em `docs/onedrive.md`. App registada na Microsoft (2026-11-21); testado em `localhost` com uma conta Microsoft pessoal: ligar, ficheiros na pasta da app, entrada noutro browser e cópia automática no OneDrive. *Falta:* testar na app publicada, com um telemóvel
- [x] Google Drive e Dropbox na sincronização e nas cópias (2026-11-21), ao lado do OneDrive: um botão por serviço nas Definições, na entrada noutro dispositivo e na mudança a partir do servidor. Desenho em `docs/superpowers/specs/2026-11-21-cloud-google-dropbox-design.md`; registo das apps em `docs/dropbox.md` e `docs/google-drive.md` (índice em `docs/cloud.md`). *Falta:* registar as duas apps, pôr os secrets da Google no Worker e testar com contas reais

**Onda 3 — novos setores e apoios**
- [x] Seguros, versão mínima (2026-10-14: setor `insurance`, parser `generali` do Fatura/Recibo, aviso e calendário de renovação, subida do prémio, auditoria; a ata de renovação e as condições particulares ficam para a fase 2): apólice como contrato (seguradora, ramo, prémio, data de renovação, capitais e franquias principais), histórico de prémios, alertas de renovação e de aumento, entrada na exportação `.ics`. Sem lista de ofertas (não há fonte pública) e sem afiliados. *Dados a confirmar:* se os recibos de prémio têm QR fiscal (regra 5) — precisa de amostras reais
- [x] Seguros, fase 2 (2026-10-14): carta de renovação e condições particulares lidas sem IA (`src/parsers/policy-documents.ts`), guardadas no contrato da apólice; aviso "o prémio passa de X para Y a dd-mm" antes de renovar; coberturas, capitais e franquias na página do contrato
- [x] Seguros, comparar propostas (2026-10-18; `src/domain/insurance-proposals.ts`, na página do seguro com coberturas): o utilizador escreve cada proposta (seguradora, prémio, capital e franquia por cobertura), guardada no contrato; a app assinala o que falta, o capital mais baixo e a franquia mais alta e a diferença de preço; "Copiar o resumo das coberturas" para os simuladores. Ler propostas em PDF fica para quando houver amostras (2026-10-24: a proposta assinada da Fidelidade já é lida sem IA, como condições da apólice)
- [x] Tarifa social (2026-10-18; `src/domain/social-tariff.ts`, página `/app/tarifa-social` com ligação no Início): questionário local (respostas não guardadas) com os critérios do folheto da ERSE de outubro de 2026 (luz e gás) e da ANACOM (Internet); notas dos contratos da app (já tem o desconto, potência acima de 6,9 kVA, gás acima do 2.º escalão). Água: depende do município. Valores a rever todos os anos
- [ ] Água: comparar o tarifário do município com outros — **investigado** (`docs/ersar-agua.md`): a ERSAR só publica os PDFs de cada entidade, sem formato comum, e a acessibilidade económica em % do rendimento; sem dados para comparar. Alternativa: ligação ao tarifário oficial do concelho e aos tarifários sociais/famílias numerosas. Original: *Dados a confirmar:* que dados a ERSAR publica e com que licença
- [ ] Layouts P2 — dependem de amostras reais (ou de contribuições de layout)
- [ ] Apoiar o projeto (doações) — **adiado** (2026-11-06), opção para o futuro: só uma ligação externa simples (sem widgets, scripts nem botões de terceiros, para a regra 1 continuar intacta) no rodapé e numa linha discreta nas Definições, a dizer que é opcional e não desbloqueia nada; sem pedidos insistentes. Plataforma preferida: GitHub Sponsors (o código já está no GitHub, sem comissão em contas pessoais); alternativas Ko-fi, Buy Me a Coffee, Liberapay. Não publicar IBAN nem número de MB WAY. *Antes de ativar:* confirmar com um contabilista o tratamento fiscal (Imposto do Selo sobre doações, e categoria B do IRS se forem regulares) e ter o endereço da página na plataforma escolhida

**Gastos do dia a dia (2026-10-30)**
- [x] Separador opcional "Gastos" em "Este mês" (`docs/superpowers/specs/2026-10-30-spending-design.md`, `src/domain/spending.ts`, `src/features/spending/`): gráficos do mês, categorias, movimentos, registo manual e leitura do QR do talão
- [x] Receitas no separador "Gastos" (`src/domain/income.ts`, `src/features/spending/IncomeSection.tsx`): fixas e pontuais, saldo do mês e nível de receitas no gráfico
- [x] Gráfico "Ao longo do ano" no separador "Gastos", com seletor Mês | Ano, ano anterior e receitas de cada mês (`yearProgress` em `src/domain/spending.ts`)
- [x] Ordenar as listas de "Este mês": Pagamentos por data, valor, tipo ou por pagar primeiro; Movimentos por data, valor, tipo ou categoria, lembrado no dispositivo

**Bens da casa e partilha familiar (aprovado a 2026-12-12)** — desenho em `docs/superpowers/specs/2026-12-12-household-items-and-family-sharing-design.md`
- [x] Bens da casa (2026-12-12): as garantias passam a bens com garantia opcional, fotografias (reduzidas e sem GPS, com a data da fotografia), bens retirados e inventário do recheio para imprimir/PDF e CSV
- [x] Libertar o espaço do que se apaga (2026-12-12): hoje apagar uma fotografia de um bem (ou uma fatura) só tira a ligação; o ficheiro cifrado fica em `documents` e, se sincronizado, continua no servidor (conta para a quota) ou na nuvem. Apagar também o ficheiro quando nenhum registo o usa: tombstone em `documents`, apagar no servidor (`/v1/files`) e na pasta da nuvem (`originais/`), e nos outros dispositivos
- [x] Partilha familiar só de consulta: canal próprio no servidor, cifrado com uma chave da partilha, independente da sincronização do dono; convite com aprovação e código de verificação; perfil só de leitura no dispositivo do familiar; retirar o acesso com troca de chave
  - [x] Passo 1, servidor (2026-12-12): migração `0007_shares.sql`, rotas `/v1/shares/*` em `server/src/shares.ts`, o token do familiar só lê, convite de uso único (7 dias), aprovação pelo dono, rotação de chave, ficheiros partilhados na quota do dono, limpeza na manutenção e ao apagar a conta
  - [x] Passo 2, chaves e protocolo (2026-12-12): `src/share/crypto.ts` (chave da partilha, pares ECDH dos familiares, código de verificação de 12 algarismos, embrulho ECDH + HKDF + AES-KW ligado à partilha e à versão, registos e ficheiros selados com dados adicionais) e `src/share/api.ts`, testados de ponta a ponta contra o servidor
  - [x] Passo 3, envio pelo dono e ecrã (2026-12-12): Definições → "Partilhar com a família" (ativar com a palavra-passe sem ligar a sincronização, o que partilhar, convite com ligação e QR, pedidos com o código de verificação, aprovar, recusar, retirar, deixar de partilhar) e aviso quando há pedidos; `src/share/owner.ts` envia comparando com o que já foi enviado (tabela local `shareSent`, esquema v12), não com a data, porque o que chega de outro dispositivo traz a data dele; corre com a sincronização automática e logo depois de receber novidades. O escritor de QR fica fora da cache offline (650 kB)
  - [x] Passo 4, familiar (2026-12-12): `/app/partilha#c=…` (fora da sessão, para não perder o código; o código sai do endereço depois de lido) cria um perfil local à parte com nome e palavra-passe próprios (o nome fica em `email` e serve para entrar; sem @ para nunca colidir com uma conta), um par de chaves e o pedido de acesso; faixa fixa no topo (à espera com o código, só consulta com a hora da última atualização, acesso retirado); receção ao abrir, de 5 em 5 minutos e ao voltar a ligação (`src/share/member.ts`), que só escreve as tabelas partilháveis e aplica o estado do servidor tal como está (`overwrite`). O servidor passa a dar o id da partilha em `/v1/shares/me` (a chave está presa a ele)
  - [x] Passo 5, só consulta (2026-12-12): os repositórios de um perfil partilhado recusam escrever (`ReadOnlyError`, `src/db/read-only.ts`), salvo a receção (`overwrite`) e as tabelas só deste dispositivo (avisos, uso da IA); os ecrãs escondem o que escreveria (`useReadOnly`): acrescentar, alterar, apagar, marcar como pago, importar, IA, sincronização, nuvens, cópias e partilha. A data de fim da fidelização passa a aparecer nos dados do contrato. Fotografias e originais ainda não chegam ao familiar (ficam escondidos)
  - [x] Passo 6, retirar o acesso (2026-12-12): retirar o acesso a quem tinha a chave troca-a (`rotateShareKey`): a chave nova fica primeiro nas definições, depois o servidor passa à versão seguinte, a chave é embrulhada para quem fica e tudo é enviado de novo com ela, apagados incluídos (quem entra depois só precisa da chave nova). Uma troca a meio acaba no envio seguinte (`settleShareKey`, antes de cada envio). Deixar de partilhar já vinha do passo 3. O perfil do familiar sem acesso mostra até quando fica e "Apagar este perfil"; apaga-se sozinho 30 dias depois, ao abrir a app (`purgeEndedSharedProfiles`)
  - [x] Passo 7, privacidade (2026-12-12): regra 1 do CLAUDE.md, secção "Partilhar com a família" em `/privacidade`, §11 e decisão na §16. Sem e2e com Playwright (não está configurado no repositório): coberto pelos testes de integração e verificado no browser
  - [x] Fotografias dos bens e originais das faturas para o familiar (2026-12-12; `src/share/files.ts`): o dono envia-os cifrados com a chave da partilha (`s-<id>`, AAD `faturometro-share-file|fileId`, rotas `/v1/shares/files/...` já no servidor; contam para a cota do dono), só os dos registos partilhados e de novo depois de uma troca de chave, e apaga-os quando o registo sai da partilha; o familiar descarrega-os quando os abre (como os originais `remote`) e as fotografias e "Abrir fatura" voltam a aparecer no perfil partilhado

## 14. Estrutura de pastas

```
faturometro/
├── CLAUDE.md
├── PLAN.md
├── docs/
│   ├── qr-fiscal.md
│   ├── erse-data.md
│   └── parsers.md            # como escrever um parser novo
├── samples/                  # faturas reais — NUNCA commitar (.gitignore)
├── fixtures/                 # fixtures sintéticas, commitadas
│   ├── private/              # fixtures de faturas reais anonimizadas — NUNCA commitar (.gitignore)
│   └── <parserId>/*.json
├── public/
│   └── data/erse-offers.json
├── scripts/
│   ├── anonymize-fixture.ts
│   ├── erse-sync.ts
│   └── generate-parser.ts
└── src/
    ├── app/                  # rotas, layout
    ├── components/
    ├── features/
    │   ├── ingest/           # pipeline (etapas 0–9)
    │   ├── contracts/
    │   ├── alerts/
    │   ├── compare/
    │   └── settings/
    ├── db/                   # Dexie, esquema, migrações, repositórios
    ├── qr/                   # leitura e interpretação do QR fiscal
    ├── pdf/                  # pdf.js: render, extração de texto
    ├── parsers/
    │   ├── registry.ts
    │   ├── types.ts
    │   ├── utils.ts
    │   └── <fornecedor>.ts
    ├── ai/                   # AiProvider, prompts, esquemas zod
    ├── domain/               # tipos, cálculo de custos, regras de alerta
    └── lib/                  # money (cêntimos), datas, crypto
```

## 15. Riscos e questões em aberto

| Risco | Mitigação |
|---|---|
| Layouts mudam sem aviso | Validação QR deteta a falha; fallback IA/manual; fixtures novas e correção rápida |
| Dados ERSE mudam de formato | Script com validação de esquema; a app usa a última versão válida |
| Regras de IVA/taxas da eletricidade complexas | Tabela configurável + testes contra faturas reais |
| Utilizador perde dados ao limpar o browser | Avisos, lembretes de exportação, sincronização cifrada pós-MVP |
| Fim de fidelização não aparece na fatura | Pedir ao utilizador uma vez por contrato |
| Custos de IA para o utilizador | Confirmação prévia com custo estimado; parsers cobrem os casos comuns |
| PDFs protegidos por palavra-passe | Tentar o NIF guardado nas definições; senão pedir ao utilizador |

**Questões em aberto**
- Seguros: abordagem proposta abaixo, por confirmar.

**Seguros — proposta (2026-10-13, por confirmar)**

Pesquisa: não foi encontrada fonte pública com preços de todas as seguradoras. A ASF tem um comparador oficial só para PPR. Os comparadores privados (ComparaJá, Mudey, QueSeguro, …) são mediadores, sem API pública conhecida, e os preços dependem do perfil de cada pessoa (condutor, veículo, imóvel, idade), por isso só existem por simulação individual. Fazer scraping desses sites violaria os seus termos e enviaria dados pessoais para servidores de terceiros (contra o princípio 1).

Proposta, sem servidor e sem afiliados:
1. **Ler a apólice** (parser/IA/manual) para um perfil de coberturas estruturado: coberturas, capitais, franquias, prémio, data de renovação.
2. **Radar de renovação:** alerta antes da data de renovação e comparação do prémio com o ano anterior.
3. **Kit de simulação:** resumo das coberturas atuais e dos dados pedidos pelos simuladores, com ligações neutras para comparadores e seguradoras; o utilizador simula fora da app.
4. **Comparar propostas recebidas:** o utilizador carrega as propostas (PDF ou manual) e a app compara-as com a apólice atual cobertura a cobertura, assinalando o que falta ou é inferior e a diferença de preço.
5. Avaliar no futuro parcerias com mediadores (implica decidir sobre neutralidade e envio de dados).

## 15b. Infraestrutura publicada

Publicada a 2026-10-13, na conta Cloudflare do utilizador (plano gratuito; conta "Pmmrb1967@gmail.com's Account", ID `228a5886f6ada239609955a875486421`, autenticada com Google).

| O quê | Endereço | Configuração |
|---|---|---|
| **App** (PWA estática, landing + `/app`) | <https://app.faturometro.workers.dev> | `wrangler.app.toml` (Workers com ficheiros estáticos; rotas de página única; `worker/app.ts` só para ficheiros em falta, que dão 404) |
| **Servidor de sincronização** (Worker) | <https://sync.faturometro.workers.dev> | `server/wrangler.toml` |
| **Base de dados** (D1 `faturometro`) | ID `154a4e50-74c1-4fb0-92c2-33cf9032b842` | Criada com `--jurisdiction eu`: dados guardados e processados só na UE |
| **Ficheiros originais** (D1 `faturometro-files`) | ID `4217a285-91b2-4b31-ab81-eeebc4ce7dcd` | Também `--jurisdiction eu`; separada para que, se encher, as faturas continuem a sincronizar |
| **Subdomínio** `faturometro.workers.dev` | — | Gratuito; registado pela API (o painel só oferecia compra de domínios) |

- **Origens autorizadas no servidor** (`ALLOWED_ORIGINS` em `server/wrangler.toml`): a app publicada e `localhost:5173` / `localhost:4173` (desenvolvimento).
- **Segredo** `PRELOGIN_SECRET`: gerado aleatoriamente e enviado diretamente para a Cloudflare (`wrangler secret put`); não existe em nenhum ficheiro. Para o trocar: `pnpm exec wrangler secret put PRELOGIN_SECRET -c server/wrangler.toml` (só afeta os sais falsos de emails desconhecidos).
- **Limites do plano gratuito** (confirmados a 2026-10-13 na documentação da Cloudflare): Workers 100 000 pedidos/dia, 10 ms de CPU por pedido, 50 consultas D1 por pedido; D1 500 MB por base de dados, 5 GB por conta (até 10 bases), 5 milhões de linhas lidas e 100 000 escritas por dia; cada valor até 2 MB; Cron Triggers: 5 por conta, 10 ms de CPU por execução, 50 subpedidos por invocação (confirmado a 2026-10-14). Por isso: o envio de registos é uma única instrução SQL por lote, e os originais ficam numa base própria com quota por conta (30 MB desde 2026-10-14) e total (450 MB).
- **Capacidade** (`docs/superpowers/specs/2026-10-14-sync-capacity-design.md`): quotas e limites em `server/wrangler.toml` `[vars]` (originais 30 MB por conta, 100 MB para administradores; originais no servidor só dos últimos 12 meses, aplicado pela app; registos 5 MB por conta; 200 contas; novas contas recusadas a 80% de ocupação; contas sem sincronizar há 12 meses apagadas). Administradores no segredo `ADMIN_EMAILS` (`pnpm exec wrangler secret put ADMIN_EMAILS -c server/wrangler.toml`), que veem o selo "Administrador" no cabeçalho com a sincronização ligada. Tarefa diária (Cron Trigger `17 3 * * *`, `server/src/maintenance.ts`) calcula a ocupação na tabela `stats`; o workflow semanal `sync-capacity.yml` abre uma issue acima de 70%.
- **Proteções extra do servidor** (desde 2026-11-05, ver secção 16): mudar a palavra-passe (`PUT /v1/keys`) e apagar a conta (`DELETE /v1/account`) exigem a prova de dono derivada da chave principal, no cabeçalho `X-Owner-Proof` (só o SHA-256 fica na coluna `users.owner_hash`, migração 0004); criar contas e enviar contribuições têm limite por IP com o limitador dos Workers (`[[ratelimits]]` em `server/wrangler.toml`: 3 e 2 por minuto), contado pela Cloudflare, sem guardar o IP.
- **Nomes:** `<worker>.<subdomínio da conta>.workers.dev`; o subdomínio da conta é obrigatório, por isso os Workers chamam-se `app` e `sync` (antes `faturometro` e `faturometro-sync`, apagados a 2026-10-13). Um endereço sem o subdomínio exigiria um domínio próprio (pago).
- **Publicação automática** (`.github/workflows/ci.yml`): em cada push para `main`, depois de typecheck, lint, testes e build, aplica as migrações D1 e publica o servidor e a app. A tarefa semanal da ERSE volta a publicar a app quando as ofertas mudam. Precisa do segredo `CLOUDFLARE_API_TOKEN` no GitHub (token Cloudflare "Edit Cloudflare Workers" + D1 Edit), criado pelo utilizador e guardado com `gh secret set CLOUDFLARE_API_TOKEN`; sem ele, a publicação é saltada com um aviso.
- **Verificação semanal do COM.escolha** (no PC do responsável, não no GitHub: a ANACOM bloqueia os runners): tarefa do Agendador de Tarefas do Windows "Faturometro COM.escolha", terças às 10:00 (corre quando o PC ligar se estiver desligado). Registada com `powershell -ExecutionPolicy Bypass -File scripts/comescolha-schedule.ps1`; corre `scripts/comescolha-weekly.ps1` num clone próprio em `%LOCALAPPDATA%\faturometro-comescolha` (registo em `check.log`), faz commit e push da data da verificação (`src/data/comescolha.json`) para `main` (o CI publica) e abre uma issue se um filtro deixar de funcionar. Ensaiar com `-DryRun`; remover com `Unregister-ScheduledTask -TaskName 'Faturometro COM.escolha'`. A conta de administrador vê um aviso no Início ao fim de 14 dias sem verificação. Detalhes em `docs/anacom-comescolha.md`.
- **Publicar à mão:**
  - app: `pnpm deploy:app` (build + `wrangler deploy -c wrangler.app.toml`)
  - servidor: `pnpm deploy:server`; alterações ao esquema: nova migração em `server/migrations/` e `pnpm exec wrangler d1 migrations apply faturometro --remote -c server/wrangler.toml`
- **Atenção:** `wrangler pages project create` e o "auto-config" do Wrangler alteram o projeto sozinhos (plugin Vite da Cloudflare, `wrangler.jsonc`, scripts do `package.json`). Não usar; publicar sempre com `-c` explícito.
- O Cloudflare Pages passou a fazer parte dos Workers: a app fica em `*.workers.dev` e não em `*.pages.dev`.
- **Verificado em produção:** conta descartável criada no PC, fatura manual, sincronização ligada, segundo dispositivo isolado recebeu a fatura, conta apagada; servidor verificado vazio depois (0 contas, 0 registos, 0 sessões).

## 16. Decisões

| Data | Decisão |
|---|---|
| 2026-10-13 | Local-first, sem backend no MVP |
| 2026-10-13 | IA opcional, BYOK, chamadas diretas do browser |
| 2026-10-13 | Ingestão por email adiada para pós-MVP, opcional e cifrada |
| 2026-10-13 | Valores monetários em cêntimos inteiros |
| 2026-10-13 | Nome do projeto: Faturómetro (pasta e repositório: `faturometro`; confirmar domínio e marca no INPI) |
| 2026-10-13 | Repositório público em github.com/pmmrb1967/faturometro; licença por decidir; `samples/` e todos os PDF no `.gitignore` |
| 2026-10-13 | Uma só base de código: PWA instalável no telemóvel e website no PC (layout responsivo, mobile-first); `vite-plugin-pwa` configurado logo na Fase 0 |
| 2026-10-13 | Suporte a PDFs protegidos por palavra-passe, com NIF opcional guardado localmente |
| 2026-10-13 | Via Verde e outras despesas sem alternativas de mercado: setor `other`, só acompanhamento, fora do comparador |
| 2026-10-13 | Repsol promovida a P1 (11 layouts) |
| 2026-10-13 | Contas locais com email + palavra-passe que cifram os dados no dispositivo (Fase 1) |
| 2026-10-13 | Sincronização opcional entre dispositivos, cifrada ponta a ponta, numa fase própria (Fase 4) após o núcleo; regra 1 do `CLAUDE.md` alterada em conformidade; "Local-first, sem backend no MVP" substituída |
| 2026-10-13 | Landing page pública na Fase 1 |
| 2026-10-13 | Alojamento no plano gratuito da Cloudflare (Pages + Workers + D1 + R2); a Hetzner não tem plano gratuito (VPS desde ~5–7 €/mês). API independente do fornecedor |
| 2026-10-13 | Fonte ERSE: `Settings.json` → `csvPath` (ZIP com 2 CSV); formato em `docs/erse-data.md`. QR fiscal: especificação AT v1.1 resumida em `docs/qr-fiscal.md` |
| 2026-10-13 | Fixtures de faturas reais (mesmo anonimizadas) ficam só no PC, em `fixtures/private/`; no repositório público só fixtures sintéticas |
| 2026-10-13 | Não usar faturas de terceiros encontradas na internet; layouts em falta só com PDFs cedidos com consentimento |
| 2026-10-13 | Conta local: PBKDF2-SHA256 (600 000 iterações, WebCrypto nativo) → chave que embrulha uma chave mestra AES-GCM aleatória; chave de recuperação aleatória (base32, HKDF). Registos cifrados por inteiro; em claro só IDs, datas, hashes e enums indexados. Bloqueio automático aos 15 min; recarregar a página bloqueia. `invoices.docKey` = SHA-256(NIF emitente + campo G), em vez do número em claro |
| 2026-10-13 | Um ficheiro pode ter várias faturas (Repsol: luz + gás; Via Verde: uma por emitente): a ingestão lê todos os QR e cada QR dá uma fatura |
| 2026-10-13 | zxing-wasm e o worker do pdf.js são servidos pela própria app (por defeito o zxing ia buscar o WASM ao jsDelivr) |
| 2026-10-13 | Esquema Dexie v2: `invoices.fileHash` deixa de ser único (um ficheiro, várias faturas); o ficheiro original fica uma vez em `documents`, cifrado. Duplicados verificados antes de criar fornecedor/contrato |
| 2026-10-13 | Nomes de fornecedores não são inventados: na primeira fatura de cada NIF o utilizador escreve o nome |
| 2026-10-13 | Validação do período: fim ≤ emissão + 5 dias só para luz, gás e água; nas telecomunicações (mensalidade adiantada) só o início |
| 2026-10-13 | Leituras vs kWh faturados comparadas por tipo (real/estimada), ignorando acertos de estimativas anteriores, com tolerância de 1 kWh por linha (kWh arredondados na fatura) |
| 2026-10-13 | Ciclo horário do contrato deduzido das linhas de energia faturadas (não do contador); tarifa social quando há linhas "social" |
| 2026-10-13 | Alerta de aumento: mensalidade base em todos os setores; total vs média das 3 anteriores só em telecom/outros; na luz e gás compara o preço por kWh (o total segue o consumo) |
| 2026-10-13 | Cor das barras dos gráficos validada (faixa de luminosidade, saturação, contraste 3:1): `#1f8a65` claro, `#34a87e` escuro |
| 2026-10-13 | Preços ERSE confirmados sem IVA; IVA calculado com as regras da ERSE (`docs/electricity-vat.md`); só ofertas para casas (sem segmento Ndom) |
| 2026-10-13 | Comparador: encargos comuns a todas as ofertas (CAV, DGEG, desconto e financiamento da tarifa social, IEC) lidos das faturas do utilizador; repartição por períodos a partir das leituras do contador (sem perfis típicos inventados): sem leituras por período só se comparam ofertas simples |
| 2026-10-13 | Descontos só para novos clientes mostrados mas não incluídos na estimativa; descontos para todos os clientes incluídos |
| 2026-10-13 | Atualizações da PWA por aviso ("Há uma nova versão") e não automáticas: recarregar a página fecha a sessão, porque a chave só existe em memória |
| 2026-10-15 | Recarregar já não fecha a sessão (pedido do utilizador): a chave-mestra é cifrada com uma chave de sessão não exportável (IndexedDB, por separador) e a cópia cifrada fica em sessionStorage (apagada ao fechar o separador). Expira ao fim de 30 minutos sem uso (também o bloqueio automático passou de 15 para 30 min); "Sair" apaga ambas. As atualizações continuam por aviso, para não perder o que se está a escrever |
| 2026-10-20 | Estatísticas de visitas (substitui o "sem analytics na página inicial" de 2026-10-15): Cloudflare Web Analytics, sem cookies, como no projeto poderebeleza, mas só em `/` e `/privacidade` (sem campos de palavra-passe), nunca em `/app`, e só no domínio publicado; `spa: false`, e sair dessas páginas recarrega o documento, para o script não ficar na página de entrar nem dentro da app (recarregar mantém a sessão). CSP abre `static.cloudflareinsights.com` (script) e `cloudflareinsights.com` (envio). Token público em `src/app/web-analytics-config.ts` (vazio = desligado). Texto de privacidade e README atualizados |
| 2026-10-15 | Indicadores de utilização: só os totais que o servidor de sincronização já tem (contas, novas, ativas por dia/7/30 dias pelo `last_seen_at`, sessões, removidas por inatividade, espaço, contribuições), em `GET /v1/admin/stats` só para administradores e mostrados nas Definições. Sem analytics na app nem na página inicial (a promessa "sem estatísticas de utilização" mantém-se); quem usa sem conta não é contado |
| 2026-10-13 | Sincronização: o servidor vê email, tipo de registo, id aleatório e data da última alteração; os campos indexados em claro no dispositivo não sobem (reconstruídos após decifrar). Chaves de sincronização derivadas com sal próprio (PBKDF2 → 512 bits: 256 autenticação, 256 cifra). Conflitos: última alteração ganha (depende dos relógios dos dispositivos) |
| 2026-10-13 | App e servidor publicados na Cloudflare (plano gratuito), base de dados restrita à UE; app em `app.faturometro.workers.dev` (secção 15b) |
| 2026-10-13 | Licença AGPL-3.0-or-later, © 2026 Paulo Barbosa; rodapé em todas as páginas |
| 2026-10-13 | CSP sem 'unsafe-inline' nem eval (só 'wasm-unsafe-eval' para o leitor de QR); connect-src limitado à própria app, api.anthropic.com e ao servidor de sincronização do projeto (outro servidor exige compilar com VITE_SYNC_URL) |
| 2026-10-13 | Exportação em claro (legível e portável, RGPD) com aviso; a chave da IA nunca é exportada |
| 2026-10-13 | Avaliação (30 documentos: 2 sintéticos + 28 das fixtures privadas anonimizadas; referência = parsers e QR). Prompt v1: Haiku 5.5 94% dos campos e 23/30 validações QR (0,0012 US$/fatura); Sonnet 5.5 96% e 26/30 (0,0161 US$). Falhas sobretudo na Via Verde: o n.º do documento aparece entre dois blocos. Prompt v2 indica também o total do QR do documento pedido: Haiku 97% e 28/30, esforço baixo igual ao médio (mais lento). **Por omissão: Haiku 5.5, esforço baixo** |
| 2026-10-13 | IA: saída estruturada pelo `output_config.format` (JSON schema, estável na API) em vez de ferramenta forçada; todos os campos obrigatórios e "" para desconhecido, para caber nos limites de esquema da API; valores como texto decimal convertidos para cêntimos |
| 2026-10-13 | IA: a estimativa de custo antes de enviar é calculada localmente (a contagem exata da API enviaria a fatura antes do consentimento) |
| 2026-10-13 | IA: explicações e cartas só com dados estruturados guardados; n.º de cliente e CPE preenchidos localmente depois da resposta; nome, morada e NIF ficam como marcadores |
| 2026-10-13 | IA: a chave fica nas definições (cifradas); com sincronização, vai cifrada para os outros dispositivos do utilizador. Custos guardados em micro-dólares inteiros |
| 2026-10-13 | Avaliação da IA pode usar as fixtures privadas anonimizadas (autorizado pelo utilizador); o relatório detalhado fica em `ai-eval-reports/` (ignorada pelo Git) |
| 2026-10-13 | Originais sincronizados numa segunda base D1 (não R2, que exige cartão); D1 tem 500 MB por base, não 5 GB (o total da conta) |
| 2026-10-13 | Envio de registos numa só instrução SQL (`json_each`): o plano gratuito permite 50 consultas por pedido |
| 2026-10-13 | Mudar a palavra-passe com sincronização: servidor primeiro, depois local; os outros dispositivos voltam a entrar com a nova, que passa a ser também a local |
| 2026-10-13 | Workers renomeados para `app` e `sync` (endereços mais curtos); publicação automática pela CI depois dos testes |
| 2026-10-13 | Fase 0 com React 18 e ESLint (conforme `CLAUDE.md`), TypeScript 6.0 (o typescript-eslint ainda não suporta o 7) |
| 2026-10-14 | Sincronização sempre dentro do plano gratuito: quando aperta, quem não couber fica sem sincronização, sem custos (pago decide-se mais tarde). Originais no servidor só dos últimos 12 meses (a app apaga só o que tem localmente), quota de registos, travão à entrada a 80%, contas inativas há 12 meses apagadas (marca só com o id aleatório), administrador com quota própria e selo no cabeçalho; alerta semanal a 70% |
| 2026-10-14 | Sem pedido de "lotação" antes de ativar a sincronização: a app só contacta o servidor depois de o utilizador a ligar (regra 1) |
| 2026-10-14 | Gás no comparador e total luz + gás. Preços do mercado livre iguais em todo o país (só dependem do escalão, lido da fatura); o distribuidor só serve para a tarifa regulada e é perguntado ao utilizador (sem tabela oficial de concelhos) |
| 2026-10-14 | IVA do gás: 6 % no termo fixo das redes (valor da fatura do utilizador) e nos descontos sobre ele, 23 % no resto. Assumido que o termo fixo das ofertas da ERSE inclui o das redes (a confirmar com uma fatura posterior a 1 de outubro de 2026; efeito ~6 €/ano, igual em todas as ofertas): `docs/gas-vat.md` |
| 2026-10-14 | Ingestão por email: sem domínio próprio, só a leitura direta do Outlook preserva a privacidade; caixa Gmail partilhada e serviços como o Brevo expõem as faturas em claro. A partilha (Web Share Target) cobre o caso manual |
| 2026-10-14 | Uso sem conta: perfil com a chave mestra guardada sem palavra-passe no browser (um por browser), sem sincronização nem IA, aviso visível; "Começar sem conta" é a ação principal da página inicial; criar conta embrulha a mesma chave (sem nova cifra) |
| 2026-10-14 | Contribuir com layout: estrutura anonimizada no browser (números ao acaso, vocabulário de faturas, pré-visualização com tapar/destapar, dados pessoais sempre tapados), cifrada com a chave pública do responsável e enviada ao Worker (30/dia, 20 MB, 90 dias); oferecida em layouts desconhecidos e em validações falhadas |
| 2026-10-14 | Telecom sem lista de ofertas própria: não há dados abertos da ANACOM e os comparadores privados não têm API. A app abre o COM.escolha com a pesquisa preenchida (sem pedidos à ANACOM); parâmetros em `src/data/comescolha.json`, lidos dos formulários e testados todas as semanas (corrige sozinho se só mudarem nomes ou valores; abre issue se um filtro deixar de funcionar) |
| 2026-10-14 | Verificação do COM.escolha no PC do responsável (Agendador de Tarefas): a ANACOM bloqueia os runners do GitHub, e a app não a pode fazer (sem CORS, `X-Frame-Options`, regra 1). Grava a data da verificação na configuração e publica (uma vez por semana); o administrador vê um aviso no Início ao fim de 14 dias sem verificação |
| 2026-10-14 | Próximas ações em três ondas (secção 13, "Próximas ações"): primeiro auditoria da fatura, calendário `.ics`, cartas sem IA; depois saída antecipada, consumos E-Redes, visão anual; seguros só depois e em versão mínima (apólice como contrato, renovações, comparar propostas recebidas), porque não há fonte pública de ofertas e os prémios dependem do perfil de cada pessoa |
| 2026-10-14 | Calendário: ficheiro `.ics` descarregado (sem subscrição, que exigiria servidor), com eventos de dia inteiro e UID estável por contrato/fatura; lembretes às 9:00 nos mesmos dias dos alertas de fidelização (60, 30, 7) e 3 dias antes da data-limite de pagamento; leva nome do contrato, fornecedor e valor, com aviso de que um calendário online os passa a guardar |
| 2026-10-14 | Cartas sem IA: modelos em `pt-PT.ts` preenchidos no dispositivo (fornecedor, n.º de cliente, CPE, NIF das definições, média, aumento, leituras estimadas, oferta mais barata); só factos guardados, sem leis, prazos nem direitos (regra 6), e marcadores para o resto. Uma só ligação para reclamar: o Livro de Reclamações Eletrónico, que encaminha para a ERSE, a ANACOM ou a ERSAR. As cartas com IA continuam na secção da IA |
| 2026-10-14 | Auditoria da fatura: última fatura contra a anterior, linha a linha (mesma linha = tipo + período + descrição sem números); preços unitários comparados pelo preço em vigor no fim do período, valores fixos por montante, impostos ignorados (fixados por lei); descontos de energia só quando desaparecem (seguem o consumo); consumos de telemóvel não contam como cobrança nova; desconto que acaba só é assinalado se os encargos fixos subiram. Mensalidade contratada (com IVA, só telecom e outras despesas) comparada com encargos fixos + descontos, ou com o total sem linhas. Alerta próprio só para descontos, cobranças novas e mensalidade acima da contratada (aumentos de preço já têm alerta). Testado também nas faturas reais anonimizadas (NOS e Repsol, só localmente) |
| 2026-10-14 | Ingestão por email adiada. Opções avaliadas: endereço próprio + Cloudflare Email Worker (exige domínio pago e alargar a regra 1), Outlook direto pelo Microsoft Graph no browser, Gmail direto (âmbito restrito: verificação + CASA anual; em teste, 100 utilizadores e nova autorização a cada 7 dias), script do próprio utilizador no Google Apps Script. Escolhido melhorar o envio manual (vários ficheiros, arrastar, "Abrir com"), sem servidor nem ligações novas; ficheiros escolhidos, largados ou abertos ficam só em memória até serem lidos |
| 2026-10-14 | Visão anual no Início: últimos 12 meses por mês (cada fatura no mês de emissão) e por tipo de despesa; comparação com os 12 meses anteriores só quando o histórico os cobre; previsão dos próximos 12 meses por contrato ativo (luz, gás e água com um ano de faturas repetem esse ano; os outros, custo por dia das últimas 3 faturas × 365, mensal se não houver período), sempre como estimativa. "Quanto já poupaste" adiado: sem registar a mudança de fornecedor, a diferença mistura consumo e clima com o preço |
| 2026-10-14 | Água: não há dados abertos com os valores dos tarifários das famílias (o índice da ERSAR por concelho só tem PDFs heterogéneos; o IQS dá a acessibilidade económica em % do rendimento). Comparação entre concelhos não avança; ver `docs/ersar-agua.md` |
| 2026-10-14 | Parser Indaqua Matosinhos (3 faturas reais cedidas pelo utilizador). A fatura de resíduos do Município, no mesmo PDF, fica no setor água com contrato próprio "Resíduos" e o nome do emitente impresso; parsers podem indicar `issuerName` e `contractLabel`. Linhas de água por escalão mantêm-se distintas na auditoria. Consumo de água em m³ no gráfico do contrato |
| 2026-10-14 | Mudança de fornecedor: contrato antigo fica inativo com `endedAt` e `replacedById` (cifrados, sem nova versão do esquema); o contrato novo liga-se sozinho se for criado depois da mudança, no mesmo setor. Poupança estimada: luz e gás com os preços da última fatura detalhada do contrato antigo aplicados ao consumo e dias reais de cada fatura nova (impostos e taxas da fatura nova; consumo bi-horário levado a simples se o antigo era simples); senão, custo por dia das últimas 3 faturas antigas × dias de cada fatura nova. Contratos terminados não mostram fidelização, mensalidade nem comparação de telecom. Corrigida chave React repetida na página do contrato (formulários órfãos ao navegar entre contratos) |
| 2026-10-14 | Seguros, fase 1: novo setor `insurance` ("Seguros"); um contrato por apólice (n.º da apólice lido do recibo decide o contrato, mesmo com carro e casa na mesma seguradora); dados da apólice (produto, opção, objeto, capitais) seguem o recibo mais recente. Recibos isentos de IVA: o imposto do selo confere com o campo M do QR. Renovação = dia seguinte ao fim do período pago: aviso nos dias da fidelização (60/30/7) e evento no `.ics`. Subida do prémio comparada com o recibo anterior. "Fatura em falta" passa a esperar a duração do período faturado + 10 dias (corrige também a água bimestral). Período de um recibo de seguro pode começar até 60 dias depois da emissão. |
| 2026-10-14 | IA: prompt `extract-v3` com o setor `insurance`, regras para recibos de seguro (prémio comercial = base_fee, imposto do selo e encargos = tax, sem subtotais, vat só IVA) e o n.º da apólice (escolhe o contrato). Avaliação em 41 documentos (públicos + privados anonimizados): Haiku 5.5 95 % dos campos, 38/41 validações QR, 0,0013 US$/fatura; Sonnet 5.5 96 %, 41/41, 0,0170 US$. Recibos Generali 3/3 nos dois. Mantém-se Haiku por omissão. `pnpm ai:eval --only <texto>` e as verificações falhadas passam a ficar no relatório |
| 2026-10-14 | Seguros, fase 2: documentos sem QR (carta de renovação, condições particulares) não criam faturas; o cartão mostra o que foi lido e guarda-o no contrato da apólice (pelo n.º da apólice; sem n.º, o único seguro sem apólice; senão o utilizador escolhe). O documento em si não é guardado. A carta dá o alerta `premium_notice` até à data de renovação (substitui o aviso simples de renovação nessa data). Contratos de seguro não mostram fim de fidelização |
| 2026-10-15 | Parser Fidelidade (recibos mensais do seguro de saúde, 2 amostras do utilizador). A renovação de um seguro só se tira de recibos anuais (período ≥ 300 dias) ou da carta de renovação: prestações mensais não anunciam renovação (`src/domain/insurance.ts`, usado no alerta, no calendário e no contrato) |
| 2026-10-15 | Anonimizador: a verificação de fugas diz o que ficou (n.º da linha do ficheiro de termos ou tipo de valor) e como (palavra inteira, letras espaçadas, partida entre itens, QR), nunca o valor; um valor só dentro de palavras maiores não é fuga. Termos partidos entre itens sem espaço ("MA" + "RIA") são trocados no sítio (`Anonymizer.page`). O `saude_condições.pdf` são as Condições Gerais e Especiais do produto (iguais para todos): não servem para o perfil de coberturas; falta o certificado/condições particulares da apólice |
| 2026-10-15 | Condições particulares do seguro de saúde (Fidelidade/Multicare): data de início → renovação no aniversário (também para a Generali, pela "Data efeito"), prémio anual e quadro de coberturas com comparticipação na rede/reembolso e carência; no telemóvel a tabela passa a cartões. Apólices iguais com ou sem zeros à esquerda. A anonimização da 1.ª versão deixou o nome da segunda pessoa segura e as datas de nascimento: fixture apagada, termos acrescentados (com autorização do utilizador) e fixtures regeneradas, incluindo a do automóvel (Generali), que tinha a data de nascimento |
| 2026-10-15 | Pedidos do utilizador: faturas e contratos em blocos dobráveis (Energia, Telecomunicações, Água e resíduos, Seguros, Outras); periodicidade (mensal…anual) pelo período faturado; barras mensais do Início empilhadas por tipo de despesa (paleta Okabe–Ito, legenda e tabela por tipo); quadro "Que faturas a app lê sozinha?" com os leitores, a data da última alteração (`Parser.updated`) e fornecedores comuns sem leitor (só nomes); pedir leitor pela contribuição de layout (não por email com faturas); feedback por email (mailto para faturometro@outlook.com, assunto "Faturómetro: …", com versão e página); barra de navegação do telemóvel fixa e por cima dos campos |
| 2026-10-15 | Várias fotografias por fatura ("Acrescentar outra página"): todas vão à IA; o QR de uma página posterior conta se as anteriores não tinham; o original guardado é a 1.ª fotografia. "Ler de novo com o leitor da …": faturas com original no dispositivo cujo fornecedor tem leitor (novo ou versão mais recente) são relidas — QR mantém-se, linhas/leituras substituídas, contrato atualizado. Administrador vê no Início quantas contribuições de layout esperam no servidor (contagem vem na resposta da sincronização, sem pedido novo) |
| 2026-10-16 | Leitor da MEO (telemóvel): período pelas mensalidades do detalhe, linhas sem IVA com três casas decimais arredondadas pelo total acumulado, fim da fidelização. Anonimização: números impressos em grupos de dígitos em itens separados (n.º de cliente, NIF da MEO) passam a ser substituídos como um todo; o nome e a morada dos titulares não estavam nos termos e foram acrescentados (com autorização do utilizador) antes de estudar as fixtures. As duas faturas de estudo vieram de um site público (Scribd); uma tinha no texto datas diferentes das do QR (provavelmente editada) e foi excluída das fixtures. O leitor avisa quando a data impressa difere da do QR ("Issue date differs from the QR code"); a data do QR prevalece. Texto partido palavra a palavra testado com a fixture sintética partida |
| 2026-10-17 | Leitura de PDFs no Safari/iOS: o pdf.js percorre um `ReadableStream` com `for await`, que o Safari ainda não suporta (todas as faturas falhavam com "Não foi possível ler este ficheiro"); a app acrescenta o iterador quando falta (`src/pdf/polyfills.ts`). Leitores da Águas do Porto (água, saneamento e TRH com IVA 6 %, e a fatura de resíduos urbanos de outro NIF no mesmo documento, contrato "Resíduos"; o nome deste segundo emitente não está impresso, por isso fica o da Águas do Porto) e da DIGI (fibra; linhas com IVA). Os nomes da titular e o nome da rua não estavam nos termos de anonimização e foram acrescentados (com autorização do utilizador) antes de estudar as fixtures. Contas de topo: quem usa a app sem conta passa a ter "Sair" (para a página de entrada) e a página de entrada oferece "Começar sem conta" quando ainda não há perfil (app instalada) |
| 2026-10-18 | Página inicial: "Em desenvolvimento: algumas funções ainda não estão disponíveis." passa a "Versão beta" (MVP utilizável; sai no fim do teste com famílias). Retirada a importação dos consumos da E-Redes (burocrática para o utilizador, implementação difícil); com ela saem as ideias que dependiam do perfil de 15 minutos (tarifas indexadas com OMIE, painéis solares). Ideias novas a avaliar: lembrete para comunicar a leitura do contador (período impresso nas faturas da Indaqua e da Águas do Porto) e custos extra nas telecomunicações (roaming, valor acrescentado; "Consumos adicionais" na NOS) |
| 2026-10-18 | Prescrição de consumos com mais de 6 meses: confirmada nas páginas da ERSE (luz e gás) e da ANACOM (telecomunicações), que remetem para o artigo 10.º da Lei n.º 23/96 (o Diário da República não abriu fora do browser). A prescrição só tem efeito se for invocada, de preferência por escrito, e pagar faz perder o direito: por isso o aviso aparece em faturas recentes e a carta cita a lei. A app diz "podes invocar", nunca "está prescrito" |
| 2026-10-18 | Tarifa social: passa a ser lida das linhas de desconto com "social" da última fatura (luz e gás; na Repsol "Desc. Social Redes …"), e já não de qualquer linha com "social", porque "Financ. T. Social" é paga por todos os clientes. Etiqueta nos contratos e nas faturas e aviso quando o desconto desaparece da última fatura (a renovação é automática e pode falhar sem aviso); este aviso substitui o da auditoria para esse desconto |
| 2026-10-18 | Fatura em falta: com 3 ou mais faturas, a app usa o ritmo habitual (mediana dos intervalos e do prazo de pagamento) e avisa 5 dias depois da chegada habitual ou 3 dias antes do pagamento habitual; com menos, mantém os 40 dias |
| 2026-10-18 | Página "Este mês" (`/app/mes`): faturas no mês em que vencem (ou da emissão, sem data de pagamento), despesas sem fatura escritas pelo utilizador (renda, condomínio…; tabela `expenses`) e marca "Paga" (tabela `payments`, id derivado do que se paga, para dois dispositivos não duplicarem). Esquema v5. Fatura marcada como paga deixa de ter o aviso da prescrição; aviso de pagamento 3 dias antes do vencimento só para quem já marcou algum pagamento. Despesas avulsas (supermercado, restaurantes) ficam de fora: a app não é um gestor de orçamento |
| 2026-10-18 | Despesas sem fatura no Início: só com o interruptor "Incluir despesas sem fatura" (desligado por omissão, lembrado no dispositivo), como série própria "Sem fatura" no gráfico, com totais e previsão à parte das faturas. A comparação com os 12 meses anteriores fica só com faturas: despesas escritas depois pareceriam um aumento. Motivo: uma renda esmaga as barras da luz, gás e água |
| 2026-10-18 | Tarifa social noutros contratos (folheto da ERSE de outubro de 2026, página da DGEG, ANACOM; água: Decreto-Lei 147/2017, regime municipal, ex. Trofa, Aviso 18662/2023). Gás com tarifa e luz sem: aviso forte (as prestações do gás são todas da luz), salvo potência > 6,9 kVA. Luz com tarifa e gás sem: aviso informativo (no gás não contam o rendimento, o abono acima do 1.º escalão nem a pensão de velhice), salvo escalão > 2. Energia com tarifa: sugestão da TSI (a pedido, uma por agregado) num contrato com Internet e da tarifa municipal da água. A app não sabe quem é o titular: os textos dizem-no. Carta "Pedir a tarifa social" (luz e gás, cita o DL 138-A/2010 ou 101/2011). Fora do "Este mês", que é sobre pagamentos |
| 2026-10-18 | Débito direto: lido por fornecedor (NOS "Débito direto a partir do dia", Indaqua "Data de Débito em Conta", Repsol "Débito a partir de"); a simples menção a "débito direto" não conta, porque Águas do Porto, MEO e DIGI a usam em publicidade. Opção manual "Pago por débito direto" no contrato (usa a data-limite). A fatura conta como paga a partir da data do débito; desmarcar guarda "não paga" (débito falhado) para não voltar a marcar. Aviso "vai ser debitada" 3 dias antes, para todos. Prescrição com débito direto: a data do débito no aviso e a devolução até 8 semanas (Banco de Portugal; as páginas do BdP recusam leitura automática, confirmado pelos resumos da pesquisa no site oficial) |
| 2026-10-18 | Carta "Pedir proposta a outro fornecedor" (todos os setores menos água, que tem um só operador por concelho): dirigida ao fornecedor que o utilizador escreve, com o necessário para orçamentar o mesmo serviço (potência, opção horária e consumo anual; escalão do gás; serviços de telecomunicações; coberturas, capitais e franquias do seguro) e o fim da fidelização. Não leva n.º de cliente, CPE, NIF nem n.º de apólice |
| 2026-10-18 | Ler o PDF de uma proposta de seguro com IA (prompt `proposal-v1`): preenche o formulário das propostas, que o utilizador revê antes de guardar. Envia a proposta e só os nomes das coberturas da apólice (para as fazer corresponder), nunca capitais, prémio ou n.º de apólice. Prémio só se for anual (não multiplica frações); franquias em percentagem ficam por preencher. Sem leitor sem IA: não há exemplos de propostas para o fazer sem inventar o formato; sem chave, preenche-se à mão. Uma proposta não tem QR fiscal: a revisão substitui a validação cruzada |
| 2026-10-20 | Primeira versão oficial (1.0.0): sai a faixa "Versão beta" da página inicial. |
| 2026-10-22 | IEC da eletricidade a 23 %: a ERSE (ERSExplica, fevereiro de 2025) enumera as componentes a 6 % (energia até ao limiar, termo fixo da tarifa de acesso até 3,45 kVA, CAV) e o IEC não está entre elas. Antes seguia a divisão da energia. Linhas "Imposto Especial Consumo" (e a isenção) em `CommonCharges.normalPerKwh`. Detetado no Wattómetro |
| 2026-10-22 | Reaberta a importação dos consumos da E-Redes (retirada em 2026-10-18), como opção: o Wattómetro já tem o leitor do `.xlsx`, as regras da hora e os mapas dos ciclos com fontes, para portar. Ganho principal: comparar ciclos que as faturas não permitem (contrato simples → bi/tri-horário) e o novo mapa horário de 2027 (Diretiva 3/2026). A app explica como pedir o ficheiro no Balcão Digital |
| 2026-10-22 | Consumos da E-Redes: leitor do `.xlsx`, horas de Lisboa e mapas dos ciclos portados do Wattómetro (`docs/eredes-xlsx.md`, `docs/time-cycles.md`). Guardados só os totais por dia (por ciclo e mapa), um registo por CPE na nova tabela `consumptionProfiles` (esquema v6), cifrado e sincronizado; os quartos de hora e o n.º do contador não. Ficheiro de outro CPE recusado. Comparador: perfil com ≥ 330 dias nos últimos 365, senão faturas; bi e tri-horária no ciclo diário ou semanal mais barato (as ofertas da ERSE não distinguem o ciclo); escolha entre horários atuais e de 2027 (o alerta de oferta mais barata só com os atuais) |
| 2026-10-22 | Originais entre dispositivos: um ficheiro de uma fatura já guardada (vinda de outro dispositivo sem o original) pode ser guardado como original dela, sob o `fileHash` da fatura, sem a alterar; um dispositivo que recebe o envio de um original que tem mas ainda não enviou adota-o (não há envio duplicado). Botão "Retirar os originais do servidor": descarrega primeiro os que só lá estão e anuncia a saída como a janela de originais, por isso nenhum se perde. |
| 2026-10-22 | Débito direto em qualquer leitor: frase "débito direto … a partir de <data>" no texto (`src/parsers/direct-debit.ts`), usada quando o leitor ou a IA não a encontram (ficheiros com um só documento). Leitor da Generali 1.1.0 lê também o "Aviso" (n.º de aviso, "Valor total a pagar", limite de pagamento, data do débito). |
| 2026-10-23 | Despesas sem fatura: periodicidade "Quadrimestral" (de 4 em 4 meses a partir do primeiro mês) e "Pontual" (obras, eletrodomésticos: um só mês, sem "Já não pago" nem "Novo valor a partir de"; o valor é substituído). A pontual grava-se com `oneOff`, `everyMonths` 1 e último mês = primeiro, para versões antigas noutro dispositivo a mostrarem só nesse mês. No Início, interruptor próprio "Incluir despesas pontuais" (desligado por omissão, lembrado no dispositivo) e série "Pontuais": uma obra não deve pesar no total da casa sem o utilizador escolher. Compras a prestações ficam mensais com primeiro e último mês. Periodicidade, dia e primeiro mês alterados valem para todos os meses; só o valor guarda histórico |
| 2026-10-23 | Listas de faturas e contratos por blocos: seta visível no título (o `display: flex` do resumo escondia o marcador do browser), estado aberto/fechado de cada bloco lembrado no dispositivo, botões "Abrir todos" / "Fechar todos" com mais de um bloco. Nas faturas, cada bloco mostra as 5 mais recentes e "Mostrar mais 20 (faltam N)"; ao fechar e reabrir volta às 5. Sem caixa com scroll própria dentro da página: no telemóvel prende o dedo e esconde quantas faltam. Comparação com os 12 meses anteriores no Início passa a dizer que não conta as despesas sem fatura nem as pontuais |
| 2026-10-23 | Cartões das ofertas no comparador: divisão "Luz … · Gás …" nas conjuntas, preços da ERSE usados (sem IVA, para a potência e opção horária ou o escalão) e "Mais detalhes" com descontos incluídos, validade e os textos de fidelização, restrições e atualização de preços, tal como o comercializador os deu à ERSE. O link da ficha leva o nome da oferta como fragmento de texto (`#:~:text=`): o browser salta para ele se a página o tiver, senão abre a página. Os links vêm do CSV da ERSE (a EDP dá a mesma página genérica a quase todas as ofertas conjuntas): quando vários cartões da lista partilham a página, o link diz "Página de ofertas da … (procura «nome»)" |
| 2026-10-24 | Seguro de animais da Fidelidade (amostras do utilizador: 2 recibos, condições gerais, proposta aceite). Os recibos já eram lidos pelo leitor `fidelidade` (1.1.0: aceita apólice com letras "RA…" e período de dia 28 a dia 28; nome do contrato sem a marca, "Seguro Pets"). A proposta assinada é lida sem IA como condições particulares (`src/parsers/fidelidade-proposal.ts`, `source: 'proposal'`, cartão "Proposta de seguro"): produto, apólice, data de início (renovação no aniversário), espécie e raça (nunca o nome do animal) e coberturas com franquia e capital; não tem prémio, que continua a vir dos recibos. Uma proposta de outra seguradora continua a ir para "comparar propostas". Condições gerais ignoradas. Anonimizador: valores escritos um carácter por quadrícula (formulário de débito direto: código postal, IBAN, apólice) são substituídos como um todo |
| 2026-10-26 | "Este mês" mostra as faturas que ainda vão chegar, a pedido do utilizador: para cada contrato ativo com pelo menos duas faturas, as seguintes até 12 meses à frente (`src/domain/forecast.ts`), no ritmo das faturas (mesmo dia do mês quando o ritmo é um número inteiro de meses), na data de débito ou vencimento habitual. Valor: telecom, seguros e outros, o da última fatura; eletricidade, gás e água, o da fatura de há um ano (±20 dias), senão a média das três últimas. Nunca guardadas: recalculadas das faturas, por isso a fatura real toma o lugar da prevista. Contam no total e no "por pagar", mas não se marcam como pagas (paga-se a fatura, não a previsão); passada a data sem fatura, "ainda não chegou". Notas de crédito ficam de fora. |
| 2026-10-26 | Previsão de faturas nos seguros: um único recibo anual (período ≥ 300 dias, como em `insuranceRenewalDate`) chega para prever um recibo por ano; com carta de renovação, os pagamentos a partir da data de renovação usam o prémio novo, na proporção prémio novo / prémio atual sobre a última fatura (serve para recibo anual e prestações), só se essa fatura for de antes da renovação. |
| 2026-10-30 | Gastos do dia a dia, a pedido do utilizador: altera a decisão de 2026-10-18 ("a app não é um gestor de orçamento") só nesta medida. Secção opcional `/app/gastos`, desligada por omissão (`spendingEnabled`, sincronizado; desligar mantém os dados). Faturas e despesas sem fatura são calculadas na hora, no mês do "Este mês" e sem previsões; só as compras avulsas se guardam (tabela `transactions`, esquema v7, cifrada, sincronizada e na cópia de segurança, sem campos em claro). Categorias fixas; faturas pelo setor, despesas pelo campo opcional `category`, "Outros" sem categoria. Talão: fotografia lida no dispositivo e não guardada, só o QR fiscal (fonte única, revista pelo utilizador antes de guardar; sem QR, formulário manual); id `qr-<docKey>`, para dois dispositivos escreverem o mesmo registo; documento já guardado como fatura ou compra é recusado, e uma compra cuja fatura chegue depois deixa de contar. Fora do Início, dos alertas e da comparação anual, pelo motivo da renda (2026-10-18). Ligação ao banco excluída (regra 1). A leitura de talões térmicos reais ainda não foi testada: o repositório não tem amostras e o teste usou um QR gerado com os campos da especificação |
| 2026-10-30 | Gastos passa de secção própria a separador de "Este mês" (Pagamentos \| Gastos), a pedido do utilizador: mantém as 6 entradas da navegação, que com 7 obrigavam a letra mais pequena no telemóvel. Mesmo mês nos dois separadores; o último fica lembrado no dispositivo, por isso quem regista todos os dias não ganha um toque extra; os avisos de pagamento abrem sempre Pagamentos; `/app/gastos` redireciona. Sai "Resumo \| Movimentos" (separadores dentro de separadores): fica tudo numa vista, com os movimentos num bloco dobrável. Gráficos: acumulado por dia contra o mês anterior e barras ordenadas por categoria, sem circular. O mês anterior é um cinzento de contexto (`--chart-context`), porque verde + cinzento médio falhava na separação para daltonismo (ΔE 2,0 no modo escuro) |
| 2026-10-30 | Receitas no separador Gastos, a pedido do utilizador, para comparar gastos e rendimentos do mês. Sem opção própria: seguem `spendingEnabled`. Valor líquido, o que entra na conta; a app não faz contas de IRS nem de retenções. Contam no mês da data de entrada, mesmo que paguem o mês seguinte. Tabela `incomes` (esquema v8, cifrada, sincronizada e na cópia de segurança, sem campos em claro), com a recorrência das despesas sem fatura. O saldo conta todo o mês; a curva pára hoje, e a página avisa da diferença no mês corrente. Sem receitas no mês, o topo e o gráfico ficam como antes. O nível é uma linha tracejada, porque é um valor do mês e não uma série por dia. Limite do âmbito: sem orçamentos por categoria nem metas de poupança |
| 2026-10-30 | Despesa sem fatura criada com início no passado: "Já paguei os meses anteriores", marcado por omissão, guarda `paidUntil` (hoje) na despesa, em vez de um registo por mês, por isso as datas acompanham uma mudança do dia de pagamento e não é preciso nova versão do esquema. O que venceu antes desse dia conta como pago no dia de vencimento, pelo mecanismo do débito direto: desmarcar um mês escreve `unpaid`. Nas despesas novas vem marcado; ao alterar uma existente aparece desmarcado, para não marcar como pago, sem pedido, o que ficou por marcar de propósito. Um dispositivo com a versão anterior mostra esses meses por marcar até ser atualizado |
| 2026-10-30 | O login entra sempre em Início, a pedido do utilizador, em vez de voltar à página onde saiu; deixa de haver `from` no estado da navegação. Exceção: com ficheiros partilhados à espera, entra em Faturas, que é onde são lidos. Recarregar a página com a sessão ainda aberta não é um login e fica na mesma página |
| 2026-10-30 | "Sair" vai sempre para a página pública, com conta ou sem conta e a partir de qualquer página, a pedido do utilizador: é ela que mostra o passo seguinte certo ("Entrar" ou "Continuar sem conta"), também numa app instalada. Antes só acontecia a partir de Início. Quem abre uma página interior sem sessão continua a ir para `/entrar` |
| 2026-10-30 | "Ao longo do ano" no separador Gastos, a pedido do utilizador: linhas com o total de cada mês, sem acumular, contra o ano anterior, e barras excluídas porque 24 no telemóvel ficariam com cerca de 7 px. Um mês sem registos é uma falha, nunca zero: não registar não é não gastar. A frase só compara meses com dados nos dois anos, e o mês corrente até ao mesmo dia do ano anterior. As compras só existem desde que se registam, por isso, enquanto só um dos lados as tiver, a comparação parece um aumento que pode não existir: uma nota por baixo do gráfico diz desde quando contam. A comparação anual de Comparar fica como está, sem compras |
| 2026-10-30 | "Por categoria": cada barra passa a ter um fundo cinzento a toda a largura, a pedido do utilizador, porque com barras curtas não se percebia a que barra pertenciam os valores à direita. A largura deixa de ser relativa à maior categoria e passa a ser a parte do total do mês: com o fundo, a maior encheria a linha ao lado de um valor como 57 % |
| 2026-10-30 | "Ler talão" passa a ler o QR em direto com a câmara dentro da app, a pedido do utilizador: sem disparar nem confirmar a fotografia, e fecha sozinha no primeiro QR fiscal válido. `Permissions-Policy` passa a `camera=(self)`. Só se analisa o quadrado central da imagem, uma imagem de cada vez, num Web Worker com o mesmo WASM incluído na app, e as imagens não se guardam. A fotografia mantém-se no mesmo ecrã, porque o vídeo tem menos resolução e alguns talões podem não ser lidos: é sugerida ao fim de 10 segundos. Sem câmara ou sem permissão, o ecrã fica com o botão da fotografia em vez de a abrir sozinho, porque depois do pedido de permissão o browser pode bloquear abrir a câmara sem novo toque. Fatura em papel (`AddInvoice`) continua só com fotografia: precisa dela para o resto do documento |
| 2026-11-01 | Início mostra um aviso a quem usa a app sem conta, a pedido do utilizador: até aqui as limitações só apareciam nas Definições e na página de privacidade. Sempre visível, sem botão de dispensar, porque o risco de perder dados não passa com o tempo; desaparece ao criar conta. Liga a "Criar conta" e às Definições, onde está a cópia de segurança |
| 2026-11-01 | Pedido de armazenamento persistente (`navigator.storage.persist()`) ao abrir sessão, com ou sem conta, em `src/lib/persistent-storage.ts`: é o browser que decide e pode recusar em silêncio, por isso o aviso de quem usa a app sem conta diz também que o browser pode apagar os dados, sem prometer que instalar a app no iPhone o evita (a WebKit não o garante). No Firefox o pedido aparece como uma permissão. A página pública deixa de dizer só "cifradas com a tua palavra-passe", falso sem conta. O botão de cópia de segurança abre as Definições na secção "Os teus dados" (`#os-teus-dados`) |
| 2026-11-01 | Registos importados de uma cópia de segurança passam a chegar aos outros dispositivos numa conta que já sincronizou: mantêm o `updatedAt` e por isso ficavam atrás de `lastPushedAt`, sem serem enviados. Fila local `pendingPush` (esquema v9, não sincronizada), esvaziada só depois de o envio correr bem; o servidor continua a decidir pelo mais recente. Rejeitado: dar a data de agora aos registos (uma cópia mais recente, importada a seguir, seria ignorada) e pôr `lastPushedAt` a zero (a sincronização automática usa o perfil de quando a sessão abriu e voltava a gravar o cursor antigo). A importação lança logo uma sincronização |
| 2026-11-01 | Lembrete de cópia de segurança em Início para quem não sincroniza, com ou sem conta, a pedido do utilizador: mostra a data da última cópia e passa a aviso se nunca a fez ou ao fim de 30 dias, porque o ZIP é a única proteção que sai do browser. Sem dados não diz nada. A data fica em `Settings.lastBackupAt`, cifrada e sem novo esquema, e marca-se ao descarregar: a app não consegue saber se o ficheiro foi mesmo guardado. Rejeitados SQLite no browser (mesmo armazenamento do site) e app nativa (lojas e versões a manter) |
| 2026-11-01 | Faixa de cópia de segurança nas páginas da app, a pedido do utilizador: só quando a cópia está em falta (nunca feita ou com mais de 30 dias) e para quem não sincroniza, porque uma faixa permanente gastaria espaço no telemóvel. Não aparece em Início, que já mostra o aviso, nem nas Definições, onde se faz a cópia. Desaparece ao exportar |
| 2026-11-05 | O perfil guarda as tabelas que conhecia na última receção (`pulledTables`); se faltar alguma, a receção seguinte recomeça do zero. Uma versão antiga ignorava as receitas (tabela nova) mas avançava o cursor, e depois de atualizar nunca as recebia. Último a escrever ganha, por isso receber de novo não estraga nada.
| 2026-11-05 | Páginas da app carregadas à medida (`src/app/lazy-page.ts`): a página inicial passou de 335 kB para cerca de 190 kB de JavaScript comprimido. O CSS fica num só ficheiro (`cssCodeSplit: false`), porque há classes partilhadas entre funcionalidades; os botões passaram para `src/components/buttons.css`. Sem service worker, um deploy a meio da visita recarrega a página uma vez.
| 2026-11-05 | O aviso de quem usa a app sem conta continua sempre visível, mas mostra só um resumo; a lista completa abre em "O que isto quer dizer", porque enchia o primeiro ecrã do telemóvel a cada visita.
| 2026-11-05 | Prova de dono no servidor de sincronização: derivada da chave principal (HKDF, `deriveOwnerProof`), por isso todos os dispositivos da conta a têm, incluindo quem repôs a palavra-passe com a chave de recuperação. O servidor guarda só o SHA-256 (migração 0004) e exige-a, no cabeçalho `X-Owner-Proof`, para mudar a palavra-passe e apagar a conta: um token de sessão roubado já não chega. Contas antigas enviam-na na sincronização seguinte (`PUT /v1/owner`, aceite uma vez); até lá ficam como antes.
| 2026-11-05 | Limite de pedidos por IP no servidor de sincronização, só para criar contas (3 por minuto) e enviar contribuições (2 por minuto), com o limitador dos Workers (`[[ratelimits]]` em `server/wrangler.toml`): um script podia ocupar as 200 contas gratuitas ou o limite diário de contribuições. A contagem fica na Cloudflare e o servidor não guarda o IP, como já diz a página de privacidade. A entrada não tem limite por IP: já bloqueia a conta ao fim de 10 falhas.
| 2026-11-05 | Um só sistema visual para a página inicial, a entrada e a app: as cores vêm todas dos tokens de `:root` em `src/index.css` (a página inicial deixou `--ink`, `--green`, `--paper`… e ganhou-se `--accent-deep`, `--highlight`, `--tint` e `--border-strong`), e os botões de `src/components/buttons.css` (`action-primary`, `action-secondary`, com `danger`, `action-wide` e `action-compact`), em vez de `.button`, `.auth-submit` e `.topbar-lock`. A página inicial só guarda, como ajuste local, o contorno escuro dos secundários e o foco âmbar. Os botões principais passaram de 44 para 48 px de altura, como os secundários, para ficarem alinhados lado a lado.
| 2026-11-05 | Recuperação de uma versão antiga em cache: um `index.html` antigo pedia ficheiros que o deploy já tinha apagado, o servidor respondia com a página (rotas de página única) e o browser recusava-a como script, deixando a página em branco (visto no Edge). Agora `worker/app.ts` responde 404 aos pedidos sem ficheiro que não são navegação, vindos de browsers (com `Sec-Fetch-Mode`; robôs de pré-visualização de links e motores de busca continuam a receber a página) (a Cloudflare só lhe passa esses, por isso não gasta pedidos nos ficheiros que existem), e `public/boot-recover.js`, com nome fixo e carregado antes da app, remove o service worker e o precache e recarrega quando falha um ficheiro de `/assets/` — no máximo uma vez a cada 5 minutos e nunca sem rede; os dados e as outras caches ficam. `lazy-page.ts` faz o mesmo antes de recarregar. Só protege a partir desta versão: quem já tem a página antiga em cache limpa-a uma vez à mão. |
| 2026-11-06 | Via Verde com leitor (`src/parsers/via-verde.ts`): o extrato mensal (não o detalhe, que não tem QR) dá uma fatura por QR, cada uma com o seu emitente, e todas vão para **um só contrato "Via Verde"**, com a Via Verde Portugal como titular (`contractHolder` na extração; o contrato fica nesse fornecedor e cada fatura mantém o seu). O contrato é por consumo (`usageBased`): sem alerta de aumento, e a estimativa e o cartão do contrato juntam as faturas do mesmo dia num extrato (`src/domain/statements.ts`). O alerta de fatura em falta continua (ritmo mensal dos extratos). |
| 2026-11-06 | "Guardar todas (N)" quando um ficheiro tem mais de um documento por guardar (extrato Via Verde, Repsol luz + gás): grava os formulários tal como estão, um a um e por ordem, e para no primeiro que precise de dados, deixando-o e os seguintes abertos. O contrato proposto volta a ser lido ao gravar (`proposeContractId`), para os seguintes irem para o contrato que o primeiro criou. |
| 2026-11-06 | Novo setor **"Transportes"** (`transport`) para portagens, estacionamento, passes e combustível, com grupo próprio nas listas e a categoria "Transportes" da página Gastos (antes caíam em "Outros"). Fica fora do comparador, como `other`. O leitor Via Verde passa a dar `transport` (1.1.0) e os contratos Via Verde já gravados em `other` mudam ao abrir a sessão (`src/features/invoices/transport-migration.ts`, só escreve se houver o que mudar; nos outros dispositivos chega pela sincronização ou pela mesma mudança local). Prompt de extração v4. |
| 2026-11-06 | "Este mês": as faturas de um extrato (contrato por consumo, mesma data de emissão) fazem uma linha "Via Verde — extrato" com o total, um só visto e um botão para ver cada emitente (`groupStatements`); os totais do mês não mudam. O extrato da Via Verde é um recibo: fica pago na data de emissão sem visto (`autoPaidDateOf`), também se já tinha sido marcado à mão com outra data; desmarcar diz que não foi pago. As outras faturas continuam com a data de hoje ao marcar. |
| 2026-11-06 | Doações para apoiar o desenvolvimento: **não para já**. Fica registada como opção futura (secção 13, Pós-MVP): uma ligação externa simples, de preferência para o GitHub Sponsors, depois de confirmar com um contabilista o tratamento fiscal |
| 2026-11-07 | "Gastos" conta só valores reais (faturas guardadas, despesas sem fatura, compras); "Pagamentos" junta as faturas previstas. Para a diferença não confundir, um (i) junto ao total de Gastos explica-a quando o mês tem previstas: quanto falta em previstas e quanto o mês deve chegar a (`forecastStillDue`). Abre com toque ou clique (os telemóveis não têm hover), também com o rato por cima, e fecha com toque fora ou Esc (`src/components/InfoTip.tsx`, botão `info-button` em `buttons.css`). |
| 2026-11-14 | **Escolha da IA, com uma IA gratuita por defeito** (como no Prazómetro e no Validómetro). Nas Definições: "Gratuita (IA do Faturómetro)", "Gemini, com a minha chave", "Claude, com a minha chave" e "Sem IA", cada fornecedor com o seu modelo e a sua chave (`aiMode`, `aiGeminiKey`, `aiGeminiModel`; definições antigas com chave da Anthropic ficam no Claude). **IA gratuita:** Workers AI (`@cf/google/gemma-4-26b-a4b-it`, JSON Schema, sem raciocínio) em `POST /v1/ai/free` do servidor de sincronização, sem chave nem conta (também para convidados). Limites: 10 leituras por dispositivo e por dia (id aleatório local; o servidor guarda só `sha256(dia + id)` em `ai_free_daily`, migração 0005, apagado pela manutenção diária), os 10 000 neurons diários da conta menos 1 000 de reserva, e 6 pedidos por minuto por IP. O servidor só aceita as tarefas da app (constrói os prompts de extração e de propostas; nas explicações e cartas compara o prompt de sistema). **Exceção à regra 1 do `CLAUDE.md`**, aceite pelo responsável: o texto da fatura passa em claro pelo servidor, anonimizado no dispositivo e outra vez no servidor (`src/ai/anonymize.ts`, adaptado do Prazómetro; mantém montantes, datas, n.º do documento, ATCUD e CPE/CUI; apaga NIF, IBAN, nomes, moradas, telefones, emails, n.º de cliente, contrato e apólice). Fotografias e PDFs digitalizados (estes passados a JPEG no dispositivo, até 4 páginas de ~1600 px) vão como estão, com aviso. **Gemini:** REST direto do browser, chave num cabeçalho; na UE só com faturação ativa (termos da Gemini API desde 2026-03-23), dito no ecrã. Preços (2026-11-14): Flash-Lite 0,30/2,50; 3.8 Flash 1,50/7,50 US$ por milhão (o preço de 2027; até ao fim de 2026 há um preço de lançamento de metade). Por medir: acerto e neurons por fatura com o Workers AI verdadeiro. |
| 2026-11-21 | **Cópia automática para uma pasta** escolhida pelo utilizador (File System Access, só Chrome e Edge de computador; nos outros browsers fica o aviso dos 30 dias). Cifrada por omissão com a chave mestra da conta, embrulhada como no perfil (palavra-passe e chave de recuperação), para abrir noutro dispositivo ou noutra conta; opção de a gravar em claro; o convidado grava sempre em claro. Configuração por dispositivo (tabela `autoBackups` no `profilesDb`, v2), não sincronizada; `lastBackupAt` sincroniza. Corre ao abrir a conta e de hora a hora com a app aberta; quando o browser volta a pedir a autorização da pasta, aviso no Início com "Fazer cópia agora". Só apaga ficheiros com o padrão `faturometro-auto-…`. Sem nova ligação externa (regra 1 inalterada): a sincronização com a cloud do utilizador (OneDrive primeiro) fica para uma fase seguinte |
| 2026-11-21 | **Sincronização e cópias no OneDrive do utilizador**, por defeito; o servidor do Faturómetro fica como última opção (espaço limitado). Só no browser: login Microsoft (MSAL, autoridade `common`, redirecionamento e não popup por causa do `Cross-Origin-Opener-Policy`; página de regresso `/auth-redirect.html` com `frame-ancestors 'self'`), permissão só `Files.ReadWrite.AppFolder` + `offline_access`. Sem servidor a numerar alterações: cada dispositivo escreve só os seus ficheiros (`alteracoes/<dispositivo>-<n>.json`), os outros leem por cursor; acima de 50 ficheiros escreve uma base e apaga os anteriores. Na pasta: email em `conta.json` e o resto cifrado com a chave mestra. Mudar do servidor para o OneDrive copia tudo primeiro e só depois desliga o servidor; o servidor marca a conta como mudada (`moved_to`, migração 0006) para avisar os outros dispositivos e, se pedido, apaga já registos e originais; a conta sem dados é apagada 30 dias depois do último uso. Administradores mantêm uma ligação ao servidor (sessão cifrada) para o selo, as contribuições e as estatísticas. Google Drive e Dropbox ficam para depois (mesma interface `CloudDrive`) |
| 2026-11-21 | **Google Drive e Dropbox** como alternativas ao OneDrive, com o mesmo protocolo de ficheiros (`CloudDrive`). Entrada OAuth com PKCE por redirecionamento para `/nuvem-retorno`, tratada antes do router. Dropbox: cliente público, pasta da app (`Aplicações/Faturometro`), renovação direta do browser. Google: `drive.file` (não sensível) e pasta `Faturometro` visível em O meu disco; nomes não únicos (vale o mais antigo) e sem escrita condicional (verificação antes de escrever). A Google só dá acesso duradouro com o segredo do cliente, por isso a troca e as renovações passam por `POST /v1/google/token`, sem estado: um segredo da app nos secrets do Worker e nada guardado por utilizador (exceção à regra 1 registada no CLAUDE.md). A ligação duradoura de cada utilizador fica cifrada com a chave mestra no perfil; antes da palavra-passe, só na `sessionStorage` do separador. Guias de registo em `docs/cloud.md` |
| 2026-11-25 | **"Este mês" reorganizado e garantias.** Os separadores passam a **Despesas** e **Resumo** (este só com os gastos ligados nas Definições). Despesas: totais (Receitas, Total, Pago, Por pagar, Saldo), a **lista única do mês** aberta por defeito (faturas, previstas, periódicas sem fatura, gastos e pontuais; filtro por tipo e as ordens de antes) e, por baixo, blocos que abrem e fecham (lembrados no dispositivo): Receitas, Adicionar fatura (o mesmo de Faturas), Despesas periódicas sem fatura e Gastos e despesas pontuais. A lista vem logo a seguir aos totais, e não no fim, porque é o que se consulta todos os dias. Resumo: os gráficos de Gastos (ao longo do mês e do ano, por categoria). **Um só sítio para o que é pontual:** as despesas pontuais deixam de ser `RecurringExpense.oneOff` e passam a `SpendingTransaction` com `toPay` (por pagar até se marcar; `paidOn` quando é paga noutro dia). As antigas mudam ao abrir a sessão, ao importar uma cópia e ao chegarem de outro dispositivo (`src/features/month/one-off-migration.ts`, mesmo id, só escreve se houver o que mudar). A categoria das periódicas passa para o seu formulário. Início: "Incluir despesas periódicas sem fatura" e "Incluir gastos e despesas pontuais" (este passa a somar os gastos). **Garantias (só o essencial):** tabela `warranties` (Dexie v10, sincronizada), separador Garantias em Contratos, opção "Guardar a garantia desta compra" no formulário do gasto, documento cifrado em `documents` (também nas cópias de segurança), alerta 60 dias antes do fim e bloco "Faturas das garantias" em Faturas. Prazos de 36 e 18 meses a contar da entrega, das regras do Prazómetro (`docs/garantias.md`); sem cartas nem avaliação completa, que ficam no Prazómetro. A navegação continua "Contratos" (cabe no telemóvel); a página chama-se "Contratos e garantias" |
| 2026-11-25 | **"Este mês" sem opção e com os tipos à vista.** Sai a opção `spendingEnabled` das Definições (o campo fica nos dados e é ignorado): gastos, talões, receitas e o Resumo estão sempre disponíveis, porque as despesas pontuais já o estavam e quem não os usa vê blocos fechados e nenhum Saldo. Os totais ficam num só bloco por cima dos dois separadores, com as previstas incluídas e ditas; o Resumo fica só com os gráficos, que as deixam de fora. Em Gastos e despesas pontuais, "Escolher fotografia ou PDF" lê o QR do ficheiro e guarda-o com a garantia se houver (as fotografias da câmara continuam a não ficar). Na lista do mês, cada linha tem uma barra de cor à esquerda e uma etiqueta com ícone em baixo (Fatura, Fatura prevista tracejada, Periódica sem fatura, Pontual/Gasto); cores em tokens `--kind-*` com versão escura, sempre com o nome ao lado, nunca só a cor |
| 2026-11-25 | **Categorias do utilizador e por contrato.** Às categorias fixas da app (que não se apagam nem mudam de nome: as faturas, os gráficos do ano e as cópias antigas dependem delas) juntam-se as do utilizador, em Definições → Categorias, com nome e nota opcional (a nota aparece como ajuda ao escolher a categoria; as da app têm a sua já escrita). Tabela `categories` (esquema v11, cifrada, sincronizada e na cópia de segurança), ids `c-<uuid>`. Uma categoria desconhecida (apagada noutro dispositivo) conta como "Outros". Apagar uma categoria passa o que a usava para "Outros" e os contratos voltam à do setor. Cada contrato pode ter a sua categoria (`Contract.category`), senão a do setor, como antes. No Resumo, cada linha de "Por categoria" abre com as despesas dessa categoria no mês, da maior para a menor |
| 2026-11-28 | **Demonstração com dados de exemplo.** Na página inicial, "Como funciona" deixa de ser botão (a secção fica, sem ligação para ela) e entra "Ver um exemplo": um perfil próprio (`email` `#demo`, `demo: true`, sem palavra-passe como o convidado e sem tocar nos dados dele), criado de novo a cada entrada e apagado ao sair (`src/demo/demo-account.ts`); os que ficarem para trás são apagados na página inicial ao fim de 12 horas. Dados gerados por código (`src/demo/seed.ts`, carregado só ao entrar), com datas a contar de hoje: cerca de 14 meses de MEO, Repsol (luz e gás), Águas do Porto, Generali, Fidelidade e Via Verde (fornecedores, NIF e linhas dos parsers e das fixtures sintéticas; nada de faturas reais), despesas sem fatura, receitas, compras, categorias próprias e três garantias (uma com PDF de exemplo), para os avisos estarem sempre lá (fidelização, aumento, renovação, leitura, pagamento, garantias). Nada de há mais de 23 meses, para o Início não comparar com um ano quase vazio. No exemplo: sem IA (nem a gratuita), sem sincronização nem nuvem, sem cópias automáticas nem lembrete de cópia; importar é possível, com aviso de que desaparece ao sair. "Começar com os meus dados" apaga o exemplo e abre o convidado; criar conta a partir do exemplo cria uma conta nova, sem os dados de exemplo. Teste: `src/demo/demo.test.ts` (dois dias diferentes) |
| 2026-11-28 | **A página inicial fala das despesas da casa, não só das faturas.** Título "Quanto custa a tua casa, todos os meses."; a abertura junta faturas, despesas sem fatura, gastos do dia a dia e garantias; "O que faz por ti" passa a quatro cartões (novo: "O mês num só sítio"; os avisos incluem faturas por pagar e garantias); os passos incluem registar uma despesa. Título do separador, descrição, pré-visualização de ligações, manifesto e README alinhados. O nome e a ilustração do talão ficam: as faturas lidas sozinhas continuam a ser o que distingue a app. |
| 2026-12-03 | **Totais do ano e períodos no Início.** No Resumo de "Este mês", o separador "Ano" passa a ter o número do ano (é o ano civil do mês que se vê, não os últimos 12 meses), com "← Ver 2025" / "Ver 2027 →" (só para anos com dados) e, por cima do gráfico, os totais do ano: Receitas, Despesas, Saldo e a percentagem das receitas que sobrou (`src/domain/year.ts`). Contam mês a mês como os totais do mês (previstas e o que ainda vence incluídos); no ano corrente, até ao fim deste mês. O saldo conta só os meses com receitas registadas (dito quando são menos), para um mês sem receitas não parecer prejuízo. "Pago / Por pagar" não entra no ano: em vez disso, um aviso quando há despesas já vencidas por marcar como pagas. Os totais ficam junto ao gráfico do ano e não por cima dos separadores, que continuam a ser os do mês nas duas vistas. No Início, um seletor "12 meses · 2026 · 2025" (lembrado no dispositivo; 2025 só com faturas desse ano): cada período compara com o seu (12 meses anteriores; o mesmo período do ano anterior até ao mesmo dia; o ano inteiro antes). A estimativa dos próximos 12 meses não depende do período. |
| 2026-12-10 | **Previsão de seguros a partir de um só recibo mensal ou trimestral.** Antes só um recibo anual chegava para prever (decisão de 2026-10-26); um seguro pago ao mês com um só recibo carregado não aparecia no mês seguinte. Agora, nos seguros, um único recibo com período regular (mensal, bimestral, trimestral, semestral ou anual, pelos intervalos de `billingFrequency`) dá o ritmo; sem período ou com período irregular, continua a não haver previsão. Só nos seguros: nos outros setores a primeira fatura é muitas vezes parcial e a segunda chega pouco depois. Em "Este mês", "Despesas periódicas com fatura" passa a listar as faturas e as previstas do mês (com os botões de adicionar no fim) e "Despesas periódicas sem fatura" conta só as que vencem no mês, com as outras em "Noutros meses" e as terminadas ou por começar dobradas. |
| 2026-12-10 | **Recibos emitidos depois do débito.** Nos recibos da Fidelidade o débito vem 2 a 4 dias antes da data de emissão; a previsão descartava esses atrasos negativos e punha o pagamento seguinte na data de emissão, já no mês seguinte (o débito do fim de dezembro aparecia em janeiro). Agora o atraso entre emissão e pagamento pode ser negativo até 10 dias (`PAID_BEFORE_ISSUE_DAYS` em `src/domain/forecast.ts`); mais do que isso continua a ser tomado por erro de leitura. A fatura real continua no mês do débito. |
| 2026-12-12 | **Bens da casa (garantias alargadas).** Desenho em `docs/superpowers/specs/2026-12-12-household-items-and-family-sharing-design.md`. A tabela `warranties` passa a guardar `HouseholdItem`: categoria, marca, modelo, n.º de série, divisão, valor de hoje escrito pelo utilizador (nunca calculado), fotografias e retirada (data e motivo); a garantia (`deliveryDate` + `months`) fica opcional. Sem versão nova do Dexie (os índices não mudam) e sem migração (os registos antigos são válidos); a leitura tolerante foi publicada antes de se poderem criar bens sem garantia. Separador "Bens e garantias" com filtros Em uso, Com garantia, Sem garantia e Retirados; "Tem garantia" ligado por omissão para compras com menos de 3 anos. **Fotografias:** reduzidas no dispositivo (lado maior até 1600 px, JPEG 0,8) e recodificadas, o que apaga o EXIF e o GPS; a data vem do EXIF `DateTimeOriginal` (senão `DateTime`, senão a data do ficheiro, dita como tal), lida por `src/lib/exif.ts` sem dependências; guardadas cifradas em `documents` e nas cópias. Substitui, só para os bens, "as fotografias da câmara continuam a não ficar" (2026-11-25). **Inventário do recheio** (`/app/contratos/inventario`): por divisão ou categoria, para imprimir ou guardar em PDF (`window.print()`, sem dependências) e CSV (`;`, BOM, protegido contra fórmulas); totais do preço e do valor de hoje, com o aviso de que não é uma avaliação. O tema escuro passa a valer só no ecrã (`@media screen`), para o que se imprime sair claro. Demonstração: frigorífico sem garantia com duas fotografias desenhadas em SVG e micro-ondas retirado. Apagar uma fotografia só tira a ligação, como nas faturas; libertar o espaço fica como passo próprio |
| 2026-12-12 | **Ficheiros apagados libertam o espaço.** Quando um bem deixa de usar um ficheiro (fotografia apagada, bem apagado, fatura do bem substituída), `releaseDocuments` (`src/features/documents/release.ts`) apaga-o se nenhuma fatura nem outro bem o usar. Só nesse momento, nunca como varrimento de todos os documentos: um dispositivo pode receber o ficheiro antes do registo que o usa e apagá-lo em todo o lado. Neste dispositivo fica uma marca sem conteúdo (`deletedAt`, estado `deleting` até ser dito, depois `deleted`), para uma cópia antiga não o trazer de volta; guardar o mesmo ficheiro outra vez cria um documento novo (id novo). Na sincronização, mesmo sem originais neste dispositivo: no servidor, `DELETE /v1/files/:id` (a quota liberta-se logo) e o registo apagado; na nuvem, o ficheiro em `originais/` e o registo no ficheiro de alterações. Os outros dispositivos apagam a sua cópia; as versões antigas ignoram o aviso. Sem mudanças no servidor. Os ficheiros esquecidos antes desta versão ficam (limpeza retroativa arriscada pela mesma razão). As faturas não se apagam na app, por isso não são afetadas |
| 2026-12-12 | **Partilha familiar só de consulta.** Desenho em `docs/superpowers/specs/2026-12-12-household-items-and-family-sharing-design.md` (parte B). Canal próprio no servidor de sincronização (`server/src/shares.ts`, migração `0007_shares.sql`), independente da forma de sincronizar do dono: um dispositivo do dono basta para enviar, e ativar pede a palavra-passe salvo se o dispositivo já sincroniza pelo servidor. **Chaves:** chave da partilha AES-GCM; cada familiar tem um par ECDH P-256 e recebe a chave embrulhada (ECDH com chave efémera, HKDF-SHA256 com o id e a versão, AES-KW); os registos levam como AAD a tabela, o id e a versão da chave, para o servidor não os poder trocar. **Código de verificação com 12 algarismos** (o desenho dizia 8): SHA-256 da chave pública, para tornar inviável fabricar uma chave com o mesmo código. **Envio** comparado com o que já foi enviado (tabela local `shareSent`, Dexie v12) e não com uma data, porque os registos vindos de outros dispositivos trazem datas antigas. **Familiar** sem conta: perfil local com palavra-passe própria; o nome do perfil fica em `email` (sem @, para nunca colidir com uma conta) e escreve-se para entrar; só as tabelas partilháveis são escritas, tal como o servidor as tem. **Só consulta** garantida nos repositórios (`ReadOnlyError`) e não só nos ecrãs. **Retirar o acesso troca a chave** e volta a enviar tudo, apagados incluídos; a troca é retomável (a chave nova fica primeiro nas definições). Perfil sem acesso apaga-se ao fim de 30 dias, como o familiar no servidor. **Fotografias e originais** (feito a seguir, no mesmo dia): selados com a chave da partilha em `s-v<versão>-<id do documento>` (o id é aleatório: o servidor nunca vê o hash do ficheiro), com um registo da pseudo-tabela `sharedFiles` a dizer onde estão; enviados uma vez por versão da chave, só pelos dispositivos do dono que os têm, e apagados quando deixam de ser usados; o familiar descarrega-os quando os abre e guarda-os cifrados com a sua chave. **Sem e2e com Playwright:** o repositório não o tem configurado e não acrescentaria ao que se valida aqui (o protocolo); o percurso inteiro está coberto por testes de integração contra o servidor real (`src/share/member.test.ts`) e foi verificado no browser |
| 2026-12-14 | **Faturas conferidas com a E-Redes e aviso dos horários de 2027.** Desenho em `docs/superpowers/specs/2026-12-14-eredes-invoice-check-design.md`. Com o perfil da E-Redes do mesmo CPE, cada fatura de luz cujo período (inclusive) está todo no perfil é comparada: kWh das leituras da fatura (sem leituras, das linhas de energia) contra a soma dos dias da E-Redes (`checkInvoices`). Só as faturas com leitura estimada dão alerta (`eredes_mismatch`, emitidas nos últimos 60 dias), e só com pelo menos 20 kWh e 10 % a mais e com a E-Redes a estimar no máximo 5 % do período: uma fatura com leitura real pode trazer acertos de meses anteriores e não se compara (abordagem fatura a fatura; o acumulado desde a última leitura real foi rejeitado por depender de não faltar nenhuma fatura). Uma estimada a menos não dá alerta, só a nota "vem aí um acerto" na tabela. O alerta abre a carta de leitura estimada (`?carta=estimated_reading&fatura=…`) com os kWh faturados e os da E-Redes, sem citar leis. Horários de 2027: só contratos bi e tri-horários, texto do ciclo diário (por omissão) ou semanal e da ponta na tri-horária; com um ano de perfil, os kWh por ano que deixam de ser vazio; sempre na secção da E-Redes e, no Início, alerta `periods_2027` de 2027-06-01 a 2027-12-31 (a data de cada casa não se sabe). |
| 2026-12-17 | **Pesquisa em "Este mês".** Campo por baixo das setas do mês, comum a Despesas e Resumo; com texto ou filtros, os resultados substituem o mês e "Abrir o mês" leva ao mês escolhido e limpa a pesquisa. Procura em **todo o histórico** (decisão do utilizador), não só no mês aberto: faturas, gastos e despesas pontuais, e cada mês das despesas periódicas e das receitas até ao mês atual (os meses futuros são previsões; as faturas previstas ficam de fora). Texto sem maiúsculas nem acentos, todas as palavras, no fornecedor e contrato, nome, descrição e categoria, e por valor ("24,50"). Filtros: categoria (as receitas, sem categoria, ficam de fora), tipo e período (todo o histórico por omissão, últimos 12 meses ou um ano). Mostra o número de resultados e os totais de despesas e receitas. Datas e valores como na página do mês (`src/domain/search.ts`); os dados só são lidos enquanto se pesquisa. Cada mês dos resultados mostra o seu subtotal; tocar no nome de uma linha abre o seu mês no separador Despesas (sem mudar o separador lembrado), abre o bloco onde ela está e destaca-a até se mudar de mês ou voltar a pesquisar. Sem mudanças no esquema nem no servidor. |
| 2026-12-18 | **Início numa só vista** (pedido do utilizador: tudo o que importa visível no ecrã do PC, tablet e telemóvel). Os avisos passam a uma **faixa no topo** com a cor do mais grave: vermelho quando há um prazo a 7 dias ou menos, já passado incluído (fatura por pagar, leitura do contador, fim de fidelização, renovação), amarelo para os outros avisos de atenção e para a cópia de segurança, verde quando só há informativos ou nenhum (`src/domain/alert-level.ts`). A faixa mostra o aviso mais importante e roda entre os urgentes e de atenção a cada 6 s; para com o rato, o foco, o toque ou o botão de pausa, e não roda com "menos movimento" (WCAG 2.2.2). Ao clicar abre a lista de todos os avisos por grupos (folha no telemóvel, painel lateral no PC), com "×" para dispensar cada um e "Dispensar os informativos". Por baixo, quatro cartões: o mês (por pagar, pago, receitas e saldo), os próximos pagamentos, os últimos 12 meses por tipo e as despesas de cada mês. Os cartões seguem as caixas "Incluir…" do detalhe, que passam a ser uma escolha partilhada no dispositivo (mesmas chaves). O detalhe de antes (períodos, caixas, gráfico por tipo e tabela) fica por baixo, sem mudanças. O layout segue a largura real da página (container queries), porque o menu lateral ocupa parte do tablet. Rejeitados: avisos num cartão (no telemóvel ocupam o primeiro ecrã) e separadores (escondem a informação). Desenho em `docs/superpowers/specs/2026-12-18-home-one-screen-design.md`. Sem mudanças no esquema nem no servidor. |
| 2026-12-20 | **"Este mês" numa só página** (pedido do utilizador). Saem os separadores Despesas e Resumo, e com eles a escolha lembrada (`faturometro.month.tab`): quem deixava "Resumo" aberto deixava de ver o que tinha por pagar. Ordem: **termómetro do mês** (uma barra com as receitas como largura e, dentro, o pago, o por pagar e o previsto a tracejado; o resto é o saldo; despesas acima das receitas alargam a barra e a parte a mais fica a vermelho; sem receitas, a barra conta só as despesas; no mês corrente, a marca "hoje" mostra as receitas gastas por igual até hoje, `src/domain/month-gauge.ts`), **próximos pagamentos** (só no mês corrente: o que vence nos próximos 7 dias e o que está em atraso, até 3, marcados como pagos ali; uma prevista ou uma fatura sem data de pagamento nunca está em atraso, `dueSoon` em `src/domain/upcoming.ts`), **quatro cartões** (receitas, periódicas com e sem fatura, gastos e pontuais: total, número e botões de acrescentar; 4 por linha no PC e 2 no telemóvel; o nome e o total abrem o bloco desse tipo), a lista do mês, os gráficos (Ao longo do mês com Mês / ano / ano anterior, este só com dados, e Por categoria) e os blocos de cada tipo. A tabela de totais sai: os números ficam no termómetro e nos cartões. Os textos de explicação passam a "Como funciona?". Os botões dos gastos vivem num hook (`useOneOffEntry`) com os campos de ficheiro sempre presentes, para a câmara e o seletor abrirem no próprio toque (o Safari recusa-os um render depois). As ligações antigas (`?separador=despesas` dos alertas e do Início, `?separador=resumo` e `/app/gastos`) descem até à lista ou aos gráficos. Os dados são lidos uma vez para a página toda. Sem mudanças no esquema nem no servidor. |
| 2026-12-20 | **Um só padrão entre páginas** (revisão pedida pelo utilizador). Texto escondido com um só aspeto, sem caixa: `HelpMore` e `.help-more` em `src/components/` (antes três estilos: o "Como funciona?" de Este mês, a caixa de "Que faturas a app lê sozinha?" e a do glossário de Comparar). Regra das introduções: escondidas nas páginas de uso frequente (Início, Este mês, Contratos, Faturas; em Faturas fica visível só a frase principal), visíveis nas ferramentas de uso ocasional (Comparar, Tarifa social), onde quem chega precisa delas. Este mês fica com a largura do Início no PC (1200 px, texto corrido em 56rem) e ganha "Abrir todos / Fechar todos" antes dos blocos, como Contratos e Definições. Ficam os separadores de Contratos (Contratos / Bens) e Comparar (Luz / Gás): ao contrário dos de Este mês, mostram coisas diferentes. |
| 2026-12-20 | **Resumo no topo de Contratos e Faturas**, como Início e Este mês (`src/domain/overview.ts`). Contratos, por cima dos separadores: contratos ativos e quanto custam por mês em faturas, a média dos últimos 12 meses contada como no Início (`householdSummary`, para os dois números baterem certo), e não o preço mensal do contrato, que só alguns têm; o fim de fidelização mais próximo (ou "já terminaram todas" / "nenhuma registada"), com ligação ao contrato; a garantia de um bem em uso que acaba primeiro, com ligação ao separador dos bens. Faturas: as guardadas este ano (pela data de emissão), a última carregada e as **faturas em falta**: previstas para este mês ou o anterior, com o dia de emissão já passado, ainda não carregadas, listadas ao tocar. Só esses dois meses: as mais antigas são quase sempre contratos que acabaram sem ser marcados. Sem mudanças no esquema nem no servidor. |
| 2026-12-21 | **Início sem números repetidos** (pedido do utilizador). Sai a secção de baixo ("A tua casa em…"), que repetia o total, o "Por tipo de despesa" e o gráfico de cada mês do topo. O gráfico do topo passa a ter cada mês dividido por tipo, com as cores do cartão ao lado (`chartColumns` em `src/features/home/chart-columns.ts`; uma nota de crédito que deixe um tipo negativo nesse mês fica de fora da coluna); tocar numa coluna mostra o total e cada tipo desse mês. O período (12 meses / este ano / ano anterior, este só com faturas desse ano; escolha lembrada como antes) fica no cabeçalho do gráfico e o cartão ao lado segue-o, com o título do período. As escolhas "Incluir…" abrem no "mudar" do cartão; a comparação com o período anterior e a poupança das mudanças de fornecedor passam para o mesmo cartão; a tabela fica em "Ver como tabela" e a nota da estimativa em "Como funciona?". O gráfico perde o eixo de valores: o mês escolhido e a tabela dão os números. O `BarChart` continua na página de cada contrato. |
| 2026-12-21 | **Receitas "Bolsa", com ganhos e perdas** (pedido do utilizador). O tipo "Dividendos" passa a "Bolsa": dividendos de ações, ETF ou fundos e mais-valias da venda de ações ou ETF. Por dentro continua `dividends`, sem mudar o esquema. É o único tipo de receita que pode ser negativo (`SIGNED_INCOME_KIND`): a menos-valia escolhe-se com "Ganho / Perda" no formulário, e não com o sinal de menos, que o teclado numérico do iPhone não tem; desconta nas receitas do mês e a lista diz "perda de …". Uma receita nova de Bolsa começa como "Uma vez". Com as receitas do mês abaixo de zero, o termómetro de Este mês deixa de as usar como escala mas continua a mostrar o saldo; os gráficos não desenham abaixo de zero. Os outros tipos continuam só com valores positivos. |
| 2026-12-27 | **Mudanças de preço a meio de uma fatura e cartas de preços.** As linhas da fatura passam a guardar a ordem (`position`) e, na Repsol, os dias que cobrem (`dateFrom`, `dateTo`); antes voltavam da base de dados por id aleatório e o "último preço" podia ser o antigo. "O que mudou na última fatura" diz a data da mudança e também mostra a que aconteceu a meio da fatura anterior (`src/domain/line-prices.ts`). As faturas já guardadas funcionam sem datas; lidas de novo, passam a tê-las. **Cartas com preços novos** (para já, só a da Repsol, sem IA): lidas em Adicionar fatura, guardam no contrato só os preços que se lhe aplicam (`priceNotices`, sem versão nova do Dexie) e o contrato compara-os com a última fatura desse período (`src/domain/price-notice.ts`). Só na página do contrato, sem alerta: as diferenças podem vir das tarifas de acesso às redes. A carta em si não é guardada. Uma subida anunciada numa carta já lida deixa de sugerir "Contestar um aumento", salvo se a fatura cobrar acima do anunciado (5 cêntimos ou mais na fatura). |
