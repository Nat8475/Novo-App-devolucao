# Como publicar (deploy)

Dois ambientes, cada um com seu Worker, banco D1 e bucket R2 (requisitos §19.2):

| | Testes | Produção |
|---|---|---|
| Worker | `rms-transben-testes` | `rms-transben` |
| Banco D1 | `rms-transben-testes` | `rms-transben` |
| Bucket R2 | `rms-transben-arquivos-testes` | `rms-transben-arquivos` |
| Login | `simulado` (pede a `LOGIN_SIMULADO_CHAVE`) | `google` |
| E-mails | não saem para destinatários reais | saem de verdade |
| Comando de publicar | `npm run deploy:testes` | `npm run deploy` |
| Comando das migrações | `npm run db:migrate:testes` | `npm run db:migrate:producao` |

Regra de ouro: **sempre publique primeiro em testes, confira, e só então em produção.**

> **Pelo GitHub (recomendado):** cada PR mesclado na `Main` publica sozinho em **testes**; produção é um clique em Actions › Publicar. Configuração e uso na [seção 8](#8-publicar-pelo-github-actions). Os comandos das seções 2 e 3 continuam valendo para publicar do computador.

## 0. Uma vez só (preparação)

1. `npm install` (npm 11: `npm i -g npm@11`).
2. `npx wrangler login` — abre o navegador para entrar na conta Cloudflare. Confira com `npx wrangler whoami`.
3. Os bancos e buckets já existem (ids no `wrangler.jsonc`). Se um dia precisar criar de novo:
   ```
   npx wrangler d1 create rms-transben
   npx wrangler d1 create rms-transben-testes
   npx wrangler r2 bucket create rms-transben-arquivos
   npx wrangler r2 bucket create rms-transben-arquivos-testes
   ```
   Depois troque os `database_id` no `wrangler.jsonc`.
4. **Segredos** (só na primeira vez de cada ambiente, ou ao trocar o valor). O valor nunca vai para o Git:

   | Segredo | Testes | Produção | Para quê |
   |---|---|---|---|
   | `CHAVE_CRIPTOGRAFIA` | sim | sim | Criptografa as chaves guardadas no banco (Meu DANFE, Cloudflare). 32 bytes em base64. **Não troque depois de cadastrar chaves**, senão elas têm de ser cadastradas de novo |
   | `ADMIN_INICIAL_EMAIL` | sim | sim | E-mail que entra como Administrador no primeiro login |
   | `GOOGLE_CLIENT_SECRET` | não | sim | Login com Google |
   | `LOGIN_SIMULADO_CHAVE` | sim | não | Chave pedida no login simulado do ambiente de testes publicado (sem ela, o login simulado fica indisponível lá). Use uma chave longa e aleatória |
   | `LOGIN_VISITANTE_CHAVE` | opcional | não | Chave que entra só na conta do visitante, para apresentações ([dados de demonstração](#dados-de-demonstração)) |
   | `MEUDANFE_API_KEY` | opcional | opcional | Alternativa à chave cadastrada no Painel Admin |
   | `ERROS_GITHUB_TOKEN` | opcional | sim | Registro de erros (requisitos §19.6): token do GitHub que abre as issues dos erros. Fine-grained token só com o repositório das issues e a permissão **Issues: Read and write** |
   | `ERROS_GITHUB_REPOSITORIO` | opcional | sim | Repositório das issues, no formato `dono/repositorio` (ex.: `Nat8475/RMS-Returns-Management-System-`) |

   Para gerar o `CHAVE_CRIPTOGRAFIA`:
   ```
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

   Para gravar (o comando pergunta o valor):
   ```
   # testes
   npx wrangler secret put CHAVE_CRIPTOGRAFIA --env testes
   npx wrangler secret put ADMIN_INICIAL_EMAIL --env testes
   npx wrangler secret put LOGIN_SIMULADO_CHAVE --env testes

   # produção
   npx wrangler secret put CHAVE_CRIPTOGRAFIA
   npx wrangler secret put ADMIN_INICIAL_EMAIL
   npx wrangler secret put GOOGLE_CLIENT_SECRET
   npx wrangler secret put ERROS_GITHUB_TOKEN
   npx wrangler secret put ERROS_GITHUB_REPOSITORIO
   ```

   **Registro de erros:** com os dois segredos `ERROS_GITHUB_*`, todo erro inesperado (da API ou de uma tela) vira uma issue com a etiqueta `erro-automatico`; o mesmo erro, enquanto a issue estiver aberta, entra como comentário nela. Feche a issue quando o erro for corrigido: se ele voltar, abre outra. Sem os segredos, os erros ficam só no log do Worker (Cloudflare › Workers › Observability), procurando pelo código `ERR-…` que a tela mostra. No ambiente de testes os segredos são opcionais; com eles, o título da issue começa com `[testes]`.
   Para ver quais já existem: `npx wrangler secret list` (produção) ou `... --env testes`.

> Use **chaves diferentes** em testes e produção.

5. **Conta do Gmail que envia os e-mails** (requisitos §10.1), uma vez por ambiente, depois do login com Google configurado:
   1. No Google Cloud, no mesmo app OAuth do login: em **Tela de consentimento OAuth › Escopos**, adicione `https://www.googleapis.com/auth/gmail.send`; em **Credenciais › ID do cliente OAuth**, acrescente o URI de redirecionamento `https://<endereço do ambiente>/api/integracoes/gmail/retorno` (produção: `https://rms-transben.datandarosa.workers.dev/api/integracoes/gmail/retorno`; o do login é `.../api/auth/retorno` e continua lá). Copie exatamente, sem barra no fim; o Google pode levar alguns minutos para aceitar. Ative a **Gmail API** no projeto. O app precisa estar **Em produção** (no modo Teste a autorização vence em 7 dias).
   2. No sistema, **Painel Admin › Integrações › Conta Gmail de envio › Autorizar conta**, entrando com a conta que envia hoje (ex.: devolucao@…) e permitindo "enviar e-mail em seu nome". Depois, **Enviar teste**.
   3. No ambiente de **testes**, preencha no mesmo cartão os endereços que recebem os e-mails (os destinatários reais nunca recebem). Sem endereço, os e-mails só são registrados.
   - Sem conta autorizada: na produção os e-mails ficam "não enviado"; nos testes e no computador local, simulados.
   - Os e-mails agendados saem pela tarefa agendada do Worker (`triggers.crons`, a cada 5 minutos).

## 1. Antes de qualquer deploy

```
git fetch origin
git status                 # sem mudanças soltas
npm run check              # tipos, lint, formatação e testes — precisa passar
```

Produção só sai da branch **`Main`** atualizada (`git checkout Main && git pull`), com o PR já mesclado.
Testes pode sair da sua branch (`claude/...` ou `local/...`) para validar antes do PR.

## 2. Publicar no ambiente de TESTES

Se a tarefa criou migração do banco, **rode as migrações primeiro**:

```
npm run db:migrate:testes
```

Depois publique:

```
npm run deploy:testes
```

> **Windows (PowerShell/cmd):** `deploy:testes` usa `CLOUDFLARE_ENV=testes` na frente do comando, o que só funciona em Git Bash/Linux/Mac. No PowerShell use:
> ```powershell
> $env:CLOUDFLARE_ENV = "testes"; npm run build; npx wrangler deploy; Remove-Item Env:CLOUDFLARE_ENV
> ```
> O `Remove-Item` no fim é importante: sem ele, o próximo `npm run deploy` iria para testes por engano.

O `CLOUDFLARE_ENV=testes` precisa estar ativo **durante o `build`** — é ele que faz o `@cloudflare/vite-plugin` gerar a configuração do ambiente de testes (nome, banco, bucket e variáveis).

Ao terminar, o `wrangler` mostra o endereço (`https://rms-transben-testes.<conta>.workers.dev`). Confira:

- [ ] a tela abre e o login simulado entra com o e-mail do `ADMIN_INICIAL_EMAIL`;
- [ ] a funcionalidade nova funciona;
- [ ] Painel Admin › Cloudflare mostra o ambiente **testes**, o banco com as migrações em dia e os segredos definidos;
- [ ] nada quebrou em lançamento e lista de notas.

### Dados de demonstração

Para apresentar o sistema a pessoas de fora sem passar a sua conta: dados fictícios (fornecedores, notas, transferências, conferências, vendas) e a conta `visitante@demonstracao.example`. O visitante usa a operação toda, mas não vê Painel Admin, usuários, auditoria nem backup.

```
node scripts/dados-demonstracao.mjs > demonstracao.sql
npx wrangler d1 execute DB --remote --env testes --file demonstracao.sql
npx wrangler secret put LOGIN_VISITANTE_CHAVE --env testes
```

- **Só no ambiente de testes**, nunca na produção. Rode uma vez: os ids começam em 1001 e o banco recusa a segunda gravação.
- A `LOGIN_VISITANTE_CHAVE` só entra na conta do visitante. A `LOGIN_SIMULADO_CHAVE` entra em qualquer conta, inclusive a do administrador: **não passe a pessoas de fora**.
- Para cortar o acesso: desative o Visitante em Usuários (derruba as sessões abertas) ou troque a chave.
- O visitante vê tudo o que estiver no banco de testes, não só a demonstração.

## 3. Publicar em PRODUÇÃO

Só depois de conferir em testes e com o PR mesclado na `Main`.

```
git checkout Main
git pull
npm run check
npm run db:migrate:producao     # só se houver migração nova
npm run deploy
```

Certifique-se de que `CLOUDFLARE_ENV` **não** está definida na sessão (`echo $CLOUDFLARE_ENV` no Git Bash, `$env:CLOUDFLARE_ENV` no PowerShell deve vir vazio).

Depois de publicar:

- [ ] abrir o endereço de produção e entrar com o Google;
- [ ] Painel Admin › Cloudflare mostra o ambiente **produção**;
- [ ] fazer uma ação simples de leitura (abrir a lista de notas).

## 4. Ordem com migrações do banco

Migração roda **antes** do código novo, em cada ambiente. Por isso migração precisa ser compatível com o código antigo por alguns minutos: adicionar coluna/tabela é seguro; renomear ou apagar coluna não é (faça em duas etapas, em dois deploys).

Ver o que está pendente:

```
npx wrangler d1 migrations list DB --remote --env testes
npx wrangler d1 migrations list DB --remote
```

## 5. Voltar atrás (rollback)

Código:

```
npx wrangler deployments list              # produção (--env testes para testes)
npx wrangler rollback                      # volta para a versão anterior
```

Banco: **migração não volta sozinha.** Se uma migração deu problema, corrija com uma nova migração. D1 tem recuperação por tempo (Time Travel):

```
npx wrangler d1 time-travel info DB --env testes
npx wrangler d1 time-travel restore DB --timestamp=<instante> --env testes
```
Só restaure produção com cuidado: tudo gravado depois do instante escolhido é perdido.

## 6. Problemas comuns

| Sintoma | Causa provável | O que fazer |
|---|---|---|
| Deploy de testes foi para o Worker de produção (ou o contrário) | `CLOUDFLARE_ENV` errada na hora do `build` | Rode de novo com o ambiente certo; confira o nome do Worker na saída do `wrangler` |
| `Authentication error` / `not logged in` | Sessão do `wrangler` expirou | `npx wrangler login` |
| `no such table` / coluna não existe | Faltou rodar a migração no ambiente | `npm run db:migrate:testes` ou `db:migrate:producao` |
| Login "simulado" não funciona em produção | É assim mesmo: só vale em testes e local | Em produção use o Google |
| Painel Admin mostra segredo "não definido" | Falta `wrangler secret put` naquele ambiente | Seção 0, passo 4 |
| Chaves de integração sumiram após trocar `CHAVE_CRIPTOGRAFIA` | O segredo antigo era o que decifrava | Cadastre as chaves de novo em Painel Admin › Integrações |
| `Cannot read properties of null (reading 'edgesOut')` no `npm install` | npm 10 | `npm i -g npm@11` |
| E-mails "não enviado": "a conta do Gmail foi desconectada" | Autorização revogada ou app OAuth em modo Teste | Seção 0, passo 5: deixe o app Em produção e autorize de novo |
| Google responde `redirect_uri_mismatch` ao autorizar o Gmail | Falta o URI `/api/integracoes/gmail/retorno` no ID do cliente | Seção 0, passo 5.1 |

## 7. Resumo rápido

Pelo GitHub: mesclar o PR na `Main` publica em testes; produção em Actions › Publicar › Run workflow › `producao` ([seção 8](#8-publicar-pelo-github-actions)).

Do computador:

```
# TESTES
npm run check
npm run db:migrate:testes        # se houver migração
npm run deploy:testes            # (PowerShell: ver seção 2)

# PRODUÇÃO (a partir da Main)
npm run check
npm run db:migrate:producao      # se houver migração
npm run deploy
```

## 8. Publicar pelo GitHub Actions

Os workflows ficam em `.github/workflows/`:

| Quando | O que acontece |
|---|---|
| PR mesclado (push na `Main`) | O `CI` roda (`check`, build, migrações em D1 local, Playwright). Passando tudo, o job **publicar-testes** aplica as migrações no banco de testes e publica o Worker `rms-transben-testes` |
| Actions › **Publicar** › Run workflow › `testes` | Publica em testes a partir da branch escolhida (serve para validar uma branch antes do PR). Roda o `npm run check` antes |
| Actions › **Publicar** › Run workflow › `producao` | Publica em produção. **Só aceita a branch `Main`**. Roda o `npm run check`, as migrações da produção e o deploy |

Em cada publicação a ordem é a da [seção 4](#4-ordem-com-migrações-do-banco): migrações primeiro, depois o código. Duas publicações do mesmo ambiente nunca rodam ao mesmo tempo (a segunda espera). Os segredos do Worker (seção 0, passo 4) não são tocados: continuam sendo gravados com `wrangler secret put`.

### Configuração (uma vez só)

**1. Token na Cloudflare** — [dash.cloudflare.com/profile/api-tokens](https://dash.cloudflare.com/profile/api-tokens) › *Create Token* › modelo **Edit Cloudflare Workers** › *Use template*. Em *Permissions*, acrescente a linha **Account · D1 · Edit** (para as migrações). Em *Account Resources*, escolha só a conta do RMS. *Continue to summary* › *Create Token* e copie o valor (ele só aparece uma vez).

**2. ID da conta** — no painel da Cloudflare, *Workers & Pages* › coluna da direita, **Account ID** (ou `npx wrangler whoami`).

**3. Segredos no GitHub** — no repositório, *Settings* › *Secrets and variables* › *Actions* › *New repository secret*:

| Nome | Valor |
|---|---|
| `CLOUDFLARE_API_TOKEN` | o token do passo 1 |
| `CLOUDFLARE_ACCOUNT_ID` | o ID do passo 2 |

**4. Aprovação para produção (recomendado)** — *Settings* › *Environments*. Os ambientes `testes` e `producao` aparecem depois da primeira publicação de cada um (ou crie-os com *New environment*, com esses nomes exatos). Em `producao`, marque **Required reviewers** e escolha quem aprova: a publicação em produção fica esperando o clique de aprovação. Em *Deployment branches and tags*, restrinja `producao` à branch `Main`.

**5. Conferir** — *Actions* › **Publicar** › *Run workflow* › branch `Main`, ambiente `testes`. Ao terminar, o log do passo *Deploy* mostra o endereço; siga a lista da [seção 2](#2-publicar-no-ambiente-de-testes).

> Se a conta Cloudflare também estiver ligada ao repositório por **Workers Builds** (painel › Worker › *Settings* › *Build*), desligue lá: senão cada push publica duas vezes, e o Workers Builds não roda as migrações nem respeita o ambiente de testes.

### Problemas comuns

| Sintoma | O que fazer |
|---|---|
| "Faltam os segredos CLOUDFLARE_API_TOKEN e CLOUDFLARE_ACCOUNT_ID" | Passo 3 |
| `Authentication error [code: 10000]` | Token sem a permissão certa (falta **D1 · Edit** ou a conta em *Account Resources*) ou expirado: crie outro e troque o segredo |
| "Produção só é publicada a partir da Main" | No *Run workflow*, escolha a branch `Main` |
| Job de produção parado em *Waiting* | Está esperando a aprovação do passo 4: *Review deployments* › *Approve* |

## 9. Backup do banco

O histórico automático do D1 grátis (Time Travel, [seção 5](#5-voltar-atrás-rollback)) guarda só 7 dias. Para ter mais, o workflow **Backup do banco** (`.github/workflows/backup.yml`; requisitos §14 e §18.3) exporta o banco de **produção** todo dia às **02:41 de Brasília** (antes da limpeza das 3h):

1. `wrangler d1 export DB --remote` gera um `.sql` com o esquema e os dados;
2. o arquivo é compactado (`gzip`) e **criptografado** com a senha do segredo `BACKUP_SENHA` (`gpg`, AES-256), porque o banco tem dados pessoais (LGPD) e o artefato não pode ficar legível para quem acessa o repositório;
3. sobe como **artefato** do GitHub (`rms-transben-producao-<data>`) com um `.sha256` ao lado, guardado por **30 dias**.

Os arquivos (fotos, comprovantes) do R2 **não** entram: só o banco.

### Configuração (uma vez só)

- Os segredos `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` da [seção 8](#8-publicar-pelo-github-actions) já servem (o token precisa de **D1 · Edit**, que também permite exportar).
- Crie o segredo **`BACKUP_SENHA`** em *Settings* › *Secrets and variables* › *Actions*: uma senha longa e aleatória (ex.: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`). **Guarde a senha fora do GitHub** (gerenciador de senhas): sem ela, nenhum backup pode ser aberto. Sem o segredo, o workflow falha de propósito.
- O agendamento só roda a partir da branch padrão do repositório: o arquivo precisa estar nela.

### Rodar na hora e conferir

*Actions* › **Backup do banco** › *Run workflow* (dá para escolher `testes`). Ao terminar, o artefato aparece no fim da página da execução, em *Artifacts*. Se o agendamento falhar, o GitHub manda e-mail para quem configurou o workflow.

> A exportação deixa o banco indisponível por alguns segundos enquanto roda (por isso de madrugada). Com o banco pequeno (dezenas de MB), leva menos de um minuto.

### Restaurar

1. Baixe o artefato (*Actions* › execução do dia › *Artifacts*) e descompacte o `.zip`.
2. Confira e abra:
   ```
   sha256sum -c rms-transben-producao-<data>.sql.gz.gpg.sha256
   gpg --decrypt rms-transben-producao-<data>.sql.gz.gpg > backup.sql.gz   # pede a BACKUP_SENHA
   gunzip backup.sql.gz
   ```
3. **Teste primeiro num banco novo**, nunca direto na produção:
   ```
   npx wrangler d1 create rms-transben-restauracao
   npx wrangler d1 execute rms-transben-restauracao --remote --file=backup.sql
   ```
   Para só olhar os dados, dá para usar o banco local: `npx wrangler d1 execute DB --local --file=backup.sql` (num banco local vazio, sem rodar `npm run preparar` antes).
4. Para trocar a produção pelo backup: crie o banco novo como no passo 3, troque o `database_id` de produção no `wrangler.jsonc` pelo do banco novo, faça o PR e publique ([seção 3](#3-publicar-em-produção)). Tudo o que foi gravado depois do horário do backup é perdido; se o problema tem menos de 7 dias, prefira o Time Travel ([seção 5](#5-voltar-atrás-rollback)).
