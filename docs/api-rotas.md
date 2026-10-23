# Rotas da API

> Gerado por `npm run docs:api` a partir do código (`src/worker/documentacao-api.test.ts`). **Não edite à mão.**
> O `npm run check` falha se esta lista ficar desatualizada. Convenções e exemplos: [`api.md`](api.md).

Total: **205 rotas** em **44 áreas**.

**Acesso:** _pública_ = sem login; _login_ = qualquer usuário logado; permissões separadas por "ou" = basta uma; "e" = precisa das duas condições (a da área e a da rota).

## Áreas

[`/api/ajuda`](#apiajuda) · [`/api/alertas`](#apialertas) · [`/api/anonimizacao`](#apianonimizacao) · [`/api/armazenamento`](#apiarmazenamento) · [`/api/arquivos`](#apiarquivos) · [`/api/auditoria`](#apiauditoria) · [`/api/auth`](#apiauth) · [`/api/busca`](#apibusca) · [`/api/campos-personalizados`](#apicampos-personalizados) · [`/api/cargos`](#apicargos) · [`/api/cloudflare`](#apicloudflare) · [`/api/comentarios`](#apicomentarios) · [`/api/comerciais`](#apicomerciais) · [`/api/conferencias`](#apiconferencias) · [`/api/configuracoes`](#apiconfiguracoes) · [`/api/dashboard`](#apidashboard) · [`/api/documentos`](#apidocumentos) · [`/api/emails`](#apiemails) · [`/api/emails-fixos`](#apiemails-fixos) · [`/api/empresas-emissoras`](#apiempresas-emissoras) · [`/api/erros`](#apierros) · [`/api/filiais`](#apifiliais) · [`/api/filial`](#apifilial) · [`/api/fornecedores`](#apifornecedores) · [`/api/integracoes`](#apiintegracoes) · [`/api/lancamentos`](#apilancamentos) · [`/api/leitura`](#apileitura) · [`/api/links-filial`](#apilinks-filial) · [`/api/links-tv`](#apilinks-tv) · [`/api/lixeira`](#apilixeira) · [`/api/movimentacoes`](#apimovimentacoes) · [`/api/notas`](#apinotas) · [`/api/notificacoes`](#apinotificacoes) · [`/api/perfil`](#apiperfil) · [`/api/produtos`](#apiprodutos) · [`/api/relatorios`](#apirelatorios) · [`/api/retencao`](#apiretencao) · [`/api/saude`](#apisaude) · [`/api/sistema`](#apisistema) · [`/api/transferencias`](#apitransferencias) · [`/api/tv`](#apitv) · [`/api/usuarios`](#apiusuarios) · [`/api/visoes`](#apivisoes) · [`/api/webhooks`](#apiwebhooks)

## /api/ajuda

| Método | Caminho | Acesso |
|---|---|---|
| `POST` | `/api/ajuda/mensagem-admin` | login |
| `GET` | `/api/ajuda/tour/:id` | `gerenciarUsuarios` |
| `POST` | `/api/ajuda/tour/:id/reapresentar` | `gerenciarUsuarios` |

## /api/alertas

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/alertas` | `painelAdmin` |

## /api/anonimizacao

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/anonimizacao` | `painelAdmin` |
| `POST` | `/api/anonimizacao` | `painelAdmin` |

## /api/armazenamento

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/armazenamento` | `painelAdmin` |

## /api/arquivos

| Método | Caminho | Acesso |
|---|---|---|
| `POST` | `/api/arquivos` | `lancarNfd` ou `lancamentoManual` |
| `GET` | `/api/arquivos/:id` | login |
| `DELETE` | `/api/arquivos/:id` | login |

## /api/auditoria

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/auditoria` | `auditoria` |
| `GET` | `/api/auditoria/exportar` | `auditoria` **e** `exportar` |

## /api/auth

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/auth/config` | pública |
| `GET` | `/api/auth/entrar` | pública |
| `GET` | `/api/auth/retorno` | pública |
| `POST` | `/api/auth/simulado` | pública |
| `GET` | `/api/auth/sessao` | pública |
| `GET` | `/api/auth/tentativa` | pública |
| `POST` | `/api/auth/sair` | pública |

## /api/busca

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/busca` | login |

## /api/campos-personalizados

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/campos-personalizados` | login |
| `POST` | `/api/campos-personalizados` | `painelAdmin` |
| `PUT` | `/api/campos-personalizados/ordem` | `painelAdmin` |
| `PATCH` | `/api/campos-personalizados/:id` | `painelAdmin` |
| `PUT` | `/api/campos-personalizados/valores/:entidade/:id` | login |

## /api/cargos

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/cargos` | `gerenciarUsuarios` |
| `POST` | `/api/cargos` | `gerenciarUsuarios` |
| `PATCH` | `/api/cargos/:id` | `gerenciarUsuarios` |
| `DELETE` | `/api/cargos/:id` | `gerenciarUsuarios` |

## /api/cloudflare

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/cloudflare` | `painelAdmin` |
| `GET` | `/api/cloudflare/uso` | `painelAdmin` |
| `PUT` | `/api/cloudflare/credencial` | `painelAdmin` |
| `DELETE` | `/api/cloudflare/credencial` | `painelAdmin` |

## /api/comentarios

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/comentarios` | `consultar` ou `lancarNfd` ou `lancamentoManual` ou `gerenciarTransferencias` ou `registrarEntrega` ou `conferencia` |
| `GET` | `/api/comentarios/usuarios` | `consultar` ou `lancarNfd` ou `lancamentoManual` ou `gerenciarTransferencias` ou `registrarEntrega` ou `conferencia` |
| `POST` | `/api/comentarios` | `consultar` ou `lancarNfd` ou `lancamentoManual` ou `gerenciarTransferencias` ou `registrarEntrega` ou `conferencia` |
| `PUT` | `/api/comentarios/:id` | `consultar` ou `lancarNfd` ou `lancamentoManual` ou `gerenciarTransferencias` ou `registrarEntrega` ou `conferencia` |
| `DELETE` | `/api/comentarios/:id` | `consultar` ou `lancarNfd` ou `lancamentoManual` ou `gerenciarTransferencias` ou `registrarEntrega` ou `conferencia` |

## /api/comerciais

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/comerciais` | `consultar` ou `cadastrarFiliais` ou `cadastrarFornecedores` |
| `POST` | `/api/comerciais` | `cadastrarFiliais` |
| `PATCH` | `/api/comerciais/:id` | `cadastrarFiliais` |

## /api/conferencias

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/conferencias` | `conferencia` |
| `POST` | `/api/conferencias` | `conferencia` |
| `GET` | `/api/conferencias/:id` | `conferencia` |
| `POST` | `/api/conferencias/:id/leituras` | `conferencia` |
| `POST` | `/api/conferencias/:id/vincular` | `conferencia` |
| `POST` | `/api/conferencias/:id/concluir` | `conferencia` |

## /api/configuracoes

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/configuracoes/:chave` | `painelAdmin` |
| `PUT` | `/api/configuracoes/:chave` | `painelAdmin` |

## /api/dashboard

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/dashboard` | `consultar` |
| `GET` | `/api/dashboard/opcoes` | `consultar` |
| `GET` | `/api/dashboard/fornecedores/:id` | `consultar` ou `cadastrarFornecedores` |
| `GET` | `/api/dashboard/produtividade` | `painelAdmin` |

## /api/documentos

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/documentos/comunicado` | `consultar` ou `gerenciarTransferencias` ou `registrarEntrega` |
| `GET` | `/api/documentos/carga-transferencia` | `consultar` ou `gerenciarTransferencias` ou `registrarEntrega` |
| `GET` | `/api/documentos/carga-venda` | `consultar` ou `baixaVenda` |
| `GET` | `/api/documentos/protocolo` | `consultar` ou `gerenciarTransferencias` ou `registrarEntrega` |
| `GET` | `/api/documentos/ficha-002` | `consultar` ou `lancarNfd` ou `lancamentoManual` |
| `GET` | `/api/documentos/relacao-notas` | `consultar` ou `lancarNfd` ou `lancamentoManual` |
| `GET` | `/api/documentos/etiquetas` | `consultar` ou `lancarNfd` ou `lancamentoManual` |
| `GET` | `/api/documentos/timbrado` | `consultar` ou `gerenciarTransferencias` ou `registrarEntrega` ou `painelAdmin` |
| `POST` | `/api/documentos/timbrado` | `painelAdmin` |

## /api/emails

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/emails` | `painelAdmin` |
| `POST` | `/api/emails/nfd/previa` | `lancarNfd` ou `lancamentoManual` |
| `GET` | `/api/emails/nfd/anexos` | `lancarNfd` ou `lancamentoManual` |
| `POST` | `/api/emails/nfd/selecao` | `lancarNfd` ou `lancamentoManual` |
| `POST` | `/api/emails/nfd` | `lancarNfd` ou `lancamentoManual` |
| `GET` | `/api/emails/fase-2/config` | `lancarNfd` ou `lancamentoManual` ou `gerenciarTransferencias` ou `registrarEntrega` ou `baixaVenda` ou `reabertura` |
| `GET` | `/api/emails/transferencia/:id/previa` | `gerenciarTransferencias` ou `registrarEntrega` |
| `POST` | `/api/emails/transferencia` | `gerenciarTransferencias` ou `registrarEntrega` |
| `GET` | `/api/emails/transferencia/:id` | `consultar` ou `gerenciarTransferencias` ou `registrarEntrega` |
| `POST` | `/api/emails/venda` | `baixaVenda` |
| `POST` | `/api/emails/reabertura` | `reabertura` |
| `PUT` | `/api/emails/:id/anexos` | `lancarNfd` ou `lancamentoManual` ou `gerenciarTransferencias` ou `registrarEntrega` ou `baixaVenda` ou `reabertura` |
| `POST` | `/api/emails/:id/enviar` | `lancarNfd` ou `lancamentoManual` ou `gerenciarTransferencias` ou `registrarEntrega` ou `baixaVenda` ou `reabertura` |
| `DELETE` | `/api/emails/:id` | login |
| `DELETE` | `/api/emails/relatorios/:id` | login |
| `GET` | `/api/emails/lancamento/:id` | `consultar` ou `lancarNfd` ou `lancamentoManual` |
| `GET` | `/api/emails/nota/:id` | `consultar` ou `lancarNfd` ou `lancamentoManual` |
| `GET` | `/api/emails/:id` | `consultar` ou `lancarNfd` ou `lancamentoManual` ou `painelAdmin` |

## /api/emails-fixos

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/emails-fixos` | `cadastrarFiliais` |
| `POST` | `/api/emails-fixos` | `cadastrarFiliais` |
| `PATCH` | `/api/emails-fixos/:id` | `cadastrarFiliais` |
| `DELETE` | `/api/emails-fixos/:id` | `cadastrarFiliais` |

## /api/empresas-emissoras

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/empresas-emissoras` | `painelAdmin` |
| `POST` | `/api/empresas-emissoras` | `painelAdmin` |
| `PATCH` | `/api/empresas-emissoras/:id` | `painelAdmin` |
| `DELETE` | `/api/empresas-emissoras/:id` | `painelAdmin` |

## /api/erros

| Método | Caminho | Acesso |
|---|---|---|
| `POST` | `/api/erros` | login |

## /api/filiais

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/filiais` | `consultar` ou `cadastrarFiliais` ou `cadastrarFornecedores` |
| `POST` | `/api/filiais` | `cadastrarFiliais` |
| `PATCH` | `/api/filiais/:id` | `cadastrarFiliais` |

## /api/filial

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/filial/:token` | pública |
| `POST` | `/api/filial/:token/confirmar` | pública |
| `PUT` | `/api/filial/:token/emails/:id/anexos` | pública |

## /api/fornecedores

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/fornecedores` | `consultar` ou `cadastrarFornecedores` |
| `GET` | `/api/fornecedores/:id` | `consultar` ou `cadastrarFornecedores` |
| `POST` | `/api/fornecedores` | `cadastrarFornecedores` |
| `PATCH` | `/api/fornecedores/:id` | `cadastrarFornecedores` |

## /api/integracoes

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/integracoes` | `painelAdmin` |
| `PUT` | `/api/integracoes/meu-danfe` | `painelAdmin` |
| `DELETE` | `/api/integracoes/meu-danfe` | `painelAdmin` |
| `POST` | `/api/integracoes/meu-danfe/testar` | `painelAdmin` |
| `GET` | `/api/integracoes/gmail/autorizar` | `painelAdmin` |
| `GET` | `/api/integracoes/gmail/retorno` | `painelAdmin` |
| `DELETE` | `/api/integracoes/gmail` | `painelAdmin` |
| `POST` | `/api/integracoes/gmail/testar` | `painelAdmin` |

## /api/lancamentos

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/lancamentos/hoje` | `lancarNfd` ou `lancamentoManual` |
| `GET` | `/api/lancamentos/config` | `lancarNfd` ou `lancamentoManual` |
| `GET` | `/api/lancamentos/motivos-rejeicao` | `lancarNfd` ou `lancamentoManual` |
| `GET` | `/api/lancamentos/fornecedores` | `lancarNfd` ou `lancamentoManual` |
| `POST` | `/api/lancamentos/manual` | (`lancarNfd` ou `lancamentoManual`) **e** `lancamentoManual` |
| `POST` | `/api/lancamentos` | (`lancarNfd` ou `lancamentoManual`) **e** `lancarNfd` |

## /api/leitura

| Método | Caminho | Acesso |
|---|---|---|
| `POST` | `/api/leitura/chave` | `lancarNfd` ou `lancamentoManual` |
| `POST` | `/api/leitura/xml` | `lancarNfd` ou `lancamentoManual` |

## /api/links-filial

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/links-filial/transferencia/:id` | `consultar` ou `gerenciarTransferencias` ou `registrarEntrega` |
| `POST` | `/api/links-filial/transferencia/:id` | (`consultar` ou `gerenciarTransferencias` ou `registrarEntrega`) **e** `gerenciarTransferencias` |
| `POST` | `/api/links-filial/transferencia/:id/revogar` | (`consultar` ou `gerenciarTransferencias` ou `registrarEntrega`) **e** `gerenciarTransferencias` |
| `POST` | `/api/links-filial/confirmacoes/:id/validar` | `consultar` ou `gerenciarTransferencias` ou `registrarEntrega` |
| `POST` | `/api/links-filial/confirmacoes/:id/recusar` | `consultar` ou `gerenciarTransferencias` ou `registrarEntrega` |

## /api/links-tv

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/links-tv` | `painelAdmin` |
| `POST` | `/api/links-tv` | `painelAdmin` |
| `POST` | `/api/links-tv/revogar` | `painelAdmin` |

## /api/lixeira

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/lixeira` | `lixeira` |
| `POST` | `/api/lixeira/notas` | `lixeira` |
| `POST` | `/api/lixeira/excluir` | `lixeira` |
| `POST` | `/api/lixeira/restaurar` | `lixeira` |
| `POST` | `/api/lixeira/esvaziar` | `lixeira` |

## /api/movimentacoes

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/movimentacoes/motivos-venda` | `baixaVenda` |
| `POST` | `/api/movimentacoes/venda` | `baixaVenda` |
| `GET` | `/api/movimentacoes/transferencias-concluidas` | `reabertura` |
| `POST` | `/api/movimentacoes/reabertura` | `reabertura` |
| `POST` | `/api/movimentacoes/localizada-no-cd` | `lancarNfd` ou `lancamentoManual` |

## /api/notas

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/notas` | `consultar` ou `lancarNfd` ou `lancamentoManual` |
| `GET` | `/api/notas/:id` | `consultar` ou `lancarNfd` ou `lancamentoManual` |
| `GET` | `/api/notas/:id/xml` | `consultar` ou `lancarNfd` ou `lancamentoManual` |
| `GET` | `/api/notas/:id/danfe` | `consultar` ou `lancarNfd` ou `lancamentoManual` |
| `GET` | `/api/notas/:id/xml-encontrado` | (`consultar` ou `lancarNfd` ou `lancamentoManual`) **e** (`lancarNfd` ou `lancamentoManual`) |
| `POST` | `/api/notas/:id/fotos` | (`consultar` ou `lancarNfd` ou `lancamentoManual`) **e** (`lancarNfd` ou `lancamentoManual`) |
| `POST` | `/api/notas/:id/completar` | (`consultar` ou `lancarNfd` ou `lancamentoManual`) **e** (`lancarNfd` ou `lancamentoManual`) |

## /api/notificacoes

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/notificacoes` | login |
| `GET` | `/api/notificacoes/contagem` | login |
| `POST` | `/api/notificacoes/lidas` | login |

## /api/perfil

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/perfil/padroes` | login |
| `PATCH` | `/api/perfil/preferencias` | login |
| `PUT` | `/api/perfil/assinatura` | login |
| `DELETE` | `/api/perfil/assinatura` | login |
| `GET` | `/api/perfil/sessoes` | login |
| `DELETE` | `/api/perfil/sessoes/:id` | login |
| `GET` | `/api/perfil/assinatura/:id` | login |

## /api/produtos

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/produtos` | `consultar` ou `catalogoProdutos` |
| `GET` | `/api/produtos/exportar` | `exportar` **e** (`consultar` ou `catalogoProdutos`) |
| `POST` | `/api/produtos` | `catalogoProdutos` |
| `PATCH` | `/api/produtos/:id` | `catalogoProdutos` |
| `DELETE` | `/api/produtos/:id` | `catalogoProdutos` |

## /api/relatorios

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/relatorios` | `consultar` |
| `POST` | `/api/relatorios/existente` | `consultar` |
| `POST` | `/api/relatorios` | `gerenciarRelatorios` |
| `POST` | `/api/relatorios/enviar` | `gerenciarRelatorios` |
| `POST` | `/api/relatorios/excel` | `exportar` |
| `GET` | `/api/relatorios/:id/pdf` | `consultar` |
| `GET` | `/api/relatorios/exportacao` | `exportar` |
| `POST` | `/api/relatorios/selecoes` | `exportar` |
| `DELETE` | `/api/relatorios/selecoes/:id` | `exportar` |
| `POST` | `/api/relatorios/exportar` | `exportar` |
| `GET` | `/api/relatorios/integracao` | `painelAdmin` |
| `PUT` | `/api/relatorios/integracao/pdfshift` | `painelAdmin` |
| `DELETE` | `/api/relatorios/integracao/pdfshift` | `painelAdmin` |
| `POST` | `/api/relatorios/integracao/testar` | `painelAdmin` |

## /api/retencao

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/retencao/previa` | `painelAdmin` |

## /api/saude

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/saude` | pública |

## /api/sistema

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/sistema/publico` | pública |
| `GET` | `/api/sistema/publico/imagem/:tipo` | pública |
| `GET` | `/api/sistema` | login |
| `POST` | `/api/sistema/imagens/:tipo` | `painelAdmin` |

## /api/transferencias

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/transferencias` | `consultar` ou `gerenciarTransferencias` ou `registrarEntrega` |
| `GET` | `/api/transferencias/preparar` | (`consultar` ou `gerenciarTransferencias` ou `registrarEntrega`) **e** `gerenciarTransferencias` |
| `GET` | `/api/transferencias/da-nota/:notaId` | `consultar` ou `gerenciarTransferencias` ou `registrarEntrega` |
| `GET` | `/api/transferencias/:id` | `consultar` ou `gerenciarTransferencias` ou `registrarEntrega` |
| `GET` | `/api/transferencias/:id/comprovantes/:comprovanteId` | `consultar` ou `gerenciarTransferencias` ou `registrarEntrega` |
| `POST` | `/api/transferencias` | (`consultar` ou `gerenciarTransferencias` ou `registrarEntrega`) **e** `gerenciarTransferencias` |
| `POST` | `/api/transferencias/protocolo` | `consultar` ou `gerenciarTransferencias` ou `registrarEntrega` |
| `POST` | `/api/transferencias/:id/reagendar` | (`consultar` ou `gerenciarTransferencias` ou `registrarEntrega`) **e** `gerenciarTransferencias` |
| `POST` | `/api/transferencias/:id/cancelar` | (`consultar` ou `gerenciarTransferencias` ou `registrarEntrega`) **e** `gerenciarTransferencias` |
| `POST` | `/api/transferencias/:id/entrega` | (`consultar` ou `gerenciarTransferencias` ou `registrarEntrega`) **e** `registrarEntrega` |

## /api/tv

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/tv/:token` | pública |

## /api/usuarios

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/usuarios` | `gerenciarUsuarios` |
| `POST` | `/api/usuarios` | `gerenciarUsuarios` |
| `PATCH` | `/api/usuarios/:id` | `gerenciarUsuarios` |

## /api/visoes

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/visoes` | `consultar` ou `lancarNfd` ou `lancamentoManual` |
| `GET` | `/api/visoes/contadores` | `consultar` ou `lancarNfd` ou `lancamentoManual` |
| `GET` | `/api/visoes/publicadas` | (`consultar` ou `lancarNfd` ou `lancamentoManual`) **e** `publicarVisoes` |
| `POST` | `/api/visoes` | `consultar` ou `lancarNfd` ou `lancamentoManual` |
| `PUT` | `/api/visoes/ordem` | `consultar` ou `lancarNfd` ou `lancamentoManual` |
| `PATCH` | `/api/visoes/:id/ajustes` | `consultar` ou `lancarNfd` ou `lancamentoManual` |
| `PUT` | `/api/visoes/:id/filtros` | `consultar` ou `lancarNfd` ou `lancamentoManual` |
| `PATCH` | `/api/visoes/:id` | `consultar` ou `lancarNfd` ou `lancamentoManual` |
| `DELETE` | `/api/visoes/:id` | `consultar` ou `lancarNfd` ou `lancamentoManual` |

## /api/webhooks

| Método | Caminho | Acesso |
|---|---|---|
| `GET` | `/api/webhooks` | `painelAdmin` |
| `POST` | `/api/webhooks` | `painelAdmin` |
| `PUT` | `/api/webhooks/:id` | `painelAdmin` |
| `DELETE` | `/api/webhooks/:id` | `painelAdmin` |
| `POST` | `/api/webhooks/:id/teste` | `painelAdmin` |
| `GET` | `/api/webhooks/:id/entregas` | `painelAdmin` |
| `POST` | `/api/webhooks/entregas/:id/reenviar` | `painelAdmin` |
