<p align="center">
  <img src="public/marca/logo.png" alt="Transben Transportes" width="320">
</p>

<h1 align="center">RMS Transben</h1>

<p align="center">
  <strong>Controle das devoluções da Havan aos fornecedores</strong><br>
  Logística reversa da Transben: da leitura do DANFE à entrega na filial, com rastro completo.
</p>

<p align="center">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-17215A?logo=react&logoColor=white">
  <img alt="TypeScript 5.9" src="https://img.shields.io/badge/TypeScript-5.9-17215A?logo=typescript&logoColor=white">
  <img alt="Hono 4" src="https://img.shields.io/badge/Hono-4-17215A?logo=hono&logoColor=white">
  <img alt="Cloudflare Workers" src="https://img.shields.io/badge/Cloudflare-Workers%20%C2%B7%20D1%20%C2%B7%20R2-DB1920?logo=cloudflare&logoColor=white">
  <img alt="Node 22+" src="https://img.shields.io/badge/Node-22%2B-3B509E?logo=nodedotjs&logoColor=white">
  <img alt="npm 11" src="https://img.shields.io/badge/npm-11-3B509E?logo=npm&logoColor=white">
</p>

<p align="center">
  <img src="docs/imagens/notas.png" alt="Lista de notas" width="900">
</p>

---

## Sumário

- [Visão geral](#visão-geral)
- [Telas](#telas)
- [Tecnologias](#tecnologias)
- [Pré-requisitos](#pré-requisitos)
- [Instalação e execução local](#instalação-e-execução-local)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Guia rápido de uso](#guia-rápido-de-uso)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Comandos](#comandos)
- [Documentação](#documentação)

---

## Visão geral

A Havan devolve mercadoria aos fornecedores por meio da Transben. As NFDs de **falta** e **avaria** e as notas **rejeitadas** chegam à Matriz em Barra Velha/SC. A mercadoria fica armazenada, o fornecedor é avisado por e-mail e ela volta a ele por uma filial. O RMS controla esse caminho de ponta a ponta.

| O que resolve              | Como                                                                                                    |
| -------------------------- | ------------------------------------------------------------------------------------------------------- |
| **Nenhuma nota esquecida** | Lista de pendentes com dias parados, prazo por fornecedor, alertas e destaques em cores                 |
| **Menos digitação**        | Lê o código de barras do DANFE, busca o XML no Meu DANFE e classifica falta, avaria ou rejeição sozinho |
| **Prazos cumpridos**       | Prazo de cada fornecedor, avisos de nota parada e transferência vencida                                 |
| **Rastro completo**        | E-mails num só fio por transferência, conferência por caixa, comprovantes, fotos e auditoria            |
| **Do jeito da empresa**    | Status, listas, e-mails, documentos, metas e menu configuráveis no Painel Admin                         |

**Quem usa:** a equipe da Matriz, no computador (com leitor de código USB) e no celular ou coletor no depósito. Gestores acompanham o dashboard, e uma TV no CD mostra o Modo TV. A filial só abre um link, no celular, para confirmar a entrega.

> **Fontes da verdade:** regras de negócio em [`docs/requisitos.md`](docs/requisitos.md), telas aprovadas em [`docs/design.md`](docs/design.md) e [`docs/prototipos/`](docs/prototipos/README.md), resumo do produto em [`PRODUCT.md`](PRODUCT.md).

---

## Telas

<table>
  <tr>
    <td width="50%"><img src="docs/imagens/lancamento.png" alt="Novo lançamento"><br><sub><b>Lançamento:</b> leitura do código de barras do DANFE, envio do XML ou lançamento manual.</sub></td>
    <td width="50%"><img src="docs/imagens/dashboard.png" alt="Dashboard"><br><sub><b>Dashboard:</b> pendentes, notas paradas, prazos e a agenda de saídas.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/imagens/transferencias.png" alt="Transferências"><br><sub><b>Transferências:</b> saídas para as filiais, agenda e entregas.</sub></td>
    <td><img src="docs/imagens/painel-admin.png" alt="Painel Admin"><br><sub><b>Painel Admin:</b> integrações, regras, e-mails, usuários e cargos.</sub></td>
  </tr>
</table>

<p align="center">
  <img src="docs/imagens/celular-notas.png" alt="Notas no celular" width="260"><br>
  <sub><b>Celular e coletor:</b> notas em cartões, conferência e barra de abas.</sub>
</p>

> As fotos são geradas por `npm run docs:imagens` (Playwright, com as notas de exemplo). Mudou uma destas telas? Gere de novo.

---

## Tecnologias

Stack decidida: não troque sem aprovação (ver [`CLAUDE.md`](CLAUDE.md) §4).

| Camada              | Escolha                                                              | Versão                             |
| ------------------- | -------------------------------------------------------------------- | ---------------------------------- |
| Telas               | React + Vite + TypeScript                                            | React 19 · Vite 8 · TypeScript 5.9 |
| Rotas das telas     | react-router                                                         | 7                                  |
| Dados nas telas     | TanStack Query + cliente RPC do Hono (`hc`)                          | 5                                  |
| Visual              | Tailwind + componentes no estilo shadcn/ui (Radix) + ícones Lucide   | Tailwind 4                         |
| Formulários         | react-hook-form + zod (o **mesmo schema** na tela e na API)          | zod 4                              |
| API                 | Hono num Cloudflare Worker                                           | Hono 4                             |
| Banco               | Cloudflare D1 (SQLite) + Drizzle ORM                                 | —                                  |
| Arquivos            | Cloudflare R2 (fotos, comprovantes, PDFs)                            | —                                  |
| PDFs                | Browser Rendering da Cloudflare, com o PDFShift de reserva           | —                                  |
| Leitura pela câmera | Leitor do navegador ou ZXing                                         | —                                  |
| Testes              | Vitest (regras e API) + Playwright (telas)                           | Vitest 4.1 · Playwright 1.56       |
| Hospedagem          | **Um único Worker** servindo telas e API (`@cloudflare/vite-plugin`) | —                                  |

**Integrações externas**, todas com modo simulado para testes e para o computador local:

| Serviço           | Para quê                                                                         |
| ----------------- | -------------------------------------------------------------------------------- |
| **Meu DANFE**     | Busca o XML da nota pela chave de acesso (R$ 0,03 por consulta na SEFAZ)         |
| **Gmail API**     | Envia os e-mails (NFD, transferência, entrega, relatórios) pela conta autorizada |
| **Google OAuth**  | Login, só para e-mails cadastrados pelo administrador                            |
| **GitHub Issues** | Registro de erros inesperados, com o código `ERR-…`                              |

---

## Pré-requisitos

| Ferramenta  | Versão           | Observação                                                                                                                          |
| ----------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Node.js** | 22 ou mais nova  | Veja `.nvmrc`                                                                                                                       |
| **npm**     | **11**           | `npm i -g npm@11`. O npm 10 falha nesta combinação com `Cannot read properties of null (reading 'edgesOut')`. Não use pnpm nem yarn |
| **Git**     | qualquer recente | No Windows, mantenha o fim de linha **LF** (o `.gitattributes` cuida disso)                                                         |
| Chromium    | opcional         | Só para os testes das telas (`npx playwright install chromium`)                                                                     |

Não é preciso conta na Cloudflare para rodar localmente: D1 e R2 são simulados pelo Wrangler.

---

## Instalação e execução local

```sh
# 1. Clonar
git clone https://github.com/Nat8475/Novo-App-devolucao.git
cd Novo-App-devolucao

# 2. Instalar as dependências (npm 11)
npm install

# 3. Preparar: cria o .dev.vars (se faltar), gera a CHAVE_CRIPTOGRAFIA e aplica as migrações no banco local
npm run preparar

# 4. Subir telas + API
npm run dev
```

Abra **http://localhost:5173**.

### Primeiro acesso

No computador local o login é **simulado**: em **Entrar com Google**, digite o e-mail. Use o `ADMIN_INICIAL_EMAIL` do `.dev.vars` (padrão `admin@exemplo.com.br`). No primeiro login, ele vira o administrador.

> [!TIP]
> Chegou migração nova da `Main`? Rode `npm run preparar` de novo.
> Quer ver a marca do ambiente de testes localmente? `CLOUDFLARE_ENV=testes npm run dev`.

---

## Variáveis de ambiente

Localmente, as variáveis ficam no **`.dev.vars`** (lido pelo Wrangler e fora do Git). O modelo é o [`.dev.vars.example`](.dev.vars.example), e o `npm run preparar` cria o arquivo a partir dele.

> [!IMPORTANT]
> O projeto **não usa `.env`**. O Wrangler lê o `.dev.vars`; um `.env` seria ignorado.

```ini
# .dev.vars (exemplo para o computador local)
ADMIN_INICIAL_EMAIL=admin@exemplo.com.br
LOGIN_MODO=simulado
CHAVE_CRIPTOGRAFIA=<gerada pelo npm run preparar>
# GOOGLE_CLIENT_SECRET=
# MEUDANFE_API_KEY=
# ERROS_GITHUB_TOKEN=
# ERROS_GITHUB_REPOSITORIO=dono/repositorio
```

| Variável                                          | Obrigatória local? | Para quê                                                                                                                       | Publicado (testes/produção)                                         |
| ------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| `ADMIN_INICIAL_EMAIL`                             | Sim                | Quem vira administrador no primeiro login                                                                                      | `wrangler secret put`                                               |
| `LOGIN_MODO`                                      | Sim (`simulado`)   | `simulado` (escolhe o e-mail, sem Google) ou `google`                                                                          | `vars` do `wrangler.jsonc` (produção: `google`; testes: `simulado`) |
| `CHAVE_CRIPTOGRAFIA`                              | Sim (gerada)       | Criptografa as chaves de integração guardadas no banco. **Não troque depois de cadastrar chaves**                              | `wrangler secret put`                                               |
| `GOOGLE_CLIENT_SECRET`                            | Não                | Login com Google (o `GOOGLE_CLIENT_ID` fica no `wrangler.jsonc`)                                                               | `wrangler secret put`                                               |
| `MEUDANFE_API_KEY`                                | Não                | Chave do Meu DANFE (a cadastrada no Painel Admin tem prioridade). Sem chave, valem as notas de exemplo de `test/fixtures/nfe/` | Painel Admin › Integrações                                          |
| `LOGIN_SIMULADO_CHAVE`                            | Não                | Chave pedida no login simulado do **ambiente de testes publicado**                                                             | `wrangler secret put --env testes`                                  |
| `ERROS_GITHUB_TOKEN` / `ERROS_GITHUB_REPOSITORIO` | Não                | Erros inesperados viram issues no GitHub                                                                                       | `wrangler secret put`                                               |

Bindings do Worker (`wrangler.jsonc`): `DB` (D1), `ARQUIVOS` (R2) e `BROWSER` (Browser Rendering). Os tipos ficam em `src/worker/worker-configuration.d.ts`; rode `npm run cf-typegen` sempre que mudar o `wrangler.jsonc`.

Publicação, segredos e backup: [`docs/deploy.md`](docs/deploy.md).

---

## Guia rápido de uso

Com o `npm run dev` rodando e o administrador logado:

### 1. Lançar notas

1. Abra **Lançamento** no menu.
2. Leia o código de barras do DANFE ou digite a chave de 44 dígitos. Sem chave do Meu DANFE, use as notas de exemplo:

   ```text
   42260979379491002399550010030000011100000014   (NFD de falta)
   42260979379491002399550010030000021100000020   (NFD de avaria)
   ```

3. Confira as notas lidas, informe os pallets e clique em **Lançar** (o botão diz quantas notas e quantos e-mails). O sistema cria os fornecedores novos e envia o e-mail de NFD (simulado localmente).

### 2. Acompanhar

- **Notas:** pendentes, paradas além do prazo, em transferência e arquivadas. Os filtros ficam na URL, então dá para salvar como **visão**.
- **Dashboard:** situação agora e análise do período.

### 3. Devolver ao fornecedor

1. Em **Transferências › Nova transferência**, escolha as notas pendentes de um fornecedor.
2. Informe frete, data, motorista e frota (ex.: `2856/1365`) e a filial.
3. Envie o e-mail da transferência. As respostas seguem no mesmo fio.
4. Na entrega, use **Registrar entrega** com os comprovantes, ou mande à filial o link de confirmação.

### 4. Pela API

Toda a API fica em `/api` e exige login (cookie de sessão). Exemplo com o login simulado:

```sh
# Entrar (guarda o cookie em cookies.txt)
curl -c cookies.txt -H "Origin: http://localhost:5173" -H "Content-Type: application/json" \
  -d '{"email":"admin@exemplo.com.br"}' http://localhost:5173/api/auth/simulado

# Listar as notas pendentes
curl -b cookies.txt "http://localhost:5173/api/notas?aba=pendentes"
```

Convenções, exemplos e a lista completa das rotas: [`docs/api.md`](docs/api.md).

---

## Estrutura de pastas

```text
.
├── src/
│   ├── client/                 # Telas (React)
│   │   ├── app/                # Rotas, provedores, shell (menu, barra superior), atalhos, PWA
│   │   ├── components/         # Componentes do sistema (Placa, Avatar, Situacao…)
│   │   │   └── ui/             # Componentes base no estilo shadcn/ui (Campo, Entrada, PainelLateral…)
│   │   ├── features/<area>/    # Telas e componentes de cada área (notas, lancamento, transferencias…)
│   │   ├── lib/                # Cliente da API, formatação, câmera, imagem, tamanho da tela
│   │   └── styles/             # CSS global e tokens do design system (3 temas)
│   ├── worker/                 # API (Hono no Cloudflare Worker)
│   │   ├── index.ts            # Entrada: fetch (API) + scheduled (cron a cada 5 min)
│   │   ├── app.ts              # Monta a API em /api: segurança, sessão e as rotas de cada área
│   │   ├── routes/             # Uma rota por área, com o teste ao lado (*.test.ts)
│   │   ├── services/           # Regras com banco e integrações (Meu DANFE, Gmail, PDF, R2) com modo simulado
│   │   ├── db/                 # Schema do Drizzle e acesso ao banco
│   │   ├── middleware/         # Sessão, permissões, rastro
│   │   ├── auth/               # Login Google/simulado, cookies
│   │   └── testes/             # Ambiente de teste (D1 real em memória)
│   └── shared/                 # Usado pelos dois lados: schemas zod, tipos e regras puras
│       ├── nfe/                # Leitura do XML e da chave de acesso
│       ├── emails/             # Modelos dos e-mails (iguais na prévia e no envio)
│       └── ajuda/              # Conteúdo da ajuda e "O que há de novo"
├── migrations/                 # Migrações SQL do D1 (geradas pelo drizzle-kit)
├── public/                     # Arquivos estáticos: marca, ícones, manifest e service worker, _headers (CSP)
├── scripts/                    # preparar-local.mjs
├── test/
│   ├── e2e/                    # Testes das telas (Playwright)
│   ├── docs/                   # Fotos das telas para a documentação
│   └── fixtures/nfe/           # XMLs anonimizados de exemplo
├── docs/                       # Documentação (ver abaixo)
└── .github/workflows/          # CI, publicação e backup
```

Regra prática: **regra pura** (sem banco, sem rede) vai em `src/shared` com teste ao lado. **Integração externa** fica sempre atrás de um adaptador com modo simulado em `src/worker/services`.

---

## Comandos

| Comando                                   | O que faz                                                           |
| ----------------------------------------- | ------------------------------------------------------------------- |
| `npm install`                             | Instala as dependências (npm 11)                                    |
| `npm run preparar`                        | Cria o `.dev.vars` (se faltar) e aplica as migrações no banco local |
| `npm run dev`                             | Telas + API locais em http://localhost:5173                         |
| `npm run check`                           | Tipos, lint, formatação e testes. **Antes de cada push**            |
| `npm test`                                | Testes do Vitest                                                    |
| `npm run test:e2e`                        | Testes das telas (Playwright)                                       |
| `npm run docs:api`                        | Gera de novo a lista de rotas da API (`docs/api-rotas.md`)          |
| `npm run docs:imagens`                    | Tira de novo as fotos das telas (`docs/imagens/`)                   |
| `npm run format`                          | Formata o código com o Prettier                                     |
| `npm run cf-typegen`                      | Gera os tipos do Worker a partir do `wrangler.jsonc`                |
| `npm run db:generate -- --name <assunto>` | Gera migração a partir do schema                                    |
| `npm run db:migrate:local`                | Aplica as migrações no banco local                                  |

---

## Documentação

| Documento                                                                            | Conteúdo                                               |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| [`docs/arquitetura.md`](docs/arquitetura.md)                                         | Arquitetura, fluxos de dados, ambientes e segurança    |
| [`docs/api.md`](docs/api.md)                                                         | Convenções da API e exemplos dos endpoints principais  |
| [`docs/api-rotas.md`](docs/api-rotas.md)                                             | Lista completa das rotas e permissões (gerada)         |
| [`CONTRIBUTING.md`](CONTRIBUTING.md)                                                 | Testes, lint, branches, commits, PR e migrações        |
| [`docs/deploy.md`](docs/deploy.md)                                                   | Publicação, segredos, rollback e backup                |
| [`docs/andamento.md`](docs/andamento.md)                                             | O que está pronto, em andamento e pendente             |
| [`docs/requisitos.md`](docs/requisitos.md)                                           | Regras de negócio (fonte da verdade)                   |
| [`docs/design.md`](docs/design.md) · [`docs/prototipos/`](docs/prototipos/README.md) | Design aprovado                                        |
| [`docs/fase-3-contratos.md`](docs/fase-3-contratos.md)                               | Contrato do banco da Fase 3                            |
| [`CLAUDE.md`](CLAUDE.md)                                                             | Regras completas de desenvolvimento (pessoas e Claude) |

<p align="center">
  <img src="public/marca/selo-tb.png" alt="Selo TB" width="48"><br>
  <sub>Transben Transportes · uso interno</sub>
</p>
