# Rodada 6 · E-mails e PDFs — aprovada

**Abra o `index.html`**: é o catálogo de **tudo** o que o sistema envia por e-mail (26) e gera em PDF (16), com o momento de cada um, para quem vai e o link para o protótipo. Os já entregues em outras rodadas aparecem lá com a rodada de origem.

## Situação

- ✅ **E-mails (26): aprovados.** Imagens em `imagens/emails/`.
- ✅ **Relatórios em PDF (8): aprovados.** Imagens de cada página em `imagens/relatorios/`.
- 🏷️ **Etiquetas em duas opções (escolha no Admin):** **Zebra ZT230** (`pdf/etiquetas.pdf`) — página do tamanho do rolo (100 × 50 mm no protótipo), uma por página, só preto, 203 ou 300 dpi; e **folha A4** (`pdf/etiquetas-a4.pdf`) — as mesmas etiquetas, 10 por folha, com linhas de corte.
- ✅ **Documentos impressos** (comunicado, Ficha 002 de devolução e de venda, protocolo, documentos de carga, relação de notas, etiquetas Zebra e A4): **aprovados.** Imagens em `imagens/documentos/` (etiquetas da Zebra em 200 dpi, uma imagem por etiqueta).

## Visual escolhido: opção 3 · Resumo em destaque

Aplicado a **todos** os 26 e-mails e aos PDFs: o número principal num bloco azul no topo (rótulo vermelho, título, destaque) e o resto em cartões e linhas arredondadas. A comparação das 3 opções continua em `opcoes/index.html`.

**Exceção: o comunicado de retorno segue o modelo da Transben**, igual ao enviado: o papel timbrado é a mesma imagem de fundo do modelo (curvas, marca d'água e rodapé com contatos) e o texto fica nas mesmas posições: data, fornecedor, título, os dois parágrafos, a NFD (ou NFDs), o carimbo, as linhas de assinatura e o aviso ao motorista. A imagem do timbrado pode ser trocada no Painel Admin (Empresas emissoras).

## O que é novo nesta rodada

**E-mails** (`emails/`, 18):

| Grupo | E-mails |
|---|---|
| Lançamento | NFD **parte 2/2** (continuação dos anexos acima de 25 MB) · **NFD de falta** · **NF rejeitada** · **ambiente de testes** (faixa amarela e redirecionamento) |
| Transferência | **Cancelamento** (resposta na mesma conversa) |
| Alertas e falhas | **Transferência vencida** · **cadastro incompleto** · **e-mail não enviado** · **Meu DANFE sem saldo** · **conta do Gmail desconectada** · **armazenamento acima de 80%** |
| Relatórios agendados | **Diário** · **semanal** · **mensal** · **pendentes** (resumo curto + PDF anexo) |
| Usuários e notificações | **Acesso liberado** · **menção em comentário** · **resumo diário de notificações** |

**PDFs** (`pdf/`, com o HTML de origem em `html/`): todos os 16 documentos em **arquivos PDF A4 de verdade**. São novos o **relatório diário**, **semanal**, **por fornecedor**, **por tipo de nota**, **por tipo de frete**, **de pendentes** e **de faltas**, as **páginas 3 e 4 do mensal** e a **Ficha 002 de venda**. Os documentos da rodada 4 e as páginas 1–2 do mensal (rodada 5) foram reaproveitados sem mudança.

## Mudança em rodada anterior

O e-mail de alerta da rodada 4 juntava nota parada e transferência vencida. Como cada tipo de alerta tem **destinatários próprios**, agora são e-mails separados: o da rodada 4 ficou só com nota parada, e a transferência vencida está aqui.

## Pontos para decidir

1. **Ficha 002 de venda** — faixa de baixo em roxo (cor do status Venda) para diferenciar da devolução no depósito.
2. **Botões nos e-mails internos** — acesso liberado, menção, falhas e resumo têm botão para abrir o sistema (o e-mail de NFD continua **sem** botão, como combinado, porque vai também para fora).
3. **Relatório de pendentes** — agrupado por fornecedor, com subtotal e os dias além do prazo em vermelho.
4. **Fora do design:** o PDF do DANFE vem pronto do Meu DANFE; a etiqueta de pallet espera a regra de pallets.
