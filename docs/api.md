# API

> Convenções da API e exemplos dos endpoints principais.
> **Lista completa** das 205 rotas, com as permissões de cada uma: [`api-rotas.md`](api-rotas.md), gerada do código pelo `npm run docs:api`.
> Arquitetura e fluxos: [`arquitetura.md`](arquitetura.md).

Os exemplos de resposta abaixo foram capturados da API real, rodando com as notas de exemplo de `test/fixtures/nfe/`. Listas longas foram encurtadas com `…`.

## Sumário

- [Convenções](#convenções)
  - [Endereço e formato](#endereço-e-formato)
  - [Autenticação](#autenticação)
  - [Permissões](#permissões)
  - [Validação e erros](#validação-e-erros)
  - [Cliente tipado nas telas](#cliente-tipado-nas-telas)
- [Endpoints principais](#endpoints-principais)
  - [Saúde](#saúde)
  - [Login e sessão](#login-e-sessão)
  - [Leitura de notas](#leitura-de-notas)
  - [Lançamento](#lançamento)
  - [Notas](#notas)
  - [Transferências](#transferências)
  - [E-mails](#e-mails)
  - [Arquivos](#arquivos)
  - [Configurações do Painel Admin](#configurações-do-painel-admin)
  - [Busca rápida](#busca-rápida)
- [Como acrescentar uma rota](#como-acrescentar-uma-rota)

---

## Convenções

### Endereço e formato

| Item | Regra |
|---|---|
| Base | `/api` (o mesmo Worker serve as telas). Local: `http://localhost:5173/api` |
| Nomes | `/api/<area>` em kebab-case e no plural: `/api/fornecedores/:id` |
| Corpo | JSON (`Content-Type: application/json`), exceto envio de arquivo (`multipart/form-data`) |
| Datas | Instantes em **milissegundos** desde 1970 (`entrada: 1792721501418`); dias como texto `AAAA-MM-DD` (`agendadaPara: "2026-10-24"`) |
| Dinheiro | Inteiro em **centavos** (`valorCentavos: 291600` = R$ 2.916,00) |
| Cache | Respostas com `Cache-Control: no-store`, salvo fotos |

### Autenticação

- Login pelo Google (`GET /api/auth/entrar`) ou, no computador local e no ambiente de testes, pelo **login simulado** (`POST /api/auth/simulado`).
- A sessão fica num **cookie HttpOnly**. Mande o cookie em toda chamada.
- **Toda rota exige login**, exceto as públicas: `/api/saude`, `/api/auth/*`, `/api/filial/*` (link da filial), `/api/tv/*` (Modo TV) e `/api/sistema/publico`.
- **CSRF:** chamadas que alteram dados (`POST`, `PUT`, `PATCH`, `DELETE`) precisam do cabeçalho `Origin` do próprio site. O navegador manda sozinho; no `curl`, mande à mão.

```sh
BASE=http://localhost:5173
# Entra e guarda o cookie
curl -c cookies.txt -H "Origin: $BASE" -H "Content-Type: application/json" \
  -d '{"email":"admin@exemplo.com.br","nome":"Ana Souza"}' $BASE/api/auth/simulado
# Usa o cookie nas próximas chamadas
curl -b cookies.txt $BASE/api/auth/sessao
```

### Permissões

As rotas exigem permissões do cargo com `exigirPermissao(...)`. Quando a rota lista várias, **basta uma**. Quem não tem recebe **403**.

| Grupo | Permissões |
|---|---|
| Operação | `lancarNfd` · `lancamentoManual` · `gerenciarTransferencias` · `registrarEntrega` · `conferencia` · `baixaVenda` · `reabertura` · `lixeira` · `gerenciarRelatorios` |
| Consulta | `consultar` · `exportar` · `publicarVisoes` |
| Cadastros | `cadastrarFornecedores` · `catalogoProdutos` · `cadastrarFiliais` |
| Administração | `gerenciarUsuarios` · `painelAdmin` · `auditoria` · `backup` |

Regra geral: consulta aceita `consultar` ou a permissão de cadastro; alteração exige a permissão de cadastro. Fonte: `src/shared/permissoes.ts`.

### Validação e erros

O corpo é validado com o **mesmo schema zod** usado na tela (`validarJson(schema)`, `src/worker/validacao.ts`). Todo erro responde no mesmo formato:

```json
{ "erro": "A chave de acesso tem 44 números. Confira a leitura ou a digitação." }
```

A mensagem já vem pronta para a tela: diz o que houve e o que fazer.

| Status | Quando | Exemplo de `erro` |
|---|---|---|
| `400` | Corpo inválido ou regra de negócio | `"Uma transferência leva notas de um só fornecedor."` |
| `401` | Sem sessão | `"Sua sessão terminou. Entre de novo para continuar."` |
| `403` | Sem permissão | `"Você não tem permissão para esta ação. Fale com o administrador."` |
| `403` | Pedido de outra origem (CSRF) | `"Pedido recusado por não vir das telas do sistema. Recarregue a página."` |
| `404` | Recurso não existe | `"Transferência não encontrada."` |
| `409` | Conflito com o estado atual (ex.: já lançada) | — |
| `422` | Arquivo fora dos limites | — |
| `503` | Manutenção programada (quem não tem `painelAdmin`) | — |
| `500` | Erro inesperado: a resposta traz `codigo` (`ERR-…`) para o suporte | `"Erro inesperado (código ERR-…). Tente de novo; se continuar, avise o administrador e informe o código."` |

### Cliente tipado nas telas

As telas não montam URL à mão: usam o cliente RPC do Hono, com os tipos vindos das próprias rotas.

```ts
import { api, lerResposta } from '@/client/lib/api';

// GET /api/notas?aba=pendentes — o tipo da resposta vem da rota
const dados = await lerResposta(await api.notas.$get({ query: { aba: 'pendentes' } }));

// Erros viram ErroApi com a mensagem do servidor
try {
  await lerResposta(await api.leitura.chave.$post({ json: { chave } }));
} catch (e) {
  if (e instanceof ErroApi) mostrarAviso(e.message);
}
```

---

## Endpoints principais

### Saúde

`GET /api/saude` · **pública**. Usada pelo shell, pelo monitoramento e pelos testes.

```json
{ "ok": true, "ambiente": "producao", "banco": "ok" }
```

### Login e sessão

| Método | Caminho | Descrição |
|---|---|---|
| `GET` | `/api/auth/config` | Como o login funciona neste ambiente |
| `GET` | `/api/auth/entrar` | Início do login (leva ao Google ou à tela do simulado) |
| `GET` | `/api/auth/retorno` | Volta do Google |
| `POST` | `/api/auth/simulado` | Login simulado (só local e ambiente de testes) |
| `GET` | `/api/auth/sessao` | Quem está logado (ou 401) |
| `POST` | `/api/auth/sair` | Encerra a sessão |

**`POST /api/auth/simulado`**

| Campo | Tipo | Obrigatório | Descrição |
|---|---|---|---|
| `email` | string | sim | E-mail cadastrado (ou o `ADMIN_INICIAL_EMAIL`) |
| `nome` | string | não | Nome no primeiro login |
| `manterConectado` | boolean | não | Sessão longa, se o Admin permitir |
| `chave` | string | só no ambiente de testes | Valor do segredo `LOGIN_SIMULADO_CHAVE` (ou, só para a conta do visitante, `LOGIN_VISITANTE_CHAVE`) |

```json
// 200
{ "destino": "/" }
```

**`GET /api/auth/sessao`**: usuário, permissões, preferências e os nomes e cores dos status.

```json
{
  "usuario": {
    "id": 1,
    "nome": "Ana Souza",
    "email": "admin@exemplo.com.br",
    "fotoUrl": null,
    "cargo": { "id": 1, "nome": "Administrador" },
    "permissoes": ["lancarNfd", "lancamentoManual", "…"],
    "preferencias": { "tema": "claro", "densidade": "confortavel", "posicaoMenu": "lateral", "…": "…" },
    "temAssinatura": false
  },
  "status": {
    "notas": {
      "pendente": { "nome": "Pendente", "cor": null },
      "em-transferencia": { "nome": "Em Transferência", "cor": null },
      "devolvido": { "nome": "Devolvido", "cor": null },
      "venda": { "nome": "Venda", "cor": null },
      "arquivada": { "nome": "Arquivada", "cor": null }
    }
  }
}
```

### Leitura de notas

Permissão: `lancarNfd` ou `lancamentoManual`. Lê a nota **sem lançar**: primeiro olha o banco e, se não tiver o XML, busca no Meu DANFE.

| Método | Caminho | Corpo |
|---|---|---|
| `POST` | `/api/leitura/chave` | `{ "chave": "<44 dígitos>" }` |
| `POST` | `/api/leitura/xml` | `{ "xml": "<conteúdo do XML>" }` |

```sh
curl -b cookies.txt -H "Origin: $BASE" -H "Content-Type: application/json" \
  -d '{"chave":"42260979379491002399550010030000011100000014"}' $BASE/api/leitura/chave
```

```json
// 200
{
  "situacao": "lida",
  "origem": "meu-danfe",
  "nota": {
    "chave": "42260979379491002399550010030000011100000014",
    "numero": 3000001,
    "serie": 1,
    "emissao": "2026-09-16T17:30:19-03:00",
    "documento": "nfd",
    "tipo": "falta",
    "emitente": { "cnpj": "79379491002399", "nome": "HAVAN S.A." },
    "fornecedor": {
      "cnpj": "11222333000181",
      "razaoSocial": "FORNECEDOR TESTE FALTA LTDA",
      "cidade": "BRUSQUE",
      "uf": "SC",
      "codigoHavan": "90000001"
    },
    "nfOrigem": { "chave": "4226…0010", "numero": 1001, "serie": 2, "cnpjEmitente": "11222333000181" },
    "fornecedorConfere": true,
    "percentualDevolvido": 2.78,
    "itens": [
      { "codigo": "900001-2", "descricao": "PRODUTO TESTE A", "quantidade": 30, "unidade": "PC", "valor": 729 }
    ],
    "volumes": { "quantidade": 10, "especie": "PACKS" },
    "valorTotal": 2916
  },
  "fornecedor": null,
  "jaLancada": null
}
```

- `origem`: `banco` (XML já guardado), `meu-danfe` ou `upload`.
- `tipo`: `falta`, `avaria` ou `rejeicao`, classificado pela leitura do XML (`src/shared/nfe/`).
- `fornecedor`: o cadastro existente, ou `null` se for novo. `jaLancada`: a nota já lançada com essa chave, se houver.

```json
// 400
{ "erro": "A chave de acesso tem 44 números. Confira a leitura ou a digitação." }
```

### Lançamento

| Método | Caminho | Permissão | Descrição |
|---|---|---|---|
| `POST` | `/api/lancamentos` | `lancarNfd` | Lança as notas lidas |
| `POST` | `/api/lancamentos/manual` | `lancamentoManual` | Lança nota sem XML |
| `GET` | `/api/lancamentos/hoje` | `lancarNfd` ou `lancamentoManual` | Notas lançadas hoje |
| `GET` | `/api/lancamentos/config` | idem | Configuração da tela de lançamento |

**`POST /api/lancamentos`**: de 1 a 200 notas, sem repetir a chave. Cada nota precisa ter sido lida antes.

| Campo | Tipo | Descrição |
|---|---|---|
| `notas[].chave` | string | Chave de acesso lida |
| `notas[].pallets` | number | Pallets (opcional) |
| `notas[].observacoes` | string | Observações (opcional) |
| `notas[].tipo` | `falta` · `avaria` · `rejeicao` | Só quando o XML não permitiu classificar |
| `notas[].motivo` | string | Rejeição: obrigatório (digitado do papel) |
| `notas[].fotos` | number[] | Ids de `POST /api/arquivos` (opcional) |
| `notas[].comunicados` | number[] | Ids de `POST /api/arquivos` com `categoria=comunicado` (opcional) |

```json
// Requisição
{
  "notas": [
    { "chave": "42260979379491002399550010030000011100000014" },
    { "chave": "42260979379491002399550010030000021100000020", "pallets": 2, "observacoes": "Caixas com lacre rompido." }
  ]
}
```

```json
// 201
{
  "lancamentoId": 1,
  "codigo": "LAN-000001",
  "notas": [
    {
      "id": 1,
      "chave": "42260979379491002399550010030000011100000014",
      "numero": 3000001,
      "documento": "nfd",
      "tipo": "falta",
      "status": "pendente",
      "valorCentavos": 291600,
      "fotos": 0,
      "fornecedor": { "id": 1, "razaoSocial": "FORNECEDOR TESTE FALTA LTDA", "incompleto": true, "novo": true }
    }
  ]
}
```

### Notas

Permissão: `consultar`, `lancarNfd` ou `lancamentoManual`.

| Método | Caminho | Descrição |
|---|---|---|
| `GET` | `/api/notas` | Lista com filtros, totais e contadores das abas |
| `GET` | `/api/notas/:id` | Detalhe da nota, com itens, fornecedor e linha do tempo |
| `GET` | `/api/notas/:id/xml` | Baixa o XML |
| `GET` | `/api/notas/:id/danfe` | PDF do DANFE |

**`GET /api/notas`**: os parâmetros são os mesmos filtros da URL da tela `/notas`. Valor inválido volta ao padrão, sem erro.

| Parâmetro | Valores | Padrão |
|---|---|---|
| `aba` | `todas` · `pendentes` · `paradas` · `em-transferencia` · `arquivadas` | `pendentes` |
| `tipo` | `falta` · `avaria` · `rejeicao` | todos |
| `fornecedorId`, `filialId` | id | todos |
| `entrada` | `todas` · `7` · `30` · `90` (dias) | `todas` |
| `lancamento` | `todos` · `manual` · `automatico` | `todos` |
| `busca` | texto (NFD, fornecedor, CNPJ, chave) | — |
| `ordem` | `parada` · `entrada` · `valor` · `numero` | `parada` |
| `campo`, `valorCampo` | campo personalizado e valor | — |
| `pagina` | 1 a 10.000 | `1` |
| `porPagina` | `25` · `50` · `100` | `50` |

```json
// 200 (GET /api/notas?aba=pendentes)
{
  "notas": [
    {
      "id": 1,
      "numero": 3000001,
      "documento": "nfd",
      "tipo": "falta",
      "status": "pendente",
      "manual": false,
      "razaoSocial": "FORNECEDOR TESTE FALTA LTDA",
      "cnpj": "11222333000181",
      "nfOrigem": 1001,
      "dias": 0,
      "prazo": 30,
      "volumes": 10,
      "pallets": null,
      "valorCentavos": 291600,
      "entrada": 1792721501418,
      "parada": false,
      "agendadaHoje": false
    }
  ],
  "totais": { "notas": 2, "pallets": 2, "valorCentavos": 1419975 },
  "contadores": { "todas": 2, "pendentes": 2, "paradas": 0, "emTransferencia": 0, "arquivadas": 0 },
  "destaques": [{ "ativa": true, "status": "pendente", "diasMaisQue": 30, "cor": "vermelho" }],
  "prazoPadrao": 30,
  "porPagina": 50
}
```

**`GET /api/notas/:id`** (trecho):

```json
{
  "id": 1,
  "numero": 3000001,
  "tipo": "falta",
  "status": "pendente",
  "codigoLancamento": "LAN-000001",
  "valorCentavos": 291600,
  "dias": 0,
  "prazo": 30,
  "fornecedor": { "id": 1, "razaoSocial": "FORNECEDOR TESTE FALTA LTDA", "cnpj": "11222333000181" },
  "temXml": true,
  "eventos": [
    { "acao": "nota.lancada", "quando": 1792721501418, "por": "Ana Souza", "detalhe": "lida pelo código de barras" }
  ]
}
```

### Transferências

Permissão da área: `consultar`, `gerenciarTransferencias` ou `registrarEntrega`. Criar, reagendar e cancelar exigem também `gerenciarTransferencias`.

| Método | Caminho | Descrição |
|---|---|---|
| `GET` | `/api/transferencias` | Lista, contadores e agenda dos próximos dias |
| `GET` | `/api/transferencias/preparar` | Dados da nova transferência (`?fornecedorId=` ou `?notas=1,2`) |
| `POST` | `/api/transferencias` | Cria a transferência |
| `GET` | `/api/transferencias/:id` | Detalhe com notas, comprovantes e linha do tempo |

Reagendar, cancelar, registrar entrega e o protocolo também ficam nesta área: veja [`api-rotas.md`](api-rotas.md#apitransferencias).

**`POST /api/transferencias`**

| Campo | Tipo | Obrigatório | Descrição |
|---|---|---|---|
| `notas` | number[] | sim | 1 a 200 notas pendentes, **de um só fornecedor** |
| `tipoFrete` | string | sim | Um dos tipos de frete da lista do Admin |
| `freteCentavos` | number | quando o tipo exige | Valor do frete |
| `agendadaPara` | `AAAA-MM-DD` | sim | Não pode ser no passado |
| `motorista`, `transportadora`, `pedido` | string | não | — |
| `frota` | string[] | não | Cavalo e até 3 reboques (`["2856","1365"]`) |
| `pallets` | number | não | — |
| `filialId` | number \| null | não | `null` = a Matriz entrega direto |
| `observacoes` | string | não | — |
| `camposPersonalizados` | objeto | não | Valores dos campos personalizados ativos |

```json
// Requisição
{
  "notas": [1],
  "tipoFrete": "Tabela",
  "agendadaPara": "2026-10-24",
  "motorista": "Carlos Eduardo",
  "frota": ["2856", "1365"],
  "filialId": null
}
```

```json
// 201
{ "id": 1 }
```

```json
// 400
{ "erro": "Uma transferência leva notas de um só fornecedor." }
```

**`GET /api/transferencias/:id`** (trecho):

```json
{
  "id": 1,
  "codigo": "TR-000001",
  "status": "em-transferencia",
  "vencida": false,
  "agendadaPara": "2026-10-24",
  "tipoFrete": "Tabela",
  "motorista": "Carlos Eduardo",
  "frota": ["2856", "1365"],
  "fornecedor": { "id": 1, "razaoSocial": "FORNECEDOR TESTE FALTA LTDA", "cnpj": "11222333000181" },
  "filial": null,
  "notas": [{ "id": 1, "numero": 3000001, "tipo": "falta", "status": "em-transferencia", "valorCentavos": 291600 }],
  "totais": { "volumes": 10, "pallets": 0, "valorCentavos": 291600 },
  "comprovantes": [],
  "linhaDoTempo": [
    { "acao": "transferencia.criada", "titulo": "Transferência criada", "por": "Ana Souza", "detalhe": "1 NFD · agendada para 24/10" }
  ]
}
```

### E-mails

O envio é feito em duas etapas: o Worker cria o e-mail e o **navegador monta os anexos** (veja [`arquitetura.md`](arquitetura.md#e-mails)).

| Método | Caminho | Permissão | Descrição |
|---|---|---|---|
| `POST` | `/api/emails/nfd/previa` | `lancarNfd` ou `lancamentoManual` | Prévia do e-mail de NFD |
| `POST` | `/api/emails/nfd` | idem | Cria o e-mail de NFD de um fornecedor |
| `PUT` | `/api/emails/:id/anexos` | quem envia | Manda a mensagem com os anexos e envia (ou agenda) |
| `POST` | `/api/emails/:id/enviar` | quem envia | Tenta de novo um envio que falhou |
| `DELETE` | `/api/emails/:id` | login (quem agendou ou `painelAdmin`) | Cancela um e-mail agendado que ainda não saiu |
| `GET` | `/api/emails/nota/:id` | `consultar`, `lancarNfd` ou `lancamentoManual` | E-mails de uma nota |
| `GET` | `/api/emails` | `painelAdmin` | Histórico de e-mails (abas e contadores) |

Os modelos estão em `src/shared/emails/`. No computador local e no ambiente de testes, o envio é simulado ou só vai para os endereços de teste.

### Arquivos

**`POST /api/arquivos`** · `multipart/form-data` · permissão `lancarNfd` ou `lancamentoManual`.

| Campo | Descrição |
|---|---|
| `arquivo` | O arquivo (limites de tamanho e tipo em `src/shared/arquivos.ts`) |
| `categoria` | `foto` ou `comunicado` |

```json
// 201
{ "id": 42, "nome": "foto.jpg", "tamanho": 183204 }
```

O arquivo fica **sem nota** até o lançamento (`notas[].fotos`). Se não for lançado, o cron das 3h o apaga. `DELETE /api/arquivos/:id` tira um arquivo enviado e ainda não lançado. Fora dos limites, a resposta é `422`.

### Configurações do Painel Admin

Permissão: `painelAdmin`. Cada chave tem padrão e validação em `src/shared/configuracoes.ts`. Toda alteração é auditada com o valor de antes e o de depois.

| Método | Caminho | Descrição |
|---|---|---|
| `GET` | `/api/configuracoes/:chave` | Valor atual (ou o padrão) |
| `PUT` | `/api/configuracoes/:chave` | Valida e grava o valor completo |

```json
// GET /api/configuracoes/metas
{
  "valor": {
    "metas": [{ "indicador": "tempo-medio", "comparacao": "max", "valor": 20, "ligada": true }],
    "conquistas": { "mesmo-dia": { "ligada": true, "valor": 95 } },
    "prazoVencendoDias": 3,
    "prazoCumpridoMinimo": 80,
    "faltaPoucoPercentual": 30
  }
}
```

```json
// PUT /api/configuracoes/metas com prazoCumpridoMinimo: 900 → 400
{ "erro": "Use de 0 a 100%." }
```

### Busca rápida

`GET /api/busca?q=<texto>` · login. É a busca do `Ctrl+K`: cada grupo de resultados só aparece para quem pode consultá-lo. Não diferencia acentos nem maiúsculas.

```json
{
  "termo": "teste",
  "notas": [{ "id": 2, "numero": 3000002, "tipo": "avaria", "status": "pendente", "razaoSocial": "FORNECEDOR TESTE AVARIA LTDA", "dias": 0 }],
  "fornecedores": [{ "id": 2, "razaoSocial": "FORNECEDOR TESTE AVARIA LTDA", "cnpj": "22333444000181", "notas": 1 }]
}
```

---

## Como acrescentar uma rota

1. **Schema** em `src/shared/<area>.ts` (zod), usado também no formulário da tela.
2. **Rota** em `src/worker/routes/<area>.ts`:

   ```ts
   export const rotasExemplo = new Hono<AppEnv>()
     .use(exigirPermissao('consultar', 'cadastrarFornecedores'))
     .get('/', async (c) => c.json(await listar(criarDb(c.env.DB))))
     .post('/', exigirPermissao('cadastrarFornecedores'), validarJson(exemploSchema), async (c) => {
       const resultado = await criar(criarDb(c.env.DB), c.req.valid('json'));
       if (!resultado.ok) return c.json({ erro: resultado.erro }, 400);
       return c.json({ id: resultado.id }, 201);
     });
   ```

3. Monte em `src/worker/app.ts` com `.route('/exemplo', rotasExemplo)`, se for uma área nova.
4. **Teste** ao lado (`<area>.test.ts`) com `criarAmbienteTeste()` e `amb.requisitar(...)`.
5. Rode **`npm run docs:api`** para atualizar [`api-rotas.md`](api-rotas.md). O `npm run check` falha enquanto a lista estiver desatualizada.
6. Se for um endpoint principal, documente-o aqui com um exemplo.
