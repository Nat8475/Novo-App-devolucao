# Notas de exemplo (anonimizadas)

XMLs usados nos testes automáticos da leitura de notas (ver `docs/requisitos.md`, §3 e §4).

São cópias de **NFDs reais emitidas pela Havan**, com os dados do fornecedor e dos produtos trocados por dados fictícios. A estrutura do XML e os valores operacionais foram mantidos exatamente como no original, para o teste se comportar como uma nota real.

## Arquivos

| Arquivo | Tipo esperado | NFD | NF de origem | Fornecedor (fictício) | CNPJ (fictício, válido) |
|---|---|---|---|---|---|
| `nfd-falta.xml` | **Falta** | 3.000.001 | 1001 (série 2) | FORNECEDOR TESTE FALTA LTDA | 11.222.333/0001-81 |
| `nfd-avaria.xml` | **Avaria** | 3.000.002 | 2002 (série 1) | FORNECEDOR TESTE AVARIA LTDA | 22.333.444/0001-81 |

### Valores esperados na extração

| Campo | `nfd-falta.xml` | `nfd-avaria.xml` |
|---|---|---|
| Chave da NFD | `42260979379491002399550010030000011100000014` | `42260979379491002399550010030000021100000020` |
| Chave da NF de origem (`refNFe`) | `42260911222333000181550020000010011200000010` | `42260922333444000181550010000020021200000023` |
| Código do fornecedor na Havan | 90000001 | 90000002 |
| Motivo | (nenhum) | DEVOLUCAO - PRODUTO TROCADO |
| Itens | 5 | 1 |
| % devolvido (`pDevol`) | 2,78 | 100,00 |
| Volumes | 10 PACKS | 75 caixas |
| Peso bruto / líquido (kg) | 165,600 / 145,200 | 234,000 / 232,875 |
| Valor total | R$ 2.916,00 | R$ 11.283,75 |
| Natureza da operação | `DEVOL DE MERCAD PARA FORN/TRANSP(AVARIA)` | `DEVOL DE MERCAD PARA FORN/TRANSP(AVARIA)` |
| Emissão | 16/09/2026 17:30:19 | 18/09/2026 19:55:50 |

As duas notas trazem a **mesma natureza da operação**. O tipo (falta ou avaria) só é identificado pelo texto das informações complementares (`infCpl`). Esse é o caso que os testes precisam cobrir.

## O que foi mantido e o que foi trocado

**Mantido do original:** estrutura completa (inclusive a ordem `protNFe` antes de `NFe`, como vem do Meu DANFE), padrão do texto em `infCpl`, natureza da operação, CFOP, NCM, finalidade, quantidades, unidades, valores, impostos, percentual devolvido, volumes, pesos, datas e os dados públicos da Havan como emitente.

**Trocado por dado fictício:** razão social, CNPJ, IE e endereço do fornecedor; número da NF de origem; código do fornecedor na Havan; código interno ao lado de "TRANSBEN"; descrição, código e variação dos produtos; número e código numérico da NFD; protocolo; dados de contato do responsável técnico.

**Coerência garantida:**

- As chaves de acesso foram **recalculadas** e têm dígito verificador válido. `Id`, `chNFe`, `nNF`, `cNF` e `cDV` batem com a chave.
- Os CNPJs fictícios têm dígitos verificadores válidos.
- O CNPJ do destinatário é o mesmo que está **dentro da chave da NF de origem** (posições 7–20).
- O número da NF de origem no texto de `infCpl` é o mesmo da chave referenciada (posições 26–34).

> Os XMLs não têm assinatura digital, como no original. O `digVal` é fictício.
