# Rodada 2 · Design system e estrutura (direção Frota)

Abra os arquivos no navegador. Em todos há botões no topo para trocar **tema** (claro, escuro, alto contraste), **densidade** (confortável, compacta) e **tamanho da fonte** (A−, A, A+).

| Arquivo | Conteúdo |
|---|---|
| `1-fundamentos.html` | Cores nos três temas (com o contraste de cada texto), cor de destaque do usuário, tipografia, espaçamento e densidade, formas e elevação, movimento |
| `2-componentes.html` | Botões, campos, leitura de código (lançamento e conferência), placa da NFD, tipos e status, visões, filtros e tabela, avisos (inclusive aviso geral e ambiente de testes), painel lateral, janela de confirmação, busca rápida, notificações e estados (vazio, carregando, sem permissão) |
| `3-estrutura.html` | O menu **funcionando**: lateral ou topo, nos modos expandido, recolhido e oculto (encoste o mouse na borda; `Ctrl+B`; alfinete para fixar). Versão de celular com cartões e menu em gaveta |

Decisões desta rodada:

- **Contraste:** todos os textos passam no mínimo AA (4,5:1) nos três temas.
- **Vermelho só da marca:** faixa no topo, aba ativa, indicador do menu. Erros e atrasos usam outro tom; nenhum botão é vermelho de marca.
- **Cor de destaque do usuário:** troca a cor de ação (botão principal, filtro ativo, foco). Só aceita cores com contraste suficiente; o Admin pode travar.
- **Tipografia:** Barlow Condensed (títulos e rótulos) e Barlow (textos e números tabulares).
- **Densidade compacta:** linhas de 56 → 40 px, campos de 40 → 34 px, e a segunda linha (CNPJ, filial) some.
- **Borda ou sombra, nunca as duas:** superfícies do dia a dia têm borda; menus, painéis e janelas têm sombra.
- **Alto contraste:** bordas de 2 px, status com contorno e foco com anel amarelo.

## Imagens da versão aprovada

- [1-fundamentos](imagens/1-fundamentos.png)
- [2-componentes-claro](imagens/2-componentes-claro.png)
- [2-componentes-escuro](imagens/2-componentes-escuro.png)
- [2-componentes-alto-contraste](imagens/2-componentes-alto-contraste.png)
- [3-estrutura-lateral-expandido](imagens/3-estrutura-lateral-expandido.png)
- [3-estrutura-lateral-recolhido](imagens/3-estrutura-lateral-recolhido.png)
- [3-estrutura-lateral-oculto](imagens/3-estrutura-lateral-oculto.png)
- [3-estrutura-topo-expandido](imagens/3-estrutura-topo-expandido.png)
- [3-estrutura-topo-recolhido](imagens/3-estrutura-topo-recolhido.png)
- [3-estrutura-topo-oculto](imagens/3-estrutura-topo-oculto.png)
- [3-estrutura-celular](imagens/3-estrutura-celular.png)
