# RMS Transben — contexto para o Claude

Este projeto é feito em **dois lugares**: o Claude Code na nuvem (claude.ai/code) e o Claude Code local no PC.
Os dois leem este arquivo. **As regras daqui valem para os dois e não se decide diferente sem atualizar este arquivo.**

## 1. Antes de começar e ao terminar

**Ao começar qualquer sessão:**

1. `git fetch origin` e veja se a `Main` andou (`git log --oneline HEAD..origin/Main`). Se andou, traga para a sua branch (`git merge origin/Main`).
2. Leia [`docs/andamento.md`](docs/andamento.md): o que está pronto, o que está em andamento e em qual branch.
3. Não pegue uma tarefa que esteja marcada como **em andamento** por outra sessão.

**Ao terminar (ou ao parar no meio):**

1. `npm run check` passando (tipos, lint, formatação e testes).
2. Atualize `docs/andamento.md`: o que fez, o que falta, decisões novas.
   - **Documentação em dia, no mesmo PR** (regra do usuário, 22/10): mudou rota da API → `npm run docs:api` (o `npm run check` falha se esquecer) e, se for endpoint principal, `docs/api.md`; mudou o visual de uma tela fotografada → `npm run docs:imagens`; mudou arquitetura, instalação, variável, comando, pasta ou fluxo de contribuição → `docs/arquitetura.md`, `README.md` ou `CONTRIBUTING.md`. Tabela completa em `CONTRIBUTING.md` › "Documentação sempre em dia".
   - Se o trabalho vai para a `Main` e muda algo que o usuário vê, acrescente a novidade no topo de `src/shared/ajuda/novidades.ts` ("O que há de novo" da ajuda): data, título e texto curtos, na linguagem de quem usa o sistema (tom de `docs/design.md` §16). Só acrescente no topo: nunca tire nem reordene itens antigos (o "Novo" de cada pessoa é contado por item).
3. Commit e push. **Nada fica só na máquina**: a outra sessão só vê o que está no GitHub.

## 2. Branches e conflitos

- **`Main`** (com M maiúsculo) é a branch integrada. Só recebe trabalho terminado e com `npm run check` passando, via pull request.
- **Uma tarefa = uma branch**, criada a partir da `Main` atualizada.
  - Nuvem: usa a branch que a sessão indicar (`claude/...`).
  - PC: `local/<assunto>` (ex.: `local/login-google`).
- Uma tarefa por vez em cada branch. Duas sessões **nunca** trabalham na mesma branch ao mesmo tempo.
- Evite que duas tarefas em paralelo mexam nos mesmos arquivos. Na dúvida, registre em `docs/andamento.md` quais áreas a tarefa ocupa.
- Nunca reescreva histórico já enviado (`rebase`, `--force`, `commit --amend` em commit enviado). Para atualizar, use `merge`.
- **Conflito no `package-lock.json`:** aceite a versão da `Main` e rode `npm install` de novo. Nunca edite o lockfile à mão.
- **Conflito em migração do banco:** veja a [§6](#6-banco-de-dados).

## 3. Fonte da verdade

| Assunto | Onde |
|---|---|
| Regras de negócio | [`docs/requisitos.md`](docs/requisitos.md) |
| Telas, e-mails, PDFs e design system | [`docs/design.md`](docs/design.md) e [`docs/prototipos/`](docs/prototipos/README.md) (design **aprovado**, rodadas 1 a 8) |
| Resumo do produto | [`PRODUCT.md`](PRODUCT.md) |
| Notas de exemplo para testes | [`test/fixtures/nfe/`](test/fixtures/nfe/README.md) |
| Andamento da implementação | [`docs/andamento.md`](docs/andamento.md) |
| Arquitetura, API e contribuição | [`docs/arquitetura.md`](docs/arquitetura.md), [`docs/api.md`](docs/api.md), [`docs/api-rotas.md`](docs/api-rotas.md) (gerado), [`CONTRIBUTING.md`](CONTRIBUTING.md) |

- **Não altere** `docs/prototipos/` nem o `docs/design.md`: são o design aprovado. Siga os protótipos ao implementar as telas.
- Só altere `docs/requisitos.md` quando o usuário aprovar uma mudança de regra, e diga o que mudou.
- Se o código precisar de algo que os documentos não definem, **pergunte ao usuário** antes de inventar regra de negócio.
- Nenhum código do sistema atual (`Nat8475/De`) é reaproveitado.

## 4. Stack (decidida — não trocar sem o usuário aprovar)

| Camada | Escolha | Versão |
|---|---|---|
| Telas | React + Vite + TypeScript | React 19, Vite 8, TypeScript **5.9** (o typescript-eslint ainda não aceita o 7) |
| Rotas das telas | react-router | **7** (não o 8) |
| Dados nas telas | TanStack Query + cliente RPC do Hono (`hc`) | 5 |
| Visual | Tailwind + shadcn/ui (Radix) + ícones Lucide | Tailwind 4 |
| Formulários e validação | react-hook-form + zod (o mesmo schema na tela e no servidor) | zod 4 |
| API | Hono num Cloudflare Worker | Hono 4 |
| Banco | Cloudflare D1 + Drizzle ORM | — |
| Arquivos | Cloudflare R2 | — |
| Testes | Vitest (lógica e API via `app.request()`) + Playwright (telas) | Vitest **4.1**, Playwright 1.56 |
| Hospedagem | **Um único Worker** servindo telas e API (`@cloudflare/vite-plugin`) | — |

- **Gerenciador de pacotes: npm 11** (`npm i -g npm@11`). O npm 10 falha nesta combinação com `Cannot read properties of null (reading 'edgesOut')`. Não use pnpm nem yarn.
- **Não usar** `@cloudflare/vitest-pool-workers`: traz wrangler e miniflare próprios e quebra a instalação.
- Fontes Barlow e Barlow Condensed pelo `@fontsource` (sem Google Fonts).
- Nova dependência só quando necessária; diga no commit por que entrou.
- Tipos do Worker (`Env`, D1, R2) ficam em `src/worker/worker-configuration.d.ts`, gerado por `npm run cf-typegen`. Rode de novo sempre que mudar o `wrangler.jsonc` e faça commit do resultado.
- Componentes do shadcn/ui: ao adicionar um (`npx shadcn add …`), troque as classes de cor dele (`bg-background`, `text-foreground`…) pelos tokens do projeto. A paleta padrão do Tailwind foi removida, então essas classes não existem.

## 5. Organização do código

```
src/
  client/            telas (React)
    app/             rotas, provedores, shell (menu, barra superior)
    components/ui/   componentes base no estilo shadcn/ui
    features/<area>/ telas e componentes de cada área (notas, lancamento, fornecedores…)
    lib/             utilitários das telas (cliente da API, formatação)
    styles/          CSS global e tokens do design system
  worker/            API (Hono)
    routes/          uma pasta ou arquivo por área, montados em /api
    db/              schema do Drizzle e acesso ao banco
    services/        integrações (Meu DANFE, Gmail, R2, PDF) atrás de adaptadores com modo de simulação
  shared/            código usado pelos dois lados (schemas zod, tipos, regras puras como validar chave de acesso)
migrations/          migrações SQL do D1 geradas pelo drizzle-kit
test/
  fixtures/          dados de exemplo (XMLs anonimizados)
  e2e/               testes do Playwright
```

- Regra pura (sem banco, sem rede) vai em `src/shared` com teste no Vitest ao lado (`arquivo.test.ts`).
- Integração externa sempre atrás de um adaptador com **modo de simulação** (requisitos §4), para testes e para o ambiente de testes.
- **Toda rota da API exige login**, exceto as listadas em `PUBLICOS` (`src/worker/middleware/sessao.ts`). Para exigir permissão, use `exigirPermissao('<permissao>')` na rota (com várias, basta ter uma). Consulta costuma aceitar `consultar` ou a permissão de cadastro; alterar exige a de cadastro.
- Segurança: ninguém concede permissão que não tem (`podeConceder`, `src/shared/permissoes.ts`); cabeçalhos das telas em `public/_headers` (CSP: nada de script inline nem de outro endereço) e os da API em `src/worker/app.ts`; cookies sempre com `nomeCookie()`/`opcoesCookie()` (`src/worker/auth/cookies.ts`).
- Configurações do Painel Admin: chave, padrão e validação em `src/shared/configuracoes.ts`; leitura com `lerConfiguracao(db, '<chave>')`; as telas leem e gravam por `GET/PUT /api/configuracoes/:chave` (valida, audita). Conferências que dependem do banco ficam em `conferencias` (`src/worker/routes/configuracoes.ts`). Nunca deixe um valor de regra fixo no código.
- Preferências de cada usuário (requisitos §16): padrão e validação em `src/shared/preferencias.ts`; chegam às telas em `usuario.preferencias` e são salvas com `useSalvarPreferencias()`.
- O usuário logado (foto e opções Configurações/Sair) fica sempre junto do menu: no fim do menu lateral ou, no topo, só a foto (`src/client/app/shell/menu-usuario.tsx`).
- Erros inesperados (requisitos §19.6): o `onError` da API e a tela "Algo deu errado" (`errorElement` em `src/client/app/rotas.tsx`) chamam `registrarErro()` (`src/worker/erros.ts`), que dá o código `ERR-…` para o suporte e, publicado com os segredos `ERROS_GITHUB_*`, abre issue no GitHub. Trabalho em segundo plano (cron, `waitUntil`) que falhar também chama `registrarErro()`.
- Corpo das requisições validado com `validarJson(schema)` (`src/worker/validacao.ts`) usando o schema zod de `src/shared`. Erros da API respondem `{ erro: '<mensagem pronta para a tela>' }`; nas telas, use `lerResposta()` (`src/client/lib/api.ts`).
- Formulários das telas: react-hook-form + `zodResolver(<schema de src/shared>)`. Componentes de formulário em `src/client/components/ui/` (`Campo`, `Entrada`, `Selecao`, `CampoEmails`, `Interruptor`, `PainelLateral`, `Confirmacao`, `Aviso`, `Etiqueta`, `Abas`, `SelecaoMultipla`, `CampoDias`); `Placa`, `Avatar`, `Situacao`/`SituacaoNota` e `TipoDaNota` em `src/client/components/`.
- Telas que exigem permissão: envolva com `<RequerPermissao permissao="...">` (mostra "Sem permissão" da rodada 7).
- Arquivos (fotos, comunicados): limites em `src/shared/arquivos.ts`; envio por `POST /api/arquivos` (fica sem nota até o lançamento); fotos comprimidas e carimbadas no navegador com `prepararFoto()` (`src/client/lib/imagem.ts`).
- Atalhos globais (requisitos §16.3) em `src/client/app/shell/atalhos-globais.ts`. Busca rápida (`Ctrl+K`): janela em `src/client/features/busca/`, API `/api/busca` (cada grupo de resultados só para quem pode consultá-lo).
- Celular, coletor e tablet: `useTelaEstreita()` (abaixo de 768 px: menu ☰, lançamento do coletor, notas em cartões) e `useToque()` (`src/client/lib/usar-tela.ts`). Leitura pela câmera com `LeitorCamera` (`src/client/features/camera/`; leitor do navegador ou ZXing). Aplicativo instalável: `public/manifest.webmanifest`, `public/sw.js` (não guarda `/api`) e `src/client/app/aplicativo/`.
- Lista de notas: filtros e regras (nota parada, prazo do fornecedor) em `src/shared/lista-notas.ts`; os filtros ficam na URL da tela `/notas`.
- Destaques globais (cores nas listas): regras em `src/shared/destaques.ts` (configuração `destaques`); a lista recebe as regras ligadas em `GET /api/notas` e pinta com `destaqueDaLinha()` (`src/client/features/notas/destaque.ts`), sempre com os tokens do tema.
- E-mails (requisitos §10): o modelo de cada e-mail é regra pura em `src/shared/emails/` (o mesmo na prévia da tela e no envio); o Worker monta o começo da mensagem e o **navegador monta os anexos** (`src/client/features/emails/enviar-emails.ts`), que o Worker só repassa ao Gmail (`src/worker/services/gmail.ts`, com modo simulado). Histórico em `emails`/`emails_notas`; agendados saem pelo cron (`src/worker/index.ts`).
- Testes da API com banco usam `criarAmbienteTeste()` (`src/worker/testes/ambiente.ts`): D1 de verdade em memória, com as migrações aplicadas.

## 6. Banco de dados

- Schema só em `src/worker/db/schema.ts`; migrações **só** geradas por `npm run db:generate -- --name <assunto>` (nome em kebab-case, ex.: `--name filiais`). Nunca edite uma migração já enviada.
- Dados iniciais (ex.: cargo Administrador) vão numa migração própria criada com `npx drizzle-kit generate --custom --name <assunto>`, preenchida com o SQL antes do primeiro push.
- Convenções das tabelas: id inteiro autoincremental, datas em milissegundos (`timestamp_ms`), listas e objetos em JSON numa coluna de texto, e-mails sempre em minúsculas.
- O CI confere se o schema e as migrações estão em dia e se as migrações aplicam num D1 local.
- Apenas **uma** tarefa por vez cria migração. Registre em `docs/andamento.md` quando a sua tarefa mexer no schema.
- Se, ao trazer a `Main`, aparecer outra migração com o mesmo número da sua: apague a sua, traga a `Main` e rode `npm run db:generate` de novo.
- D1 não tem transação interativa: gravações em várias tabelas usam `db.batch()`. Para confirmar, no mesmo lote, que ninguém mudou o registro desde a conferência, ponha `garantir(db, <condição SQL>)` como primeiro item do `db.batch()` e trate o erro com `lotePerdeuCorrida(erro)` (`src/worker/db/cliente.ts`): se a condição falhar, nada é gravado.
- **Limites do D1:** no máximo **100 parâmetros** por consulta e **50 bytes** num padrão de `LIKE`. Lista de ids ou chaves que vem da tela ou do banco: `naLista(coluna, valores)`, nunca `inArray` (que gasta um parâmetro por item e estoura com mais de 99). Busca digitada: `contemTexto(coluna, termo)`, nunca `like(coluna, '%termo%')`. Um `insert` com várias linhas gasta um parâmetro por coluna de cada linha: vá em blocos.

## 7. Convenções

**Idioma**

- Interface, mensagens, commits, comentários e documentação em **português do Brasil**.
- Nomes do domínio em português, sem acento: `fornecedor`, `filial`, `notaRetorno`, `transferencia`, `chaveAcesso`. Termos técnicos das bibliotecas ficam como são (`useQuery`, `router`, `schema`).
- Textos da interface seguem o glossário e o tom de `docs/design.md` §16 (verbos que dizem o que acontece, erro diz o que houve e o que fazer).

**Nomes**

| O quê | Padrão | Exemplo |
|---|---|---|
| Arquivos e pastas | kebab-case | `chave-acesso.ts`, `lista-notas.tsx` |
| Componentes React | PascalCase | `ListaNotas` |
| Funções e variáveis | camelCase | `validarChaveAcesso` |
| Tabelas e colunas do banco | snake_case, tabelas no plural | `notas_retorno.criado_em` |
| Rotas da API | `/api/<area>` em kebab-case, plural | `/api/fornecedores/:id` |
| Rotas das telas | kebab-case, como o menu | `/notas`, `/painel-admin` |

**Formatação**

- Prettier e EditorConfig do repositório decidem a formatação (aspas simples, ponto e vírgula, 100 colunas, 2 espaços).
- Fim de linha **LF** em tudo (`.gitattributes`). No Windows, não mude isso: evita que um arquivo inteiro apareça como alterado.

**Commits**

- Mensagem em português, no imperativo, dizendo o que muda (ex.: "Adiciona validação da chave de acesso").
- Commits pequenos, um assunto por commit.

**Visual**

- Tokens do design system copiados de `docs/prototipos/rodada-2/1-fundamentos.html` com os **mesmos nomes** (`--bg`, `--surface`, `--ink`, `--primary`, `--pend`…) e os três temas (`data-tema="claro" | "escuro" | "alto-contraste"`), além de `data-densidade` e `data-fonte`.
- Nada de cor solta no componente: sempre um token.
- A paleta BD-2 do sistema atual não é usada.

## 8. Segredos e ambientes

- Nunca faça commit de chave, token ou senha. Localmente ficam em `.dev.vars` (ignorado pelo Git; modelo em `.dev.vars.example`). Publicados, com `wrangler secret put`.
- **Meu DANFE:** a chave da API é cadastrada em Painel Admin › Integrações e fica criptografada no banco (`integracoes`) com o segredo `CHAVE_CRIPTOGRAFIA` (o `npm run preparar` gera um no `.dev.vars`; publicado com `wrangler secret put`). Sem chave, valem só as notas de exemplo de `test/fixtures/nfe/`, e só no ambiente de testes e no computador local. Leitura de notas: regras puras em `src/shared/nfe/`, XML guardado em `xmls_notas` e cada chamada registrada em `consultas_meu_danfe`.
- **Login:** `LOGIN_MODO` no `wrangler.jsonc` (produção: `google`; testes: `simulado`). No computador local e no CI vale o `LOGIN_MODO=simulado` do `.dev.vars` (está no `.dev.vars.example`; quem já tem `.dev.vars` acrescenta a linha). `simulado` (padrão enquanto o Google não está configurado) só funciona no ambiente de testes e no computador local, e no ambiente de testes publicado exige a chave do segredo `LOGIN_SIMULADO_CHAVE` (sem ela, fica indisponível); `google` precisa de `GOOGLE_CLIENT_ID` e do segredo `GOOGLE_CLIENT_SECRET`. O primeiro administrador vem do segredo `ADMIN_INICIAL_EMAIL`.
- **Gmail:** a conta que envia é autorizada em Painel Admin › Integrações (OAuth do mesmo app do login, escopo `gmail.send`; token criptografado em `integracoes`). Sem conta, os e-mails são simulados nos testes e no computador local. No ambiente de testes e no local, os e-mails vão só para os endereços cadastrados no cartão do Gmail (configuração `gmail`).
- Ambientes: **produção** e **testes** (requisitos §19.2), separados no `wrangler.jsonc` (`--env testes`), cada um com seu banco e seu bucket. E-mails do ambiente de testes não saem para destinatários reais.
- **Publicação** (`docs/deploy.md`): pelo GitHub Actions (`.github/workflows/publicar.yml`, segredos `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`). Testes sai sozinho a cada push na `Main`, depois do CI; produção só manual (Actions › Publicar › `producao`) e só da `Main`. Migração entra na `Main` já compatível com o código anterior, porque roda antes do deploy.

## 9. Comandos

| Comando | O que faz |
|---|---|
| `npm install` | Instala as dependências (npm 11) |
| `npm run preparar` | Cria o `.dev.vars` (se faltar) e aplica as migrações no banco local. Rode após clonar e sempre que chegar migração nova |
| `npm run dev` | Telas + API locais (D1 e R2 simulados). Entre com o e-mail do `ADMIN_INICIAL_EMAIL` |
| `npm run check` | Tipos, lint, formatação e testes. **Rodar antes de cada push** |
| `npm test` | Testes do Vitest |
| `npm run test:e2e` | Testes do Playwright (para usar um Chromium já instalado: `PLAYWRIGHT_CHROMIUM=<caminho>`) |
| `npm run docs:api` | Gera de novo `docs/api-rotas.md` a partir das rotas |
| `npm run docs:imagens` | Tira de novo as fotos das telas (`docs/imagens/`, Playwright) |
| `npm run cf-typegen` | Gera os tipos do Worker a partir do `wrangler.jsonc` |
| `npm run db:generate -- --name <assunto>` | Gera migração a partir do schema |
| `npm run db:migrate:local` | Aplica as migrações no banco local |
