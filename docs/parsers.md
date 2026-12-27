# Como escrever um parser de layout

Um parser lê os dados de uma fatura que o código QR fiscal não tem (período, data-limite, n.º de cliente, CPE/CUI, linhas, leituras) a partir do texto do PDF com coordenadas. O total e o IVA vêm sempre do QR; o parser lê-os também, para a validação cruzada.

## Peças

| Ficheiro | O que faz |
|---|---|
| `src/parsers/types.ts` | `Parser`, `ParserContext`, `ExtractedInvoice` (cada campo com `confidence`) |
| `src/parsers/utils.ts` | Linhas por coordenadas (`rows`), `findItem`, `valueBelow`, `valueRightOf`, `amount`, `date`, `dayMonthRange`, `quantity`, `decimalString` |
| `src/parsers/registry.ts` | Lista de parsers; escolha por NIF do emitente (campo A do QR) e, sem QR, por `detect()` |
| `src/features/ingest/validate.ts` | Validação cruzada (passo 5): total e IVA contra o QR (±1 cêntimo), período, soma das linhas, leituras contra kWh faturados |
| `src/test/fixtures.ts` | Carrega fixtures públicas (`fixtures/<id>/`) e privadas (`fixtures/private/<id>/`) |

## Passos para um layout novo

1. **Fixtures privadas.** Com PDFs reais (teus ou cedidos com consentimento) em `samples/`:
   `pnpm fixture:anon samples/<ficheiro>.pdf <providerId>` → `fixtures/private/<providerId>/`. Nunca são commitadas.
2. **Estudar o layout** nas fixtures privadas: etiquetas, colunas (x) e linhas (y). Os valores estão anonimizados; as etiquetas do modelo não.
3. **NIF do emitente**: o campo A do QR nas fixtures. Não escrever NIF de memória.
4. **Parser** em `src/parsers/<providerId>.ts`:
   - trabalhar só sobre `ctx.pages` (`TextItem[]`), ancorando em etiquetas (`findItem` + `valueBelow`/`valueRightOf`) e não em posições absolutas;
   - num ficheiro com vários QR, `parse(ctx, qr)` recebe o QR do documento a ler (ex.: Repsol encontra a página pelo n.º do documento);
   - nunca lançar exceções por campos em falta: deixar o campo vazio e, se for estranho, acrescentar a `warnings`;
   - `confidence: 'high'` quando o valor vem de uma etiqueta conhecida; `'low'` quando é um palpite (ex.: formato nunca visto);
   - `linesIncludeVat` quando as linhas da fatura incluem IVA (NOS); senão as linhas somam o total sem IVA (Repsol);
   - indicar `basis` (real, estimada, acerto) nas linhas de consumo quando a fatura o diz;
   - documento com faturas de emitentes diferentes (Indaqua + Município): `issuerName` com o nome impresso do outro emitente e `contractLabel` quando o serviço pede um contrato próprio (ex.: "Resíduos"); `contractHolder` quando todas devem ir para um só contrato com outra entidade (Via Verde);
   - `usageBased` quando o valor segue o uso (portagens, estacionamento): o contrato não tem alerta de aumento e a estimativa usa a média dos extratos;
   - telecom: `telecomServices` (internet, TV, fixo, telemóvel) quando a fatura lista o que o pacote inclui; servem para a pesquisa no COM.escolha (`docs/anacom-comescolha.md`).
5. **Registar** em `src/parsers/registry.ts`.
6. **Testes** em `src/parsers/<providerId>.test.ts` contra todas as fixtures do layout, e entrada em `src/parsers/validation.test.ts`.
7. **Fixture sintética pública** em `scripts/synthetic-fixtures.ts`: mesmas etiquetas e posições, valores inventados e coerentes (as linhas somam, o QR bate). `pnpm fixtures:synthetic` reescreve-as.
8. Confirmar sem as privadas, como no CI: `FIXTURES_PUBLIC_ONLY=1 pnpm test`.

## Contribuições de utilizadores

Na app, "Contribuir com este layout" envia a estrutura anonimizada de uma fatura que nenhum parser conhece (ou cujo parser falhou a validação), cifrada com a chave pública do responsável (`src/features/contribute/maintainer-key.ts`).

1. Uma vez: `pnpm contrib:keygen` (a chave privada fica em `~/.faturometro/contrib-private.jwk`, fora do repositório; guarda uma cópia) e `wrangler secret put CONTRIB_ADMIN_TOKEN` no Worker.
2. `pnpm contributions:pull` (token em `CONTRIB_ADMIN_TOKEN` ou em `~/.faturometro/contrib-admin-token`) → `fixtures/private/contributions/<NIF do emitente>/<id>.json` (ignorada pelo Git); cada contribuição só sai do servidor depois de gravada.
3. Copiar para `fixtures/private/<providerId>/` e seguir os passos acima. No Claude Code, `/novo-leitor` faz os passos 2 e 3 de seguida e pergunta antes do push. Os números são aleatórios (o mesmo número de origem dá o mesmo número), por isso as linhas não somam: o parser confirma-se na fixture sintética e na próxima fatura real.

## Ao corrigir um parser

Subir `version` (fica guardada em cada fatura) e acrescentar às fixtures privadas a fatura que falhava.

## Layouts atuais

| Parser | NIF (campo A) | Notas |
|---|---|---|
| `nos` | 502604751 | Resumo com IVA incluído; mensalidade faturada adiantada (o período termina depois da data da fatura); serviços do bloco "Informação sobre o seu pacote"; "Consumos adicionais" de cada número (roaming, tráfego extra; sem IVA, com três casas decimais) guardados à parte quando não são zero; "Débito direto a partir do dia:" (só nas faturas pagas por débito direto) |
| `meo` | 504615947 | Página 1: cabeçalho (etiqueta à esquerda, valor na coluna x≈184), resumo sem IVA, IVA e total ("Valor total da fatura"), data-limite por baixo da etiqueta. Página 2: "DETALHE DE FATURAÇÃO" por secções (ADESÕES, MENSALIDADES) e grupos (Tarifários, Descontos), com período ("01 fev a 28 fev", às vezes com o mês por extenso) e IVA por linha; linhas sem IVA com três casas decimais ("15, 874": cada linha recebe os cêntimos que mantêm arredondado o total acumulado, para somarem o total sem IVA); fim da fidelização no texto ("Período de fidelização … até dd-mm-aaaa"). Alguns PDFs partem cada palavra (e até os dígitos) em itens separados: o parser junta itens em células pela distância; o texto vertical da margem esquerda (x < 60) é ignorado. Só faturas de telemóvel vistas; fatura e IVA da Madeira (22 %) também |
| `digi` | 516222201 | Uma página e um QR: cabeçalho (etiqueta à esquerda, valor em x≈444: n.º da fatura, período "dd/mm/aaaa a dd/mm/aaaa", emissão, data-limite); "Serviço(s)" com uma linha por serviço e o valor com IVA (`linesIncludeVat`; "Fibra 1 Gb (9 Ago - 8 Set)"), descontos, totais sem IVA, IVA e com IVA; caixa "Período de fidelização" (só visto "Sem periodo de fidelização a decorrer.": uma data lida aí fica com confiança baixa). Só fatura de fibra vista |
| `fidelidade` | 500918880 | Fidelidade, "Fatura/Recibo" de prémio (seguro de saúde mensal, seguro de animais "FIDELIDADE PETS" com apólice "RA…" e período de dia 28 a dia 28…): um QR; isento de IVA (selo = campo M); prémio comercial, INEM e selo; período do recibo; data de cobrança (dia do débito direto); n.º da apólice e produto. O PDF tem acentos como U+FFFD ("PR�MIO"): as etiquetas aceitam qualquer carácter nessa posição e o produto é corrigido para mostrar. As condições particulares (Multicare) são lidas por `src/parsers/fidelidade-documents.ts`: data de início (renovação anual), prémio total e quadro de coberturas com capital, comparticipação na rede e por reembolso, franquia e carência. O n.º da apólice pode ter zeros à esquerda diferentes entre recibo e condições. A proposta de seguro assinada ("PROPOSTA DE SEGURO", seguro de animais) é lida por `src/parsers/fidelidade-proposal.ts` como condições particulares: produto, n.º da apólice, data de início, espécie e raça do animal (nunca o nome) e quadro de coberturas com franquia e capital, que continua na página seguinte; não traz prémio. As Condições Gerais e Especiais (iguais para todos) não são lidas |
| `generali` | 500940231 | Generali Seguros, "Fatura/Recibo" de prémio (automóvel, casa…): um QR; isento de IVA (o imposto do selo é o campo M do QR e uma linha `tax`); linhas com IVA "incluído" (somam o total); período coberto; produto, opção, n.º da apólice (identifica o contrato), objeto seguro e capitais do verso (casa: objetos com valor seguro; automóvel: colunas com cabeçalho em duas linhas). A ata de renovação e as condições particulares não têm QR: lidas por `src/parsers/policy-documents.ts` (não são faturas; atualizam o contrato da apólice), testadas contra `fixtures/generali-docs/` |
| `aguas-porto` | 507718666, 514280956 | Águas do Porto (CMPEAE): um PDF com duas faturas, cada uma com QR — água, saneamento e taxa de recursos hídricos (IVA 6 %) e resíduos urbanos (outro NIF, não sujeito a IVA, contrato "Resíduos"; o nome deste emitente não vem impresso). Página 1: "Cliente / Conta", "Pagar até" e "Período de Comunicação" (dias para comunicar a próxima leitura; só na fatura da água). Página 2: leitura do contador (telemetria; real e estimado em m³) e um bloco por fatura ("Fatura" / número, "Data de Fatura", "Tarifa", "Período"), com linhas em colunas (Faturado, Valor Unit., Valor, IVA); o IVA de cada linha vem de uma nota "(2)" explicada no fim do bloco ("(2)IVA 6%"); juros de mora isentos (art. 16.º) com a nota um pouco acima da linha. Valores alinhados à direita ("1,4" sem o zero final) |
| `indaqua` | 506925005, 501305912 | Indaqua Matosinhos: um PDF com duas faturas, cada uma com QR — Indaqua (água, saneamento, taxa de recursos hídricos; IVA 6 %) e Município de Matosinhos (resíduos, não sujeito a IVA, contrato "Resíduos"); faturação bimestral; linhas sem IVA, com escalão ("1º", "2º"), origem e preço unitário; leitura do contador em m³; "Período ideal" da caixa "COMUNICAÇÃO DA LEITURA" (dias para comunicar a próxima leitura; só na fatura da água); "Data de Débito em Conta: A partir de:" nas faturas pagas por débito direto (as outras só têm publicidade ao débito direto, que não conta). Os valores estão alinhados à direita e o "³" é um item à parte, por isso os campos reconhecem-se pelo conteúdo e não pela coluna. Depois de um mês estimado, o detalhe ocupa uma página por mês (páginas 2 e 3), cada uma com um bloco por fatura: juntam-se os blocos da mesma fatura; o da última página tem a leitura real, as linhas "Acerto Per. Anterior" (só faturado e valor, negativos, `basis: 'adjustment'`) e o resumo do IVA. As outras concessões da Indaqua só entram com faturas reais (NIF do QR) |
| `via-verde` | 504656767 (e, sem NIF na lista, por `detect()`: Brisa, Infraestruturas de Portugal, AEDL, estacionamentos…) | Extrato/Recibo mensal com uma fatura por emitente, cada uma com QR desenhado com fonte de código de barras. Cada bloco começa em "Nº de Fatura:" (também "Nº de Fatura:*" e "Nº de Fatura/Recibo:" nos de 2025), com "Data de Emissão", o emitente "Nome (código da série)" e "MCRC … - NIPC" (confirma o campo A), e "Total em Portagens/Estacionamentos/Euros" e "IVA incluído…" com o valor à direita. Duas versões do modelo com espaçamentos diferentes: os valores encontram-se pela linha, não pela distância. O bloco escolhe-se pelo n.º do documento (a Infraestruturas de Portugal tem várias séries com o mesmo NIPC). Todas as faturas vão para um contrato "Via Verde" com a Via Verde Portugal como titular (`contractHolder`), por consumo (`usageBased`), setor `transport`; "Nº DE CONTRATO" é o n.º de cliente. O detalhe das passagens não tem QR e não é lido |
| `repsol` | 500246963 | Um PDF com resumo, uma página por fatura (luz, gás; um QR cada) e dados do contrato; linhas sem IVA; acertos de estimativas anteriores; "Débito a partir de" no resumo é a data-limite e a data do débito direto; os dias de cada linha ("22/10 a 01/11") ficam em `dateFrom`/`dateTo`: quando o preço muda a meio do período, a mesma linha vem duas vezes. A carta "Atualização das Condições Contratuais" (sem QR) é lida por `src/parsers/price-notices.ts`: data de entrada em vigor, quadro por potência (luz) e por escalão (gás); testada contra `fixtures/repsol-docs/` |
