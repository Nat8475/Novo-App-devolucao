# RMS Transben

Controle das devoluções da Havan aos fornecedores (logística reversa da Transben).

- Regras de negócio: [`docs/requisitos.md`](docs/requisitos.md)
- Design aprovado: [`docs/design.md`](docs/design.md) e [`docs/prototipos/`](docs/prototipos/README.md)
- Andamento: [`docs/andamento.md`](docs/andamento.md)
- Regras para quem desenvolve (pessoas e Claude): [`CLAUDE.md`](CLAUDE.md)

## Rodar localmente

Requer **Node 22+** e **npm 11** (`npm i -g npm@11`).

```sh
npm install
npm run preparar     # cria o .dev.vars e o banco local (repita quando chegar migração nova)
npm run dev          # telas e API em http://localhost:5173 (D1 e R2 simulados)
npm run check        # tipos, lint, formatação e testes — antes de cada push
npm run test:e2e     # testes das telas (Playwright)
```

Enquanto o Google não está configurado, o login é **simulado**: em "Entrar com Google" você digita o e-mail. Entre com o e-mail de `ADMIN_INICIAL_EMAIL` do `.dev.vars` (padrão `admin@exemplo.com.br`), que vira o administrador no primeiro login.

Para ver a marca do ambiente de testes localmente: `CLOUDFLARE_ENV=testes npm run dev`.
