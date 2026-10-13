"""Rodada 6 · As mesmas três opções de visual aplicadas aos PDFs (comunicado, documento de carga e relatório mensal).

O conteúdo é igual ao dos PDFs atuais; muda só o cabeçalho, o rodapé e o estilo de títulos, campos e tabelas.
Uso: PYTHONPATH=<lib> python3 opcoes_pdf.py <pkgs> <logo.png> <saida>
"""
import os
import sys

import rodada2 as r2
from rodada2 import brl, LOGO_SRC
from rodada4d import barcode_svg
from rodada5a import line_chart, MESES, ENT, SAI

OUT = sys.argv[3]

BASE = '''
:root{--font:'Barlow',Arial,sans-serif;--display:'Barlow Condensed','Barlow',sans-serif;--line2:#E5E7EB;--ink3:#6B7280}
*,*::before,*::after{box-sizing:border-box}
html,body{margin:0;background:#525866;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pg{width:210mm;height:296.8mm;margin:24px auto;background:#fff;color:#1D2433;font-family:var(--font);font-size:13px;line-height:1.5;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 10px 30px -10px rgba(0,0,0,.5)}
.body{flex:1;padding:0 17mm;display:flex;flex-direction:column}
p{margin:0 0 10px}
table.t{width:100%;border-collapse:collapse;margin:4px 0 12px;font-size:12.5px;font-variant-numeric:tabular-nums}
table.t td.n,table.t th.n{text-align:right}
.sig{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:40px;font-size:11px;color:#4B5563;text-align:center}
.sig div{border-top:1px solid #1D2433;padding-top:6px}
.stamp{display:inline-block;border:2px solid #3B509E;color:#3B509E;border-radius:6px;padding:9px 13px;font-size:10.5px;line-height:1.5;font-weight:600;transform:rotate(-2deg);margin:6px 0 4px}
.mot{font-size:12px;font-weight:600;color:#B91C1C;margin-top:18px}
.kv{display:grid;grid-template-columns:repeat(4,1fr);margin-bottom:14px}
.kv span{display:block;font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:#6B7280}
.kv b{font-size:13px}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:12px}
.kpis span{display:block;font-size:10px;text-transform:uppercase;letter-spacing:.06em;color:#6B7280}
.kpis b{font-family:var(--display);font-size:24px;line-height:1.1;font-variant-numeric:tabular-nums}
.warn{font-size:12px;color:#B45309;margin:0}
@media print{html,body{background:#fff}.pg{margin:0;box-shadow:none;break-after:page}}
@page{size:A4;margin:0}
'''

# ── Opção 1 · Faixa Frota ──
CSS1 = '''
.h1b{background:#17215A;color:#fff;padding:9mm 17mm 7mm;display:flex;justify-content:space-between;align-items:center}
.h1b .pl{background:#fff;border-radius:6px;padding:7px 10px}.h1b .pl img{height:34px;display:block}
.h1b .co{text-align:right;font-size:10.5px;line-height:1.45;color:#C9D0F2}.h1b .co b{font-family:var(--display);font-size:15px;letter-spacing:.06em;color:#fff;display:block}
.h1r{height:5px;background:#DB1920}
.tt{font-family:var(--display);font-weight:700;font-size:28px;letter-spacing:.03em;text-transform:uppercase;color:#17215A;margin:9mm 0 2px}
.st{font-size:12px;color:#6B7280;margin-bottom:16px}
.sec{font-family:var(--display);font-weight:700;font-size:15px;letter-spacing:.08em;text-transform:uppercase;color:#17215A;margin:12px 0 4px}
table.t th{background:#17215A;color:#fff;font-family:var(--display);font-weight:600;font-size:11px;letter-spacing:.1em;text-transform:uppercase;text-align:left;padding:7px 8px}
table.t td{padding:7px 8px;border-bottom:1px solid #DDE1E8}
table.t tfoot td{font-weight:700;border-top:2px solid #17215A;border-bottom:0}
.kv{gap:0;border-top:2px solid #17215A;border-bottom:1px solid #DDE1E8}
.kv div{padding:8px 10px;border-left:1px solid #DDE1E8}.kv div:nth-child(4n+1){border-left:0}
.kv div:nth-child(-n+4){border-bottom:1px solid #DDE1E8}
.kpis div{border-top:3px solid #17215A;background:#F4F5F9;padding:8px 10px}.kpis b{color:#17215A}
.f1{margin-top:auto;background:#17215A;color:#C9D0F2;font-size:10px;padding:3mm 17mm;display:flex;justify-content:space-between}
.f1 b{color:#fff;font-family:var(--display);letter-spacing:.08em}
'''


def cab1(ref):
    return (f'<div class="h1b"><span class="pl"><img src="{LOGO_SRC}" alt="Transben"></span><div class="co"><b>{ref}</b>Transben Transportes LTDA · CNPJ 03.523.549/0001-59<br>Brusque · SC</div></div><div class="h1r"></div>')


def rod1(pag):
    return f'<div class="f1"><span><b>RMS · CONTROLE DE DEVOLUÇÕES</b> · Transben Transportes LTDA</span><span>{pag}</span></div>'


# ── Opção 2 · Documento ──
CSS2 = '''
.pg{font-family:Arial,Helvetica,sans-serif;font-size:12.5px}
.h2{display:flex;justify-content:space-between;align-items:stretch;margin:12mm 17mm 0;border:1.5px solid #111;}
.h2 .lg{padding:10px 14px;display:flex;align-items:center;border-right:1.5px solid #111}.h2 .lg img{height:38px}
.h2 .co{flex:1;padding:8px 12px;font-size:10.5px;line-height:1.45}.h2 .co b{font-size:12px}
.h2 .box{border-left:1.5px solid #111;min-width:52mm;display:grid;grid-template-rows:1fr 1fr}
.h2 .box div{padding:5px 10px;border-bottom:1px solid #111}.h2 .box div:last-child{border-bottom:0}
.h2 .box span{display:block;font-size:8.5px;text-transform:uppercase;letter-spacing:.06em;color:#4B5563}.h2 .box b{font-size:13px}
.tt{font-weight:700;font-size:18px;letter-spacing:.06em;text-transform:uppercase;text-align:center;margin:7mm 0 2px;color:#111}
.st{font-size:11.5px;color:#4B5563;text-align:center;margin-bottom:12px}
.sec{font-weight:700;font-size:11px;letter-spacing:.08em;text-transform:uppercase;border-bottom:1.5px solid #111;padding-bottom:3px;margin:12px 0 6px}
table.t th{border:1px solid #111;background:#F3F4F6;font-size:9.5px;letter-spacing:.06em;text-transform:uppercase;text-align:left;padding:5px 7px}
table.t td{border:1px solid #6B7280;padding:6px 7px}
table.t tfoot td{font-weight:700;border-color:#111}
.kv{border:1.5px solid #111}.kv div{border:1px solid #6B7280;padding:5px 8px;margin:-.5px}
.kv span{font-size:8.5px}
.kpis{gap:0;border:1.5px solid #111}.kpis div{border-right:1px solid #6B7280;padding:6px 9px}.kpis div:last-child{border-right:0}
.kpis b{font-family:Arial,sans-serif;font-size:18px;color:#111}
.stamp{border-color:#111;color:#111}
.f2{margin:auto 17mm 9mm;border-top:1.5px solid #111;padding-top:4px;font-size:9.5px;color:#4B5563;display:flex;justify-content:space-between}
'''


def cab2(ref, data):
    return (f'<div class="h2"><div class="lg"><img src="{LOGO_SRC}" alt="Transben"></div><div class="co"><b>TRANSBEN TRANSPORTES LTDA</b><br>CNPJ 03.523.549/0001-59 · Brusque · SC<br>Emitente operacional: TB Transportes Rodoviários EIRELI · Barra Velha · SC</div>'
            f'<div class="box"><div><span>Documento</span><b>{ref}</b></div><div><span>Emitido em</span><b>{data}</b></div></div></div>')


def rod2(pag):
    return f'<div class="f2"><span>RMS · Controle de Devoluções Transben</span><span>{pag}</span></div>'


# ── Opção 3 · Resumo em destaque ──
CSS3 = '''
.h3{display:flex;justify-content:space-between;align-items:center;padding:11mm 17mm 0}
.h3 img{height:30px}.h3 .chip{background:#EEF0F7;color:#17215A;border-radius:999px;padding:4px 12px;font-size:11px;font-weight:600}
.hero{margin:6mm 17mm 0;background:#17215A;color:#fff;border-radius:12px;overflow:hidden}
.hero .in{padding:14px 18px 12px}.hero .r{height:4px;background:#DB1920}
.hero .lb{display:inline-block;background:#DB1920;border-radius:999px;padding:2px 10px;font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}
.hero .tt{font-family:var(--display);font-weight:700;font-size:27px;line-height:1.1;margin-top:8px}
.hero .st{font-size:12px;color:#C9D0F2;margin-top:2px}
.body{padding-top:6mm}
.sec{font-weight:700;font-size:13px;color:#17215A;margin:12px 0 6px;display:flex;align-items:center;gap:8px}
.sec::before{content:"";width:4px;height:14px;border-radius:2px;background:#DB1920}
table.t{border-collapse:separate;border-spacing:0 3px}
table.t th{font-size:10px;font-weight:600;color:#6B7280;text-align:left;padding:2px 10px}
table.t td{background:#F5F6FA;padding:8px 10px}
table.t td:first-child{border-radius:8px 0 0 8px}table.t td:last-child{border-radius:0 8px 8px 0}
table.t tfoot td{background:#EEF0F7;font-weight:700}
.kv{gap:8px}.kv div{background:#F5F6FA;border-radius:10px;padding:9px 11px}
.kpis div{background:#F5F6FA;border-radius:10px;padding:10px 12px}.kpis b{color:#17215A;font-size:26px}
.f3{margin-top:auto;padding:0 17mm 8mm;display:flex;justify-content:space-between;align-items:center;font-size:10px;color:#9CA3AF}
.f3 .pgc{background:#EEF0F7;color:#17215A;border-radius:999px;padding:2px 10px;font-weight:600}
'''


def cab3(ref, data, rotulo, titulo, sub):
    return (f'<div class="h3"><img src="{LOGO_SRC}" alt="Transben"><span class="chip">{ref} · {data}</span></div>'
            f'<div class="hero"><div class="in"><span class="lb">{rotulo}</span><div class="tt">{titulo}</div><div class="st">{sub}</div></div><div class="r"></div></div>')


def rod3(pag):
    return f'<div class="f3"><span>Transben Transportes LTDA · CNPJ 03.523.549/0001-59 · RMS · Controle de Devoluções</span><span class="pgc">{pag}</span></div>'


# ═════════════════════════════ CONTEÚDO (igual nas três opções) ═════════════════════════════
NFDS = [('3191402', 'Avaria', '66.810', 3, 1, '28,4', 1985.40), ('3202880', 'Rejeição', '67.044', 18, 1, '112,6', 22650.90)]
STAMP = '<span class="stamp"><b>TB TRANSPORTES RODOVIÁRIOS EIRELI</b><br>Rodovia BR 101, km 83, sala 02 · Sertãozinho<br>Barra Velha · SC · CEP 88390-000<br>CNPJ 12.140.895/0001-49</span>'


def comunicado_corpo(com_titulo=True):
    linhas = ''.join(f'<tr><td><b>{n}</b></td><td>{t}</td><td>{o}</td><td class="n">{c}</td><td class="n">{brl(v)}</td></tr>' for n, t, o, c, p, kg, v in NFDS)
    tt = '<div class="tt">Comunicado de retorno de produtos</div><div class="st">À <b>Fiação Itajaí S.A.</b> · CNPJ 44.555.666/0001-81 · TR-000124</div>' if com_titulo else ''
    return f'''{tt}<p>Venho por meio deste comunicado informar o retorno dos produtos abaixo para abatimento de nosso déficit convosco.</p>
<table class="t"><thead><tr><th>NFD</th><th>Tipo</th><th>NF de origem</th><th class="n">Volumes</th><th class="n">Valor</th></tr></thead><tbody>{linhas}</tbody>
<tfoot><tr><td colspan="3">2 notas</td><td class="n">21</td><td class="n">{brl(24636.30)}</td></tr></tfoot></table>
<p>Este comunicado tem por objetivo deixar ambas as partes cientes do retorno dos produtos, portanto, baixamos a quantidade acima citada do saldo devedor da TransBen com a vossa.</p>
<p>Atenciosamente,</p><div>{STAMP}</div>
<div class="sig"><div>Local e data · ______________, ____/____/______</div><div>Nome, assinatura e RG do recebedor</div></div>
<p class="mot">* Motorista, traga uma via assinada e carimbada, por gentileza.</p>'''


def carga_corpo(com_titulo=True):
    linhas = ''.join(f'<tr><td><b>{n}</b></td><td>{t}</td><td>{o}</td><td class="n">{c}</td><td class="n">{p}</td><td class="n">{kg}</td><td class="n">{brl(v)}</td></tr>' for n, t, o, c, p, kg, v in NFDS)
    tt = f'<div style="display:flex;justify-content:space-between;align-items:flex-end"><div><div class="tt">Documento de carga · transferência</div><div class="st">TR-000124 · Fiação Itajaí S.A. · 44.555.666/0001-81</div></div><div style="margin-bottom:14px">{barcode_svg("TR-000124", 40, 1.3)}</div></div>' if com_titulo else ''
    return f'''{tt}<div class="kv"><div><span>Agendamento</span><b>10/10/2026</b></div><div><span>Filial</span><b>F2 · Itajaí</b></div><div><span>Motorista</span><b>Carlos Eduardo</b></div><div><span>Frota</span><b>2856</b></div>
<div><span>Transportadora</span><b>Transben</b></div><div><span>Frete</span><b>Cortesia</b></div><div><span>Pallets</span><b>2</b></div><div><span>Conferência</span><b>19 de 21 cxs</b></div></div>
<table class="t"><thead><tr><th>NFD</th><th>Tipo</th><th>NF origem</th><th class="n">Vol.</th><th class="n">Plts</th><th class="n">Peso kg</th><th class="n">Valor</th></tr></thead><tbody>{linhas}</tbody>
<tfoot><tr><td colspan="3">2 notas</td><td class="n">21</td><td class="n">2</td><td class="n">141,0</td><td class="n">{brl(24636.30)}</td></tr></tfoot></table>
<p class="warn"><b>Divergência na conferência:</b> NFD 3202880 · faltam 2 caixas de 445612-1.</p>
<div class="sig"><div>Expedição · Matriz Barra Velha</div><div>Motorista · Carlos Eduardo</div></div>'''


def mensal_corpo(cores, com_titulo=True):
    tt = '<div class="tt">Relatório mensal · setembro/2026</div><div class="st">Todos os fornecedores e filiais · gerado em 01/10/2026 07:30</div>' if com_titulo else ''
    tipos = ''.join(f'<tr><td>{t}</td><td class="n">{q}</td><td class="n">{brl(v)}</td></tr>' for t, q, v in [('Avaria', 241, 862410.20), ('Rejeição', 52, 291300.00), ('Falta', 36, 30510.40)])
    rk = ''.join(f'<tr><td>{f}</td><td class="n">{q}</td><td class="n">{t}</td><td class="n">{p}</td></tr>' for f, q, t, p in [('Metalúrgica Serra Leste', 41, '24 d', '62%'), ('Têxtil Vale Azul Ltda', 38, '19 d', '81%'), ('Fiação Itajaí S.A.', 29, '15 d', '93%')])
    return f'''{tt}<div class="kpis"><div><span>Lançadas</span><b>288</b></div><div><span>Devolvidas</span><b>293</b></div><div><span>Tempo médio</span><b>20,5 d</b></div><div><span>Pendentes no fim</span><b>131</b></div></div>
<div class="sec">Entradas × saídas · 12 meses</div>{line_chart([ENT[:-1] + [288], SAI[:-1] + [293]], MESES, 660, 165, cores)}
<div class="sec">Devolvidas por tipo</div><table class="t"><thead><tr><th>Tipo</th><th class="n">Notas</th><th class="n">Valor</th></tr></thead><tbody>{tipos}</tbody></table>
<div class="sec">Por fornecedor</div><table class="t"><thead><tr><th>Fornecedor</th><th class="n">Notas</th><th class="n">Tempo médio</th><th class="n">No prazo</th></tr></thead><tbody>{rk}</tbody></table>'''


def pagina(css, corpo):
    return (f'<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Opção de PDF</title><style>{r2.FONTS}{BASE}{css}</style></head>'
            f'<body><div class="pg">{corpo}</div></body></html>')


def opcao1():
    return {
        'comunicado': pagina(CSS1, cab1('TR-000124') + f'<div class="body">{comunicado_corpo()}</div>' + rod1('Página 1 de 1')),
        'carga': pagina(CSS1, cab1('TR-000124') + f'<div class="body">{carga_corpo()}</div>' + rod1('Página 1 de 1')),
        'mensal': pagina(CSS1, cab1('RELATÓRIO MENSAL') + f'<div class="body">{mensal_corpo(("#17215A", "#DB1920"))}</div>' + rod1('Página 1 de 4'))}


def opcao2():
    return {
        'comunicado': pagina(CSS2, cab2('TR-000124', '07/10/2026 16:32') + f'<div class="body">{comunicado_corpo()}</div>' + rod2('Página 1 de 1')),
        'carga': pagina(CSS2, cab2('TR-000124', '10/10/2026 07:12') + f'<div class="body">{carga_corpo()}</div>' + rod2('Página 1 de 1')),
        'mensal': pagina(CSS2, cab2('Relatório mensal', '01/10/2026 07:30') + f'<div class="body">{mensal_corpo(("#111827", "#9CA3AF"))}</div>' + rod2('Página 1 de 4'))}


def opcao3():
    return {
        'comunicado': pagina(CSS3, cab3('TR-000124', '07/10/2026', 'Comunicado', 'Retorno de produtos', 'À Fiação Itajaí S.A. · CNPJ 44.555.666/0001-81 · 2 NFDs · 21 volumes')
                             + f'<div class="body">{comunicado_corpo(False)}</div>' + rod3('Página 1 de 1')),
        'carga': pagina(CSS3, cab3('TR-000124', '10/10/2026', 'Documento de carga', 'Transferência TR-000124', 'Fiação Itajaí S.A. · Filial 2 – Itajaí · frota 2856 · Carlos Eduardo')
                        + f'<div class="body">{carga_corpo(False)}</div>' + rod3('Página 1 de 1')),
        'mensal': pagina(CSS3, cab3('Relatório', '01/10/2026', 'Relatório mensal', 'Setembro de 2026', 'Todos os fornecedores e filiais · comparado a agosto')
                         + f'<div class="body">{mensal_corpo(("#3B509E", "#DB1920"), False)}</div>' + rod3('Página 1 de 4'))}


if __name__ == '__main__':
    os.makedirs(f'{OUT}/html', exist_ok=True)
    for k, f in (('1', opcao1), ('2', opcao2), ('3', opcao3)):
        for nome, h in f().items():
            open(f'{OUT}/html/opcao-{k}-pdf-{nome}.html', 'w', encoding='utf-8').write(h)
    print('ok')
