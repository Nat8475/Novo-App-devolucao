# Como contribuir

Guia rápido para quem desenvolve no RMS Transben: pessoas, o Claude Code na nuvem e o Claude Code local.

> As **regras completas** ficam no [`CLAUDE.md`](CLAUDE.md), que vale para todos. Este guia resume o dia a dia e aponta para ele. Se os dois divergirem, vale o `CLAUDE.md`.

## Sumário

- [Fluxo de uma tarefa](#fluxo-de-uma-tarefa)
- [Branches](#branches)
- [Commits](#commits)
- [Pull request](#pull-request)
- [Testes e qualidade](#testes-e-qualidade)
- [Documentação sempre em dia](#documentação-sempre-em-dia)
- [Banco de dados e migrações](#banco-de-dados-e-migrações)
- [Convenções de código](#convenções-de-código)
- [Problemas comuns](#problemas-comuns)

---

## Fluxo de uma tarefa

```mermaid
flowchart LR
  A[git fetch<br/>Main andou?] --> B[ler docs/andamento.md]
  B --> C[branch nova<br/>a partir da Main]
  C --> D[código + testes]
  D --> E[docs em dia<br/>api · imagens · andamento · novidades]
  E --> F[npm run check]
  F --> G[commit + push]
  G --> H[pull request<br/>para a Main]
```

**Ao começar:**

```sh
git fetch origin
git log --oneline HEAD..origin/Main      # a Main andou?
git switch -c local/<assunto> origin/Main
```

Leia o [`docs/andamento.md`](docs/andamento.md) e **não pegue** tarefa marcada como em andamento por outra sessão.

**Ao terminar (ou ao parar no meio):**

1. `npm run check` passando.
2. Documentação em dia (veja [abaixo](#documentação-sempre-em-dia)).
3. Commit e push. **Nada fica só na máquina**: a outra sessão só vê o que está no GitHub.

---

## Branches

| Branch               | Uso                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------- |
| `Main` (M maiúsculo) | Integrada. Só recebe trabalho terminado, com `npm run check` passando, **via pull request** |
| `local/<assunto>`    | Tarefa feita no PC (ex.: `local/login-google`)                                              |
| `claude/<…>`         | Tarefa feita pelo Claude Code na nuvem (nome dado pela sessão)                              |

- **Uma tarefa = uma branch**, criada da `Main` atualizada. Duas sessões **nunca** trabalham na mesma branch ao mesmo tempo.
- Evite duas tarefas em paralelo nos mesmos arquivos. Na dúvida, registre no `andamento.md` quais áreas a tarefa ocupa.
- **Nunca reescreva histórico já enviado**: nada de `rebase`, `push --force` ou `commit --amend` em commit enviado. Para trazer a `Main`, use `git merge origin/Main`.
- Conflito no `package-lock.json`: aceite a versão da `Main` e rode `npm install` de novo. Nunca edite o lockfile à mão.

---

## Commits

- Em **português**, no **imperativo**, dizendo o que muda.
- Commits pequenos, **um assunto por commit**.
- Dependência nova: diga no commit **por que** ela entrou.

| ✅ Bom                                                               | ❌ Evite   |
| -------------------------------------------------------------------- | ---------- |
| `Adiciona validação da chave de acesso`                              | `ajustes`  |
| `Corrige o prazo da nota parada no fim de semana`                    | `fix: bug` |
| `Junta a produtividade às metas e deixa o consumo só em Integrações` | `WIP`      |

```text
Adiciona cancelar envio agendado de e-mail e relatório

Só quem agendou ou quem tem painelAdmin. Apaga as partes e respostas que
esperavam pelo e-mail e as mensagens guardadas no R2.
```

---

## Pull request

1. Branch atualizada com a `Main` (`git merge origin/Main`).
2. `npm run check` passando.
3. Título igual ao do commit principal; a descrição diz **o que muda**, **o que ficou de fora** e **como foi testado**.
4. O CI roda tipos, lint, formatação, testes, build, conferência das migrações e os testes das telas. Só entra na `Main` com tudo verde.
5. Depois do merge, o ambiente de testes é publicado sozinho. Produção é manual ([`docs/deploy.md`](docs/deploy.md)).

---

## Testes e qualidade

| Comando                                   | O que faz                                                                                                  |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `npm run check`                           | **Tudo**: tipos (`tsc -b`), lint (ESLint), formatação (Prettier) e testes (Vitest). **Antes de cada push** |
| `npm run typecheck`                       | Só os tipos                                                                                                |
| `npm run lint`                            | Só o ESLint                                                                                                |
| `npm run format` / `npm run format:check` | Formata / confere a formatação                                                                             |
| `npm test`                                | Testes do Vitest (regras e API)                                                                            |
| `npm run test:watch`                      | Vitest em modo contínuo                                                                                    |
| `npm run test:e2e`                        | Testes das telas (Playwright)                                                                              |

### Onde fica cada teste

| Tipo       | Onde                               | Como                                                                                     |
| ---------- | ---------------------------------- | ---------------------------------------------------------------------------------------- |
| Regra pura | `src/shared/<arquivo>.test.ts`     | Vitest, ao lado do arquivo                                                               |
| API        | `src/worker/routes/<area>.test.ts` | `criarAmbienteTeste()` (D1 de verdade em memória, com as migrações) + `amb.requisitar()` |
| Telas      | `test/e2e/<assunto>.spec.ts`       | Playwright, com login simulado (`entrar()` em `test/e2e/apoio.ts`)                       |

```ts
// Exemplo de teste de API
import { afterEach, beforeEach, expect, it } from 'vitest';
import { criarAmbienteTeste } from '../testes/ambiente';

let amb: Awaited<ReturnType<typeof criarAmbienteTeste>>;
beforeEach(async () => {
  amb = await criarAmbienteTeste();
  await amb.requisitar('/api/auth/simulado', {
    method: 'POST',
    json: { email: 'admin@exemplo.com.br' },
  });
});
afterEach(() => amb.encerrar());

it('recusa chave com menos de 44 números', async () => {
  const r = await amb.requisitar('/api/leitura/chave', { method: 'POST', json: { chave: '123' } });
  expect(r.status).toBe(400);
});
```

### Testes das telas

```sh
npx playwright install chromium          # uma vez
npm run test:e2e                         # todos
npx playwright test test/e2e/notas.spec.ts   # um arquivo
```

- Para usar um Chromium já instalado: `PLAYWRIGHT_CHROMIUM=<caminho do executável> npm run test:e2e`.
- Os testes usam o banco local, que guarda dados entre as execuções. Use valores únicos (`sufixoUnico()`, `gerarChave()`).
- Para rodar duas cópias do repositório ao mesmo tempo: `PORTA_E2E=4174`.

> [!NOTE]
> Com mais de 100 arquivos em paralelo, alguns testes do Vitest podem estourar o tempo (20 s) no `npm run check` completo, cada vez num arquivo diferente. Rode o arquivo sozinho (`npx vitest run <arquivo>`). Se passar, foi a carga da máquina e não um defeito.

---

## Documentação sempre em dia

**Regra de desenvolvimento:** toda mudança que altera algo documentado atualiza a documentação **no mesmo PR**.

| Se a mudança…                                                                                                                      | Atualize                                                                                                                       |
| ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Acrescenta, tira ou muda uma rota da API (ou a permissão dela)                                                                     | `npm run docs:api` (o `npm run check` falha se esquecer). Se for endpoint principal, o exemplo em [`docs/api.md`](docs/api.md) |
| Muda o visual de uma tela fotografada (notas, lançamento, transferências, dashboard, Painel Admin › Integrações, notas no celular) | `npm run docs:imagens` e commit das fotos em `docs/imagens/`                                                                   |
| Muda arquitetura, fluxo de dados, integração, ambiente ou segurança                                                                | [`docs/arquitetura.md`](docs/arquitetura.md)                                                                                   |
| Muda instalação, variável de ambiente, comando ou pasta                                                                            | [`README.md`](README.md) (e o `.dev.vars.example`)                                                                             |
| Muda branches, commits, testes ou este fluxo                                                                                       | Este arquivo e o [`CLAUDE.md`](CLAUDE.md)                                                                                      |
| Muda publicação, segredos ou backup                                                                                                | [`docs/deploy.md`](docs/deploy.md)                                                                                             |
| Termina ou para uma tarefa                                                                                                         | [`docs/andamento.md`](docs/andamento.md)                                                                                       |
| Vai para a `Main` e muda algo que o usuário vê                                                                                     | Topo de `src/shared/ajuda/novidades.ts` (só acrescentar no topo)                                                               |

**Não altere** `docs/requisitos.md` (só com mudança de regra aprovada pelo usuário), `docs/design.md` nem `docs/prototipos/` (design aprovado).

```sh
npm run docs:api       # lista de rotas (docs/api-rotas.md)
npm run docs:imagens   # fotos das telas (docs/imagens/); usa o banco local e as notas de exemplo
```

---

## Banco de dados e migrações

- Schema **só** em `src/worker/db/schema.ts`.
- Migração **só** gerada: `npm run db:generate -- --name <assunto-em-kebab-case>`. Nunca edite uma migração já enviada.
- Dados iniciais: `npx drizzle-kit generate --custom --name <assunto>`, preenchida antes do primeiro push.
- **Apenas uma tarefa por vez cria migração.** Registre no `andamento.md`.
- A migração entra na `Main` **compatível com o código anterior**, porque roda antes do deploy.
- Ao trazer a `Main`, apareceu outra migração com o mesmo número da sua? Apague a sua, traga a `Main` e rode `npm run db:generate` de novo.
- Chegou migração nova? `npm run preparar` aplica no banco local.

Detalhes: [`CLAUDE.md`](CLAUDE.md) §6.

---

## Convenções de código

| O quê               | Padrão                                                                            | Exemplo                                    |
| ------------------- | --------------------------------------------------------------------------------- | ------------------------------------------ |
| Idioma              | Português do Brasil (interface, mensagens, commits, comentários, docs)            | —                                          |
| Nomes do domínio    | Português, sem acento                                                             | `fornecedor`, `notaRetorno`, `chaveAcesso` |
| Arquivos e pastas   | kebab-case                                                                        | `lista-notas.tsx`                          |
| Componentes React   | PascalCase                                                                        | `ListaNotas`                               |
| Funções e variáveis | camelCase                                                                         | `validarChaveAcesso`                       |
| Tabelas e colunas   | snake_case, tabelas no plural                                                     | `notas_retorno.criado_em`                  |
| Rotas da API        | `/api/<area>` kebab-case, plural                                                  | `/api/fornecedores/:id`                    |
| Rotas das telas     | kebab-case, como o menu                                                           | `/painel-admin`                            |
| Formatação          | Prettier: aspas simples, ponto e vírgula, 100 colunas, 2 espaços, fim de linha LF | —                                          |

Outros pontos importantes:

- **Cores:** sempre um token do design system (`--bg`, `--ink`, `--primary`…), nunca cor solta.
- **Textos da interface:** glossário e tom de `docs/design.md` §16. O verbo diz o que acontece; a mensagem de erro diz o que houve e o que fazer.
- **Regra de negócio fixa no código: não.** Vai para as configurações do Painel Admin (`src/shared/configuracoes.ts`).
- **Integração externa:** sempre atrás de um adaptador com modo simulado.
- **Faltou regra nos documentos?** Pergunte ao usuário antes de inventar.

---

## Problemas comuns

| Sintoma                                                                | Solução                                                                   |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `Cannot read properties of null (reading 'edgesOut')` no `npm install` | Use o npm 11: `npm i -g npm@11`                                           |
| Arquivo inteiro aparece como alterado no Windows                       | Fim de linha: não mude o `.gitattributes`; rode `git add --renormalize .` |
| Erro de tabela ou coluna inexistente no `npm run dev`                  | `npm run preparar` (migração nova)                                        |
| `401` em toda chamada pelo `curl`                                      | Faltou o cookie (`-c`/`-b`) ou o login simulado                           |
| `403 Pedido recusado por não vir das telas`                            | Faltou o cabeçalho `Origin` no `POST`/`PUT`/`DELETE`                      |
| `Executable doesn't exist … headless_shell` no Playwright              | `npx playwright install chromium` ou `PLAYWRIGHT_CHROMIUM=<caminho>`      |
| `npm run check` falha em `documentacao-api.test.ts`                    | As rotas mudaram: `npm run docs:api` e commit                             |
