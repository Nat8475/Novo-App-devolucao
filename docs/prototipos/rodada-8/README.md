# Rodada 8 · Estados, visões, testes, tablet/coletor e e-mails no escuro — ✅ aprovada

Abra no navegador. Os botões no topo trocam tema, densidade e tamanho da fonte.

| Arquivo | Telas |
|---|---|
| `1-telas-vazias-e-carregando.html` | **Notas sem pendentes** (mensagem positiva, atalho para lançar, últimas movimentadas) · **Filtro sem resultado** (explica o que os filtros escondem) · **Transferências vazias** (fornecedores com notas esperando há mais tempo) · **Dashboard no primeiro acesso** (números zerados e lista "para começar") · **Notas carregando** e **Dashboard carregando** (esqueleto no formato da tela; aviso se demorar) |
| `2-visoes-e-ambiente-de-testes.html` | **Salvar visão** (o que fica salvo, quem vê: só eu, um cargo ou todos; aba, favorito e visão inicial) · **Gerenciar abas** (ordenar, renomear, excluir as minhas, esconder as publicadas) · **Ambiente de testes** (faixa listrada no topo e aviso de para onde vão os e-mails) |
| `3-lancamento-tablet-e-coletor.html` | **Tablet deitado** (menu em trilho de ícones, fotos e pallets grandes para o toque) · **Coletor em pé** (leitura pelo gatilho, completar cada nota, lançar e enviar com os modelos padrão) |
| `4-emails-no-modo-escuro.html` | Simulação de 6 e-mails em dois tipos de modo escuro: **escurece só os fundos claros** (Gmail no Android, Outlook.com) e **inverte tudo** (Gmail no iPhone, app do Outlook) |

## Decisões

1. **Coletor** — ✅ o lançamento no coletor envia com os modelos padrão; a prévia completa do e-mail fica no computador. O modelo do coletor ainda não foi informado: o desenho segue um coletor Android em pé com gatilho de leitura.
2. **Publicar visão** — ✅ publicar para um cargo ou para todos fica com quem tiver a permissão **Publicar visões** (por padrão, só o Administrador).

As duas decisões estão nos requisitos (§5.2, §7 e §16.2).

Imagens das telas aprovadas em `imagens/`.

## E-mails no modo escuro

Na simulação, os 6 e-mails ficam legíveis nos dois modos. Os e-mails pedem tema claro, mas alguns aplicativos escurecem mesmo assim:

- **Escurece só os fundos claros:** os fundos brancos ficam escuros e os textos escuros ficam claros; o bloco azul-marinho e o botão continuam iguais.
- **Inverte tudo:** o bloco azul-marinho fica azul-claro com texto escuro e o botão fica claro. A marca perde cor, mas tudo continua legível.

É uma simulação. A conferência final é enviar os modelos para contas reais (Gmail no Android e no iPhone, Outlook) quando o envio estiver funcionando.

## Ajuste em tela aprovada

- **Transferências (rodada 4):** a lista passava 76 px da tela por causa da frota do rodotrem (`3012/1402/1530/1611`). A frota agora quebra em duas linhas na coluna Motorista e a tabela cabe na tela. Imagem aprovada refeita.
