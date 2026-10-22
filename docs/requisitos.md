# RMS Transben — Documento de Requisitos

> Sistema de logística reversa da Transben: controle das devoluções da Havan aos fornecedores.
>
> **Situação:** rascunho para revisão. Este documento registra o que foi decidido nas conversas de levantamento.
> Itens marcados com 🟡 ainda estão em aberto (ver [§20](#20-pontos-em-aberto)).
>
> O que precisa ser desenhado (telas, e-mails, documentos, design system) está em [`design.md`](design.md).
>
> **Nenhum código do sistema atual (`Nat8475/De`, Google Apps Script) será reaproveitado.**
> Ele serviu só para entender o funcionamento de hoje; as regras de negócio mudam na reescrita.

---

## Sumário

1. [Contexto](#1-contexto)
2. [Princípios do sistema](#2-princípios-do-sistema)
3. [Tipos de retorno](#3-tipos-de-retorno)
4. [Leitura das notas (Meu DANFE)](#4-leitura-das-notas-meu-danfe)
5. [Acesso, usuários e cargos](#5-acesso-usuários-e-cargos)
6. [Cadastros](#6-cadastros)
7. [Lançamento de NFDs](#7-lançamento-de-nfds)
8. [Ciclo de vida (status)](#8-ciclo-de-vida-status)
9. [Transferência (programação de devolução)](#9-transferência-programação-de-devolução)
10. [E-mails](#10-e-mails)
11. [Alertas e notificações](#11-alertas-e-notificações)
12. [Relatórios e PDFs](#12-relatórios-e-pdfs)
13. [Dashboard e Modo TV](#13-dashboard-e-modo-tv)
14. [Demais funções mantidas do sistema atual](#14-demais-funções-mantidas-do-sistema-atual)
15. [Pallets e armazenagem (estacionado)](#15-pallets-e-armazenagem-estacionado)
16. [Personalização por usuário](#16-personalização-por-usuário)
17. [Painel Admin](#17-painel-admin)
18. [Infraestrutura, limites e custos](#18-infraestrutura-limites-e-custos)
19. [Implantação e operação](#19-implantação-e-operação)
20. [Pontos em aberto](#20-pontos-em-aberto)
21. [Fora de escopo](#21-fora-de-escopo)
22. [Glossário](#22-glossário)

---

## 1. Contexto

A **Transben** é uma transportadora. Seu maior cliente final é a **Havan**.

**Fluxo direto (já existe, fora deste sistema):**
Fornecedor → coleta Transben → CD da Transben (paletização, etiquetagem, armazenagem) → entrega na Havan, acompanhada da NF de venda do fornecedor.

**Fluxo reverso (o que este sistema controla):**

1. A Havan devolve mercadoria: emite uma **NFD** (falta ou avaria) ou **rejeita** a NF de venda inteira.
2. A Transben recebe o DANFE **impresso**, lança a nota no sistema e avisa internamente por e-mail.
3. A mercadoria fica armazenada na **Matriz** (status *Pendente*).
4. A Transben programa a devolução: a mercadoria sai da Matriz para a **filial** que atende o fornecedor (*Em Transferência*).
5. A **filial entrega ao fornecedor**; a entrega é registrada com comprovantes (*Devolvido*).

**Volume:** 200 a 400 NFDs por mês.

**Usuários:** somente a equipe da **Matriz** da Transben acessa o sistema. As filiais e os fornecedores não têm acesso; recebem apenas e-mails.

---

## 2. Princípios do sistema

1. **Tudo configurável pelo Painel Admin.** Nenhuma regra de negócio fica fixa no código: prazos, alertas, destinatários, modelos de e-mail, listas (motivos, tipos de frete, nomes de status), retenção de arquivos, integrações e visual.
   - Toda configuração tem **valor padrão** e **validação** (não é possível salvar valor inválido).
   - Configurações por fornecedor **herdam do padrão geral** e só sobrescrevem o que for diferente.
   - Toda alteração de configuração fica na **auditoria**: quem, quando, valor anterior e novo.
   - Chaves de integração (Meu DANFE, PDFShift, Gmail, R2) são editáveis no painel, guardadas **criptografadas** e exibidas só com os 4 últimos caracteres.
2. **Personalização por usuário** (ver [§16](#16-personalização-por-usuário)). O Admin define o **padrão** que todo usuário novo recebe e pode **travar** qualquer opção para todos.
3. **Custo zero sempre que possível.** Exceções aceitas: Meu DANFE (R$ 0,03 por consulta paga) e cartão cadastrado na Cloudflare para o R2 (sem cobrança dentro do plano grátis).
4. **Rastreabilidade:** toda ação relevante gera registro de auditoria e aparece no histórico da NFD ou da transferência.

---

## 3. Tipos de retorno

| Tipo | Documento que acompanha | Quando acontece |
|---|---|---|
| **Falta** | NFD emitida pela Havan | Faltou mercadoria na entrega |
| **Avaria** | NFD emitida pela Havan | Mercadoria chegou danificada (inclui "produto trocado") |
| **Rejeição** | A própria **NF de venda** do fornecedor | A Havan rejeita a NF inteira (em geral, quando o problema passa de 60% da nota) |

**Regras:**

- **Quem decide entre emitir NFD ou rejeitar a nota é a Havan.** O sistema não valida percentual; apenas registra o documento que chegou.
- Cada NFD referencia **uma única** NF de venda, mas **uma NF de venda pode ter mais de uma NFD** (por exemplo, uma de falta e outra de avaria).
- Na rejeição não existe NFD: a mercadoria volta com a NF de venda.
- **O motivo da rejeição varia** e é a Havan quem escreve **só no papel** da nota (não vem no XML). No lançamento, o usuário **digita o motivo** como está escrito; o campo é **obrigatório** na rejeição e sugere os textos já usados, para os iguais se agruparem nos relatórios. O sistema guarda o texto **como foi digitado** (não há lista fixa de motivos) e o mostra assim no e-mail, no detalhe e nos relatórios; textos iguais são agrupados nos relatórios.
- No sistema, os três tipos são tratados como **notas de retorno**; o tipo define regras, cores e textos.

### 3.1 Como o sistema identifica o tipo

Ao ler o XML (ver [§4](#4-leitura-das-notas-meu-danfe)):

| Situação no XML | Resultado |
|---|---|
| `finNFe = 4` (devolução), emitente Havan | **NFD** |
| `infCpl` contém "acerto de **faltas**" | NFD de **Falta** |
| `infCpl` contém "acerto de **avarias**" | NFD de **Avaria** |
| `finNFe = 1` (normal), emitente = fornecedor, destinatário = Havan | **Rejeição** (NF de venda) |

> ⚠️ A natureza da operação **não** serve para diferenciar: nas notas de exemplo, tanto a de falta quanto a de avaria vêm com `DEVOL DE MERCAD PARA FORN/TRANSP(AVARIA)`. A classificação vem do texto das informações complementares.
>
> Os padrões de texto usados na classificação ficam **configuráveis no Painel Admin**. Se nenhum padrão casar, o usuário escolhe o tipo manualmente.

### 3.2 Dados extraídos automaticamente da NFD

| Dado | Origem no XML | Exemplo |
|---|---|---|
| Chave, número, série, data de emissão | `chNFe`, `ide` | 3.197.769 · série 1 · 16/09/2026 |
| Local de coleta (emitente Havan) | `emit` | Havan S.A., Barra Velha/SC |
| **Fornecedor** (destinatário) | `dest` | Laracris Confecções Ltda · CNPJ 08.321.454/0001-76 |
| **NF de venda original** | `NFref/refNFe` | chave → número 948 (posições 26–34) |
| Conferência do fornecedor | CNPJ dentro da chave referenciada (posições 7–20) | deve bater com `dest` |
| **Código do fornecedor na Havan** | `infCpl` | 44064145 |
| Motivo (quando houver) | `infCpl` | "DEVOLUCAO - PRODUTO TROCADO" |
| **% devolvido da NF original** (só informativo) | `impostoDevol/pDevol` | 2,78% · 100% |
| Itens (código, descrição, variação, qtd, valor) | `det` | 30 PC · SHORTS FEM… · PRETO/BRANCO P |
| Volumes, espécie, peso bruto e líquido | `transp/vol` | 10 PACKS · 165,6 kg |
| Modalidade do frete | `transp/modFrete` | 1 = por conta do destinatário |
| Valor total | `total/vNF` | R$ 2.916,00 |

O texto das informações complementares também traz um código junto do nome da Transben (ex.: `F1620-106`). Ele é **desconsiderado**.

---

## 4. Leitura das notas (Meu DANFE)

**Fonte única:** API v2 do **Meu DANFE**. (Foi avaliada a consulta direta à SEFAZ via `NFeDistribuicaoDFe`, que seria gratuita, mas exige que a Havan inclua o CNPJ da Transben na nota. Decisão: **manter o Meu DANFE**.)

**Entrada:** o operador lê o **código de barras do DANFE impresso** (leitor USB ou câmera) ou digita a chave de 44 dígitos. O sistema valida o dígito verificador antes de consultar.

**Endpoints usados** (base `https://api.meudanfe.com.br/v2`, cabeçalho `Api-Key`):

| Chamada | Uso | Custo |
|---|---|---|
| `GET /fd/get/xml/{chave}` | XML de uma nota que **já está na conta** (404 se não estiver) | grátis |
| `PUT /fd/add/{chave}` | Busca a nota na SEFAZ. Responde o andamento: `WAITING`, `SEARCHING`, `OK`, `NOT_FOUND`, `ERROR` | **R$ 0,03** |
| `GET /fd/get/da/{chave}` | PDF do DANFE (base64) | grátis |

**Regras de uso:**

- Tentar sempre `get/xml` antes de `add` (evita pagar por nota já consultada).
- **Nunca consultar a mesma chave duas vezes:** o XML fica guardado no banco.
- **Não consultar a NF de venda original** na NFD: os dados necessários já vêm na NFD.
- Respeitar os limites da API: até 2 requisições por segundo e 2 segundos entre consultas da mesma chave.
- Tratar erros: 401/403 (chave inválida ou substituída), **402 (sem saldo)**, 5xx (indisponível), nota não encontrada.
- **Upload manual do XML** como alternativa sempre disponível.
- O **PDF do DANFE não é guardado:** é gerado de novo a partir do Meu DANFE quando necessário.
- A integração fica isolada num **adaptador**, com um modo de simulação para testes.
- **Notas de exemplo para testes:** versões **anonimizadas** de NFDs reais em `test/fixtures/nfe/` (ver o README da pasta).

---

## 5. Acesso, usuários e cargos

### 5.1 Login

- **Somente "Entrar com Google".** Sem senhas no sistema.
- Funciona com contas **Google Workspace da empresa** e **Gmail pessoal** (sem restrição de domínio).
- Só entra quem tiver o **e-mail cadastrado e ativo** pelo Admin. Tentativa de e-mail não cadastrado mostra "Acesso não autorizado", orienta a pessoa a **falar com o administrador** (sem mostrar nome nem e-mail do administrador) e fica na auditoria.
- No login o sistema pede ao Google **apenas nome, e-mail e foto**.
- O app de login no Google é do tipo **Externo**, publicado como **Em produção** (no modo Teste o Google limita a 100 contas). Com esses escopos básicos, não há verificação do Google.
- **Primeiro administrador:** definido pelo e-mail na instalação; no primeiro login já entra como Admin.
- **Desativar um usuário** encerra as sessões dele imediatamente.
- **Sessão** (configurável no Admin): tempo de inatividade até desconectar e opção "manter conectado".

### 5.2 Cargos e permissões

- Cargos **criados pelo Admin** numa tela própria, marcando as permissões de cada um. Cada usuário tem **um cargo**.
- Vem pré-criado **apenas o cargo Administrador**, com todas as permissões.
- Proteções: o cargo Administrador **não pode ser excluído nem perder permissões**; o sistema impede desativar ou rebaixar o **último administrador ativo**.
- Permissões previstas (lista inicial, a ser refinada):

| Permissão |
|---|
| Lançar NFDs e enviar e-mail de NFD |
| **Lançamento manual** (sem XML) |
| Consultar NFDs, transferências e relatórios |
| **Gerar e enviar relatórios** (gerar o PDF, enviar por e-mail agora ou agendado) |
| Criar, reagendar e cancelar transferências |
| **Registrar entrega** (baixa da transferência) |
| Baixa para venda |
| Conferência por bipagem e catálogo de produtos |
| Reabertura |
| Excluir / restaurar da lixeira |
| Cadastrar fornecedores |
| Cadastrar filiais, comerciais e e-mails fixos |
| **Publicar visões** para um cargo ou para todos (padrão: só Administrador) |
| Gerenciar usuários e cargos |
| Painel Admin (configurações) |
| Backup e restauração |
| Auditoria |

- **Consultar** também abre os cadastros (fornecedores, filiais e comerciais) **só para ver**, com o aviso "Somente leitura"; cadastrar e alterar exige a permissão de cadastro (decisão do usuário, 13/10/2026).
- Nos relatórios, **Consultar** só vê e baixa os PDFs já gerados; gerar, enviar e agendar o envio exigem **Gerar e enviar relatórios** (decisão do usuário, 20/10/2026).

---

## 6. Cadastros

### 6.1 Filiais (Transben)

| Campo | Observação |
|---|---|
| Código / número | Ex.: 3 |
| Nome | Ex.: Filial 3 – Brusque |
| CNPJ, endereço, cidade/UF | |
| **E-mails da filial** | Lista (vários) |
| Matriz | Uma filial é marcada como Matriz |
| Situação | Ativa / Inativa. **Inativar** em vez de excluir, para preservar o histórico |

### 6.2 Comerciais

- Cadastro próprio: nome, e-mail, ativo/inativo.
- São **selecionados** nos fornecedores que atendem (um comercial atende vários fornecedores; um fornecedor pode ter vários comerciais).

### 6.3 Fornecedores

- **Um cadastro por CNPJ.** Fornecedor com unidades em outros estados = cadastros separados, cada um com filial e e-mails próprios.
- Unidades com a mesma **raiz de CNPJ** (8 primeiros dígitos) são agrupadas como **empresa** nos relatórios e na tela do fornecedor ("outras unidades").

| Campo | Origem |
|---|---|
| CNPJ, razão social, endereço | XML da NFD |
| Código do fornecedor na Havan | XML da NFD (`infCpl`) |
| **Filial Transben responsável** | Selecionada (uma) |
| **E-mails de contato do fornecedor** | Lista, sem classificação por tipo |
| **Comerciais** responsáveis | Selecionados do cadastro de comerciais |
| **Incluir contatos do fornecedor em cópia** | Liga/desliga; vale desde o primeiro e-mail. Padrão para novos fornecedores definido no Admin (valor inicial: **desligado**) |
| Configuração de alertas | Herda do padrão geral, com sobrescrita (ver [§11](#11-alertas-e-notificações)) |
| **Freetime** (dias de armazenagem sem cobrança) | Herda do padrão geral, com valor próprio por fornecedor (ver [§15](#15-pallets-e-armazenagem-estacionado)) |
| Campos personalizados | Ver [§17](#17-painel-admin) |

- Quando chega uma NFD de CNPJ não cadastrado, o fornecedor é **criado automaticamente** com os dados do XML e marcado como **"cadastro incompleto"** até alguém informar a filial e os e-mails.
- Também é possível **cadastrar manualmente** (CNPJ e razão social; inscrição estadual, endereço e código Havan opcionais), para fornecedores que ainda não tiveram NFD. Quando a primeira NFD chegar, os dados do XML substituem os digitados.

### 6.4 E-mails fixos

- Lista de e-mails internos configurada no Admin. Recebem os e-mails de NFD e de transferência.

### 6.5 Assinaturas

- **Cada usuário tem a sua assinatura**, em **imagem**, enviada no próprio perfil.
- Vai no corpo do e-mail como imagem embutida.

### 6.6 Catálogo de produtos

Usado na conferência por bipagem ([§9.5](#95-conferência-por-bipagem)).

- Cada produto pertence a um **fornecedor**.
- Identificado pelo **código do produto na Havan + variação** (o `cProd` das notas, ex.: `448866-2`) e pela descrição.
- Guarda o **GTIN da caixa** (da etiqueta sorter) e as **peças por embalagem**. Pode ter vários GTINs vinculados.
- As NFDs vêm sem código de barras (`SEM GTIN`), por isso os vínculos são **aprendidos na conferência** (GTIN desconhecido → item da nota) e também podem ser editados nesta tela.

### 6.7 Empresas emissoras

Dados da empresa que aparecem nos documentos (timbrado, carimbo, rodapé), cadastrados no Admin. Cada documento define qual empresa usa em cada parte.

| Empresa | Papel | Uso atual |
|---|---|---|
| **Transben Transportes LTDA** · CNPJ 03.523.549/0001-59 · Brusque/SC | Matriz **financeira** | Timbrado (cabeçalho e rodapé) |
| **TB Transportes Rodoviários EIRELI** · CNPJ 12.140.895/0001-49 · Barra Velha/SC | Matriz **operacional**: recebimento de fornecedores, pátio, acerto de contas, SAC, cargas, checklist | Carimbo do comunicado; local e data dos documentos ("Barra Velha, …") |

A **Matriz** do sistema (onde ficam os usuários e a mercadoria) é a base operacional de **Barra Velha**.

---

## 7. Lançamento de NFDs

1. O usuário **informa as notas**: lê o código de barras ou digita a chave, uma ou várias.
2. O sistema **busca no Meu DANFE**, classifica o tipo e mostra os dados (fornecedor, tipo, NF de origem, itens, volumes, peso, valor, % devolvido).
3. **Bloqueio de duplicidade:** a mesma NFD (mesma chave de acesso) não pode ser lançada duas vezes; o sistema mostra onde está a já lançada. **Não** há bloqueio por NF de venda, pois a Havan pode emitir mais de uma NFD para a mesma NF.
4. Se já houver **e-mail enviado** para alguma das notas, o sistema avisa.
5. O usuário pode informar, por nota:
   - **Fotos** (quantidade livre; comprimidas no navegador antes do envio, ~300 KB cada), com **carimbo** gravado na imagem: data, hora e número da NFD (conteúdo do carimbo configurável no Admin). Também dá para **adicionar fotos depois do lançamento**, no detalhe da nota (computador, tablet e celular, com a câmera), com o mesmo carimbo; fica no histórico da nota.
   - **Quantidade de pallets** (opcional).
   - **Comunicado de retorno** (arquivos) e observações.
6. O usuário **seleciona a assinatura** e revisa a **prévia** do e-mail.
7. O sistema envia **um e-mail por fornecedor**, agrupando as notas dele (ver [§10](#10-e-mails)). O envio pode ser **imediato ou agendado**.
8. As notas de **avaria** e **rejeição** ficam com status **Pendente**. As NFDs de **falta** vão para **Arquivada** depois do e-mail (ver [§8.1](#81-nfd-de-falta)).

O lançamento funciona no **computador**, no **tablet** e no **coletor** (a mesma tela, adaptada ao tamanho). No coletor a leitura é pelo gatilho e o envio usa os **modelos padrão**: a prévia completa do e-mail fica no computador.

### 7.1 Lançamento manual

Alternativa quando a leitura automática não funciona (Meu DANFE fora do ar ou sem saldo, nota não encontrada na SEFAZ, DANFE ilegível sem XML).

- Exige a permissão **"Lançamento manual"**.
- **Campos:** chave de acesso (opcional), nº da NFD, série, data de emissão, tipo (falta, avaria ou rejeição), fornecedor (busca por CNPJ ou nome no cadastro), NF de origem, volumes, peso, valor total, motivo e observações.
- **Itens opcionais:** a nota pode ser lançada só com os totais, ou com os itens (descrição, quantidade, valor).
- Fotos, pallets, comunicado, e-mail e assinatura funcionam como no lançamento automático.
- A nota fica marcada como **"lançada manualmente"** na lista e no detalhe.
- **Completar depois:** se a chave foi informada, o sistema tenta buscar o XML mais tarde (uma vez por dia, de madrugada, por até **10 dias** depois do lançamento, configurável no Admin); se encontrar, mostra as diferenças e pede confirmação para atualizar os dados. Depois do prazo, o usuário ainda pode completar pela nota.
- O **bloqueio de duplicidade** também vale: pela chave, ou por nº + série + emitente quando não houver chave. A NFD é emitida **sempre pelo mesmo CNPJ da Havan** (configurável no Admin), que é o emitente usado quando não há chave; na rejeição, o emitente é o fornecedor.

---

## 8. Ciclo de vida (status)

**Nota de retorno:**

```
Pendente ──→ Em Transferência ──→ Devolvido
   │               │
   │               └─(transferência cancelada)─→ Pendente
   └──→ Venda

Devolvido / Venda ──(Reabertura, com motivo)──→ Pendente

NFD de falta ──(e-mail enviado)──→ Arquivada ──("Localizada no CD")──→ Pendente
```

**Transferência:** `Em Transferência → Concluída` ou `Cancelada`, com reagendamentos registrados no histórico.

- **Não existe** etapa "Recebida na Filial".
- **Dias em armazenagem** de cada nota contam desde a entrada até a saída.
- Os **nomes exibidos** dos status são editáveis no Admin; o significado não muda.
- Prazos contam em **dias corridos** (sem calendário de dias úteis).

### 8.1 NFD de falta

Na falta, fisicamente não há mercadoria para devolver. Na maioria dos casos a falta **vem do próprio fornecedor**.

1. A NFD de falta é lançada e o **e-mail de NFD** é enviado normalmente.
2. Depois do e-mail, a nota vai para **Arquivada**. Se o e-mail **não for enviado** (envio opcional desmarcado), a NFD de falta fica **Pendente**.
3. A equipe procura no depósito se a mercadoria ficou para trás. Se encontrar, um usuário clica em **"Localizada no CD"**: a nota volta para **Pendente** e segue o fluxo normal de transferência.
4. Notas arquivadas **não entram** nos alertas de nota parada nem na contagem de armazenagem, mas aparecem nos relatórios (inclusive no de faltas).

### 8.2 Baixa para Venda

A mercadoria não volta ao fornecedor e é vendida.

- Vale para notas **Pendentes**, sempre a **nota inteira** (não há venda parcial). Pode ser feita em lote.
- **Motivo da venda**, de uma lista editável no Admin. Valores iniciais:
  - autorizada pelo fornecedor;
  - não compensa devolver;
  - fornecedor vai emitir débito.
- Dados registrados: **valor**, **data** e **número** do documento de venda.
- A nota passa para **Venda**.
- Gera o **documento de carga da venda** em PDF (ver [§12](#12-relatórios-e-pdfs)).
- **E-mail/alerta de venda** configurável como os demais: ligado ou desligado, destinatários e modo de envio (ver [§10](#10-e-mails)).

### 8.3 Reabertura

Corrige um erro operacional, devolvendo a nota ao início do fluxo.

- Vale para notas **Devolvido** ou **Venda**, que voltam para **Pendente**. Pode ser feita em lote.
- **Motivo em texto livre.**
- Se a nota estava numa transferência concluída, a **transferência continua no histórico** como foi, com a anotação de que a nota foi reaberta.
- Permissão própria ("Reabertura").
- **E-mail/alerta de reabertura** configurável como os demais.

---

## 9. Transferência (programação de devolução)

**Fluxo físico:** Matriz → **Filial** → Fornecedor. A filial faz a entrega.

### 9.1 Campos

| Campo | Observação |
|---|---|
| NFDs | **Várias**, sempre do **mesmo fornecedor** |
| Tipo de frete | Tabela · Valor + ICMS · Valor · Cortesia (lista editável no Admin). Escolhido a cada transferência; **não há tipo fixo por fornecedor** |
| Valor do frete | **Digitado** quando o tipo exigir. O valor é calculado por outro setor, em outro sistema |
| Data de agendamento | |
| Transportadora / nº do pedido | |
| **Motorista** | Novo |
| **Frota** | Novo. **Cavalo + até 3 reboques** (truck sozinho, cavalo/reboque, bitrem ou rodotrem): cada um é um número de frota, geralmente de 4 dígitos. Exibida unida por barra, ex.: **2856/1365**; vai de 3 a 16 dígitos no total (rodotrem: 3012/1402/1530/1611). Não usa placa |
| **Quantidade de pallets** | Novo (digitado; futuramente vindo do módulo de pallets) |
| **Filial** | Pré-preenchida com a filial do fornecedor; pode ser trocada; opção "Nenhuma" |
| Observações | |
| Enviar e-mail | Conforme o modo configurado no Admin (ver [§10.4](#104-modos-de-envio)) |

### 9.2 E-mail de transferência

| Situação | Destinatários |
|---|---|
| Sempre | **E-mails fixos** |
| Com filial selecionada | Em cópia: **comerciais do fornecedor** + **e-mails da filial** |

- **Anexos:** protocolo de carga, DANFEs, XMLs e fotos. O Admin define quais tipos vão por padrão; o usuário pode desmarcar antes de enviar.
- **Configuração do e-mail ao criar a transferência**, igual à do lançamento: ligar/desligar o envio (conforme o modo do Admin), **destinatários e cópias editáveis** (os fixos não saem), **assunto**, **mensagem adicional**, **anexos marcáveis** com o tamanho de cada um, **link da filial** (liga/desliga), **assinatura**, **enviar agora ou agendar** e **prévia ao vivo**.
- Reagendamento, cancelamento e entrega mostram a mesma configuração resumida (destinatários editáveis, anexos, assinatura e prévia) antes de responder na conversa.
- No Painel Admin, o modelo da transferência define: modo de envio, cópia aos comerciais e à filial, anexos padrão, link da filial e o prazo dele, assunto e texto.

### 9.3 Histórico na mesma conversa

- **Reagendamento**, **cancelamento** e **entrega** geram resposta **na mesma conversa de e-mail** da transferência ("Re: Transferência TR-000123 · …").
- A tela da transferência mostra a **linha do tempo** completa: criação, e-mails, reagendamentos, cancelamento, entrega e comprovantes.

### 9.4 Registro da entrega

- Feito por usuários com a permissão **"Registrar entrega"**, ou pela **própria filial, por link** (abaixo).
- Comprovantes **opcionais**: **canhoto assinado** e **comunicado** (vários arquivos).
- As notas passam para **Devolvido**.

**Confirmação de entrega pela filial, por link:**

- O e-mail da transferência leva um **link exclusivo** daquela transferência.
- A filial abre o link **sem login**, envia **fotos do canhoto e do comunicado** e confirma a entrega (data e nome de quem recebeu).
- O link vale só para aquela transferência, **expira** (prazo configurável no Admin) e pode ser **revogado**.
- Configurável no Admin: a confirmação **registra a entrega direto** ou **fica aguardando validação** de um usuário da Matriz.
- A confirmação aparece na linha do tempo como "confirmada pela filial via link".

### 9.5 Conferência por bipagem

Conferência da carga de uma transferência antes do despacho, por leitura de código de barras.

- **Não é obrigatória.**
- Funciona no **celular** (câmera), no **coletor** (leitor embutido) e no **computador** com leitor USB. A tela de conferência é pensada para toque.
- **Funciona sem internet:** se a conexão cair no meio da conferência, as leituras ficam guardadas no aparelho e são enviadas quando ela voltar.
- Usa as preferências do usuário de **som e vibração** e **leitura contínua** (ver [§16.2](#162-uso-no-dia-a-dia)).

#### Etiqueta sorter da Havan

Padrão **exigido pela Havan** de todos os fornecedores. A mercadoria **sempre volta na caixa com a etiqueta** (em cerca de 1% dos casos a peça cai da caixa).

| Elemento | Exemplo | O que identifica |
|---|---|---|
| **QR Code** | `305B03234784464000000B7E` (só esse texto) | **A caixa, de forma única.** Código GS1 EPC SGTIN-96: GTIN da caixa + **número de série** (no exemplo, 2942) |
| **Código de barras** | `17896459704572` | O **tipo de caixa** do produto (GTIN-14). Igual em todas as caixas do produto. É o mesmo GTIN contido no QR |
| Código Havan + variação | `445612` · Variação 1 | O produto, no mesmo formato do `cProd` das NFDs (`445612-1`) |
| Embalagem | `6 PC` | Peças por caixa (não está codificado; só impresso) |
| Pedido, referência, fornecedor, sequência | `2026-78133` · `13368.2.2.H` | Dados de apoio |

#### Como funciona

1. O operador bipa o **QR** de cada caixa. O **código de barras** também é aceito.
2. O sistema decodifica o QR (GTIN + série) e identifica o produto pelo **catálogo do fornecedor** ([§6.6](#66-catálogo-de-produtos)): GTIN → código Havan + variação + peças por embalagem.
   - **Primeira vez** que um GTIN aparece: o usuário escolhe o item da NFD e confirma as peças por caixa. Nas próximas, é automático.
3. Calcula **caixas × peças por caixa** e compara com a quantidade da NFD, **item por item**, mostrando **falta e sobra**.
4. O QR é único por caixa: o sistema **avisa quando a mesma caixa é bipada duas vezes** e não conta de novo.
5. **Peças fora da caixa** (o ~1% que cai): o usuário informa a quantidade manualmente no item, e o lançamento manual fica identificado na conferência.
6. **Divergência não bloqueia a saída**, mas o sistema avisa e a registra na linha do tempo da transferência.


### 9.6 Protocolo de notas entregues

- **Não existe cadastro de "carga".** Cada transferência continua sendo de um fornecedor, com a frota e o motorista dela.
- Na tela de transferências, o usuário **seleciona uma ou várias** e clica em **"Gerar protocolo"**.
- O sistema monta **um protocolo único**: as transferências do mesmo veículo ficam na mesma linha, e cada fornecedor aparece com as suas NFDs.
- Se as transferências selecionadas tiverem **frotas ou datas diferentes**, o sistema avisa antes de gerar. A frota é comparada pela composição inteira (cavalo e reboques).
- A coluna **Frota** mostra a composição completa (ex.: 2856/1365) e não quebra linha, mesmo no rodotrem.
- O protocolo gerado fica registrado na **linha do tempo** de cada transferência incluída.

---

## 10. E-mails

### 10.1 Envio

- **Gmail API**, usando a conta que já envia hoje (limite de **500 e-mails/dia**).
- A conta é **autorizada uma única vez pelo Admin** no painel, separada do login dos usuários.
- O app OAuth precisa estar **Em produção**: no modo Teste a autorização expira em 7 dias e o envio para.

### 10.2 Tipos de e-mail

| E-mail | Destinatários | Quando |
|---|---|---|
| **NFD** | E-mails fixos + comerciais do fornecedor (+ contatos do fornecedor em cópia, se configurado) | Lançamento |
| **Transferência** | E-mails fixos (+ comerciais + filial em cópia, se houver filial) | Criação da transferência |
| **Reagendamento / Cancelamento / Entrega** | Mesmos da transferência, **na mesma conversa** | Ao ocorrer |
| **Venda** | Configuráveis no Admin | Baixa para venda |
| **Reabertura** | Configuráveis no Admin | Reabertura |
| **Alertas** | Configuráveis (ver [§11](#11-alertas-e-notificações)) | Agendado |

### 10.3 Conteúdo e anexos

**Modelo do e-mail de NFD** (aprovado por enquanto; pode mudar na rodada de design). Protótipos em `docs/prototipos/` (1 nota e 20 notas).

- **Assunto padronizado:** `NFD Avaria · FORNECEDOR · 1 nota · R$ 11.283,75`. Quando o e-mail é dividido, o assunto **não muda**: a parte 2 sai como resposta (`Re: …`) na mesma conversa, e o "Parte 1 de 2" aparece no texto de prévia e no corpo. Assim as partes ficam juntas na caixa de entrada (Gmail e Outlook agrupam pelo assunto) e no histórico do sistema, ligadas ao mesmo lançamento.
- **Texto de prévia** da caixa de entrada: tipo, quem lançou, peças, volumes e valor.
- **Cabeçalho claro:** logo, código do lançamento (ex.: `LAN-000123`), data e hora.
- **Fornecedor em destaque:** nome e CNPJ (sem o código Havan), quem lançou, filial e comercial.
- **Resumo:** notas, peças, volumes, peso bruto e valor total. O valor total aparece **uma única vez**.
- **Até 5 notas** (limite configurável): um bloco por nota, com NF de origem, % devolvido, data de emissão, motivo da NFD, observação do lançamento, até 3 itens do XML ("+ N itens"), volumes, peso, pallets e lista de anexos.
- **Acima de 5 notas:** tabela compacta (nota, tipo, peças, volumes, valor), com o produto principal e o motivo abaixo do número, mais um resumo dos anexos.
- **Subtotal por tipo** só quando houver tipos diferentes no mesmo e-mail.
- **Aviso de notas sem fotos** (faltas não entram no aviso).
- **Assinatura** do usuário dentro do corpo do e-mail.
- **Sem botão** "Abrir no sistema".
- No **celular**, o resumo vira duas colunas e a tabela esconde peças e volumes.

**Visual "Simples"** (segunda opção, aprovada pelo usuário em 22/10/2026; escolhida em Painel Admin › Modelos e envio › "Visual do e-mail"; o padrão continua o de cima, "Cartões"). Assunto, prévia, textos editáveis, anexos, divisão em partes e aviso do ambiente de testes são os mesmos. Diferenças:

- Código do lançamento, data e hora em texto simples no topo (sem a pílula).
- Faixa azul com o tipo, o fornecedor, o valor total e, numa linha, notas, peças, volumes, pallets e peso bruto (sem os quadros do resumo). O subtotal por tipo, quando houver tipos diferentes, vira uma linha na faixa.
- Abaixo da faixa: CNPJ, filial e comercial. **Sem "Lançado por"** (quem lançou está na assinatura e no remetente).
- Cartão da nota só com contorno: número, valor, **"NFO"** (NF de origem) e data de emissão, **sem o % devolvido**, motivo, "Obs." e até 3 itens; embaixo, volumes e pallets, **sem o peso da nota** (fica só no total) e sem a lista de anexos. O tipo aparece em cada cartão só quando o e-mail mistura tipos.
- Acima do limite de notas: tabela só com divisórias (nota com o tipo ao lado, peças e valor) e linha "Total" no fim.
- Anexos uma única vez, no fim ("Em anexo"), seguidos do aviso de notas sem fotos e das observações, em texto simples (sem caixas coloridas).

**Regras gerais:**

- **E-mail de NFD:** anexa **fotos, PDF do DANFE e XML** de cada nota, além do comunicado de retorno quando houver. **Cada tipo de anexo (fotos, PDF do DANFE, XML) pode ser ligado ou desligado no Painel Admin.**
- **Assinatura** do usuário em imagem.
- **Modelos** (assunto, texto, layout) **separados por tipo de e-mail** e por tipo de nota, editáveis no Admin.
- **Limite de 25 MB por mensagem** (~18 MB de arquivos): fotos comprimidas e, se ainda passar, o e-mail é **dividido em partes** ("Parte 1 de 2"), todas na **mesma conversa**.
- **Histórico de envios** consultável, e aviso de "já enviado".
- Envio **agendado** disponível para o e-mail de NFD.

### 10.4 Modos de envio

Configurados no Admin **para cada tipo de e-mail** (NFD, transferência, reagendamento, cancelamento, entrega, venda, reabertura):

| Modo | Comportamento |
|---|---|
| Sempre enviar | Não aparece opção; o e-mail sempre sai |
| Opcional, marcado por padrão | "Enviar e-mail" aparece marcado |
| Opcional, desmarcado por padrão | "Enviar e-mail" aparece desmarcado |

---

## 11. Alertas e notificações

### 11.1 Tipos de alerta

Cada tipo tem configuração própria no Painel Admin.

| Tipo | O que avisa | Frequência padrão |
|---|---|---|
| **Nota parada (atraso)** | Notas pendentes além do prazo | Diário |
| **Transferência vencida** | Transferências que passaram da data de agendamento sem entrega registrada | Diário |
| **Relatório diário** | PDF do dia | Diário, em horário definido |
| **Relatório semanal** | PDF da semana | Semanal, em dia e horário definidos |
| **Relatório mensal** | PDF do mês | Mensal, em dia definido |
| **Relatório de pendentes** | Retrato das notas pendentes | Configurável |
| **Cadastro incompleto** | Fornecedores criados automaticamente sem filial ou e-mails | Diário |
| **Falhas do sistema** | E-mail que não saiu, Meu DANFE sem saldo, erro de integração, armazenamento acima de 80% | Na hora |

**Configurável em cada tipo:**

- Ligado ou desligado.
- **Destinatários**, combinando: usuários específicos, todos os usuários de um **cargo**, e-mails fixos, comerciais do fornecedor, e-mails da filial do fornecedor e e-mails avulsos.
- Frequência e horário (diário, semanal, mensal, dia da semana, hora).
- Modelo do e-mail (assunto e texto).
- Não enviar quando não houver nada a avisar.

### 11.2 Nota parada: regras por fornecedor

- **Padrão geral** configurável no Admin.
- **Por fornecedor**, sobrescrevendo o padrão:
  - prazo em dias;
  - prazo diferente **por tipo** (falta, avaria, rejeição);
  - desligar o alerta;
  - frequência.
- Os **destinatários são os mesmos para todos os fornecedores** (os do tipo "Nota parada"): se a nota está atrasada, ela ainda não saiu da Matriz.

**Transferência vencida:** prazo **único e geral**.

### 11.3 Central de notificações (por usuário)

- Sininho no sistema. Cada usuário escolhe sobre o que quer ser avisado (NFD nova, e-mail com falha, prazo vencendo…) e se quer receber também por e-mail ou num resumo diário.
- **Quem recebe cada tipo de aviso:** o sistema define um padrão pela permissão (ex.: NFD nova para quem consulta); o Admin pode trocar, por tipo, por cargos e usuários escolhidos. Menções vão sempre para o mencionado (decisão do usuário, 20/10/2026).

---

## 12. Relatórios e PDFs

**Relatórios:** diário, semanal, mensal, por fornecedor (por CNPJ ou agrupado por empresa), por tipo de nota, **por tipo de frete** (cobrados × cortesia, com valores), pendentes e faltas.

| PDF | Gerador |
|---|---|
| **Relatórios** acima | **Cloudflare Browser Rendering** (principal) e **PDFShift** (reserva) |
| Demais documentos (lista abaixo) | No **navegador** |

**Documentos gerados no navegador:** são mantidos **todos** os que o sistema atual gera assim:

| Documento | Uso |
|---|---|
| Documento de carga da **transferência** | Acompanha a carga para a filial |
| Documento de carga da **venda** | Acompanha a mercadoria vendida |
| Protocolo de notas entregues ([§9.6](#96-protocolo-de-notas-entregues)) | Data e tabela **Frota · Motorista · Cliente**, em que o cliente é o fornecedor seguido das suas **NFDs** (ex.: "GALLO: 24305"), e assinatura do recebedor. Pode reunir transferências de **vários fornecedores** levadas no mesmo veículo |
| **Comunicado de retorno de produtos** | Em **toda devolução em que a mercadoria volta** ao fornecedor. Gerado por transferência, já preenchido (fornecedor, NFDs, data), em papel timbrado. Vai com o motorista e **volta assinado e carimbado** como comprovante da entrega ([§9.4](#94-registro-da-entrega)). Texto em modelo editável no Admin. **Layout igual ao modelo atual da Transben:** o papel timbrado (imagem trocável no Admin, em Empresas emissoras) vai de fundo e o sistema preenche data, fornecedor e NFDs nas mesmas posições. Quando o caso vira **débito**, outro setor dá continuidade fora do sistema |
| **Ficha 002 – Depósito** | Identifica a mercadoria no depósito: fornecedor, chegada no depósito, NFD, volumes, paletes e marcação Sobra / Devolução / Venda. Impressa **já preenchida** no lançamento, com **código de barras da NFD**, marcando Devolução ou Venda. A opção **"Sobra"** (sobra de mercadoria na paletização, no fluxo direto) **não é tratada pelo sistema** e sai em branco |
| Relação de notas | PDF da lista filtrada/selecionada |
| Etiqueta de caixa / etiqueta da NF com QR Code | Identificação dos volumes. Duas opções, escolhidas no Admin: **Zebra ZT230** (térmica, rolo, só preto; o PDF sai no tamanho da etiqueta, uma por página, para o driver da Zebra; resolução **203 ou 300 dpi**) ou **folha A4** em impressora comum (10 etiquetas por folha, com linhas de corte). Tamanho da etiqueta configurável |

- O PDF de relatório tem que sair **idêntico** nos dois geradores: os dois recebem o mesmo HTML, com CSS, fontes e imagens embutidos, tamanho de página e margens definidos por CSS.
- PDFs de relatório gerados ficam **guardados**: baixar de novo não gasta outra conversão.
- Cabeçalho, rodapé, logo e cores dos relatórios configuráveis no Admin.
- **Exportação** de listas em Excel, CSV ou PDF (formato padrão escolhido por usuário).
- **Exportação para outros setores** (ex.: débitos e cálculo de frete): todos os detalhes disponíveis, e o usuário **escolhe quais campos** vão no arquivo. As seleções podem ser salvas para reutilizar.

---

## 13. Dashboard e Modo TV

Todos os números são **clicáveis**: abrem a lista das notas que formam aquele número, já filtrada.
**Filtros:** período, fornecedor ou empresa (raiz do CNPJ), filial e tipo de nota.
Cada usuário escolhe quais blocos aparecem, a ordem e o período padrão ([§16](#16-personalização-por-usuário)).

### 13.1 Situação agora

| Bloco | Conteúdo |
|---|---|
| **Precisa de atenção hoje** | Lista de tarefas com atalho para resolver: notas sem fotos, transferências entregues sem comprovante, cadastros incompletos, e-mails com falha |
| **Pendentes** | Quantidade, valor, peças, volumes e pallets, por tipo |
| **Em transferência** | Quantidade e valor, com destaque para as vencidas |
| **Notas paradas** | Atrasadas pela regra de cada fornecedor |
| **Prazo vencendo** | Notas que vão estourar o prazo nos próximos dias (padrão 3, configurável), para agir antes do atraso |
| **Tempo em armazenagem** | Faixas 0–7, 8–15, 16–30 e mais de 30 dias |
| **Agenda de transferências** | Agendadas para hoje e para os próximos 7 dias, por filial |
| **Falhas** | E-mails não enviados, erros de integração |

### 13.2 Análise do período

| Bloco | Conteúdo |
|---|---|
| **Movimento** | Lançadas, devolvidas, vendidas, arquivadas (faltas) e reabertas, por tipo |
| **Tendência** | Entradas × saídas mês a mês (12 meses) |
| **Tempo médio** | Da entrada até a devolução, e por etapa (lançamento → transferência → entrega) |
| **Por fornecedor** | Ranking por quantidade, valor e tempo médio; prazo cumprido × estourado |
| **Motivos** | Principais motivos de avaria e de venda |
| **Produtos** | Produtos que mais voltam (catálogo) |
| **Avarias por categoria** | Pela categoria da etiqueta sorter (ex.: Utilidades domésticas) |
| **Por filial** | Transferências e entregas |
| **Fretes** | Cobrados × cortesia, com valores |
| **Conferência** | % de transferências conferidas e taxa de divergência |
| **Faltas localizadas no CD** | Faltas que eram mercadoria esquecida na Transben × faltas do fornecedor |
| **Taxa de reabertura** | % de notas reabertas |
| **Entradas por dia da semana** | Mapa de calor por dia e horário |
| **Comparativo com o mês anterior** | Mês atual × mês anterior, com variação em % (e período escolhido × período anterior equivalente) |
| **Conquistas do mês** | Mantidas do sistema atual |

### 13.3 Ficha do fornecedor

Painel resumido de **um fornecedor**, aberto pelo cadastro, pelo ranking ou por qualquer lista:

- notas em aberto (por status e tipo) e valor;
- histórico de devoluções e tendência;
- tempo médio até a devolução e prazo cumprido × estourado;
- principais motivos e produtos que mais voltam;
- transferências recentes e próximas;
- outras unidades da mesma empresa (raiz do CNPJ).

### 13.4 Metas

- Metas configuráveis no Admin (ex.: tempo médio até a devolução ≤ 15 dias; no máximo 50 notas pendentes).
- O indicador fica verde ou vermelho, com barra de progresso.

### 13.5 Só no Painel Admin

- **Produtividade por usuário:** notas lançadas, transferidas e conferidas por pessoa.
- **Consumo dos serviços:** consultas ao Meu DANFE no mês e custo em R$; e-mails por dia × limite de 500; espaço de armazenamento × limite; PDFs gerados.

### 13.6 Modo TV

- **Acesso por link exclusivo**, que mostra só o Modo TV; o Admin gera e **revoga** o link.
- Tela cheia, letras grandes, tema escuro.
- **Alterna** entre os painéis escolhidos no Admin, com intervalo configurável; **atualiza sozinho**.
- Relógio e data fixos, **aviso geral** do Admin e painel **"saídas de hoje"** (agenda de transferências).
- **Valores em R$ aparecem** normalmente.

---

## 14. Demais funções mantidas do sistema atual

| Função | Situação |
|---|---|
| **Baixa para Venda** | Mantida (ver [§8.2](#82-baixa-para-venda)) |
| **Conferência por bipagem** | Mantida e melhorada: compara com as notas (ver [§9.5](#95-conferência-por-bipagem)) |
| **Agendamento de e-mail** | Mantido |
| **Comunicado de retorno** e **modelos por tipo** | Mantidos |
| **Aviso de "já enviado"** | Mantido |
| **Reabertura** (com motivo, em lote) | Mantida (ver [§8.3](#83-reabertura)) |
| **Lixeira** com restauração | Mantida |
| **Alertas** | Adaptados: configuráveis por tipo de alerta, com prazos por fornecedor |
| **Dias em armazenagem** | Mantido, **mais quantidade de pallets** |
| **Busca global** | Mantida |
| **Auditoria** (histórico de alterações) | Mantida |
| **Backup** | Mantido (export periódico do banco) |
| **Dashboard** | Mantido |
| Aprovação de lançamento pelo **Telegram** | **Removida** |

**Funções novas** (não existem no sistema atual):

| Função | Onde |
|---|---|
| Confirmação de entrega pela filial, por link | [§9.4](#94-registro-da-entrega) |
| Bloqueio de NFD duplicada (sem bloquear NF de venda repetida) | [§7](#7-lançamento-de-nfds) |
| Fotos com carimbo (data, hora, NFD) | [§7](#7-lançamento-de-nfds) |
| **Instalar como aplicativo** no celular e no coletor (ícone na tela inicial, tela cheia, sem loja) | [§18](#18-infraestrutura-limites-e-custos) |
| Conferência sem internet | [§9.5](#95-conferência-por-bipagem) |
| **Comentários com menção** (@usuário) em NFDs e transferências, com aviso na central de notificações | Telas da NFD e da transferência |
| Exportação para outros setores, com escolha dos campos | [§12](#12-relatórios-e-pdfs) |

---

## 15. Pallets e armazenagem (estacionado)

**Decidido:**

- Quantidade de pallets informada **no lançamento**, **não obrigatória**.
- Serve para **controle** e para **cobrança de armazenagem**.
- **Freetime:** dias de armazenagem sem cobrança. Há um **padrão geral** no Admin e cada fornecedor pode ter o **seu próprio** freetime. Conta em dias corridos.

**Proposta em análise** (não aprovada):

- Pallet como item cadastrado, com código (`PLT-000123`) e etiqueta com código de barras.
- No lançamento: "novo pallet" ou "adicionar a pallet existente" (só pallets abertos do mesmo fornecedor).
- Um pallet pode ter várias NFDs, e uma NFD pode ocupar vários pallets.
- Armazenagem = pallets × dias, sem contar o mesmo pallet duas vezes.
- Bipar a etiqueta do pallet na conferência confere todas as NFDs dele.
- Saída parcial exige desmembrar o pallet.

🟡 **A definir:** forma de cálculo (pallet/dia, pallet/mês…), valor igual ou por fornecedor, a partir de quando o freetime conta, NFD sem pallet, e se o sistema só calcula/relata ou gera cobrança.

---

## 16. Personalização por usuário

Preferências salvas **na conta** (valem em qualquer computador). O Admin define o padrão e pode travar qualquer opção.

### 16.1 Layout e aparência

| Opção | Escolhas |
|---|---|
| Posição do menu | Lateral ou no topo (padrão para usuários novos: **lateral expandido**, alterável pelo Admin) |
| Modo do menu | **Expandido** · **Recolhido** (só ícones) · **Oculto** |
| Tema | Claro · escuro · automático (o usuário ativa na conta) |
| Cor de destaque | Paletas prontas ou cor livre, com ajuste automático de contraste |
| Densidade | Confortável ou compacta |
| Tamanho da fonte | Pequena · normal · grande |
| Alto contraste | Liga/desliga |
| Animações | Ligadas ou reduzidas |
| Tela inicial | Dashboard, lançamento, notas… |

**Menu oculto:**

- **Lateral:** abre ao encostar o mouse no canto esquerdo; fecha ao tirar.
- **Topo:** desce ao encostar o mouse na borda de cima; sobe ao tirar.
- Atraso para abrir (~0,15 s na lateral, ~0,25 s no topo, por causa das abas do navegador) e para fechar (~0,3 s).
- Abre **por cima** do conteúdo, sem empurrar a tela.
- Botão de **fixar** 📌 e atalho de teclado (ex.: `Ctrl + B`).
- Em celular e tablet: botão ☰.

### 16.2 Uso no dia a dia

| Opção | Descrição |
|---|---|
| Favoritos no menu | Fixar telas no topo, reordenar e esconder itens |
| Visualização das listas | Tabela ou **quadro por status** (Kanban) |
| Detalhes da NFD | Painel lateral, janela ou página inteira |
| Som e vibração na leitura | Bipe diferente para leitura certa e errada |
| Leitura contínua | Após ler um código, já fica pronto para o próximo |
| Dashboard personalizável | Blocos, ordem e período padrão |
| Tabelas | Colunas visíveis e ordem, itens por página, cabeçalho fixo, linhas zebradas, quebra de texto, primeira coluna fixa |
| **Visões salvas** | Filtros + colunas + ordenação com nome; cada um ordena, renomeia e exclui as suas e esconde as publicadas. Publicar para um cargo ou para todos exige a permissão **Publicar visões** |
| Avisos na tela | Posição e tempo visível |
| Atalhos de teclado | Ver e alterar os atalhos (ver **atalhos globais** abaixo) |
| Central de notificações | Ver [§11.3](#113-central-de-notificações-por-usuário) |
| Prévia ao passar o mouse | Resumo da NFD ao passar o mouse no número (liga/desliga) |
| Exportação padrão | Formato e colunas |

### 16.3 Atalhos globais

Funcionam em **qualquer tela**. Valores iniciais definidos pelo sistema; cada usuário altera os seus a seu gosto (sem padrão do Admin; decisão do usuário, 20/10/2026):

| Atalho | Ação |
|---|---|
| `Ctrl + K` | Busca rápida (notas, fornecedores, transferências, telas) |
| `Ctrl + B` | Abrir/fechar o menu |
| `Alt + L` | Novo lançamento |
| `Alt + T` | Nova transferência |
| `Alt + C` | Conferência |
| `Alt + D` | Dashboard |
| `Alt + N` | Central de notificações |
| `?` | Lista de todos os atalhos |
| `Esc` | Fechar janela ou painel aberto |
| `J` / `K` | Nas listas: próxima / anterior |
| `Enter` | Nas listas: abrir o item selecionado |
| `X` | Nas listas: marcar / desmarcar |
| `F` | Nas listas: filtrar |

---

## 17. Painel Admin

Além de todas as regras de negócio já citadas, o Admin configura:

| Área | Conteúdo |
|---|---|
| **Identidade do sistema** | Logo, nome, ícone da aba, cor padrão, imagem da tela de login. 🟡 Identidade visual da Transben a definir (a paleta **BD-2** do sistema atual **não** será usada) |
| **Cores de status e de tipo** | Iguais para todos, com verificação de legibilidade |
| **Visual dos documentos** | Cabeçalho, rodapé, logo e cores de e-mails, PDFs de relatório e etiqueta de pallet (tamanho conforme a impressora) |
| **Organização do menu** | Ordem, agrupamento e módulos ocultos para todos |
| **Aviso geral** | Faixa no topo para recados a todos |
| **Formato de dados** | Casas decimais, formato de data |
| **Padrões dos usuários** | Valores iniciais e **travas** das preferências do [§16](#16-personalização-por-usuário) |
| **Visões publicadas** | Visões salvas publicadas para todos ou para um cargo |
| **Destaques globais** | Regras de cor nas listas (ex.: pendente há mais de 20 dias em vermelho) |
| **Listas editáveis** | Motivos, tipos de frete, nomes exibidos dos status, padrões de texto de classificação |
| **Campos personalizados** | Campos novos em NFDs, fornecedores e pallets, sem alterar o sistema |
| **Sessão** | Tempo de inatividade e "manter conectado" |
| **E-mails** | E-mails fixos, modelos por tipo, modos de envio, anexos padrão da transferência, padrão de cópia para contatos do fornecedor |
| **Alertas** | Configuração de cada tipo de alerta (destinatários, frequência, modelo), padrão de nota parada e prazo de transferência vencida |
| **Retenção** | Prazo de guarda das fotos (exclusão automática após o prazo) |
| **Fotos** | Conteúdo do carimbo gravado nas fotos |
| **Confirmação pela filial** | Tudo configurável: link ligado/desligado, prazo de expiração (padrão **7 dias**), lembrete à filial (padrão **2 dias** depois da data agendada) e repetição, comprovantes exigidos (padrão **pelo menos 1 foto**), se exige validação da Matriz (padrão **sim**) e quais cargos validam |
| **Integrações** | Meu DANFE, PDFShift, conta Gmail, R2 (chaves criptografadas) |
| **Webhooks de saída** | Endereços externos avisados quando algo acontece no sistema (ver [§17.1](#171-webhooks-de-saída)) |
| **Armazenamento** | Painel de espaço usado, com aviso a partir de 80% |
| **Usuários e cargos** | Ver [§5](#5-acesso-usuários-e-cargos) |

### 17.1 Webhooks de saída

Permitem que outras ferramentas (n8n, sistema de outro setor, ERP…) **reajam aos eventos do sistema sem alterar o sistema**. Não há nenhuma automação externa prevista hoje; é uma porta aberta para o futuro.

**Eventos disponíveis:**

| Evento | Quando |
|---|---|
| NFD lançada | Nota registrada no lançamento |
| E-mail de NFD enviado | Envio concluído (ou falhou) |
| NFD arquivada / localizada no CD | Fluxo da NFD de falta |
| Transferência criada | Nova transferência |
| Transferência reagendada / cancelada | Alteração da transferência |
| Conferência concluída | Com ou sem divergência |
| Entrega registrada | Pela Matriz ou confirmada pela filial via link |
| Venda registrada | Baixa para venda |
| Nota reaberta | Reabertura |
| Fornecedor criado | Inclusive os criados automaticamente como "cadastro incompleto" |

**Configuração no Painel Admin** (vários webhooks podem coexistir):

- Endereço (URL), nome, ligado ou desligado.
- **Quais eventos** cada endereço recebe.
- **Chave secreta** para assinatura das mensagens, para o destino confirmar que vieram do sistema.
- **Teste de envio** com uma mensagem de exemplo.
- **Histórico de entregas**: data, evento, resposta do destino, sucesso ou falha.
- **Novas tentativas automáticas** quando o destino não responder (com intervalos crescentes) e **reenvio manual** pelo histórico.

**Conteúdo da mensagem:**

- Formato JSON com: nome do evento, data e hora, identificador único, quem fez a ação e os **dados principais** do registro (ex.: NFD, fornecedor, tipo, valor, status).
- **Sem anexos** e só com os dados necessários (LGPD, [§19.4](#194-proteção-de-dados-lgpd)).
- Formato com **número de versão**, para mudanças futuras não quebrarem quem já usa.

**Ambiente de testes:** tem seus próprios webhooks, separados da produção.

---

## 18. Infraestrutura, limites e custos

### 18.1 Stack

| Camada | Escolha |
|---|---|
| Telas | React + Vite + TypeScript |
| Componentes e visual | Tailwind + shadcn/ui |
| Formulários e validação | react-hook-form + zod (mesma validação na tela e no servidor) |
| API | Hono num Cloudflare Worker |
| Banco | Cloudflare D1 + Drizzle ORM (migrações versionadas no Git) |
| Arquivos (fotos, comprovantes, PDFs de relatório) | **Cloudflare R2** |
| Testes | Vitest (lógica) + Playwright (telas) no CI |
| Hospedagem | **Um único Worker** servindo telas e API |
| Uso no celular/coletor | Instalável como aplicativo (PWA), com funcionamento offline na conferência |
| PDFs de relatório | Browser Rendering (principal) + PDFShift (reserva) |
| E-mail | Gmail API |
| Login | Google (OAuth/OpenID) |
| Consulta de notas | Meu DANFE API v2 |

### 18.2 Limites relevantes (planos grátis)

| Recurso | Limite | Uso estimado (400 NFDs/mês) |
|---|---|---|
| Workers | 100 mil requisições/dia · **10 ms de CPU** por requisição | ~2 mil/dia |
| D1 | **500 MB por banco** · 5 GB por conta | ~50 MB/ano (XMLs) |
| D1 escritas | 100 mil/dia | ~500/dia |
| R2 | 10 GB · download grátis · **exige cartão** | depende das fotos e da retenção |
| Browser Rendering | 10 min/dia · 3 navegadores simultâneos | dezenas de PDFs/dia |
| PDFShift | 50 conversões/mês | só reserva |
| Gmail | 500 e-mails/dia · 25 MB por mensagem | ~60/dia |
| Meu DANFE | R$ 0,03 por busca na SEFAZ | ~R$ 12/mês |

### 18.3 Consequências técnicas

- **Sem hash de senha** (login Google) → cabe nos 10 ms de CPU.
- **E-mails com anexos grandes** são montados no **navegador** e só repassados pelo Worker, para não estourar o limite de CPU.
- O D1 **não tem transação interativa**: gravações em várias tabelas usam `batch`.
- **Backup:** o histórico automático do D1 grátis guarda só 7 dias; haverá **export periódico** (ex.: GitHub Actions).
- Sugerido ativar o **aviso de uso** da Cloudflare (ela não tem teto de gasto automático).

---

## 19. Implantação e operação

### 19.1 Migração do sistema atual

- Só as notas **Pendentes** e **Em Transferência** no dia da virada são trazidas, com seus dados e anexos. Fornecedores dessas notas são criados no cadastro (como "cadastro incompleto" quando faltar filial ou e-mails).
- O histórico (devolvidas, vendidas etc.) **não é migrado**: a planilha atual fica como consulta.

### 19.2 Ambiente de testes

- Uma cópia do sistema **separada da produção** (outro endereço, outro banco, outros arquivos), com dados de teste.
- Toda novidade passa primeiro por esse ambiente para aprovação. E-mails do ambiente de testes **não saem** para os destinatários reais.

### 19.3 Entrega em fases

Aprovada:

| Fase | Conteúdo |
|---|---|
| **1. Base e lançamento** | Login Google, cargos e usuários, Painel Admin básico, cadastros (filiais, comerciais, fornecedores, e-mails fixos, empresas emissoras), leitura pelo Meu DANFE, lançamento com fotos, e-mail de NFD, lista e detalhe das notas, busca, migração das pendentes, ambiente de testes, registro de erros |
| **2. Saída da mercadoria** | Transferências, e-mails na mesma conversa, confirmação pela filial por link, conferência (catálogo, sem internet, instalação como aplicativo), documentos no navegador (comunicado, Ficha 002, documentos de carga, protocolo), venda, reabertura, lixeira, comentários |
| **3. Gestão** | Dashboard, relatórios em PDF, alertas por tipo, central de notificações, metas, Modo TV, exportação, personalização completa, ajuda dentro do sistema, webhooks de saída |
| **Depois** | Pallets e armazenagem (quando as regras forem definidas) |

### 19.4 Proteção de dados (LGPD)

Regras aprovadas (recomenda-se uma revisão do jurídico antes da entrada em produção):

| Tema | Regra |
|---|---|
| **Dados pessoais tratados** | Usuários (nome, e-mail, foto do Google, assinatura), motoristas (nome), recebedores (nome, assinatura e RG nos comprovantes), contatos de fornecedores e comerciais (nome, e-mail), fotos |
| **Finalidade** | Somente a operação de logística reversa |
| **Acesso** | Só usuários logados, conforme o cargo. O link da filial dá acesso apenas à própria transferência e expira |
| **Retenção** (configurável no Admin) | Todos os prazos configuráveis em **dias, meses ou anos**. Padrões: fotos **12 meses**; XMLs e comprovantes de entrega **5 anos** (prazo fiscal, mínimo); PDFs de relatório **90 dias**; registros de acesso **12 meses** (mínimo **6 meses**); lixeira **30 dias**; XMLs de notas lidas no lançamento e **nunca lançadas**, **2 dias** (não são documentos da empresa; o prazo fiscal vale só para as notas lançadas); fotos e comunicados enviados num lançamento não concluído, **2 dias**. O prazo das fotos e dos XMLs conta da **última alteração** da nota devolvida ou vendida. As limpezas rodam todo dia às **3h de Brasília**. Abaixo do mínimo legal o sistema não deixa salvar |
| **Usuário desativado** | Nome e e-mail ficam na auditoria; **foto e assinatura são apagadas** |
| **Pedido de exclusão** | O Admin pode **anonimizar** um motorista ou recebedor (o nome vira "Anonimizado" nos registros) |
| **Rastro** | **Toda movimentação ou edição fica na auditoria** (quem, quando, o que mudou). A auditoria também registra quem visualizou, exportou ou baixou dados e arquivos; visualizações e downloads contam como **registros de acesso** (mesmo prazo de guarda) |

### 19.5 Transição

- O sistema novo roda **em paralelo** com o atual por um período antes de a planilha ser desligada (sugestão: **2 semanas**).
- Durante o paralelo, os e-mails saem por **um sistema só**, definido no início, para ninguém receber aviso duplicado.
- Ao final, os números dos dois sistemas são comparados (notas pendentes, em transferência e devolvidas no período) e o atual passa a ser **só consulta**.

### 19.6 Registro de erros

- Mantido do sistema atual: erros de produção viram **issues no GitHub** automaticamente, para investigação.

### 19.7 Ajuda dentro do sistema

- **Todo o sistema tem tutorial de como usar:** cada tela e cada fluxo (lançamento, lista e detalhe das notas, cadastros, Painel Admin, celular e coletor, e o que vier nas fases seguintes) explica como é usado.
- **Tour rápido** no primeiro acesso de cada usuário.
- **Dicas** nas telas (ícone de ajuda nos campos e ações menos óbvios).
- O Admin pode reapresentar o tour para um usuário.

---

## 20. Pontos em aberto

| # | Ponto |
|---|---|
| 1 | **Pallets e armazenagem:** regras de cobrança e aprovação da proposta ([§15](#15-pallets-e-armazenagem-estacionado)) |
| 2 | **Identidade visual** (logo e cores da Transben): **em espera** até existirem os designs das telas |

---

## 21. Fora de escopo

- Reaproveitar código do sistema atual (`Nat8475/De`).
- Paleta visual **BD-2**.
- Aprovação de lançamento pelo **Telegram**.
- Acesso de filiais, fornecedores ou Havan ao sistema.
- Consulta direta à SEFAZ (`NFeDistribuicaoDFe`).
- Validar se a Havan deveria ter emitido NFD ou rejeitado a nota (decisão da Havan).
- Calcular o valor do frete e faturar (feito por outro setor, em outro sistema).
- Sobra de mercadoria na paletização (fluxo direto).
- Tratamento de débito com o fornecedor (outro setor dá continuidade).
- Calendário de dias úteis.
- Abas internas, tela dividida, modo coletor/tablet dedicado (as telas se adaptam ao tamanho, sem um modo à parte) e destaque por regra individual do usuário.

---

## 22. Glossário

| Termo | Significado |
|---|---|
| **NFD** | Nota Fiscal de Devolução, emitida pela Havan para devolver mercadoria ao fornecedor |
| **NF de venda** | Nota do fornecedor para a Havan, transportada pela Transben no fluxo direto |
| **Rejeição** | Recusa da NF de venda inteira pela Havan |
| **Arquivada** | Situação da NFD de falta depois do e-mail: não há mercadoria a devolver, salvo se for localizada no CD |
| **DANFE** | Documento impresso que acompanha a NF-e; tem o código de barras com a chave de acesso |
| **Chave de acesso** | Código de 44 dígitos que identifica a NF-e |
| **Matriz** | Base operacional da Transben em Barra Velha/SC, onde ficam os usuários do sistema e a mercadoria armazenada |
| **Filial** | Unidade da Transben que atende o fornecedor e faz a entrega da devolução |
| **Comercial** | Pessoa da Transben responsável pelo relacionamento com o fornecedor |
| **E-mails fixos** | Lista interna que recebe os e-mails de NFD e de transferência |
| **Transferência** | Programação de devolução: saída da Matriz para a filial, que entrega ao fornecedor |
| **Raiz do CNPJ** | 8 primeiros dígitos do CNPJ; identifica a empresa, juntando matriz e filiais dela |
