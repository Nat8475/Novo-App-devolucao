# Product

<!-- impeccable:product-schema 1 -->

> Resumo do produto para o trabalho de design. Fonte completa e aprovada: [`docs/requisitos.md`](docs/requisitos.md) e [`docs/design.md`](docs/design.md).

## Platform

web

## Stack

React + Vite + TypeScript, Tailwind + shadcn/ui, Hono num Cloudflare Worker, D1 + Drizzle, R2 (decidido pelo usuário; ver requisitos §18).

## Users

Equipe da **Matriz operacional da Transben em Barra Velha/SC** (transportadora), poucas pessoas, usando o sistema o dia todo: lançam NFDs lendo o código de barras do DANFE impresso, conferem caixas no depósito com celular ou coletor, programam transferências para as filiais e acompanham prazos. Gestores acompanham indicadores; uma TV no CD mostra o Modo TV. Filiais e fornecedores **não** acessam (a filial só abre um link para confirmar entrega, no celular).

## Product Purpose

Controlar a logística reversa das devoluções da **Havan** aos fornecedores: NFDs de falta e avaria e notas rejeitadas chegam à Transben, ficam armazenadas, são avisadas por e-mail e voltam ao fornecedor via filial. Sucesso: nenhuma nota esquecida, prazos por fornecedor cumpridos, rastro completo (e-mails, conferência, comprovantes) e menos digitação.

## Positioning

Ferramenta interna feita para o fluxo exato Havan → Transben → filial → fornecedor: lê o DANFE e o XML da NFD, classifica falta/avaria/rejeição sozinha, confere caixas pela etiqueta sorter padrão Havan e mantém toda a conversa de cada transferência num só fio de e-mail.

## Operating Context

- Escritório da Matriz (desktop, leitor de código USB) e chão do depósito (celular/coletor, Wi-Fi instável).
- Documentos do dia a dia: DANFE impresso, etiqueta sorter Havan (QR único por caixa), Ficha 002, comunicado de retorno (papel timbrado da Transben), protocolo de notas entregues, canhotos.
- Impressão: impressora comum (A4) e **Zebra ZT230** térmica para etiquetas (rolo; também há a opção de etiquetas em folha A4).
- Veículos identificados pela **frota** (cavalo e até 3 reboques, ex.: `2856/1365`), não pela placa.
- 200 a 400 NFDs por mês; e-mails com 1 a 20+ notas.
- Integrações: Meu DANFE (XML), Gmail (e-mails), login Google.

## Capabilities and Constraints

- Tudo configurável no Painel Admin; personalização por usuário (tema claro/escuro/alto contraste, densidade, fonte, cor de destaque, menu lateral/topo expandido/recolhido/oculto).
- Status com nomes e cores editáveis no Admin; tipos de nota Falta, Avaria, Rejeição.
- Custo zero sempre que possível (planos grátis).
- Entrega em fases: 1) base e lançamento; 2) saída da mercadoria; 3) gestão.
- Login só com Google e só para e-mails cadastrados pelo Admin; quem não tem cadastro é orientado a falar com o administrador.
- Celular para conferência, página da filial e consulta; lançamento, Admin e relatórios no computador.

## Brand Commitments

- Empresa: **Transben**. Logo atual vermelho (`#DB1920`) e azul (`#3B509E`) com o selo "TB" (timbrado em uso).
- Identidade aprovada: **A · Frota** — menu azul-marinho (`#17215A`), faixa vermelha no topo, títulos em Barlow Condensed, textos em Barlow, ícones Lucide, número da NFD como placa de frota.
- E-mails e PDFs no visual "Resumo em destaque"; o comunicado de retorno segue o modelo da Transben (papel timbrado).
- A paleta **BD-2** do sistema atual **não** deve ser usada.
- Ainda a definir (configurável no Admin): nome do sistema, logo em alta qualidade, ícone do aplicativo.
- Português do Brasil em toda a interface.

## Evidence on Hand

- Notas de exemplo anonimizadas: `test/fixtures/nfe/`.
- **Design aprovado (rodadas 1 a 8):** protótipos HTML e imagens de todas as telas, e-mails e PDFs em `docs/prototipos/` (índice no `README.md` da pasta).
- Não há depoimentos, métricas nem fotos de produto para usar; dados de protótipo são fictícios.

## Product Principles

1. Operação primeiro: velocidade e clareza acima de efeito.
2. Ler, bipar, seguir: fluxos de leitura sem depender do mouse.
3. Status sempre legível, com texto e cor.
4. Tudo configurável sem quebrar o layout.
5. Rastro completo de cada nota e transferência.

## Accessibility & Inclusion

Contraste AA em todos os temas, tema de alto contraste, navegação por teclado com foco visível, animações reduzidas, três tamanhos de fonte (requisitos §16, design §4.7 e §15). Todas as telas foram revisadas nos três modos (`docs/prototipos/rodada-7/revisao-acessibilidade.md`).
