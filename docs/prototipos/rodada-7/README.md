# Rodada 7 · Telas que faltavam e revisão de acessibilidade — ✅ aprovada

Abra no navegador. Os botões no topo trocam tema, densidade e tamanho da fonte (o Modo TV é sempre escuro).

| Arquivo | Telas |
|---|---|
| `1-acesso-e-erros.html` | **Acesso não autorizado** (conta Google sem cadastro, o que fazer, tentativa na auditoria) · **Acesso desativado** · **Sessão expirada** (por cima da tela, sem perder o que estava sendo feito) · **Sem permissão** · **Página não encontrada** (com sugestão) · **Erro inesperado** (código para o suporte e aviso de falta de internet) · **Sistema em manutenção** |
| `2-tour-dicas-atalhos-e-ajuda.html` | **Tour do primeiro acesso** (boas-vindas e passo a passo com destaque) · **Dicas nos campos** (ícone ?) · **Lista de atalhos** (tecla ?) · **Meu perfil › Atalhos** (trocar a combinação, aviso de conflito) · **Painel de ajuda** (artigos da tela, rever o tour, novidades) · **Admin: reapresentar o tour** |
| `3-detalhe-da-nfd-e-reenvio.html` | **Detalhe da NFD em janela** · **Detalhe em página inteira** (endereço próprio, itens, fotos, linha do tempo, comentários) · **Aba E-mails da nota** · **Reenviar com aviso de "e-mail já enviado"** |
| `4-celular-consulta.html` | **Notas no celular** (busca, cartões, filtros, detalhe) · **Busca pela câmera** · **Transferências** · **Menu ☰** |
| `5-painel-admin.html` | **Retenção e carimbo das fotos** · **Confirmação pela filial** · **Visual dos documentos** (troca do papel timbrado do comunicado; etiquetas Zebra ou A4, tamanho do rolo, 203/300 dpi) · **Organização do menu** · **Visões publicadas e destaques globais** · **Aviso geral e manutenção programada** |
| `6-modo-tv.html` | Painéis **Por fornecedor** e **Metas** (os dois que faltavam) |

## Decisões da aprovação

1. **Acesso não autorizado** — mostra só "fale com o administrador", sem nome nem e-mail do administrador.
2. **Retenção** — prazos sugeridos aceitos, todos configuráveis em dias, meses ou anos (fotos 12 meses, comprovantes e XMLs 5 anos, PDFs de relatório 90 dias, registros de acesso 12 meses, lixeira 30 dias). Abaixo do mínimo legal o sistema não deixa salvar.
3. **Confirmação pela filial** — tudo configurável: link, prazo (7 dias), lembrete (2 dias) e repetição, comprovantes (pelo menos 1 foto), validação da Matriz (ligada) e cargos que validam.
4. **Celular** — só para consulta (notas, transferências, conferência e avisos). Lançamento, Admin e relatórios continuam no computador.
5. **Atalhos nas listas** — `J`/`K` para andar, `Enter` para abrir, `X` para marcar e `F` para filtrar, acrescentados aos atalhos globais da §16.3.

Imagens das telas aprovadas em `imagens/`.

## Revisão de tema escuro, alto contraste e fonte grande

Todas as telas das rodadas 3a a 7 foram capturadas nos três modos (273 telas) e revisadas uma a uma. O que foi encontrado e corrigido está em [`revisao-acessibilidade.md`](revisao-acessibilidade.md).
