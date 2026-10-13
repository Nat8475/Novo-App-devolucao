# Protótipos

Modelos visuais do RMS Transben, aprovados rodada a rodada antes da implementação. **Não são o código final**: servem de referência de layout, textos e comportamento para quem for construir as telas.

Escopo e regras de cada peça: [`../design.md`](../design.md). Regras de negócio: [`../requisitos.md`](../requisitos.md).

## Situação

**Design concluído: rodadas 1 a 8 aprovadas.** Cada rodada tem um `README.md` com o que foi desenhado e as decisões, e uma pasta `imagens/` com as telas aprovadas.

| Rodada | Pasta | O que tem | Telas aprovadas |
|---|---|---|---|
| **1 · Direção visual** | [`rodada-1/`](rodada-1/) | Três direções (login e lista de notas). Escolhida: **A · Frota** | 2 |
| **2 · Design system e estrutura** | [`rodada-2/`](rodada-2/) | Cores nos três temas, tipografia, espaçamento, componentes e o menu funcionando (lateral/topo, expandido/recolhido/oculto) | 11 |
| **3a · Operação** | [`rodada-3a/`](rodada-3a/) | Lançamento (leitura, prévia dos e-mails, resultado, manual, completar com XML, motivo da rejeição do papel) e notas (lista, quadro, detalhe, busca rápida) | 11 |
| **3b · Cadastros** | [`rodada-3b/`](rodada-3b/) | Fornecedores, filiais e comerciais, e-mails fixos e empresas emissoras | 7 |
| **3c · Administração** | [`rodada-3c/`](rodada-3c/) | Usuários e cargos, perfil e preferências, Painel Admin (integrações, modelos de e-mail, listas, identidade), auditoria e histórico de e-mails | 11 |
| **4 · Saída da mercadoria** | [`rodada-4/`](rodada-4/) | Transferências (lista, nova, detalhe, reagendar, entrega, protocolo), página da filial e conferência no celular, aplicativo instalado, venda, reabertura, catálogo, lixeira e exportação | 18 |
| **5 · Gestão** | [`rodada-5/`](rodada-5/) | Dashboard, ficha do fornecedor, relatórios, alertas, notificações, Modo TV, metas, produtividade e consumo, webhooks | 15 |
| **6 · E-mails e PDFs** | [`rodada-6-emails-e-pdfs/`](rodada-6-emails-e-pdfs/) | Catálogo (`index.html`) dos **26 e-mails** e **17 PDFs**: relatórios, comunicado no papel timbrado, Ficha 002, protocolo, documentos de carga, relação de notas e etiquetas (Zebra ZT230 e folha A4) | 26 e-mails · 14 páginas de relatório · documentos |
| **7 · Telas que faltavam e revisão** | [`rodada-7/`](rodada-7/) | Acesso e erros, tour/dicas/atalhos/ajuda, detalhe da NFD em janela e página inteira, aviso de e-mail já enviado, celular para consulta, seções restantes do Painel Admin, painéis restantes do Modo TV e [revisão de acessibilidade](rodada-7/revisao-acessibilidade.md) | 29 |
| **8 · Estados e ajustes finais** | [`rodada-8/`](rodada-8/) | Telas vazias e carregando, salvar e gerenciar visões, ambiente de testes, lançamento no tablet e no coletor, e-mails no modo escuro (simulação) | 17 |

Na raiz desta pasta ficam os dois primeiros protótipos do **e-mail de NFD** (`email-nfd-1-nota.html` e `email-nfd-20-notas.html`), com as imagens em [`imagens/`](imagens/). O visual final dos e-mails é o da rodada 6.

## Como abrir

Abra qualquer `.html` no navegador; não precisa instalar nada. Nas telas do sistema, os botões no topo trocam:

- **tema:** claro, escuro, alto contraste;
- **densidade:** confortável, compacta;
- **fonte:** pequena, normal, grande.

Também dá para abrir direto num modo pela URL: `?tema=escuro`, `?tema=alto-contraste`, `?fonte=grande`.

Cada tela tem 1440 × 900 px (desktop). Telas de celular aparecem dentro de um aparelho; o Modo TV é sempre escuro.

## Padrões que valem para todas as telas

- **Identidade A · Frota:** menu azul-marinho `#17215A`, faixa vermelha `#DB1920` no topo, azul `#3B509E`; títulos em Barlow Condensed e textos em Barlow; ícones Lucide; número da NFD como placa de frota.
- **Status e tipo sempre com texto e cor.** Nomes e cores editáveis no Admin.
- **E-mails e PDFs:** visual "Resumo em destaque" (bloco azul com o número principal). O comunicado de retorno segue o modelo da Transben, com o papel timbrado de fundo.
- **Frota:** cavalo e até 3 reboques, exibida unida por barra (`2856/1365`).
- **Acessibilidade:** contraste AA nos três temas, foco visível, botões desabilitados legíveis, tabelas largas com primeira coluna fixa e aviso de rolagem. Detalhes em [`rodada-7/revisao-acessibilidade.md`](rodada-7/revisao-acessibilidade.md).
- **Dados fictícios.** Notas, fornecedores e pessoas são inventados; nada de XML ou DANFE real.

## Gerador

Os protótipos são gerados por scripts Python em [`_gerador/`](_gerador/) (logo, selo e papel timbrado inclusos; fontes e ícones são baixados com `npm pack`). O [`_gerador/README.md`](_gerador/README.md) explica como gerar cada rodada, converter os documentos em PDF e capturar as imagens (inclusive nos três modos de acessibilidade).

## Ainda em aberto (não bloqueia o design)

- Tamanho do rolo de etiqueta da Zebra ZT230 (protótipo em 100 × 50 mm).
- Nome do sistema, logo em alta qualidade e ícone do aplicativo.
- Modelo do coletor e tamanho da TV do Modo TV.
- Pallets e armazenagem, quando as regras forem definidas.
