# RMS Transben — Escopo de Design

> Tudo o que precisa ser desenhado no sistema: identidade, design system, estrutura, telas, e-mails e documentos.
>
> **Base:** [`requisitos.md`](requisitos.md). Este documento não repete as regras de negócio; ele aponta, para cada peça, **o que o design precisa resolver** e onde está a regra (§ = seção dos requisitos).
>
> **Situação:** design **concluído e aprovado** (rodadas 1 a 8). Protótipos e imagens em [`prototipos/`](prototipos/README.md). Próximo passo: implementação, quando for liberada. Os pontos que ainda dependem de informação estão na [§18](#18-pontos-em-aberto).

---

## Sumário

1. [Como vamos trabalhar](#1-como-vamos-trabalhar)
2. [Princípios de design](#2-princípios-de-design)
3. [Identidade visual](#3-identidade-visual)
4. [Design system (fundamentos)](#4-design-system-fundamentos)
5. [Componentes](#5-componentes)
6. [Estrutura do sistema (shell)](#6-estrutura-do-sistema-shell)
7. [Personalização que o design precisa suportar](#7-personalização-que-o-design-precisa-suportar)
8. [Telas — Fase 1: base e lançamento](#8-telas--fase-1-base-e-lançamento)
9. [Telas — Fase 2: saída da mercadoria](#9-telas--fase-2-saída-da-mercadoria)
10. [Telas — Fase 3: gestão](#10-telas--fase-3-gestão)
11. [E-mails](#11-e-mails)
12. [Documentos impressos e PDFs](#12-documentos-impressos-e-pdfs)
13. [Estados obrigatórios](#13-estados-obrigatórios)
14. [Dispositivos e responsividade](#14-dispositivos-e-responsividade)
15. [Acessibilidade](#15-acessibilidade)
16. [Textos da interface](#16-textos-da-interface)
17. [Referências disponíveis](#17-referências-disponíveis)
18. [Pontos em aberto](#18-pontos-em-aberto)

---

## 1. Como vamos trabalhar

### 1.1 Rodadas

| Rodada | Entrega | Aprovação |
|---|---|---|
| **1. Direção visual** | 2 ou 3 propostas de identidade aplicadas a uma mesma tela (lista de notas) e ao login | ✅ **A · Frota** escolhida |
| **2. Design system e estrutura** | Tokens (cores, tipografia, espaçamento), componentes principais e a estrutura do sistema com todos os modos de menu — `docs/prototipos/rodada-2/` | ✅ Aprovada (padrão: menu lateral expandido) |
| **3. Telas da Fase 1** | Protótipos navegáveis das telas da [§8](#8-telas--fase-1-base-e-lançamento), em três entregas: 3a Operação, 3b Cadastros, 3c Administração | ✅ **Aprovada** — 3a, 3b e 3c (imagens em `imagens/` de cada rodada). A tela 7 da 3a (motivo da rejeição digitado do papel) foi acrescentada e aprovada depois |
| **4. Telas da Fase 2** | [§9](#9-telas--fase-2-saída-da-mercadoria), incluindo documentos impressos e página da filial | ✅ **Aprovada** (`docs/prototipos/rodada-4/`) |
| **5. Telas da Fase 3** | [§10](#10-telas--fase-3-gestão), incluindo Modo TV e relatórios | ✅ **Aprovada** (`docs/prototipos/rodada-5/`) |
| **6. E-mails e PDFs** | Catálogo de **todos** os e-mails (26) e PDFs (16) do sistema, com os que faltavam desenhados e os PDFs gerados em A4 — `docs/prototipos/rodada-6-emails-e-pdfs/`. Visual escolhido: **opção 3 · Resumo em destaque** em todos os e-mails e PDFs; o **comunicado segue o modelo da Transben** (papel timbrado) | ✅ **Aprovada** — e-mails (26), relatórios (8) e documentos impressos (comunicado, Ficha 002, protocolo, documentos de carga, relação, etiquetas) |
| **7. Telas que faltavam e revisão** | Acesso não autorizado e telas de erro, tour/dicas/atalhos/ajuda, detalhe da NFD em janela e página inteira, aviso de "e-mail já enviado", consulta no celular, seções do Painel Admin sem tela (retenção e carimbo, confirmação pela filial, visual dos documentos, organização do menu, visões e destaques, aviso geral), painéis restantes do Modo TV e revisão de todas as telas no tema escuro, alto contraste e fonte grande — `docs/prototipos/rodada-7/` | ✅ **Aprovada** (imagens em `imagens/`) |
| **8. Estados e ajustes finais** | Telas vazias e carregando, salvar e gerenciar visões, ambiente de testes no sistema, lançamento no tablet e no coletor, simulação dos e-mails no modo escuro — `docs/prototipos/rodada-8/` | ✅ **Aprovada** (imagens em `imagens/`) |
| **Depois** | Pallets e armazenagem, quando as regras forem definidas | — |


### 1.2 Formato

- **Protótipos em HTML**, navegáveis, guardados em `docs/prototipos/`, como os do e-mail de NFD.
- Dados **fictícios**, mas realistas (fornecedores teste, valores e quantidades plausíveis, nomes de pessoas inventados).
- Cada protótipo mostra os **estados** da tela ([§13](#13-estados-obrigatórios)) e as versões **desktop e celular** quando a tela for usada no celular.
- Ao aprovar uma tela, o requisito correspondente é atualizado.
- Após a aprovação de cada rodada, as **imagens** das telas aprovadas são salvas na pasta `imagens/` da rodada, junto com os protótipos.

### 1.3 Critérios de aprovação de uma tela

1. Cobre todas as regras da seção correspondente dos requisitos.
2. Tem todos os estados obrigatórios.
3. Funciona nos dispositivos previstos para ela.
4. Funciona com tema claro, escuro e alto contraste, nas duas densidades.
5. Pode ser usada só com teclado (e com leitor de código de barras, quando houver leitura).

---

## 2. Princípios de design

1. **Operação primeiro.** É uma ferramenta usada o dia todo por poucas pessoas. Velocidade e clareza valem mais que efeito visual.
2. **Ler, bipar, seguir.** Os fluxos de leitura (lançamento, conferência) não podem exigir mouse entre uma leitura e outra.
3. **Informação densa, mas organizada.** Listas com muitas notas, números alinhados, totais visíveis. Modo compacto real, não apenas menor.
4. **Status sempre legível.** Status e tipo de nota sempre com **texto + cor**, nunca só cor.
5. **Tudo configurável sem quebrar.** Cores, textos, nomes de status e campos personalizados vêm do Admin ([§2 dos requisitos](requisitos.md#2-princípios-do-sistema)). O design precisa aguentar textos maiores, cores escolhidas pelo usuário e campos extras.
6. **Consistência entre telas.** Mesmos componentes e padrões em todo o sistema: um problema do sistema atual era cada tela ter estilo próprio.
7. **Movimento com função.** Animação só para indicar mudança de estado, seleção, sucesso ou carregamento; respeitar "animações reduzidas".

---

## 3. Identidade visual

**Direção escolhida na rodada 1: A · Frota** (`docs/prototipos/rodada-1/a-frota.html`). A paleta **BD-2** do sistema atual **não** será usada.

- Inspirada na pintura dos caminhões Transben: menu em **azul-marinho**, **faixa vermelha** como detalhe de marca (topo da aplicação, aba ativa), letreiro **condensado** nos títulos e o número da NFD como **placa de frota**.
- Tipografia: **Barlow Condensed** (títulos, rótulos de tabela) e **Barlow** (textos e números, com algarismos tabulares).
- O vermelho fica reservado à marca; alertas usam outro tom, para não confundir.
- Login simplificado após a revisão: painel azul com título, faixa vermelha fina na base, sem o letreiro grande.
- Cores de marca: azul-marinho **`#17215A`** (menu, títulos, botão primário), vermelho **`#DB1920`** (faixa e detalhes de marca), azul **`#3B509E`** (foco e realces). Valores dos três temas em `prototipos/rodada-2/1-fundamentos.html`.
- Ícones: **Lucide** (linha), em todo o sistema.
- Impressos: o comunicado usa o **papel timbrado** atual; a etiqueta da Zebra usa uma versão **só preto** do logo.

Itens ainda em aberto da identidade (não bloqueiam a implementação; ficam configuráveis):

| Item | O que definir | Ponto de partida |
|---|---|---|
| **Logo** | Versões horizontal, compacta (só "TB") e monocromática em alta qualidade; uso em fundo claro e escuro | Recorte do logo do timbrado atual (usado nos protótipos) |
| **Nome do sistema** | Nome exibido no login, na aba e nos e-mails | Hoje: "RMS Transben · Controle de devoluções" |
| **Ícone do aplicativo** | Ícone da aba do navegador e do app instalado no celular | Selo "TB" (usado nos protótipos) |

Tudo isso fica **configurável no Painel Admin** depois ([§17 dos requisitos](requisitos.md#17-painel-admin)); o design define os **valores iniciais**.

---

## 4. Design system (fundamentos)

### 4.1 Cores

| Grupo | Tokens |
|---|---|
| **Marca** | primária, secundária, acento |
| **Neutros** | fundo da aplicação, superfície, superfície elevada, borda, texto forte, texto secundário, texto desabilitado |
| **Semânticas** | sucesso, alerta, erro, informação (cada uma com fundo, borda e texto) |
| **Status da nota** | Pendente, Em Transferência, Devolvido, Venda, Arquivada |
| **Status da transferência** | Em Transferência, Concluída, Cancelada |
| **Tipo de nota** | Falta, Avaria, Rejeição |
| **Destaque do usuário** | cor escolhida pelo usuário (botão primário, item ativo do menu, foco) |

- Todas as cores existem em **três temas**: claro, escuro e **alto contraste**.
- Status e tipo são **configuráveis no Admin**: o sistema verifica o contraste e ajusta o texto. O design define os valores iniciais e a regra de geração de fundo/borda a partir de uma cor base.
- A **cor de destaque do usuário** precisa gerar automaticamente as variações (hover, ativo, fundo suave) com contraste garantido.

### 4.2 Tipografia

- Escala de tamanhos (título de página, seção, corpo, legenda, números grandes de indicadores).
- **Números tabulares** (mesma largura) em tabelas e valores.
- Três tamanhos de fonte por preferência do usuário: **pequena, normal, grande**.

### 4.3 Espaçamento e densidade

- Escala de espaçamento única.
- Duas densidades: **confortável** e **compacta** (altura de linha de tabela, padding de campos e cartões).

### 4.4 Formas e elevação

- Raios de borda, espessuras de borda, sombras e camadas (menu, painel lateral, janela, aviso).

### 4.5 Movimento

- Durações e curvas padrão (entrada, saída, mudança de estado).
- Comportamentos definidos nos requisitos: abertura do menu oculto (~0,15 s lateral, ~0,25 s topo, ~0,3 s para fechar), entrada de painel lateral, feedback de leitura.
- Versão **reduzida** para quem desativar animações.

### 4.7 Regras de acessibilidade do design system

Definidas na revisão da rodada 7 ([`prototipos/rodada-7/revisao-acessibilidade.md`](prototipos/rodada-7/revisao-acessibilidade.md)) e valendo para todas as telas:

- **Alto contraste:** etiquetas e status com borda na cor do texto; avisos com borda de 2 px e texto preto; interruptor desligado = trilho branco com borda preta.
- **Botão desabilitado:** fundo cinza, texto legível e borda tracejada (nunca só transparência).
- **Foco:** contorno de 3 px na cor de foco em qualquer elemento.
- **Tabelas largas** (ex.: fonte grande): rolagem para o lado, primeira coluna fixa e aviso "Role para o lado para ver mais colunas".
- **Fonte grande:** botões de ação ficam sempre visíveis (o conteúdo rola acima deles); cartões lado a lado viram uma coluna quando não cabem.

### 4.6 Pontos de quebra

Celular, tablet/coletor, notebook, desktop e **TV** ([§14](#14-dispositivos-e-responsividade)).

---

## 5. Componentes

| Grupo | Componentes | Observações para o design |
|---|---|---|
| **Ações** | Botão (primário, secundário, perigo, só ícone), grupo de botões, menu de ações | Estado de carregando dentro do botão |
| **Formulário** | Campo de texto, número, valor em R$, data, seleção, seleção múltipla, chips de e-mails, interruptor, caixa de marcação, área de texto, seletor de cor | Validação na hora, mensagem abaixo do campo |
| **Leitura de código** | Campo de leitura (leitor USB/coletor), botão de câmera, feedback de leitura (certa, errada, repetida) | Som e vibração conforme preferência; leitura contínua |
| **Arquivos** | Envio de fotos com compressão e progresso, prévia do **carimbo** na foto, galeria, envio de documentos (canhoto, comunicado) | Funciona com câmera do celular |
| **Dados** | Tabela (ordenação, seleção, ações em lote, colunas configuráveis, cabeçalho fixo, primeira coluna fixa, zebrado, quebra de texto), paginação, quadro por status (Kanban) | Visões salvas e visões publicadas |
| **Indicadores** | Badge de status, badge de tipo, cartão de indicador (KPI), barra de meta, gráficos (barras, linhas, rosca, mapa de calor) | Números clicáveis |
| **Filtros** | Barra de filtros, filtro de período, filtros salvos | — |
| **Navegação** | Menu (ver [§6](#6-estrutura-do-sistema-shell)), abas, trilha (breadcrumb), assistente em etapas | — |
| **Camadas** | Painel lateral, janela (modal), confirmação destrutiva, prévia ao passar o mouse | — |
| **Retorno** | Aviso temporário (toast) com posição configurável, faixa de aviso geral, alerta na página, central de notificações (sininho) | — |
| **Histórico** | Linha do tempo (NFD e transferência), comentário com menção (@usuário) | — |
| **E-mail** | Prévia do e-mail, lista de destinatários e cópias, editor de modelo com variáveis | — |
| **Ajuda** | Tour guiado, dica no campo, janela de atalhos (`?`), busca rápida (`Ctrl + K`) | — |
| **Conteúdo** | Estado vazio, esqueleto de carregamento, página de erro, página sem permissão | — |

---

## 6. Estrutura do sistema (shell)

Regras em [§16.1 dos requisitos](requisitos.md#161-layout-e-aparência).

| Item | O que desenhar |
|---|---|
| **Menu lateral** | Expandido (ícone + nome), recolhido (só ícones), **oculto** (abre ao encostar o mouse no canto esquerdo, por cima do conteúdo) |
| **Menu no topo** | Fixo, compacto e **oculto** (desce ao encostar o mouse na borda de cima) |
| **Itens do menu** | Agrupamento, ícones, favoritos no topo, botão de **fixar** 📌, itens ocultos pelo Admin |
| **Barra superior** | Busca rápida, central de notificações, perfil (foto do Google), acesso às preferências |
| **Faixa de aviso geral** | Recado do Admin no topo de todas as telas |
| **Celular e tablet** | Botão ☰ com menu em gaveta |
| **Ambiente de testes** | Marcação visível ("AMBIENTE DE TESTES") para não confundir com a produção |

---

## 7. Personalização que o design precisa suportar

Cada tela precisa funcionar em **todas** as combinações abaixo ([§16 dos requisitos](requisitos.md#16-personalização-por-usuário)):

| Dimensão | Variações |
|---|---|
| Tema | Claro · escuro · alto contraste |
| Densidade | Confortável · compacta |
| Fonte | Pequena · normal · grande |
| Cor de destaque | Qualquer cor escolhida pelo usuário |
| Menu | Lateral ou topo × expandido, recolhido ou oculto |
| Detalhe da NFD | Painel lateral · janela · página inteira |
| Listas | Tabela · quadro por status |
| Animações | Ligadas · reduzidas |

Também precisam ser desenhadas:

- **Tela de preferências do usuário** (todas as opções, com prévia ao vivo).
- **Indicação de opção travada pelo Admin** (cadeado e explicação).

---

## 8. Telas — Fase 1: base e lançamento

| Tela | Conteúdo principal | Requisitos | Dispositivos |
|---|---|---|---|
| **Login** | Botão "Entrar com Google", nome e logo do sistema | §5.1 | Todos |
| **Acesso não autorizado** | Mensagem para e-mail não cadastrado, orientando a falar com o administrador (sem mostrar dados dele); também acesso desativado | §5.1 | Todos |
| **Telas de erro** | Sessão expirada (sem perder o que estava sendo feito), sem permissão, página não encontrada, erro inesperado com código, sem internet, manutenção | §5 | Todos |
| **Tour, dicas e ajuda** | Tour do primeiro acesso (6 passos), dicas "?" nos campos, painel de ajuda, lista e personalização de atalhos; Admin reapresenta o tour | §16.3, §19.7 | Desktop |
| **Lançamento de NFDs** | Fluxo: bipar/digitar chaves → busca no Meu DANFE (andamento por nota) → dados extraídos e tipo → avisos (**NFD já lançada**, fornecedor novo, **motivo da rejeição** digitado do papel) → fotos com carimbo, pallets, comunicado e observações por nota → escolha da assinatura → **prévia do e-mail** por fornecedor → enviar agora ou agendar → resultado | §4, §7, §10 | Desktop, tablet |
| **Lançamento manual** | Formulário para quando não há XML: dados da NFD, fornecedor do cadastro, totais, itens opcionais, fotos; marcação "lançada manualmente"; tela de diferenças ao completar com o XML depois | §7.1 | Desktop |
| **Lista de notas** | Filtros, visões salvas e publicadas (janela de salvar e gerenciar abas), tabela e quadro por status, ações em lote, exportação; vazia, filtro sem resultado e carregando | §8, §16.2 | Desktop, celular (consulta) |
| **Detalhe da nota** | Dados da NFD, itens do XML, NF de origem, fornecedor, anexos e galeria, e-mails enviados, linha do tempo; em **painel lateral, janela ou página inteira** | §3.2, §8 | Todos |
| **Reenvio de e-mail** | Aviso de **e-mail já enviado** (quando e por quem); padrão: responder na mesma conversa | §10 | Desktop |
| **Busca rápida** (`Ctrl + K`) | Resultados agrupados (notas, fornecedores, telas) | §16.3 | Desktop |
| **Fornecedores** | Lista com "cadastro incompleto" em destaque; cadastro com filial, contatos, comerciais, cópia aos contatos, alertas, **freetime**, campos personalizados e outras unidades da empresa | §6.3 | Desktop |
| **Filiais** | Lista e cadastro, e-mails, marcação da Matriz, inativação | §6.1 | Desktop |
| **Comerciais** | Lista e cadastro | §6.2 | Desktop |
| **E-mails fixos** | Lista editável | §6.4 | Desktop |
| **Empresas emissoras** | Cadastro e uso em cada documento | §6.7 | Desktop |
| **Usuários** | Lista, convite por e-mail, cargo, ativação/desativação | §5 | Desktop |
| **Cargos e permissões** | Lista de cargos, matriz de permissões, cargo Administrador protegido | §5.2 | Desktop |
| **Perfil do usuário** | Foto e nome do Google, **assinatura em imagem**, preferências | §6.5, §16 | Desktop |
| **Preferências** | Todas as opções de personalização com prévia | §16 | Desktop |
| **Painel Admin — estrutura** | Navegação das configurações por área | §17 | Desktop |
| **Admin — integrações** | Meu DANFE, autorização da conta Gmail, armazenamento, PDFShift; chaves mascaradas; teste de conexão | §17 | Desktop |
| **Admin — e-mails** | Modelos por tipo (editor com variáveis e prévia), modos de envio, anexos padrão (inclui ligar/desligar fotos, PDF do DANFE e XML no e-mail de NFD) | §10 | Desktop |
| **Admin — listas e campos** | Listas editáveis, padrões de classificação, campos personalizados | §17 | Desktop |
| **Admin — identidade e padrões** | Logo, nome, padrões e travas das preferências, formato de dados, sessão | §17 | Desktop |
| **Admin — retenção e fotos** | Prazos de guarda configuráveis em dias, meses ou anos (com mínimos legais) e conteúdo do carimbo | §17, §19 | Desktop |
| **Admin — visual dos documentos** | Papel timbrado do comunicado (troca da imagem, margens, carimbo), etiquetas (Zebra ou A4, tamanho do rolo, 203/300 dpi) | §17 | Desktop |
| **Admin — menu, visões e destaques** | Organização do menu para todos, visões publicadas por cargo, regras de cor nas listas | §17 | Desktop |
| **Admin — aviso geral** | Texto, tipo, período, onde aparece; manutenção programada | §17 | Desktop |
| **Auditoria** | Histórico de alterações e de acessos, com filtros | §14, §19.4 | Desktop |
| **Histórico de e-mails** | Envios, situação, reenvio | §10.3 | Desktop |

---

## 9. Telas — Fase 2: saída da mercadoria

| Tela | Conteúdo principal | Requisitos | Dispositivos |
|---|---|---|---|
| **Transferências — lista** | Filtros, agenda, vencidas em destaque, seleção para **gerar protocolo** | §9, §9.6 | Desktop |
| **Nova transferência** | Escolher notas (mesmo fornecedor) → frete, agendamento, motorista, frota (cavalo + até 3 reboques, exibida 2856/1365), pallets, filial → anexos → prévia do e-mail → criar | §9.1, §9.2 | Desktop |
| **Detalhe da transferência** | Dados, notas, **linha do tempo** (e-mails da conversa, reagendamentos, conferência, divergências, entrega, comprovantes), comentários | §9.3 | Desktop |
| **Reagendar / cancelar** | Janela com motivo e opção de e-mail | §9.3 | Desktop |
| **Registrar entrega** | Data, recebedor, comprovantes; validação de confirmação vinda da filial | §9.4 | Desktop |
| **Admin — confirmação pela filial** | Link, prazo, lembrete e repetição, comprovantes exigidos, validação da Matriz e cargos que validam (tudo configurável) | §17 | Desktop |
| **Página da filial (link)** | **Sem login**, pensada para celular: dados da transferência, fotos do canhoto e do comunicado, confirmar entrega; estados de link expirado/revogado/já confirmado | §9.4 | **Celular** primeiro |
| **Conferência** | Escolher transferência → bipar caixas → contagem por item (esperado × lido), aviso de caixa repetida, código desconhecido (vincular ao item), quantidade manual, divergências, concluir; indicador **sem internet** e fila de envio | §9.5 | **Celular e coletor** primeiro |
| **Catálogo de produtos** | Produtos por fornecedor, GTINs, peças por embalagem | §6.6 | Desktop |
| **Baixa para venda** | Selecionar notas → motivo, valor, data, número → confirmar → documento de carga | §8.2 | Desktop |
| **Reabertura** | Selecionar notas → motivo → confirmar | §8.3 | Desktop |
| **"Localizada no CD"** | Ação na NFD de falta arquivada | §8.1 | Desktop |
| **Lixeira** | Itens excluídos e restauração | §14 | Desktop |
| **Comentários com menção** | Na NFD e na transferência | §14 | Desktop |
| **Exportação** | Escolha dos campos, formatos, seleções salvas | §12 | Desktop |
| **App instalado** | Ícone, tela de abertura, aviso de "instalar aplicativo" | §14, §18.1 | Celular, coletor |

---

## 10. Telas — Fase 3: gestão

| Tela | Conteúdo principal | Requisitos | Dispositivos |
|---|---|---|---|
| **Dashboard** | Blocos de "situação agora" e "análise do período", filtros, números clicáveis, edição do layout (escolher, ordenar, período padrão) | §13.1, §13.2 | Desktop |
| **Ficha do fornecedor** | Painel de um fornecedor | §13.3 | Desktop |
| **Metas e conquistas** | Configuração (Admin) e exibição no dashboard | §13.4 | Desktop |
| **Relatórios** | Escolha do relatório e período, gerar, histórico de PDFs gerados | §12 | Desktop |
| **Alertas** | Configuração por tipo: liga/desliga, destinatários, frequência, modelo; regras por fornecedor da nota parada | §11 | Desktop |
| **Central de notificações** | Sininho, lista, preferências do que receber | §11.3 | Todos |
| **Modo TV** | 4 painéis em tela escura (situação agora, mês atual, por fornecedor, metas), alternância, relógio, aviso geral, "saídas de hoje"; tela de link revogado | §13.6 | **TV** |
| **Admin — Modo TV** | Escolha dos painéis, intervalo, gerar/revogar link | §13.6 | Desktop |
| **Admin — produtividade e consumo** | Produtividade por usuário; consumo de Meu DANFE (R$), e-mails/dia, armazenamento | §13.5 | Desktop |
| **Admin — webhooks** | Lista de endereços, eventos por endereço, chave secreta mascarada, teste de envio, histórico de entregas com reenvio | §17.1 | Desktop |

---

## 11. E-mails

Restrições comuns: HTML compatível com Gmail e Outlook, legível no **modo escuro** dos clientes de e-mail, funcional no **celular**, imagens embutidas, limite de **25 MB** com divisão em partes ([§10 dos requisitos](requisitos.md#10-e-mails)).

Catálogo completo, com link para cada protótipo: `docs/prototipos/rodada-6-emails-e-pdfs/index.html`.

**Visual de todos os e-mails: opção 3 · Resumo em destaque** — logo e referência no topo, bloco azul-marinho com rótulo, título e o número principal (valor, data, quantidade), faixa vermelha; abaixo, cartões e linhas arredondadas. O valor total aparece uma vez só (no bloco azul).

| Grupo | E-mails | Situação |
|---|---|---|
| **Lançamento** | NFD 1 nota · NFD várias notas (parte 1/2) | ✅ Aprovado |
| | NFD parte 2/2 · NFD de falta · NF rejeitada · ambiente de testes (faixa "AMBIENTE DE TESTES" e redirecionamento) | ✅ Aprovado |
| **Transferência** | Transferência · reagendamento · entrega | ✅ Aprovado |
| | Cancelamento | ✅ Aprovado |
| **Venda e reabertura** | Venda · reabertura | ✅ Aprovado |
| **Alertas e falhas** | Nota parada | ✅ Aprovado |
| | Transferência vencida · cadastro incompleto · e-mail não enviado · Meu DANFE sem saldo · conta do Gmail desconectada · armazenamento acima de 80% | ✅ Aprovado |
| **Relatórios agendados** | Diário · semanal · mensal · pendentes (corpo curto com destaques + PDF anexo) | ✅ Aprovado |
| **Usuários e notificações** | Acesso liberado · menção em comentário · resumo diário de notificações | ✅ Aprovado |

Cada tipo de alerta tem destinatários próprios, por isso cada um é um e-mail separado. E-mails automáticos não levam assinatura de usuário.

**Modo escuro dos aplicativos de e-mail:** simulado na rodada 8 (escurece só os fundos claros; inverte tudo) e legível nos dois. Falta a conferência em contas reais quando o envio estiver funcionando.

---

## 12. Documentos impressos e PDFs

PDFs A4 gerados a partir do HTML de cada documento: `docs/prototipos/rodada-6-emails-e-pdfs/pdf/`.

**Visual: opção 3 · Resumo em destaque** (logo e referência no topo, bloco azul com o título, cartões e tabelas em linhas arredondadas, número da página em etiqueta). **Exceção: o comunicado de retorno é igual ao modelo da Transben**, com o papel timbrado de fundo (imagem trocável no Admin) e o texto nas mesmas posições.

| Documento | Formato | Gerador | Situação |
|---|---|---|---|
| **Comunicado de retorno de produtos** | A4 retrato, **igual ao modelo da Transben** (papel timbrado de fundo) | Navegador | ✅ Rodada 6 |
| **Ficha 002 – Depósito** (devolução e venda) | A4 paisagem, código de barras da NFD | Navegador | ✅ Rodada 6 |
| **Protocolo de notas entregues** | A4 retrato | Navegador | ✅ Rodada 6 |
| **Documento de carga** — transferência e venda | A4 retrato | Navegador | ✅ Rodada 6 |
| **Relação de notas** (também a exportação em PDF) | A4 retrato | Navegador | ✅ Rodada 6 |
| **Etiqueta de caixa / etiqueta da NF com QR** | Duas opções (Admin): **Zebra ZT230** — página do tamanho do rolo (protótipo 100 × 50 mm), uma por página, só preto, 203 ou 300 dpi; **folha A4** — 10 por folha, com linhas de corte | Navegador | ✅ Rodada 6 |
| **Relatório mensal** | A4, 4 páginas | Cloudflare (reserva PDFShift) | ✅ Aprovado |
| **Relatórios** diário, semanal, por fornecedor, por tipo de nota, por tipo de frete, pendentes e faltas | A4, 1 a 2 páginas | Cloudflare (reserva PDFShift) | ✅ Aprovado |

Fora do design: o **PDF do DANFE** vem pronto do Meu DANFE; a **etiqueta de pallet** espera a definição de pallets.

---

## 13. Estados obrigatórios

Cada tela deve ter, quando fizer sentido:

| Estado | Exemplo |
|---|---|
| **Vazio** | "Nenhuma nota pendente" com ação sugerida |
| **Carregando** | Esqueleto da tela, não só um ícone girando |
| **Erro** | Mensagem clara e como resolver (ex.: "Meu DANFE sem saldo") |
| **Sem permissão** | Explicação e quem procurar |
| **Somente leitura** | Ações desabilitadas com explicação |
| **Sem internet** | Indicador e fila de envio (conferência) |
| **Processando** | Consulta ao Meu DANFE em andamento, envio de e-mail em andamento |
| **Sucesso** | Confirmação com o que acontece em seguida |
| **Confirmação destrutiva** | Excluir, cancelar transferência, reabrir |
| **Aviso** | Duplicidade, divergência na conferência, e-mail já enviado, fornecedor incompleto |
| **Muitos dados** | 20+ notas num lançamento, listas longas, nomes de fornecedor muito longos |

---

## 14. Dispositivos e responsividade

| Dispositivo | Uso | Cuidados |
|---|---|---|
| **Desktop / notebook** | Uso principal (a partir de 1366 px de largura) | Densidade, tabelas largas, atalhos |
| **Tablet / coletor** | Lançamento no depósito, conferência | Alvos de toque grandes (mín. 44 px), leitor embutido. Tablet deitado com menu em trilho de ícones; coletor em pé com leitura pelo gatilho (rodada 8) |
| **Celular** | Conferência, página da filial e **consulta** (notas, transferências, avisos, busca pela câmera). Lançamento, Admin e relatórios ficam no computador | Uma coluna, cartões em vez de tabela, barra de abas embaixo, câmera para leitura e fotos, uso com uma mão |
| **TV** | Modo TV | Leitura a distância, tema escuro, sem interação |

---

## 15. Acessibilidade

- Contraste mínimo **AA** em todos os temas; tema de **alto contraste** dedicado.
- **Foco visível** e navegação completa por teclado.
- Status e tipo **nunca só por cor** (sempre com texto ou ícone).
- Rótulos e textos alternativos para leitores de tela.
- Respeitar a preferência de **animações reduzidas**.
- Tamanhos de fonte pequeno, normal e grande sem quebrar o layout.
- **Revisão feita:** todas as telas das rodadas 3a a 7 conferidas nos três modos (273 telas); regras resultantes na [§4.7](#47-regras-de-acessibilidade-do-design-system).

---

## 16. Textos da interface

- Português do Brasil, linguagem direta da operação.
- Usar os termos do glossário dos requisitos (NFD, rejeição, transferência, filial, Matriz, freetime…).
- Botões com verbos que dizem o que acontece ("Enviar e-mail", "Registrar entrega"), não "OK".
- Mensagens de erro dizem **o que houve e o que fazer**.
- Nomes de status vêm do Admin e podem mudar: o layout não pode depender do tamanho do texto.

---

## 17. Referências disponíveis

| Referência | Onde |
|---|---|
| Requisitos completos | [`docs/requisitos.md`](requisitos.md) |
| Protótipos aprovados de todas as rodadas | [`docs/prototipos/`](prototipos/README.md) |
| Gerador dos protótipos | `docs/prototipos/_gerador/` |
| Notas de exemplo (anonimizadas) | `test/fixtures/nfe/` |
| Logo e timbrado atuais | Comunicado de retorno enviado pela equipe |
| Comunicado, Ficha 002 e protocolo atuais | Enviados pela equipe (não versionados) |
| Etiqueta sorter da Havan | Foto enviada pela equipe ([§9.5 dos requisitos](requisitos.md#95-conferência-por-bipagem)) |
| Sistema atual (`Nat8475/De`) | Só referência de funcionamento; o visual **não** é referência |

---

## 18. Pontos em aberto

| # | Ponto |
|---|---|
| 1 | **Nome do sistema** exibido no login, na aba e nos e-mails |
| 2 | **Logo em alta qualidade** (vetor/SVG ou PNG grande) e ícone do aplicativo |
| 3 | **Etiquetas:** Zebra ZT230 **e** folha A4, as duas no sistema (escolha no Admin); a Zebra aceita 203 e 300 dpi. Falta confirmar o **tamanho do rolo** (protótipo em 100 × 50 mm) |
| 4 | **Tamanho e modelo da TV** do Modo TV |
| 5 | **Modelo de coletor** usado no depósito (tela, leitor embutido) |
| 6 | **Pallets e armazenagem:** design quando as regras forem definidas |

Nenhum desses pontos bloqueia a implementação: todos ficam configuráveis no Painel Admin.
