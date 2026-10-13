# Fase 2 — divisão do trabalho entre sessões paralelas

> Documento de trabalho da tarefa "Fase 2" (branch `local/fase-2`). Diz quem mexe em quê para que
> as sessões em paralelo não se conflitem. Some quando a Fase 2 terminar (o que ficar vai para
> `docs/andamento.md`).

## Base comum (pronta, na `local/fase-2`)

- **Schema e migração `0014_fase-2`**: `transferencias`, `transferencias_notas`, `links_filial`,
  `confirmacoes_filial`, `comprovantes`, `produtos`, `produtos_gtins`, `conferencias`,
  `conferencias_leituras`, `vendas`, `comentarios`; em `notas`: `venda_id`, `saida_em` e as colunas
  da lixeira (`excluido_em`, `excluido_por`, `motivo_exclusao`), também em `arquivos`,
  `transferencias` e `comentarios`; `emails.transferencia_id`. **Ninguém mexe no schema** nesta
  rodada: se faltar algo, diga no relatório final.
- **Configurações** (`src/shared/configuracoes.ts`): `tiposFrete.tipos`, `motivosVenda.motivos`,
  `confirmacaoFilial`, e as que já existiam (`retencao.comprovantes`, `retencao.lixeira`…).
- **Constantes**: `src/shared/transferencias.ts` (status, `codigoTransferencia`, frota, datas sem
  hora, `transferenciaVencida`, `EVENTOS_TRANSFERENCIA`), `src/shared/conferencia.ts`,
  `src/shared/comentarios.ts`, `src/shared/documentos.ts` (`enderecoDocumento`),
  `TIPOS_EMAIL` com os tipos novos.
- **Menu e rotas** já registrados: `/transferencias`, `/transferencias/nova`, `/transferencias/:id`,
  `/conferencia`, `/catalogo-de-produtos`, `/lixeira`, `/f/:token` (sem login), `/imprimir/:documento`
  (fora do menu), Painel Admin › `listas-editaveis`, `confirmacao-pela-filial`, `documentos`.
- **API** já montada (arquivos vazios): `/api/transferencias`, `/api/conferencias`, `/api/produtos`,
  `/api/movimentacoes`, `/api/documentos`, `/api/lixeira`, `/api/comentarios`, `/api/filial`
  (pública: se protege pelo token do link).
- **Encaixes** (componentes vazios que cada área preenche):
  - lista de notas: `features/notas/acoes-em-lote.tsx` junta `AcoesLote*` de cada área;
  - detalhe da nota: `features/notas/acoes-da-nota.tsx` junta `AcoesNota*`; `OndeEsta`
    (`features/transferencias/onde-esta.tsx`) no resumo; aba Comentários (`features/comentarios/comentarios.tsx`);
  - `features/lixeira/botao-excluir.tsx` (`BotaoExcluir`), `features/filial/cartao-link-filial.tsx`;
  - tarefas agendadas: `services/tarefas-retencao-comprovantes.ts`, `services/tarefas-lixeira.ts`
    (já chamadas às 3h); `services/links-filial.ts` (`criarLinkFilial`).

## Contratos entre as áreas

- **Linha do tempo da transferência** = auditoria com `entidade = 'transferencia'`,
  `entidade_id = <id>`, `depois.detalhe` = frase pronta. Títulos em `EVENTOS_TRANSFERENCIA`.
- **Histórico da nota** = auditoria com `entidade = 'nota'` (como na Fase 1), `depois.detalhe`.
- **Documentos impressos**: sempre por `enderecoDocumento({...})` (abre `/imprimir/...` numa aba nova).
- **Lixeira**: toda consulta das telas filtra `excluido_em is null` em `notas`, `transferencias`,
  `arquivos` e `comentarios`.
- **Entrega**: `registrarEntrega()` em `src/worker/services/transferencias.ts` (Transferências) é
  usada também pela confirmação da filial.

## Rodada 1 (em paralelo)

| Sessão | Dono de |
|---|---|
| **Transferências** | `features/transferencias/**`, `routes/transferencias.ts`, `services/transferencias*.ts`, `services/tarefas-retencao-comprovantes.ts`, `src/shared/transferencias*.ts`, `src/shared/destaques*.ts` (destaque "agendada para hoje"), `test/e2e/transferencias.spec.ts` |
| **Documentos** | `features/documentos/**`, `painel-admin/pagina-documentos.tsx`, `routes/documentos.ts`, `services/documentos*.ts`, `src/shared/documentos*.ts`, `src/shared/codigo-barras*.ts`, chave nova `documentos` em `configuracoes.ts`, botão da Ficha 002 no resultado do lançamento (`features/lancamento/`), `test/e2e/documentos.spec.ts` |
| **Conferência e catálogo** | `features/conferencia/**`, `features/catalogo/**`, `routes/conferencias.ts`, `routes/produtos.ts`, `services/conferencia*.ts`, `services/produtos*.ts`, `src/shared/conferencia*.ts`, `test/e2e/conferencia.spec.ts` |
| **Venda e reabertura** | `features/venda/**`, `painel-admin/pagina-listas-editaveis.tsx`, `routes/movimentacoes.ts`, `services/movimentacoes*.ts`, `src/shared/movimentacoes*.ts`, `test/e2e/venda.spec.ts` |
| **Lixeira e comentários** | `features/lixeira/**`, `features/comentarios/**`, `routes/lixeira.ts`, `routes/comentarios.ts`, `services/lixeira*.ts`, `services/comentarios*.ts`, `services/tarefas-lixeira.ts`, `src/shared/lixeira*.ts`, `src/shared/comentarios*.ts`; e o filtro da lixeira nos arquivos da Fase 1: `services/notas.ts`, `services/busca.ts`, `services/emails-nfd.ts`, `services/lancamento*.ts`, `routes/notas.ts`, `routes/arquivos.ts`, `routes/visoes.ts`, `features/notas/partes-detalhe-nota.tsx`; prévia da retenção (`routes/retencao.ts`, `painel-admin/pagina-retencao.tsx`); `test/e2e/lixeira.spec.ts` |

## Rodada 2 (depois de juntar a rodada 1)

| Sessão | Dono de |
|---|---|
| **Link da filial** | `features/filial/**`, `painel-admin/pagina-confirmacao-filial.tsx`, `routes/filial.ts`, `services/links-filial.ts`, lembrete no cron; pode mexer nas telas de Transferências para a validação |
| **E-mails da Fase 2** | e-mails de transferência, reagendamento, cancelamento, entrega (na mesma conversa), venda e reabertura: modelos em `src/shared/emails/`, envio, prévia, configurações e telas do Admin; pode mexer nas telas de Transferências e de Venda para pôr a configuração do e-mail |
