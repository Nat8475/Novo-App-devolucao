# Arquitetura

> Como o RMS Transben é montado e como os dados passam por ele.
> Regras de negócio ficam em [`requisitos.md`](requisitos.md); as decisões de stack, em [`CLAUDE.md`](../CLAUDE.md) §4.

## Sumário

- [Visão geral](#visão-geral)
- [Camadas do código](#camadas-do-código)
- [Caminho de uma requisição](#caminho-de-uma-requisição)
- [Fluxos de dados](#fluxos-de-dados)
  - [Login e sessão](#login-e-sessão)
  - [Lançamento de notas](#lançamento-de-notas)
  - [E-mails](#e-mails)
  - [Transferência e entrega](#transferência-e-entrega)
  - [Arquivos (fotos, comprovantes, PDFs)](#arquivos-fotos-comprovantes-pdfs)
  - [Tarefas agendadas (cron)](#tarefas-agendadas-cron)
  - [Erros inesperados](#erros-inesperados)
- [Banco de dados](#banco-de-dados)
- [Integrações e modo simulado](#integrações-e-modo-simulado)
- [Ambientes e publicação](#ambientes-e-publicação)
- [Segurança](#segurança)

---

## Visão geral

Tudo roda num **único Cloudflare Worker**: ele entrega as telas (arquivos estáticos do build do Vite) e responde a API em `/api/*`. Não há servidor próprio.

```mermaid
flowchart LR
  subgraph Usuarios[Quem usa]
    PC[Computador da Matriz<br/>leitor USB]
    CEL[Celular / coletor<br/>PWA]
    TV[TV do CD<br/>Modo TV]
    FIL[Filial<br/>link de confirmação]
  end

  subgraph CF[Cloudflare]
    W[Worker rms-transben<br/>telas + API Hono]
    D1[(D1<br/>banco SQLite)]
    R2[(R2<br/>fotos, comprovantes, PDFs)]
    BR[Browser Rendering<br/>PDFs]
    CRON[[Cron a cada 5 min]]
  end

  subgraph Externos[Serviços externos]
    MD[Meu DANFE<br/>XML das notas]
    GM[Gmail API<br/>envio de e-mails]
    GO[Google OAuth<br/>login]
    PS[PDFShift<br/>reserva dos PDFs]
    GH[GitHub Issues<br/>registro de erros]
  end

  PC & CEL & TV & FIL -->|HTTPS| W
  W --> D1
  W --> R2
  W --> BR
  CRON --> W
  W --> MD & GM & GO & PS & GH
```

| Parte | Onde | Papel |
|---|---|---|
| Telas | `src/client` | SPA React. Fala com a API pelo cliente RPC tipado do Hono (`hc`) e guarda o cache no TanStack Query |
| API | `src/worker` | Hono montado em `/api`: segurança, sessão, permissões, validação, rotas por área |
| Regras compartilhadas | `src/shared` | Schemas zod, tipos e regras puras usados **nos dois lados**, como a mesma validação na tela e na API |
| Banco | D1 + Drizzle | Schema em `src/worker/db/schema.ts`, migrações em `migrations/` |
| Arquivos | R2 (`ARQUIVOS`) | Fotos, comprovantes, PDFs de relatório, imagens da identidade |
| Cron | `scheduled()` em `src/worker/index.ts` | Fila de e-mails, webhooks, relatórios, alertas e limpezas |

---

## Camadas do código

```mermaid
flowchart TB
  subgraph Cliente[src/client]
    F[features/area<br/>telas] --> L[lib/api.ts<br/>hc + lerResposta]
    F --> UI[components/ui]
  end
  subgraph Compartilhado[src/shared]
    S[schemas zod · tipos · regras puras]
  end
  subgraph Servidor[src/worker]
    R[routes/area.ts] --> SV[services/*]
    SV --> DB[db/schema.ts · Drizzle]
    SV --> AD[adaptadores com modo simulado<br/>meu-danfe · gmail · gerador-pdf · github]
  end
  F -. usa .-> S
  R -. valida com .-> S
  L -->|HTTP /api| R
```

- **`routes/`**: recebe a requisição, exige permissão, valida o corpo e chama o serviço. Uma área por arquivo, com o teste ao lado.
- **`services/`**: regras que precisam de banco ou rede, como o lançamento, os e-mails e as transferências. Também guarda os adaptadores das integrações.
- **`shared/`**: regra pura, sem banco e sem rede (ex.: `nfe/chave-acesso.ts`, `lista-notas.ts`, `emails/modelo-nfd.ts`). É testada no Vitest ao lado.
- **Tipos ponta a ponta:** `AppType` (o tipo do app Hono) é importado pelo cliente. Se uma rota muda, a tela deixa de compilar.

---

## Caminho de uma requisição

Ordem dos middlewares em `src/worker/app.ts`:

```mermaid
sequenceDiagram
  autonumber
  participant T as Tela
  participant W as Worker (Hono /api)
  participant DB as D1

  T->>W: POST /api/lancamentos (cookie de sessão)
  Note over W: secureHeaders · Cache-Control no-store · CSP da API
  Note over W: csrf(): Origin precisa ser o próprio site
  W->>DB: carregarSessao: valida o token do cookie
  Note over W: exigirLogin: 401 se não houver sessão (exceto PUBLICOS)
  Note over W: aplicarSistema: manutenção programada → 503
  Note over W: registrarRastro: auditoria genérica se a rota não registrou
  Note over W: exigirPermissao('lancarNfd'): 403 se faltar
  Note over W: validarJson(lancamentoSchema): 400 com a mensagem do zod
  W->>DB: services/lancamento.ts (db.batch)
  W-->>T: 201 { lancamentoId, codigo, notas }
```

Formato das respostas: sucesso devolve o JSON do recurso; **erro devolve sempre `{ "erro": "<mensagem pronta para a tela>" }`**, que a tela mostra por `lerResposta()`. Detalhes em [`api.md`](api.md).

---

## Fluxos de dados

### Login e sessão

```mermaid
sequenceDiagram
  autonumber
  participant U as Navegador
  participant W as Worker
  participant G as Google
  participant DB as D1

  U->>W: GET /api/auth/entrar
  alt LOGIN_MODO = google
    W-->>U: redireciona ao Google (state + PKCE + nonce em cookie)
    U->>G: autoriza
    G-->>U: volta em /api/auth/retorno?code=…
    U->>W: GET /api/auth/retorno
    W->>G: troca o code pelo token e confere o nonce
  else LOGIN_MODO = simulado (local e testes)
    W-->>U: tela /entrar/simulado
    U->>W: POST /api/auth/simulado { email }
  end
  W->>DB: e-mail cadastrado e ativo? (o ADMIN_INICIAL_EMAIL vira admin no 1º login)
  alt cadastrado
    W->>DB: cria a sessão (sessoes)
    W-->>U: cookie de sessão (HttpOnly, SameSite=Lax, Secure em HTTPS) + destino
  else sem cadastro
    W-->>U: /acesso-negado ("fale com o administrador")
  end
```

- Cookie sempre com `nomeCookie()` e `opcoesCookie()` (`src/worker/auth/cookies.ts`).
- Duração da sessão e "manter conectado" vêm da configuração `sessao` (Painel Admin).
- Meu perfil lista as sessões abertas e encerra as de outros aparelhos (`/api/perfil/sessoes`).

### Lançamento de notas

```mermaid
sequenceDiagram
  autonumber
  participant T as Tela de lançamento
  participant W as Worker
  participant DB as D1
  participant MD as Meu DANFE

  T->>W: POST /api/leitura/chave { chave }
  W->>DB: XML já guardado? (xmls_notas)
  alt não guardado
    W->>MD: busca o XML (registra em consultas_meu_danfe)
    MD-->>W: XML
    W->>DB: guarda o XML
  end
  Note over W: shared/nfe: lê o XML, classifica falta/avaria/rejeição, confere o fornecedor
  W-->>T: { situacao: "lida", nota, fornecedor, jaLancada }
  T->>W: POST /api/lancamentos { notas: [{ chave, pallets }] }
  W->>DB: db.batch: notas + fornecedores novos + auditoria (código LAN-000001)
  W-->>T: 201 { codigo, notas }
  T->>W: e-mail de NFD por fornecedor (ver E-mails)
```

- Sem a chave do Meu DANFE, no computador local e no ambiente de testes valem só as notas de exemplo de `test/fixtures/nfe/`.
- **Lançamento manual** (`POST /api/lancamentos/manual`): nota sem XML. O cron das 3h tenta buscar o XML depois, e a tela mostra as diferenças ("Completar com o XML").

### E-mails

O modelo de cada e-mail é **regra pura** em `src/shared/emails/`: o mesmo código monta a prévia na tela e o envio. Os **anexos são montados no navegador**, e o Worker só os repassa ao Gmail.

```mermaid
sequenceDiagram
  autonumber
  participant T as Tela
  participant W as Worker
  participant R2 as R2
  participant DB as D1
  participant GM as Gmail API
  participant C as Cron

  T->>W: POST /api/emails/nfd (fornecedor, notas, agendar?)
  W->>DB: cria o e-mail (emails, emails_notas): começo da mensagem
  W-->>T: { id }
  Note over T: features/emails/enviar-emails.ts monta os anexos (DANFE, XML, fotos)
  T->>W: PUT /api/emails/:id/anexos (MIME completo)
  W->>R2: guarda a mensagem
  alt envio agora
    W->>GM: envia (gmail.ts; modo simulado sem conta)
  else agendado
    C->>W: fila de e-mails a cada 5 min
    W->>GM: envia na hora marcada
  end
  W->>DB: situação: enviado / falhou (aviso a quem enviou)
```

- Transferências mantêm **um só fio** de e-mail: as respostas usam o mesmo `threadId`.
- Agendado ainda não enviado pode ser cancelado (`DELETE /api/emails/:id`) por quem agendou ou por quem tem `painelAdmin`.
- No computador local e no ambiente de testes, os e-mails só vão para os endereços cadastrados no cartão do Gmail.
- Limite diário do Gmail (padrão 500) conferido antes de cada envio.

### Transferência e entrega

```mermaid
stateDiagram-v2
  [*] --> Pendente: avaria / rejeição lançada
  [*] --> Arquivada: NFD de falta<br/>depois do e-mail
  Arquivada --> Pendente: "Localizada no CD"
  Pendente --> EmTransferencia: transferência criada
  EmTransferencia --> Pendente: transferência cancelada
  EmTransferencia --> Devolvido: entrega registrada<br/>ou confirmada pela filial
  Pendente --> Venda: baixa para venda
  Devolvido --> Pendente: reabertura (com motivo)
  Venda --> Pendente: reabertura (com motivo)
```

Ciclo completo e exceções em [`requisitos.md`](requisitos.md) §8.

1. `GET /api/transferencias/preparar` traz os fornecedores com pendentes, os fretes e as filiais.
2. `POST /api/transferencias` cria a transferência: notas de **um só fornecedor**, frete, data, motorista, frota e filial.
3. E-mail da transferência e respostas na mesma conversa.
4. Conferência por caixa (`/api/conferencias`): leitura do QR da etiqueta sorter Havan.
5. Entrega: **Registrar entrega** com comprovantes, ou a filial confirma pelo link público `/f/:token` (`/api/filial/*`, sem login, com prazo e limite de confirmações).

### Arquivos (fotos, comprovantes, PDFs)

```mermaid
flowchart LR
  CAM[Câmera / arquivo] --> PF[prepararFoto<br/>comprime e carimba no navegador]
  PF --> UP[POST /api/arquivos]
  UP --> R2[(R2)]
  UP --> DB[(arquivos<br/>sem nota)]
  DB -->|lançamento| NOTA[ligado à nota]
  DB -->|não lançado| LIMPA[cron 3h apaga]
```

- Limites (tamanho, tipos) em `src/shared/arquivos.ts`.
- PDFs de relatório: **Browser Rendering** (principal, 10 min/dia no plano grátis), com o **PDFShift** de reserva. Guardados no R2 com prazo de retenção.
- O espaço usado aparece em Painel Admin › Integrações, com aviso a partir de 80% do limite.

### Tarefas agendadas (cron)

Cron `*/5 * * * *` (`wrangler.jsonc`) → `executarTarefasAgendadas()` (`src/worker/services/tarefas-agendadas.ts`). Cada tarefa é independente: a falha de uma vai para o registro de erros e não impede as outras.

| Quando | Tarefas |
|---|---|
| A cada 5 min | Fila de e-mails · fila de webhooks · relatórios agendados · alertas do sininho |
| Uma vez por dia, às 3h de Brasília | Retenção (fotos, XMLs, comprovantes, PDFs, registros de acesso, webhooks) · arquivos e XMLs não lançados · lixeira · lembrete à filial · papel timbrado e imagens da identidade sem uso · busca do XML das notas manuais |

### Erros inesperados

```mermaid
flowchart LR
  A[onError da API] --> R[registrarErro]
  B[Tela 'Algo deu errado'<br/>POST /api/erros] --> R
  C[cron / waitUntil] --> R
  R --> COD[código ERR-… mostrado ao usuário]
  R --> LOG[log do Worker]
  R -->|com ERROS_GITHUB_*| GH[issue no GitHub]
```

---

## Banco de dados

- **D1** (SQLite na Cloudflare) com **Drizzle ORM**. Schema único em `src/worker/db/schema.ts`.
- Migrações **só** pelo `npm run db:generate -- --name <assunto>`. O CI confere se o schema e as migrações estão em dia e se elas aplicam num D1 local.
- Convenções: id inteiro autoincremental, datas em milissegundos (`timestamp_ms`), listas e objetos em JSON numa coluna de texto, e-mails em minúsculas, tabelas no plural em snake_case.
- **Sem transação interativa:** gravações em várias tabelas usam `db.batch()`.
- Configurações do Painel Admin ficam na tabela `configuracoes`, com chave, padrão e validação em `src/shared/configuracoes.ts`. Valores de regra **nunca** ficam fixos no código.
- Chaves de integração ficam **criptografadas** na tabela `integracoes`, com o segredo `CHAVE_CRIPTOGRAFIA`.
- Backup: exportação diária do D1 de produção pelo GitHub Actions (`backup.yml`), criptografada e guardada por 30 dias, além dos 7 dias do Time Travel do D1.

Principais tabelas:

| Grupo | Tabelas |
|---|---|
| Acesso | `usuarios`, `cargos`, `sessoes`, `auditoria` |
| Notas | `notas`, `fornecedores`, `lancamentos`, `xmls_notas`, `consultas_meu_danfe`, `arquivos`, `comentarios` |
| Saída | `transferencias`, `conferencias`, `conferencias_leituras`, `comprovantes`, `links_filial`, `confirmacoes_filial`, `vendas` |
| Comunicação | `emails`, `emails_notas`, `notificacoes`, `webhooks`, `webhooks_entregas` |
| Gestão | `relatorios`, `visoes`, `selecoes_exportacao`, `links_tv`, `configuracoes`, `integracoes` |

---

## Integrações e modo simulado

Toda integração externa fica atrás de um **adaptador com modo simulado** (requisitos §4). Assim, os testes e o computador local nunca chamam serviço pago nem mandam e-mail de verdade.

| Integração | Adaptador | Real quando | Simulado quando |
|---|---|---|---|
| Meu DANFE | `services/meu-danfe.ts` | Há chave (Painel Admin ou `MEUDANFE_API_KEY`) | Sem chave, no local e no ambiente de testes (notas de `test/fixtures/nfe/`) |
| Gmail | `services/gmail.ts` | Conta autorizada em Painel Admin › Integrações | Sem conta (no local e no ambiente de testes) |
| Login | `routes/auth.ts` | `LOGIN_MODO=google` | `LOGIN_MODO=simulado` (só local e ambiente de testes) |
| PDF | `services/gerador-pdf.ts` | Binding `BROWSER` / chave do PDFShift | Sem gerador disponível |
| Registro de erros | `services/github.ts` | Segredos `ERROS_GITHUB_*` | Sem segredos: só o log |

---

## Ambientes e publicação

```mermaid
flowchart LR
  DEV[Computador local<br/>npm run dev<br/>D1 e R2 simulados] -->|push na branch| PR[Pull request]
  PR -->|CI: check, build,<br/>migrações, Playwright| MAIN[Main]
  MAIN -->|automático| TES[Ambiente de testes<br/>rms-transben-testes]
  MAIN -->|manual: Actions › Publicar › producao| PROD[Produção<br/>rms-transben]
```

| | Local | Testes | Produção |
|---|---|---|---|
| Worker | `npm run dev` | `rms-transben-testes` | `rms-transben` |
| Banco / arquivos | Simulados pelo Wrangler (`.wrangler/`) | D1 e R2 próprios | D1 e R2 próprios |
| Login | Simulado | Simulado com `LOGIN_SIMULADO_CHAVE` | Google |
| E-mails | Simulados ou só para os endereços de teste | Só para os endereços de teste | Destinatários reais |
| Publicação | — | A cada push na `Main`, depois do CI | Manual, só da `Main` |

As migrações rodam **antes** do deploy. Por isso, uma migração precisa entrar na `Main` compatível com o código anterior. Passo a passo em [`deploy.md`](deploy.md).

---

## Segurança

| Medida | Onde |
|---|---|
| Toda rota exige login, exceto as de `PUBLICOS` (`/api/saude`, `/api/auth/`, `/api/filial/`, `/api/tv/`, `/api/sistema/publico`) | `src/worker/middleware/sessao.ts` |
| Permissões por rota com `exigirPermissao()`; ninguém concede permissão que não tem (`podeConceder`) | `middleware/sessao.ts`, `src/shared/permissoes.ts` |
| CSRF: requisições que alteram dados precisam vir do próprio site | `csrf()` em `src/worker/app.ts` |
| Cabeçalhos: HSTS, `X-Frame-Options: DENY`, CSP restrita na API e nas telas (nada de script inline nem de outro endereço) | `src/worker/app.ts`, `public/_headers` |
| Respostas da API sem cache (`no-store`), salvo fotos | `src/worker/app.ts` |
| Chaves de integração criptografadas no banco | `src/worker/cripto.ts`, tabela `integracoes` |
| Auditoria de toda alteração (antes e depois) e dos downloads | `middleware/rastro.ts`, tabela `auditoria` |
| Links públicos (filial, TV) com token, prazo e revogação | `routes/filial.ts`, `routes/tv.ts` |
