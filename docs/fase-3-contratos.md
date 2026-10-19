# Fase 3 · contrato do banco

Base de dados criada para as tarefas da Fase 3 (migração `0015_fase-3`, schema em
`src/worker/db/schema.ts`). Cada tarefa segue este contrato; quem precisar mudar uma tabela gera
uma migração nova (CLAUDE.md §6), registra em `docs/andamento.md` e atualiza este arquivo.

Tarefas:

| | Tarefa |
|---|---|
| **a** | Central de notificações e alertas por tipo (com nota parada por fornecedor) |
| **b** | Relatórios em PDF (gerados e agendados, guardados no R2) e exportação com seleções salvas |
| **c** | Dashboard, ficha do fornecedor, metas e conquistas, produtividade e consumo |
| **d** | Modo TV com link revogável sem login |
| **e** | Webhooks de saída com histórico, novas tentativas e reenvio |
| **f** | Campos personalizados em NFDs, fornecedores e transferências |

## Regras gerais

- **Configuração não vai para tabela.** O que é só configuração fica nas chaves já registradas em
  `src/shared/configuracoes.ts`: `alertas` (tipos, destinatários, frequência, horário, modelo,
  padrão de nota parada, prazo de transferência vencida), `metas` (metas e conquistas ligadas),
  `modoTv` (painéis, intervalos, opções), `relatorios` (geradores, cabeçalho e rodapé,
  agendamentos) e `retencao` (prazos). Preferências de cada usuário (notificações por tipo e
  canal, horário do resumo, blocos do dashboard, formato padrão de exportação) ficam em
  `usuarios.preferencias` (`src/shared/preferencias.ts`).
- **Listas de valores.** As colunas com `enum` das tabelas novas têm a lista escrita no próprio
  schema. A tarefa dona da área move a lista para `src/shared/<area>.ts` (com os rótulos) e passa
  a importá-la no schema, como as tabelas antigas. Em SQLite o `enum` do Drizzle não vira
  restrição no banco: acrescentar ou trocar um valor **não gera migração**.
- **Datas** em milissegundos (`timestamp_ms`); **listas e objetos** em JSON numa coluna de texto.
- **Várias tabelas numa ação** (ex.: a nota e as entregas de webhook do evento): `db.batch()`.
- **Limpezas** rodam na limpeza diária (3h de Brasília; `naHoraDaLimpeza()` em
  `src/shared/retencao.ts`), em lotes limitados, e erros chamam `registrarErro()`.
- **Espaço (D1 grátis, 500 MB).** As tabelas que crescem com o uso (`notificacoes`,
  `webhooks_entregas`, `alertas_envios`) têm limpeza por data; os PDFs ficam no R2, nunca no D1.

## Tabelas novas

### `notificacoes` · tarefa **a**

Avisos de cada usuário no sininho (requisitos §11.3; rodada 5, tela 4).

- **Colunas:** `usuario_id` (apaga junto com o usuário), `tipo` (`mencao`, `nfd-nova`,
  `email-falha`, `prazo-vencendo`, `entrega-confirmada`, `transferencia-vencida`), `texto` pronto
  para a tela, `link` (rota da tela), `entidade` + `entidade_id` (origem), `autor_id` (quem causou;
  null = sistema), `dados` (JSON livre para a tela), `lida_em`, `enviada_por_email_em`,
  `criado_em`.
- **Quem grava:** quem gera o aviso — comentários com menção, lançamento (uma notificação por
  lançamento e usuário, ex.: "14 NFDs lançadas por Diego Prado", não uma por nota), envio de
  e-mail que falhou, confirmação da filial, cron (prazo vencendo, transferência vencida). Só grava
  para quem marcou o tipo "No sistema" nas preferências. A tela marca `lida_em`.
- **E-mail:** quem pediu "Por e-mail" recebe na hora; quem pediu "Resumo diário" recebe no
  horário do resumo as não enviadas (`enviada_por_email_em is null`) do tipo marcado. Nos dois
  casos grava `enviada_por_email_em`, para não repetir.
- **Quem lê:** sininho (contagem pelo índice parcial `notificacoes_nao_lidas`), lista
  (`notificacoes_usuario`: usuário + data, mais recentes primeiro).
- **Retenção:** a limpeza diária apaga as com mais de **90 dias** (índice `notificacoes_data`).
  O prazo precisa virar configuração (ver "Para o usuário confirmar").

### `alertas_envios` · tarefas **a** e **b**

Cada execução de um alerta por tipo (requisitos §11.1 e §11.2).

- **Colunas:** `tipo` (`nota-parada`, `transferencia-vencida`, `relatorio-diario`,
  `relatorio-semanal`, `relatorio-mensal`, `relatorio-pendentes`, `cadastro-incompleto`,
  `falhas-sistema`), `referencia` (vazia no envio geral; nas falhas do sistema, a falha, ex.:
  `email:123`, `armazenamento-80`), `periodo` (`2026-10-19`, `2026-W43`, `2026-10`), `situacao`
  (`enviado`, `vazio`, `falhou`), `quantidade`, `detalhes` (JSON; na nota parada, os ids dos
  fornecedores incluídos), `email_id`, `relatorio_id`, `erro`, `executado_em`.
- **Índice único (`tipo`, `referencia`, `periodo`):** o cron (a cada 5 minutos) tenta gravar a
  linha **antes** de enviar; se já existe, o alerta daquele período já saiu. Assim nada sai duas
  vezes.
- **Nota parada por fornecedor:** a regra de cada fornecedor (prazo, prazo por tipo, desligado,
  frequência) já está em `fornecedores.alerta`. Um único e-mail por execução (os destinatários
  são os mesmos para todos); para respeitar a frequência de cada fornecedor, a tarefa consulta os
  `detalhes.fornecedores` das execuções anteriores.
- **Quem grava:** cron dos alertas (a); relatórios agendados (b) gravam com `relatorio_id`.
- **Quem lê:** o próprio cron; Painel Admin › Alertas (último envio de cada tipo).
- **Retenção:** apagar com mais de **12 meses** na limpeza diária (`alertas_envios_data`).
- **E-mails dos alertas:** saem pela tabela `emails` já existente. Os tipos novos de e-mail
  entram em `TIPOS_EMAIL` (`src/shared/emails/envio.ts`) — sem migração.

### `relatorios` · tarefas **b** (grava) e **c** (consumo)

PDFs de relatório gerados (requisitos §12; rodada 5, telas 1 e 2).

- **Colunas:** `tipo` (`diario`, `semanal`, `mensal`, `fornecedor`, `tipo-nota`, `tipo-frete`,
  `pendentes`, `faltas`), `titulo`, `filtros` (JSON), `periodo_inicio`/`periodo_fim` (null nos
  retratos), `assinatura` (hash de tipo + filtros + período), `situacao` (`gerando`, `pronto`,
  `falhou`), `gerador` (`principal` = Browser Rendering; `reserva` = PDFShift), `origem`
  (`manual`, `agendado`), `chave_r2`, `tamanho` (bytes), `paginas`, `duracao_ms` (tempo de
  navegador), `erro`, `criado_por` (null = agendado), `criado_em`, `concluido_em`,
  `arquivo_apagado_em`.
- **Reaproveitar:** antes de gerar, procurar `assinatura` com `situacao = 'pronto'` e
  `arquivo_apagado_em is null` ("Já existe um PDF deste período… Abrir"). Baixar de novo não gera
  outra conversão.
- **Quem grava:** tela de relatórios e cron dos relatórios agendados (b). O PDF vai para o R2
  (`ARQUIVOS`), num caminho próprio (ex.: `relatorios/<id>.pdf`).
- **Quem lê:** lista "Gerados" (b, `relatorios_data`); Painel Admin › Produtividade e consumo (c):
  PDFs no mês por gerador, minutos de navegador no dia (`sum(duracao_ms)` do dia, limite de
  10 min/dia) e espaço usado (`sum(tamanho)` com arquivo ainda no R2).
- **Retenção:** prazo `retencao.relatorios` (padrão 90 dias) contado de `criado_em`: a limpeza
  diária apaga o objeto do R2 e grava `arquivo_apagado_em`. **A linha fica** (é pequena) para o
  consumo e o histórico.
- **Gerador principal:** binding `BROWSER` (Browser Rendering) no `wrangler.jsonc`, nos dois
  ambientes; a chave do PDFShift fica em `integracoes` (`servico = 'pdfshift'`).

### `selecoes_exportacao` · tarefa **b**

Seleções de campos salvas para a exportação (requisitos §12; rodada 4, tela 6).

- **Colunas:** `nome`, `tela` (`notas`), `linha_por` (`nota` ou `item`), `campos` (lista na ordem
  das colunas; campo personalizado como `campo:<id>`), `formato` (`xlsx`, `csv`, `pdf`; null =
  formato padrão do usuário), `dono_id`, `alcance` (`eu`, `cargo`, `todos`, como as visões),
  `cargo_id`, `criado_em`, `atualizado_em`.
- **Quem grava:** janela "Exportar" ("Salvar como nova seleção").
- **Quem lê:** a mesma janela (as do usuário e as publicadas para o cargo dele ou para todos).
- **Retenção:** sem prazo (o dono exclui).
- A exportação em si é registrada na `auditoria` (`acesso.exportou`, requisitos §19.4).

### `links_tv` · tarefa **d**

Links do Modo TV (requisitos §13.6; rodada 5, `3-modo-tv.html`).

- **Colunas:** `token_hash` (SHA-256, único; confere o acesso), `token_cifrado` (o token cifrado
  com `CHAVE_CRIPTOGRAFIA`, para o Admin copiar o link de novo, como no protótipo), `aberto_em`
  (último acesso: "aberto hoje 07:02"), `revogado_em`, `revogado_por`, `criado_por`, `criado_em`.
- **Regra:** só um link ativo. "Gerar link novo" revoga o atual e cria outro no mesmo
  `db.batch()`. Sem expiração: vale até ser revogado.
- **Quem grava:** Painel Admin › Modo TV (gerar, revogar); a rota pública do Modo TV atualiza
  `aberto_em` (no máximo uma vez a cada poucos minutos, para não gastar escritas).
- **Quem lê:** a rota pública (entra em `PUBLICOS` de `src/worker/middleware/sessao.ts`) e o
  Painel Admin. Link revogado mostra "Link desativado".
- **Retenção:** sem prazo (poucas linhas).

### `webhooks` · tarefa **e**

Endereços externos avisados dos eventos (requisitos §17.1; rodada 5, tela 4.3).

- **Colunas:** `nome`, `url`, `ligado`, `eventos` (lista de nomes de evento, ex.:
  `nfd.lancada`, `email-nfd.enviado`, `nfd.arquivada`, `transferencia.criada`,
  `transferencia.reagendada`, `conferencia.concluida`, `entrega.registrada`, `venda.registrada`,
  `nota.reaberta`, `fornecedor.criado`; a lista oficial fica em `src/shared`), `segredo_cifrado`
  (chave secreta cifrada com `CHAVE_CRIPTOGRAFIA`), `segredo_ultimos4`, `criado_por`, `criado_em`,
  `atualizado_em`.
- **Quem grava/lê:** Painel Admin › Webhooks. Cada ambiente tem seu banco, logo seus webhooks.
- **Retenção:** sem prazo. Excluir o webhook apaga o histórico dele (cascade).

### `webhooks_entregas` · tarefa **e**

Fila e histórico das entregas (requisitos §17.1).

- **Colunas:** `webhook_id`, `evento`, `evento_id` (ex.: `evt_…`, o mesmo para todos os
  endereços do mesmo evento), `mensagem` (JSON exato enviado: `versao`, `evento`, `id`, `quando`,
  `por`, `dados`; sem anexos, só os dados necessários), `situacao` (`pendente`, `enviando`,
  `entregue`, `falhou`), `tentativas`, `proxima_tentativa_em`, `ultima_tentativa_em`,
  `status_http`, `resposta` (até 500 caracteres), `erro`, `duracao_ms`, `reenviado_por`,
  `criado_em`.
- **Quem grava:** a ação que gera o evento grava uma linha por webhook ligado que assina o evento,
  no mesmo `db.batch()` da ação (funciona como fila). O envio de teste grava com evento `teste`.
- **Envio:** o cron pega as linhas do índice parcial `webhooks_entregas_fila` com
  `proxima_tentativa_em <= agora`, marca `enviando` (com `proxima_tentativa_em` = prazo da
  tentativa, para retomar se a execução cair), envia com a assinatura da chave secreta no
  cabeçalho e grava o resultado. Sem resposta ou resposta fora de 2xx: volta a `pendente` com a
  próxima tentativa em 1 min, 10 min, 1 h e 6 h (protótipo); esgotadas, `falhou`. Reenvio manual:
  volta a `pendente` agora e grava `reenviado_por`. Índice único (`webhook_id`, `evento_id`)
  impede duplicar.
- **Quem lê:** histórico de entregas na tela (`webhooks_entregas_historico`).
- **Retenção:** a limpeza diária apaga as com mais de **90 dias** (`webhooks_entregas_data`).

### `campos_personalizados` · tarefa **f**

Definição dos campos criados pela empresa (requisitos §17; rodada 3c, "Listas e campos").

- **Colunas:** `entidade` (`nota`, `fornecedor`, `transferencia`), `nome` (único por entidade,
  sem diferenciar maiúsculas), `tipo` (`texto`, `numero`, `data`, `lista`, `sim-nao`), `opcoes`
  (do tipo lista), `obrigatorio`, `ajuda`, `ordem`, `ativo`, `criado_em`, `atualizado_em`.
- **Valores:** coluna nova `campos_personalizados` (JSON, padrão `{}`) em `notas`, `fornecedores`
  e `transferencias`, com a chave = id do campo em texto (tipo `ValoresCamposPersonalizados` no
  schema). Texto e lista: string; número: number; data: `AAAA-MM-DD`; sim/não: boolean. Filtros
  usam `json_extract(campos_personalizados, '$."<id>"')`.
- **Regra:** campo que não se usa mais é **desativado**, não excluído (os valores antigos
  continuam legíveis). Trocar o nome não perde valores (a chave é o id).
- **Quem grava:** Painel Admin (definições); cadastros e telas de cada entidade (valores),
  validados no servidor contra as definições ativas.
- **Quem lê:** cadastros, filtros, exportação (`campo:<id>` nas seleções) e webhooks se for o caso.

## Colunas e índices novos em tabelas antigas

| Tabela | Mudança | Tarefa |
|---|---|---|
| `notas`, `fornecedores`, `transferencias` | coluna `campos_personalizados` (JSON, padrão `{}`) | f |
| `auditoria` | índice `auditoria_acao_data` (`acao`, `ocorrido_em`) | c |

## O que não precisou de tabela

- **Dashboard e ficha do fornecedor (c):** calculados das tabelas existentes. Movimento do período
  (devolvidas, vendidas, arquivadas, localizadas no CD, reabertas) pela `auditoria`
  (`nota.devolvida`, `nota.vendida`, `nota.arquivada`, `nota.localizada-no-cd`, `nota.reaberta`,
  `nota.lancada`) com o índice novo `auditoria_acao_data`; tempo em armazenagem e tempo médio por
  `notas.criado_em` e `notas.saida_em`; transferências e fretes por `transferencias`; produtos e
  motivos por `notas.itens`/`notas.motivo` e `produtos`.
- **Metas e conquistas (c):** definições na configuração `metas`; o valor de cada uma é calculado
  na hora (o histórico das notas não é migrado, então "recorde" compara só os meses do sistema).
- **Produtividade (c):** `notas.criado_por` (lançadas), `transferencias.criado_por`
  (transferidas), `conferencias.concluida_por` (conferidas).
- **Consumo (c):** `consultas_meu_danfe` (Meu DANFE no mês e custo), `emails.enviado_em`
  (e-mails do dia × 500), `relatorios` (PDFs e minutos de navegador), soma de `tamanho` em
  `arquivos`, `comprovantes` e `relatorios` (espaço no R2).
- **Preferências de notificação, do dashboard e do formato de exportação:**
  `usuarios.preferencias`.

## Para o usuário confirmar

1. **Retenção das notificações (90 dias), das entregas de webhook (90 dias) e dos envios de
   alerta (12 meses)** — os requisitos não definem. A tarefa que implementar a limpeza deve
   acrescentar esses prazos à configuração `retencao` (não deixar fixo no código).
2. **Link do Modo TV guardado cifrado** (além do hash), para o Admin copiar de novo, como mostra o
   protótipo. O link da filial guarda só o hash.
3. **Seleções de exportação publicáveis** para um cargo ou para todos, como as visões (o protótipo
   sugere uma seleção do "setor de fretes"). Se publicar exigir permissão, vale a mesma
   "Publicar visões".
