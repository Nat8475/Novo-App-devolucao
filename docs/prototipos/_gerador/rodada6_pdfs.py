"""Rodada 6 · Todos os PDFs do sistema como páginas A4 prontas para imprimir/converter.

Gera um HTML por documento (com @page A4) em <saida>/html/. Os PDFs são feitos a partir desses HTML
com o Chromium (ver README do _gerador). Os documentos da rodada 4 e o relatório mensal da rodada 5
são reaproveitados; os demais relatórios são novos.

Uso: PYTHONPATH=<lib com qrcode e python-barcode> python3 rodada6_pdfs.py <pkgs> <logo.png> <saida>
"""
import os
import sys

import rodada2 as r2
from rodada2 import brl, num, LOGO_SRC
import rodada4d as d4
import rodada5b as r5b
from rodada5a import line_chart, MESES, ENT, SAI

OUT = sys.argv[3]
SEP = '\x00'

# As funções das rodadas 4 e 5 montam a página dentro do visualizador; aqui só interessa o conteúdo de cada folha.
d4.pw = r5b.pw = lambda conteudo, land=False: SEP + ('L' if land else 'P') + conteudo
r5b.viewer = lambda titulo, info, paginas: paginas


def folhas(s):
    return [(p[1:], p[0] == 'L') for p in s.split(SEP) if p]


DOC_CSS = '''
:root{--font:'Barlow',system-ui,sans-serif;--display:'Barlow Condensed','Barlow',sans-serif;--line2:#E5E7EB;--ink3:#6B7280;--primary:#17215A;--red:#DB1920}
*,*::before,*::after{box-sizing:border-box}
html,body{margin:0;background:#525866;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.paper{transform:none!important;width:210mm;height:296.8mm;margin:24px auto;overflow:hidden;box-shadow:0 10px 30px -10px rgba(0,0,0,.5)}
.paper.land{width:297mm;height:209.8mm}
.rh2{display:flex;align-items:center;justify-content:space-between;padding-bottom:8px;border-bottom:2px solid #DB1920;margin-bottom:6px;font-size:11px;color:#6B7280}
.rh2 img{height:24px}
.grp-t{font-weight:700;font-size:12.5px;color:#17215A;padding:10px 8px 4px;border-bottom:1px solid #C9CED8}
.dt tr.sub td{background:#F6F7FA;font-weight:600}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:22px}
.tipo3{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px}
.tipo3 div{border:1px solid #DDE1E8;border-left:4px solid;border-radius:6px;padding:10px 12px}
.tipo3 span{display:block;font-size:10px;color:#6B7280;text-transform:uppercase;letter-spacing:.06em}
.tipo3 b{font-family:var(--display);font-size:24px;color:#17215A}
.tipo3 small{display:block;font-size:11.5px;color:#4B5563}
.leg{display:flex;gap:16px;font-size:11px;color:#4B5563;margin-top:2px}
.leg i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px;vertical-align:-1px}
.nota{font-size:11.5px;color:#4B5563;margin:6px 0 0}
.ok{color:#166534;font-weight:600}.bad{color:#B91C1C;font-weight:600}
@media print{html,body{background:#fff}.paper{margin:0;box-shadow:none;break-after:page}.paper:last-child{break-after:auto}}
'''


def html_doc(titulo, paginas):
    land = any(l for _, l in paginas)
    page_css = '@page{size:A4 landscape;margin:0}' if land else '@page{size:A4;margin:0}'
    corpo = ''.join(f'<div class="paper{" land" if l else ""}">{d4.estilo3(c)}</div>' for c, l in paginas)
    return (f'<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>{titulo}</title>'
            f'<style>{r2.FONTS}{d4.CSS}{r5b.CSS[r5b.CSS.index(".rp-kpi"):]}{DOC_CSS}{d4.CSS3}{page_css}</style></head><body>{corpo}</body></html>')


def rodape(nome, i, n, gerado):
    return f'<div class="tim-f"><span>{d4.TIM_FIN[0]} · {nome} · gerado em {gerado}</span><span>Página {i} de {n}</span></div>'


def cab2(nome):
    return f'<div class="rh2"><img src="{LOGO_SRC}" alt="Transben"><span>{nome} · continuação</span></div>'


def kpi(itens):
    return '<div class="rp-kpi">' + ''.join(f'<div><span>{n}</span><b>{v}</b></div>' for n, v in itens) + '</div>'


def sec(t):
    return f'<div class="rp-sec">{t}</div>'


def tab(cab, linhas, num_cols=(), rodape_linha=None, estilo=''):
    th = ''.join(f'<th class="{"n" if i in num_cols else ""}">{c}</th>' for i, c in enumerate(cab))
    tr = ''
    for l in linhas:
        if isinstance(l, str):
            tr += l
            continue
        tr += '<tr>' + ''.join(f'<td class="{"n" if i in num_cols else ""}">{c}</td>' for i, c in enumerate(l)) + '</tr>'
    tf = ''
    if rodape_linha:
        tf = '<tfoot><tr>' + ''.join(f'<td class="{"n" if i in num_cols else ""}">{c}</td>' for i, c in enumerate(rodape_linha)) + '</tr></tfoot>'
    return f'<table class="dt" style="{estilo}"><thead><tr>{th}</tr></thead><tbody>{tr}</tbody>{tf}</table>'


def vbars(labels, series, cores, w=660, h=170):
    mx = max(max(s) for s in series) * 1.15
    pl, pb, pt = 30, 20, 6
    iw, ih = w - pl, h - pb - pt
    n, k = len(labels), len(series)
    gw = iw / n
    bw = gw * .7 / k
    g = ''
    for j in range(4):
        y = pt + ih * j / 3
        g += f'<line x1="{pl}" x2="{w}" y1="{y:.1f}" y2="{y:.1f}" stroke="#E5E7EB"/><text x="{pl - 5}" y="{y + 3:.1f}" text-anchor="end" font-size="9" fill="#6B7280">{round(mx * (3 - j) / 3)}</text>'
    for i, lb in enumerate(labels):
        x0 = pl + gw * i + gw * .15
        for s_i, (s, c) in enumerate(zip(series, cores)):
            bh = ih * s[i] / mx
            g += f'<rect x="{x0 + bw * s_i:.1f}" y="{pt + ih - bh:.1f}" width="{bw - 2:.1f}" height="{bh:.1f}" rx="2" fill="{c}"/>'
            g += f'<text x="{x0 + bw * s_i + bw / 2 - 1:.1f}" y="{pt + ih - bh - 3:.1f}" text-anchor="middle" font-size="9" fill="#4B5563">{s[i]}</text>'
        g += f'<text x="{pl + gw * i + gw / 2:.1f}" y="{h - 4}" text-anchor="middle" font-size="10" fill="#6B7280">{lb}</text>'
    return f'<svg width="100%" viewBox="0 0 {w} {h}" role="img">{g}</svg>'


def leg(itens):
    return '<div class="leg">' + ''.join(f'<span><i style="background:{c}"></i>{n}</span>' for n, c in itens) + '</div>'


AZ, VM = '#17215A', '#DB1920'
FORN = ['Metalúrgica Serra Leste', 'Têxtil Vale Azul Ltda', 'Fiação Itajaí S.A.', 'Casa & Mesa Utilidades', 'Cerâmica Alto Vale', 'Plásticos Rio Novo', 'Confecções Brisa Sul']


# ═════════════════════════════ RELATÓRIOS NOVOS ═════════════════════════════
def rel_diario():
    nome, ger = 'Relatório diário 10/10/2026', '10/10/2026 18:30'
    lanc = [(3212004, 'Avaria', FORN[0], 4, 1260.00, 'Diego Prado'), (3212010, 'Avaria', FORN[0], 2, 845.20, 'Diego Prado'), (3212031, 'Falta', FORN[1], 1, 312.00, 'Diego Prado'),
            (3212044, 'Avaria', FORN[3], 6, 2210.90, 'Ana Souza'), (3212051, 'Rejeição', FORN[2], 22, 18450.00, 'Ana Souza'), (3212068, 'Avaria', FORN[4], 3, 980.40, 'Diego Prado'),
            (3212072, 'Avaria', FORN[5], 5, 1712.30, 'Ana Souza'), (3212090, 'Avaria', FORN[1], 8, 3104.00, 'Diego Prado'), (3212103, 'Falta', FORN[6], 1, 220.00, 'Ana Souza'),
            (3212117, 'Avaria', FORN[0], 2, 640.00, 'Diego Prado')]
    t1 = tab(['NFD', 'Tipo', 'Fornecedor', 'Vol.', 'Valor', 'Lançada por'], [(f'<b>{n}</b>', t, f, v, brl(val), u) for n, t, f, v, val, u in lanc[:8]], (3, 4),
             ['8 de 14 notas · lista completa no sistema', '', '', sum(r[3] for r in lanc[:8]), brl(sum(r[4] for r in lanc[:8])), ''], 'font-size:11.5px;white-space:nowrap')
    t2 = tab(['Transferência', 'Fornecedor', 'Filial', 'NFDs', 'Situação'], [('<b>TR-000125</b>', FORN[0], 'F1 · Joinville', '3', 'Saiu · conferida'), ('<b>TR-000124</b>', FORN[2], 'F2 · Itajaí', '2', 'Entregue · validada')])
    p = f'''{d4.timbrado_h()}<div class="dtitle" style="margin-top:22px">Relatório diário · 10/10/2026</div><div class="dsub">Quinta-feira · todos os fornecedores e filiais</div>
{kpi([("Lançadas", "14"), ("Saíram", "2 transf."), ("Devolvidas", "5"), ("Paradas", "17")])}
{sec("NFDs lançadas")}{t1}{sec("Transferências do dia")}{t2}
{sec("Pendências")}<table class="dt"><tbody><tr><td>Transferência vencida</td><td class="n bad">1 · TR-000126</td></tr><tr><td>Fornecedores com cadastro incompleto</td><td class="n">2</td></tr>
<tr><td>E-mails com falha</td><td class="n">0</td></tr><tr><td>Notas com prazo vencendo nos próximos 3 dias</td><td class="n">9</td></tr></tbody></table>
{rodape(nome, 1, 1, ger)}'''
    return [(p, False)]


def rel_semanal():
    nome, ger = 'Relatório semanal 29/09 a 05/10', '06/10/2026 07:30'
    dias = ['seg 29', 'ter 30', 'qua 01', 'qui 02', 'sex 03', 'sáb 04', 'dom 05']
    ent, sai = [16, 14, 12, 15, 11, 3, 0], [9, 18, 14, 17, 20, 0, 0]
    rk = [(FORN[1], 12, 15, '17 d', '<span class="ok">92%</span>'), (FORN[0], 11, 9, '26 d', '<span class="bad">58%</span>'), (FORN[2], 9, 14, '14 d', '<span class="ok">100%</span>'),
          (FORN[3], 8, 11, '16 d', '<span class="ok">91%</span>'), (FORN[4], 6, 7, '22 d', '71%')]
    p1 = f'''{d4.timbrado_h()}<div class="dtitle" style="margin-top:22px">Relatório semanal · 29/09 a 05/10</div><div class="dsub">Comparado à semana de 22 a 28/09</div>
{kpi([("Lançadas", "71 <small style='font-size:12px;color:#B45309'>+6%</small>"), ("Devolvidas", "78 <small style='font-size:12px;color:#166534'>+11%</small>"), ("Tempo médio", "18,9 d"), ("Paradas no fim", "19")])}
{sec("Entradas × saídas por dia")}{vbars(dias, [ent, sai], [AZ, VM])}{leg([("Entradas", AZ), ("Saídas", VM)])}
{sec("Por tipo de nota")}{tab(["Tipo", "Lançadas", "Devolvidas", "Valor devolvido"], [("Avaria", 52, 60, brl(214300.10)), ("Rejeição", 11, 12, brl(71210.00)), ("Falta", 8, 6, brl(3980.40))], (1, 2, 3), ["Total", 71, 78, brl(289490.50)])}
{rodape(nome, 1, 2, ger)}'''
    trs = [('TR-000118', FORN[1], 'F3 · Brusque', '06/10', 'Tabela', brl(1240)), ('TR-000117', FORN[4], 'F4 · Rio do Sul', '03/10', 'Cortesia', '—'), ('TR-000116', FORN[3], 'F3 · Brusque', '02/10', 'Valor', brl(680)),
           ('TR-000115', FORN[0], 'F1 · Joinville', '01/10', 'Valor + ICMS', brl(1975.40)), ('TR-000114', FORN[0], 'F1 · Joinville', '30/09', 'Tabela', brl(1240)), ('TR-000113', FORN[2], 'F2 · Itajaí', '29/09', 'Tabela', brl(1100))]
    par = [(3186117, FORN[0], 48, brl(41892.00)), (3184052, FORN[1], 57, brl(18240.50)), (3190288, FORN[3], 40, brl(3120.75)), (3191402, FORN[2], 36, brl(1985.40))]
    p2 = f'''{cab2(nome)}{sec("Por fornecedor")}{tab(["Fornecedor", "Lançadas", "Devolvidas", "Tempo médio", "No prazo"], rk, (1, 2, 3, 4))}
{sec("Transferências da semana")}{tab(["Nº", "Fornecedor", "Filial", "Entrega", "Frete", "Valor do frete"], [(f"<b>{a}</b>", b, c, d, e, f) for a, b, c, d, e, f in trs], (3, 5))}
{sec("Passaram do prazo nesta semana")}{tab(["NFD", "Fornecedor", "Dias", "Valor"], [(f"<b>{a}</b>", b, c, d) for a, b, c, d in par], (2, 3))}
{rodape(nome, 2, 2, ger)}'''
    return [(p1, False), (p2, False)]


def rel_mensal():
    nome, ger = 'Relatório mensal setembro/2026', '01/10/2026 07:30'
    base = folhas(r5b.relatorio_pdf())
    fil = [('F1 · Joinville', 18, 17, '1,6 d', '<span class="ok">94%</span>'), ('F2 · Itajaí', 14, 14, '1,2 d', '<span class="ok">100%</span>'), ('F3 · Brusque', 16, 15, '2,1 d', '88%'),
           ('F4 · Rio do Sul', 7, 7, '1,9 d', '<span class="ok">100%</span>'), ('F5 · Curitiba', 3, 3, '3,0 d', '67%'), ('Nenhuma (Matriz)', 2, 2, '—', '—')]
    p3 = f'''{cab2(nome)}{sec("Por filial")}{tab(["Filial", "Transferências", "Entregues", "Tempo até a entrega", "Confirmadas pelo link"], fil, (1, 2, 3, 4), ["Total", 60, 58, "1,7 d", "92%"])}
<div class="cols"><div>{sec("Conferência")}<table class="dt"><tbody><tr><td>Transferências conferidas</td><td class="n">52 de 60 · <span class="ok">87%</span></td></tr><tr><td>Com divergência</td><td class="n">4 · 7,7%</td></tr>
<tr><td>Caixas bipadas</td><td class="n">1.904</td></tr><tr><td>Peças lançadas à mão</td><td class="n">38</td></tr></tbody></table></div>
<div>{sec("Vendas e reaberturas")}<table class="dt"><tbody><tr><td>Notas baixadas para venda</td><td class="n">11 · {brl(48210.00)}</td></tr><tr><td>Autorizada pelo fornecedor</td><td class="n">6</td></tr>
<tr><td>Não compensa devolver</td><td class="n">3</td></tr><tr><td>Fornecedor vai emitir débito</td><td class="n">2</td></tr><tr><td>Notas reabertas</td><td class="n">3 · 1,0%</td></tr></tbody></table></div></div>
<div class="cols"><div>{sec("Motivos de avaria")}{tab(["Motivo", "Notas"], [("Produto trocado", 88), ("Embalagem danificada", 61), ("Quebrado", 47), ("Medida fora da tolerância", 22), ("Outros", 23)], (1,))}</div>
<div>{sec("Faltas")}<table class="dt"><tbody><tr><td>NFDs de falta</td><td class="n">36</td></tr><tr><td>Localizadas no CD (esquecidas na Transben)</td><td class="n">4 · 11%</td></tr><tr><td>Do fornecedor</td><td class="n">32 · 89%</td></tr></tbody></table>
{sec("Metas")}<table class="dt"><tbody><tr><td>Tempo médio ≤ 20 dias</td><td class="n bad">20,5 d</td></tr><tr><td>Pendentes ≤ 100</td><td class="n bad">131</td></tr><tr><td>Conferidas ≥ 80%</td><td class="n ok">87%</td></tr><tr><td>Paradas ≤ 10</td><td class="n bad">19</td></tr></tbody></table></div></div>
{rodape(nome, 3, 4, ger)}'''
    par = [(3186117, 'Rejeição', FORN[0], '21/08', 41, 34, 41892.00), (3184052, 'Avaria', FORN[1], '12/08', 50, 12, 18240.50), (3181720, 'Avaria', FORN[0], '14/08', 48, 9, 6210.00),
           (3182904, 'Avaria', FORN[0], '18/08', 44, 5, 2140.80), (3183115, 'Avaria', FORN[1], '19/08', 43, 7, 3380.00), (3190288, 'Avaria', FORN[3], '29/08', 33, 6, 3120.75),
           (3185007, 'Rejeição', FORN[2], '22/08', 40, 28, 61240.00), (3191402, 'Avaria', FORN[2], '02/09', 29, 3, 1985.40), (3188410, 'Avaria', FORN[4], '26/08', 36, 14, 8810.00),
           (3188466, 'Avaria', FORN[4], '26/08', 36, 9, 4120.30), (3187640, 'Rejeição', FORN[5], '25/08', 37, 16, 12880.00), (3189902, 'Avaria', FORN[3], '31/08', 31, 4, 1260.00),
           (3186552, 'Avaria', FORN[0], '23/08', 39, 11, 7340.00), (3185890, 'Avaria', FORN[1], '22/08', 40, 8, 4410.00), (3184711, 'Avaria', FORN[5], '20/08', 42, 6, 2925.15),
           (3183990, 'Avaria', FORN[3], '19/08', 43, 3, 980.00), (3182277, 'Avaria', FORN[2], '16/08', 46, 22, 36780.00), (3181090, 'Avaria', FORN[4], '13/08', 49, 10, 7110.00),
           (3180512, 'Avaria', FORN[0], '11/08', 51, 7, 6189.20)]
    tot = sum(r[6] for r in par)
    p4 = f'''{cab2(nome)}{sec("Notas paradas no fim do mês")}<p class="nota" style="margin:0 0 6px">Notas pendentes além do prazo do fornecedor em 30/09/2026.</p>
{tab(["NFD", "Tipo", "Fornecedor", "Entrada", "Dias", "Vol.", "Valor"], [(f"<b>{n}</b>", t, f, e, d, v, brl(val)) for n, t, f, e, d, v, val in par], (4, 5, 6), [f"{len(par)} notas", "", "", "", "", sum(r[5] for r in par), brl(tot)], "font-size:11.5px")}
{rodape(nome, 4, 4, ger)}'''
    p1, p2 = base[0][0].replace(d4.timbrado_f("Página 1 de 4"), rodape(nome, 1, 4, ger)), base[1][0].replace(d4.timbrado_f("Página 2 de 4"), rodape(nome, 2, 4, ger))
    p2 = p2.replace(f'19 notas além do prazo, somando {brl(231004.10)}. Lista completa na página 4.', f'{len(par)} notas além do prazo, somando {brl(tot)}. Lista completa na página 4.')
    return [(p1, False), (p2, False), (p3, False), (p4, False)]


def rel_fornecedor():
    nome, ger = 'Relatório por fornecedor · Metalúrgica Serra Leste', '10/10/2026 11:05'
    mes = [12, 9, 14, 11, 16, 13, 18, 15, 17, 21, 16, 14]
    p1 = f'''{d4.timbrado_h()}<div class="dtitle" style="margin-top:22px">Metalúrgica Serra Leste</div><div class="dsub">Agrupado por empresa · raiz do CNPJ 22.333.444 · 01/01 a 10/10/2026</div>
{kpi([("Em aberto", "22"), ("Valor em aberto", "R$ 214 mil"), ("Tempo médio", "24 d"), ("Prazo cumprido", "62%")])}
{sec("Unidades")}{tab(["Unidade", "CNPJ", "Filial", "Prazo", "Em aberto", "Devolvidas no ano"], [("Joinville", "22.333.444/0001-81", "F1 · Joinville", "20 d (próprio)", 18, 141), ("Blumenau", "22.333.444/0002-62", "F3 · Brusque", "30 d (padrão)", 4, 37), ("Lages", "22.333.444/0003-43", "F6 · Lages", "30 d (padrão)", 0, 8)], (4, 5), ["3 unidades", "", "", "", 22, 186])}
{sec("Devoluções por mês")}{line_chart([mes], MESES, 660, 150, (AZ,))}
<div class="cols"><div>{sec("Principais motivos")}{tab(["Motivo", "Notas"], [("Produto trocado", 19), ("Embalagem danificada", 11), ("Quebrado", 7), ("Outros", 4)], (1,))}</div>
<div>{sec("Produtos que mais voltam")}{tab(["Produto", "NFDs"], [("445612-1 · Escorredor 41cm", 14), ("445614-1 · Escorredor 50cm", 6), ("445702-2 · Cesto roupa 40L", 4), ("445620-3 · Lixeira 12L", 3)], (1,))}</div></div>
{rodape(nome, 1, 2, ger)}'''
    ab = [(3186117, 'Rejeição', 'Joinville', '21/08', 50, 'Pendente', 34, 41892.00), (3181720, 'Avaria', 'Joinville', '14/08', 57, 'Pendente', 9, 6210.00), (3186552, 'Avaria', 'Joinville', '23/08', 48, 'Pendente', 11, 7340.00),
          (3180512, 'Avaria', 'Joinville', '11/08', 60, 'Pendente', 7, 6189.20), (3182904, 'Avaria', 'Joinville', '18/08', 53, 'Pendente', 5, 2140.80), (3204126, 'Avaria', 'Joinville', '29/09', 11, 'Em Transferência', 4, 1260.00),
          (3210455, 'Avaria', 'Joinville', '10/10', 0, 'Em Transferência', 8, 3480.00), (3198804, 'Avaria', 'Joinville', '17/09', 23, 'Pendente', 12, 8840.00), (3201230, 'Avaria', 'Blumenau', '24/09', 16, 'Pendente', 6, 2215.00),
          (3202210, 'Falta', 'Blumenau', '25/09', 15, 'Arquivada', 0, 410.00), (3205570, 'Avaria', 'Blumenau', '01/10', 9, 'Pendente', 3, 1180.40), (3207702, 'Avaria', 'Blumenau', '04/10', 6, 'Pendente', 2, 760.00)]
    tr = [(f'<b>{n}</b>', t, u, e, f'<span class="bad">{d}</span>' if d > 20 and s == 'Pendente' else d, s, v, brl(val)) for n, t, u, e, d, s, v, val in ab]
    p2 = f'''{cab2(nome)}{sec("Notas em aberto")}{tab(["NFD", "Tipo", "Unidade", "Entrada", "Dias", "Status", "Vol.", "Valor"], tr, (4, 6, 7), ["12 de 22 notas (as demais no sistema)", "", "", "", "", "", sum(a[6] for a in ab), brl(sum(a[7] for a in ab))], "font-size:11.5px")}
{sec("Transferências recentes")}{tab(["Nº", "Saída", "Filial", "NFDs", "Frete", "Situação"], [("<b>TR-000125</b>", "10/10", "F1 · Joinville", 3, "Valor + ICMS", "Em transferência"), ("<b>TR-000119</b>", "01/10", "F1 · Joinville", 2, "Tabela", "Concluída"), ("<b>TR-000114</b>", "24/09", "F1 · Joinville", 4, "Tabela", "Concluída")], (3,))}
{rodape(nome, 2, 2, ger)}'''
    return [(p1, False), (p2, False)]


def rel_tipo():
    nome, ger = 'Relatório por tipo de nota · 3º trimestre/2026', '03/10/2026 15:20'
    p = f'''{d4.timbrado_h()}<div class="dtitle" style="margin-top:22px">Por tipo de nota</div><div class="dsub">3º trimestre de 2026 (julho a setembro) · todos os fornecedores</div>
<div class="tipo3"><div style="border-left-color:#B45309"><span>Avaria</span><b>712</b><small>{brl(2541030.40)} · tempo médio 19,8 d</small></div>
<div style="border-left-color:#B91C1C"><span>Rejeição</span><b>148</b><small>{brl(865400.00)} · tempo médio 17,2 d</small></div><div style="border-left-color:#1D4ED8"><span>Falta</span><b>101</b><small>{brl(88310.20)} · 12 localizadas no CD</small></div></div>
{sec("Lançadas por mês")}{vbars(["julho", "agosto", "setembro"], [[238, 251, 223], [47, 49, 52], [31, 34, 36]], ["#B45309", "#B91C1C", "#1D4ED8"], 660, 160)}{leg([("Avaria", "#B45309"), ("Rejeição", "#B91C1C"), ("Falta", "#1D4ED8")])}
{sec("Situação hoje")}{tab(["Tipo", "Pendentes", "Em transferência", "Devolvidas", "Venda", "Arquivadas"], [("Avaria", 96, 19, 584, 13, "—"), ("Rejeição", 21, 5, 119, 3, "—"), ("Falta", "11", "—", "—", "—", 90)], (1, 2, 3, 4, 5))}
<div class="cols"><div>{sec("Motivos · avaria")}{tab(["Motivo", "Notas"], [("Produto trocado", 251), ("Embalagem danificada", 183), ("Quebrado", 140), ("Medida", 71)], (1,))}</div>
<div>{sec("Motivos · rejeição")}{tab(["Motivo (como a Havan escreveu)", "Notas"], [("Mercadoria em desacordo com o pedido", 41), ("Embalagens violadas", 33), ("Produto avariado no transporte", 28), ("Quantidade divergente da NF", 19), ("Outros (27 textos diferentes)", 27)], (1,))}<p class="nota">O motivo da rejeição varia: o sistema guarda o texto que a Havan colocou na nota e agrupa textos iguais.</p></div></div>
{rodape(nome, 1, 1, ger)}'''
    return [(p, False)]


def rel_frete():
    nome, ger = 'Relatório por tipo de frete · setembro/2026', '03/10/2026 15:12'
    trs = [('TR-000113', FORN[2], 'Tabela', 1100.00), ('TR-000112', FORN[3], 'Tabela', 980.00), ('TR-000111', FORN[0], 'Valor + ICMS', 2140.50), ('TR-000110', FORN[2], 'Tabela', 1100.00),
           ('TR-000109', FORN[1], 'Tabela', 1240.00), ('TR-000108', FORN[5], 'Valor', 860.00), ('TR-000107', FORN[0], 'Valor + ICMS', 1975.40), ('TR-000106', FORN[4], 'Tabela', 1320.00),
           ('TR-000105', FORN[1], 'Tabela', 1240.00), ('TR-000104', FORN[3], 'Valor', 540.00)]
    p = f'''{d4.timbrado_h()}<div class="dtitle" style="margin-top:22px">Por tipo de frete</div><div class="dsub">Setembro de 2026 · valores informados pelo setor de fretes</div>
{kpi([("Transferências", "60"), ("Cobradas", "46 · 77%"), ("Cortesia", "14 · 23%"), ("Valor cobrado", "R$ 58,7 mil")])}
{sec("Por tipo de frete")}{tab(["Tipo de frete", "Transferências", "Notas", "Valor", "Média por transferência"], [("Tabela", 31, 96, brl(38440.00), brl(1240.00)), ("Valor + ICMS", 9, 31, brl(14210.50), brl(1578.94)), ("Valor", 6, 14, brl(6020.00), brl(1003.33)), ("Cortesia", 14, 41, "—", "—")], (1, 2, 3, 4), ["Total", 60, 182, brl(58670.50), ""])}
<div class="cols"><div>{sec("Cortesia por fornecedor")}{tab(["Fornecedor", "Transf."], [(FORN[4], 4), (FORN[6], 3), (FORN[2], 3), (FORN[3], 2), ("Outros", 2)], (1,))}</div>
<div>{sec("Cobrado por fornecedor")}{tab(["Fornecedor", "Valor"], [(FORN[0], brl(14820.40)), (FORN[1], brl(12400.00)), (FORN[2], brl(9900.00)), (FORN[3], brl(8120.10)), ("Outros", brl(13430.00))], (1,))}</div></div>
{sec("Maiores fretes cobrados")}{tab(["Nº", "Fornecedor", "Frete", "Valor"], [(f"<b>{a}</b>", b, c, brl(d)) for a, b, c, d in trs[:5]], (3,))}
{rodape(nome, 1, 1, ger)}'''
    return [(p, False)]


def rel_pendentes():
    nome, ger = 'Relatório de pendentes 10/10/2026', '10/10/2026 16:00'
    grupos = {FORN[0]: [(3180512, 'Avaria', '11/08', 60, 7, 1, 6189.20), (3181720, 'Avaria', '14/08', 57, 9, 1, 6210.00), (3182904, 'Avaria', '18/08', 53, 5, 1, 2140.80), (3186117, 'Rejeição', '21/08', 50, 34, 3, 41892.00), (3186552, 'Avaria', '23/08', 48, 11, 1, 7340.00), (3198804, 'Avaria', '17/09', 23, 12, 1, 8840.00)],
              FORN[1]: [(3184052, 'Avaria', '12/08', 59, 12, 1, 18240.50), (3183115, 'Avaria', '19/08', 52, 7, 1, 3380.00), (3185890, 'Avaria', '22/08', 49, 8, 1, 4410.00), (3199447, 'Avaria', '18/09', 22, 75, 2, 11283.75)],
              FORN[2]: [(3182277, 'Avaria', '16/08', 55, 22, 2, 36780.00), (3185007, 'Rejeição', '22/08', 49, 28, 3, 61240.00), (3202880, 'Rejeição', '25/09', 15, 18, 1, 22650.90)],
              FORN[3]: [(3183990, 'Avaria', '19/08', 52, 3, 1, 980.00), (3190288, 'Avaria', '29/08', 42, 6, 1, 3120.75), (3189902, 'Avaria', '31/08', 40, 4, 1, 1260.00)],
              FORN[4]: [(3181090, 'Avaria', '13/08', 58, 10, 1, 7110.00), (3188410, 'Avaria', '26/08', 45, 14, 1, 8810.00), (3188466, 'Avaria', '26/08', 45, 9, 1, 4120.30), (3195530, 'Avaria', '11/09', 29, 22, 2, 9874.30)],
              FORN[5]: [(3184711, 'Avaria', '20/08', 51, 6, 1, 2925.15), (3187640, 'Rejeição', '25/08', 46, 16, 2, 12880.00)]}
    prazo = {FORN[0]: 20}

    def bloco(f, rows):
        p = prazo.get(f, 30)
        out = f'<tr><td colspan="7" class="grp-t">{f} <span style="font-weight:400;color:#6B7280">· prazo {p} dias</span></td></tr>'
        for n, t, e, d, v, pl, val in rows:
            dd = f'<span class="bad">{d}</span>' if d > p else d
            out += f'<tr><td><b>{n}</b></td><td>{t}</td><td>{e}</td><td class="n">{dd}</td><td class="n">{v}</td><td class="n">{pl}</td><td class="n">{brl(val)}</td></tr>'
        out += f'<tr class="sub"><td colspan="4">{len(rows)} notas</td><td class="n">{sum(r[4] for r in rows)}</td><td class="n">{sum(r[5] for r in rows)}</td><td class="n">{brl(sum(r[6] for r in rows))}</td></tr>'
        return out
    fs = list(grupos)
    cab = ['NFD', 'Tipo', 'Entrada', 'Dias', 'Vol.', 'Plts', 'Valor']
    p1 = f'''{d4.timbrado_h()}<div class="dtitle" style="margin-top:22px">Notas pendentes</div><div class="dsub">Retrato de 10/10/2026 16:00 · ordenado por fornecedor e data de entrada · dias em vermelho = além do prazo</div>
{kpi([("Pendentes", "128"), ("Valor", "R$ 486 mil"), ("Pallets", "214"), ("Além do prazo", "17")])}
{tab(cab, [bloco(f, grupos[f]) for f in fs[:3]], (3, 4, 5, 6), None, "font-size:11.5px")}
{rodape(nome, 1, 2, ger)}'''
    p2 = f'''{cab2(nome)}{tab(cab, [bloco(f, grupos[f]) for f in fs[3:]], (3, 4, 5, 6), None, "font-size:11.5px")}
<p class="nota">Mostrando 6 de 41 fornecedores neste protótipo. O relatório real lista todos.</p>
{rodape(nome, 2, 2, ger)}'''
    return [(p1, False), (p2, False)]


def rel_faltas():
    nome, ger = 'Relatório de faltas · setembro/2026', '01/10/2026 07:32'
    loc = [(3189034, FORN[1], '30/08', '12/09', 'Doca 3, pallet sem etiqueta', 2), (3185521, FORN[3], '22/08', '05/09', 'Junto com carga da F3', 1), (3194410, FORN[0], '09/09', '18/09', 'Área de avarias', 3), (3196012, FORN[5], '14/09', '26/09', 'Doca 1', 1)]
    p = f'''{d4.timbrado_h()}<div class="dtitle" style="margin-top:22px">Faltas</div><div class="dsub">Setembro de 2026 · NFDs de falta arquivadas depois do e-mail ao fornecedor</div>
{kpi([("NFDs de falta", "36"), ("Valor", "R$ 30,5 mil"), ("Localizadas no CD", "4 · 11%"), ("Do fornecedor", "32 · 89%")])}
{sec("Localizadas no CD (voltaram para Pendente)")}{tab(["NFD", "Fornecedor", "Arquivada", "Localizada", "Onde estava", "Cxs"], [(f"<b>{a}</b>", b, c, d, e, f) for a, b, c, d, e, f in loc], (5,))}
{sec("Faltas por fornecedor")}{tab(["Fornecedor", "NFDs", "Peças", "Valor", "Localizadas"], [(FORN[1], 9, 214, brl(8120.40), 1), (FORN[0], 8, 166, brl(7340.00), 1), (FORN[6], 6, 98, brl(4210.00), 0), (FORN[3], 5, 120, brl(3980.00), 1), (FORN[5], 4, 61, brl(2930.00), 1), ("Outros", 4, 77, brl(3930.00), 0)], (1, 2, 3, 4), ["Total", 36, 736, brl(30510.40), 4])}
<p class="nota">Notas arquivadas não entram nos alertas de nota parada nem na contagem de armazenagem.</p>
{rodape(nome, 1, 1, ger)}'''
    return [(p, False)]


def ficha_venda():
    h = d4.ficha()
    h = h.replace('<span class="mk off"><i></i>SOBRA</span><span class="mk"><i>✕</i>DEVOLUÇÃO</span><span class="mk off"><i></i>VENDA</span>',
                  '<span class="mk off"><i></i>SOBRA</span><span class="mk off"><i></i>DEVOLUÇÃO</span><span class="mk"><i>✕</i>VENDA</span>')
    h = h.replace('<div class="fbot">DEVOLUÇÃO</div>', '<div class="fbot" style="background:#6A3A9E;border-top-color:#6A3A9E">VENDA</div>')
    h = h.replace(d4.barcode_svg("3199447", 70, 2.4), d4.barcode_svg("3184052", 70, 2.4)).replace('<div class="fbig">3199447</div>', '<div class="fbig">3184052</div>')
    h = h.replace('<div class="fbig">75</div>', '<div class="fbig">12</div>').replace('<div class="fv">18/09/2026</div>', '<div class="fv">12/08/2026</div>')
    h = h.replace('<div class="fbig">2</div>', '<div class="fbig">1</div>').replace('Avaria · NF de origem 21.005', 'Avaria · NF de origem 20.981 · vendida em 10/10 (NF 58.112)')
    return folhas(h)


DOCS = [
    ('comunicado-de-retorno', 'Comunicado de retorno de produtos', lambda: folhas(d4.comunicado())),
    ('protocolo-notas-entregues', 'Protocolo de notas entregues', lambda: folhas(d4.protocolo())),
    ('ficha-002-devolucao', 'Ficha 002 – Depósito (devolução)', lambda: folhas(d4.ficha())),
    ('ficha-002-venda', 'Ficha 002 – Depósito (venda)', ficha_venda),
    ('documento-de-carga-transferencia', 'Documento de carga · transferência', lambda: folhas(d4.carga_tr())),
    ('documento-de-carga-venda', 'Documento de carga · venda', lambda: folhas(d4.carga_venda())),
    ('relacao-de-notas', 'Relação de notas', lambda: folhas(d4.relacao())),
    ('etiquetas', 'Etiquetas de caixa e da NF (Zebra ZT230)', lambda: folhas(d4.etiquetas())),
    ('relatorio-diario', 'Relatório diário', rel_diario),
    ('relatorio-semanal', 'Relatório semanal', rel_semanal),
    ('relatorio-mensal', 'Relatório mensal', rel_mensal),
    ('relatorio-por-fornecedor', 'Relatório por fornecedor', rel_fornecedor),
    ('relatorio-por-tipo-de-nota', 'Relatório por tipo de nota', rel_tipo),
    ('relatorio-por-tipo-de-frete', 'Relatório por tipo de frete', rel_frete),
    ('relatorio-de-pendentes', 'Relatório de pendentes', rel_pendentes),
    ('relatorio-de-faltas', 'Relatório de faltas', rel_faltas),
]

if __name__ == '__main__':
    os.makedirs(f'{OUT}/html', exist_ok=True)
    for arq, titulo, f in DOCS:
        h = d4.etiquetas_html() if arq == 'etiquetas' else html_doc(titulo, f())   # etiquetas: página do tamanho do rolo da Zebra
        open(f'{OUT}/html/{arq}.html', 'w', encoding='utf-8').write(h)
    # Etiquetas também na opção folha A4 (impressora comum); o Admin escolhe Zebra ou A4
    open(f'{OUT}/html/etiquetas-a4.html', 'w', encoding='utf-8').write(d4.etiquetas_a4_html())
    print('ok', len(DOCS))
