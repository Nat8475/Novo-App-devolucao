"""Rodada 6 · Página de comparação: o visual atual e as três opções, lado a lado, em e-mails e PDFs.

Uso: python3 opcoes_indice.py <pkgs> <logo.png> <pasta opcoes>
"""
import os
import sys

import rodada2 as r2

OUT = sys.argv[3]

VARIANTES = [
    ('Atual', 'O que foi entregue nas rodadas 4 a 6: faixa azul fina no topo, texto em Arial, cartões claros.',
     'Discreto e já aprovado no e-mail de NFD', 'Fica mais distante das telas do sistema'),
    ('Opção 1 · Faixa Frota', 'Cabeçalho azul-marinho com o logo numa placa branca e a faixa vermelha, títulos condensados em caixa alta e números de NFD em “placa”, igual às telas.',
     'A mais parecida com o sistema; reconhecível na caixa de entrada', 'Usa mais tinta na impressão (cabeçalho e rodapé escuros)'),
    ('Opção 2 · Documento', 'Visual de documento fiscal: campos em caixas com rótulo pequeno, tabelas com grade, seções numeradas e quase sem cor.',
     'A que melhor imprime e fotocopia; leitura de “papel oficial” para o fornecedor', 'Mais séria e densa; no celular parece formulário'),
    ('Opção 3 · Resumo em destaque', 'O número principal (valor, data de saída, quantidade) num bloco azul no topo e o resto em cartões arredondados. Pensada primeiro para o celular.',
     'Entende-se em 2 segundos, mesmo no celular', 'Tabelas viram cartões: menos compacta com muitas notas'),
]

EMAILS = [('E-mail de NFD', '../../email-nfd-1-nota.html', 'nfd'), ('E-mail de transferência', '../../rodada-4/emails/email-transferencia.html', 'transferencia'),
          ('E-mail de alerta', '../../rodada-4/emails/email-alerta.html', 'alerta')]
PDFS = [('Comunicado de retorno', '../html/comunicado-de-retorno.html', '../pdf/comunicado-de-retorno.pdf', 'comunicado'),
        ('Documento de carga', '../html/documento-de-carga-transferencia.html', '../pdf/documento-de-carga-transferencia.pdf', 'carga'),
        ('Relatório mensal (pág. 1)', '../html/relatorio-mensal.html', '../pdf/relatorio-mensal.pdf', 'mensal')]

CSS = '''
.wrap{max-width:1240px}
.vars{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:6px}
.var{background:var(--surface);border:var(--border_w) solid var(--line);border-radius:var(--r-l);padding:14px 16px;font-size:.875rem;line-height:1.5}
.var h3{margin:0 0 6px;font-family:var(--display);font-size:1.15rem;text-transform:uppercase;letter-spacing:.03em;color:var(--title)}
.var p{margin:0 0 8px;color:var(--ink2)}
.var .pro{color:var(--ok)}.var .con{color:var(--err)}
.cmp{margin-top:34px}
.cmp h2{margin:0 0 10px;color:var(--title)}
.cols{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
.col .lb{font-family:var(--display);font-weight:600;font-size:.9rem;letter-spacing:.06em;text-transform:uppercase;color:var(--ink2);margin-bottom:6px;display:flex;justify-content:space-between}
.col .lb a{color:var(--info);text-transform:none;letter-spacing:0;font-family:var(--font);font-size:.8rem;margin-left:8px}
.fr{position:relative;overflow:hidden;border:var(--border_w) solid var(--line);border-radius:10px;background:#fff}
.fr iframe{position:absolute;top:0;left:0;border:0;transform-origin:0 0;pointer-events:none}
.fr.em{height:480px}.fr.em iframe{width:690px;height:1520px;transform:scale(.42)}
.fr.pd{height:400px;background:#525866}.fr.pd iframe{width:860px;height:1190px;transform:scale(.335)}
'''


def coluna(rotulo, src, extra, tipo):
    return f'<div class="col"><div class="lb"><span>{rotulo}</span><span><a href="{src}">abrir</a>{extra}</span></div><div class="fr {tipo}"><iframe src="{src}" loading="lazy" title="{rotulo}"></iframe></div></div>'


vs = ''.join(f'<div class="var"><h3>{n}</h3><p>{d}</p><div class="pro">+ {p}</div><div class="con">− {c}</div></div>' for n, d, p, c in VARIANTES)
em = ''
for titulo, atual, k in EMAILS:
    cols = coluna('Atual', atual, '', 'em') + ''.join(coluna(f'Opção {i}', f'emails/opcao-{i}-email-{k}.html', '', 'em') for i in (1, 2, 3))
    em += f'<section class="cmp"><h2 class="t-h2">{titulo}</h2><div class="cols">{cols}</div></section>'
pd = ''
for titulo, atual, atual_pdf, k in PDFS:
    cols = coluna('Atual', atual, f'<a href="{atual_pdf}">PDF</a>', 'pd') + ''.join(
        coluna(f'Opção {i}', f'html/opcao-{i}-pdf-{k}.html', f'<a href="pdf/opcao-{i}-pdf-{k}.pdf">PDF</a>', 'pd') for i in (1, 2, 3))
    pd += f'<section class="cmp"><h2 class="t-h2">{titulo}</h2><div class="cols">{cols}</div></section>'

corpo = f'''<div class="wrap"><div class="ph"><div><div class="t-display">Opções de visual · e-mails e PDFs</div>
<p>Três caminhos dentro da identidade do sistema (azul-marinho, faixa vermelha, Barlow), aplicados às mesmas amostras e comparados com o visual atual. O conteúdo não muda; a opção escolhida é aplicada depois a todos os 26 e-mails e 16 PDFs. Dá para misturar: por exemplo, uma opção nos e-mails e outra nos PDFs.</p></div>{r2.controles()}</div>
<div class="vars">{vs}</div>{em}{pd}
<p class="cap" style="margin-top:28px">Nos e-mails, a fonte Barlow só aparece em clientes que carregam fontes da web (Apple Mail, celular); no Gmail e no Outlook ela vira Arial, que é como as prévias aparecem aqui. Nos PDFs a fonte vai embutida.</p></div>'''

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    open(f'{OUT}/index.html', 'w', encoding='utf-8').write(r2.page('Rodada 6 · Opções de visual', corpo, r2.CTRL_CSS + CSS))
    print('ok')
