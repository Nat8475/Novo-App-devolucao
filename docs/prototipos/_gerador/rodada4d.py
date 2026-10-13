"""Rodada 4 (Fase 2) · Documentos impressos gerados no navegador.

Comunicado de retorno, protocolo de notas entregues, Ficha 002 – Depósito, documentos de carga
(transferência e venda), relação de notas e etiquetas. Precisa de `qrcode` e `python-barcode`
(instalar com `pip install --target <pasta> qrcode python-barcode` e passar a pasta em PYTHONPATH).
"""
import base64
import os
import sys

import qrcode
from barcode import Code128

import rodada2 as r2
from rodada2 import icon, brl, num, LOGO_SRC
from rodada3a import board

OUT = sys.argv[3]

CSS = '''
.viewer{height:100%;display:flex;flex-direction:column;background:#525866}
.viewer>.band{height:4px;background:var(--red);flex:none}
.vbar{height:44px;flex:none;display:flex;align-items:center;gap:14px;padding:0 20px;background:#3A3F4B;color:#E6E8EE;font-size:.84rem}
.vbar b{font-weight:600}
.vbar .sp{flex:1}
.vbar .i{color:#AEB4C2}
.pages{flex:1;display:flex;justify-content:center;align-items:center;gap:56px}
.pw{width:572px;height:809px;flex:none;box-shadow:0 18px 40px -16px rgba(0,0,0,.6)}
.pw.land{width:1078px;height:762px}
.paper{width:794px;height:1123px;transform:scale(.72);transform-origin:0 0;background:#fff;color:#1D2433;font-family:var(--font);position:relative;padding:56px 64px;display:flex;flex-direction:column;font-size:13.5px;line-height:1.5}
.paper.land{width:1123px;height:794px;transform:scale(.96)}
.paper .dsp{font-family:var(--display);text-transform:uppercase;letter-spacing:.03em}
.tim-h{display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:14px;border-bottom:3px solid #DB1920}
.tim-h img{height:46px}
.tim-h .co{text-align:right;font-size:11px;line-height:1.45;color:#4B5563}
.tim-h .co b{color:#17215A;font-size:12px}
.tim-f{margin-top:auto;padding-top:10px;border-top:1px solid #C9CED8;display:flex;justify-content:space-between;font-size:10.5px;color:#6B7280}
.dtitle{font-family:var(--display);font-weight:700;font-size:26px;letter-spacing:.04em;text-transform:uppercase;color:#17215A;margin:30px 0 4px}
.dsub{font-size:12px;color:#6B7280;margin-bottom:22px}
.dt{width:100%;border-collapse:collapse;font-size:12.5px;margin:6px 0 4px}
.dt th{font-family:var(--display);font-weight:600;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#4B5563;text-align:left;padding:7px 8px;border-bottom:2px solid #17215A}
.dt th.n,.dt td.n{text-align:right}
.dt td{padding:7px 8px;border-bottom:1px solid #DDE1E8;font-variant-numeric:tabular-nums;vertical-align:top}
.dt tfoot td{font-weight:700;border-top:2px solid #17215A;border-bottom:0}
.sig{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:46px;font-size:11.5px;color:#4B5563;text-align:center}
.sig div{border-top:1px solid #1D2433;padding-top:6px}
.stamp{display:inline-block;border:2px solid #3B509E;color:#3B509E;border-radius:6px;padding:10px 14px;font-size:10.5px;line-height:1.5;font-weight:600;transform:rotate(-2deg);margin-top:10px}
.stamp b{font-size:11.5px}
.kvd{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid #C9CED8;border-radius:6px;overflow:hidden;margin-bottom:16px}
.kvd div{padding:8px 10px;border-right:1px solid #DDE1E8;border-bottom:1px solid #DDE1E8}
.kvd div:nth-child(4n){border-right:0}
.kvd div:nth-last-child(-n+4){border-bottom:0}
.kvd span{display:block;font-size:10px;color:#6B7280;text-transform:uppercase;letter-spacing:.06em}
.kvd b{font-size:13px;font-variant-numeric:tabular-nums}
.ref{position:absolute;top:22px;right:64px;font-size:10px;color:#9CA3AF;font-variant-numeric:tabular-nums}
.ficha{border:3px solid #17215A;flex:1;display:grid;grid-template-rows:auto auto auto 1fr auto}
.ficha .fh{display:flex;align-items:center;justify-content:space-between;padding:14px 22px;border-bottom:3px solid #17215A}
.ficha .fh .t{font-family:var(--display);font-weight:700;font-size:40px;letter-spacing:.06em;color:#17215A}
.ficha .fh img{height:44px}
.frow{display:grid;grid-template-columns:1.6fr 1fr;border-bottom:2px solid #17215A}
.frow>div{padding:12px 22px;border-right:2px solid #17215A}
.frow>div:last-child{border-right:0}
.fl{font-family:var(--display);font-weight:600;font-size:14px;letter-spacing:.12em;color:#4B5563}
.fv{font-family:var(--display);font-weight:700;font-size:34px;color:#111;line-height:1.1;margin-top:2px;font-variant-numeric:tabular-nums}
.marks{display:flex;gap:46px;padding:12px 22px;border-bottom:2px solid #17215A;align-items:center}
.mk{display:flex;align-items:center;gap:12px;font-family:var(--display);font-weight:700;font-size:26px;letter-spacing:.06em}
.mk i{width:34px;height:34px;border:3px solid #111;display:grid;place-items:center;font-style:normal;font-size:28px;line-height:1}
.mk.off{color:#9CA3AF}.mk.off i{border-color:#9CA3AF}
.fmain{display:grid;grid-template-columns:1.6fr 1fr 1fr}
.fmain>div{padding:14px 22px;border-right:2px solid #17215A;display:flex;flex-direction:column;justify-content:center}
.fmain>div:last-child{border-right:0}
.fbig{font-family:var(--display);font-weight:700;font-size:64px;line-height:1;font-variant-numeric:tabular-nums}
.fbot{border-top:3px solid #17215A;background:#17215A;color:#fff;text-align:center;font-family:var(--display);font-weight:700;font-size:56px;letter-spacing:.2em;padding:6px 0}
.labels{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.lbl{border:1px dashed #9CA3AF;border-radius:4px;padding:12px;height:228px;display:flex;flex-direction:column;gap:6px;font-size:11.5px}
.lbl .h{display:flex;justify-content:space-between;align-items:center}
.lbl .h img{height:22px}
.lbl .big{font-family:var(--display);font-weight:700;font-size:30px;line-height:1;color:#111}
.lbl .vol{font-family:var(--display);font-weight:700;font-size:22px;color:#17215A}
.qrbox{display:flex;gap:12px;align-items:center}
.ch{font-size:10px;letter-spacing:.02em;color:#4B5563;word-break:break-all;font-variant-numeric:tabular-nums}
.cut{font-size:10px;color:#9CA3AF;text-align:center;margin:-4px 0 8px}
'''

TIM_FIN = ('Transben Transportes LTDA', 'CNPJ 03.523.549/0001-59', 'Brusque · SC')


def barcode_svg(txt, h=60, mod=2.0):
    bits = Code128(txt).build()[0]
    x, rects = 0, ''
    i = 0
    while i < len(bits):
        if bits[i] == '1':
            j = i
            while j < len(bits) and bits[j] == '1':
                j += 1
            rects += f'<rect x="{i * mod}" y="0" width="{(j - i) * mod}" height="{h}"/>'
            i = j
        else:
            i += 1
    w = len(bits) * mod
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" fill="#111" aria-label="Código de barras {txt}">{rects}</svg>'


def qr_svg(txt, size=110):
    q = qrcode.QRCode(border=0, error_correction=qrcode.constants.ERROR_CORRECT_M)
    q.add_data(txt)
    q.make()
    m = q.get_matrix()
    n = len(m)
    rects = ''.join(f'<rect x="{x}" y="{y}" width="1" height="1"/>' for y, row in enumerate(m) for x, v in enumerate(row) if v)
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {n} {n}" fill="#111" shape-rendering="crispEdges" aria-label="QR Code">{rects}</svg>'


def timbrado_h():
    return f'<div class="h3x"><img src="{LOGO_SRC}" alt="Transben"></div>'


# ── Visual dos PDFs: opção 3 · Resumo em destaque (escolhida na rodada 6). O comunicado segue o modelo da Transben. ──
CSS3 = """
.paper>*{flex-shrink:0}
.paper .h3x{display:flex;align-items:center;padding-bottom:2px}
.paper .h3x img{height:32px}
.paper .ref{top:60px;right:64px;background:#EEF0F7;color:#17215A;border-radius:999px;padding:4px 12px;font-size:11px;font-weight:600}
.paper .hero{margin:16px 0 18px;background:#17215A;color:#fff;border-radius:12px;overflow:hidden}
.paper .hero .in{padding:14px 18px 12px}
.paper .hero .r{height:4px;background:#DB1920}
.paper .hero .lb{display:inline-block;background:#DB1920;border-radius:999px;padding:2px 10px;font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}
.paper .hero .tt{font-family:var(--display);font-weight:700;font-size:27px;line-height:1.1;margin-top:8px}
.paper .hero .st{font-size:12px;color:#C9D0F2;margin-top:3px}
.paper .hero .st b{color:#fff!important}
.paper .row{display:flex;flex-wrap:nowrap;align-items:center}
.paper .row>div:first-child{flex:1;margin-right:16px}
.paper .dt{border-collapse:separate;border-spacing:0 3px}
.paper .dt th{border:0;font-family:var(--font);font-weight:600;font-size:10px;letter-spacing:0;text-transform:none;color:#6B7280;padding:2px 8px}
.paper .dt td{border:0;background:#F5F6FA;padding:6px 8px}
.paper .dt td:first-child{border-radius:8px 0 0 8px}
.paper .dt td:last-child{border-radius:0 8px 8px 0}
.paper .dt tfoot td{background:#E6E9F2;border:0}
.paper .dt td.grp-t{background:transparent;border-radius:0;padding:12px 4px 2px}
.paper .dt tr.sub td{background:#EEF0F7}
.paper .kvd{border:0;gap:8px;overflow:visible}
.paper .kvd div{border:0!important;background:#F5F6FA;border-radius:10px;padding:9px 11px}
.paper .kvd span{text-transform:none;letter-spacing:0;font-size:10.5px}
.paper .rp-kpi div{border:0;background:#F5F6FA;border-radius:10px;padding:10px 12px}
.paper .rp-kpi span{text-transform:none;letter-spacing:0;font-size:10.5px}
.paper .rp-kpi b{color:#17215A}
.paper .rp-sec{font-family:var(--font);font-size:13px;letter-spacing:0;text-transform:none;display:flex;align-items:center;gap:8px;color:#17215A}
.paper .rp-sec::before{content:"";width:4px;height:14px;border-radius:2px;background:#DB1920}
.paper .tim-f{border-top:0;color:#9CA3AF;align-items:center}
.paper .tim-f span:last-child{background:#EEF0F7;color:#17215A;border-radius:999px;padding:2px 10px;font-weight:600;white-space:nowrap}
.paper .rh2{border-bottom:0}
.paper .rh2 span{background:#EEF0F7;color:#17215A;border-radius:999px;padding:3px 12px;font-weight:600}
.paper .tipo3 div{border:0;border-left:4px solid;background:#F5F6FA;border-radius:10px}
.paper .ficha{border:2px solid #17215A;border-radius:16px;overflow:hidden}
.paper .ficha .fh{background:#17215A;border-bottom:5px solid #DB1920}
.paper .ficha .fh .t{color:#fff}
.paper .ficha .fh img{background:#fff;padding:6px 10px;border-radius:8px;height:54px}
.paper .ficha .mk i{border-radius:7px}
.paper .lbl{border-radius:10px}
.paper .dtitle,.paper .dsub{display:none}
"""

ROT_DOC = ('Protocolo', 'Relação', 'Etiquetas', 'Documento', 'Comunicado')


def estilo3(conteudo):
    """Transforma título + subtítulo do documento no bloco azul de destaque da opção 3."""
    import re

    def hero(m):
        titulo, sub = m.group(2), m.group(3)
        if ' · ' in titulo:
            rot, titulo = titulo.split(' · ', 1)
            titulo = titulo[:1].upper() + titulo[1:]
        else:
            rot = 'Documento' if titulo.startswith(ROT_DOC) else 'Relatório'
        return f'<div class="hero"><div class="in"><span class="lb">{rot}</span><div class="tt">{titulo}</div><div class="st">{sub}</div></div><div class="r"></div></div>'
    return re.sub(r'<div class="dtitle"( style="[^"]*")?>(.*?)</div><div class="dsub">(.*?)</div>', hero, conteudo)


def timbrado_f(pag='Página 1 de 1'):
    return f'<div class="tim-f"><span>{TIM_FIN[0]} · {TIM_FIN[1]} · {TIM_FIN[2]}</span><span>{pag}</span></div>'


def viewer(titulo, info, pages):
    return (f'<div class="viewer"><div class="band"></div><div class="vbar">{icon("printer", 16)}<b>{titulo}</b><span>{info}</span><span class="sp"></span>'
            f'{icon("download", 16)}<span>Baixar PDF</span>{icon("printer", 16)}<span>Imprimir</span></div><div class="pages">{pages}</div></div>')


def pw(conteudo, land=False):
    return f'<div class="pw{" land" if land else ""}"><div class="paper{" land" if land else ""}">{estilo3(conteudo)}</div></div>'


NFDS_TR = [(3191402, 'Avaria', '66.810', 3, 1, 28.4, 1985.40), (3202880, 'Rejeição', '67.044', 18, 1, 112.6, 22650.90)]


# Comunicado: igual ao modelo da Transben (papel timbrado de fundo, texto por cima nas mesmas posições).
# O papel timbrado é uma imagem que o Admin troca em Empresas emissoras.
TIMBRADO_SRC = 'data:image/jpeg;base64,' + base64.b64encode(open(os.path.join(os.path.dirname(r2.LOGO), 'timbrado.jpg'), 'rb').read()).decode()
MESES_EXT = ['JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO']
CSS += """
.timb{position:absolute;inset:0;background:#fff url(%s) 0 0/100%% 100%% no-repeat;font-family:Arial,Helvetica,'Liberation Sans',sans-serif;color:#000;font-size:12pt;line-height:1.25}
.timb .c{position:absolute;left:29.9mm;right:28mm}
.timb .carimbo{position:absolute;left:29.9mm;top:139.8mm;width:70mm;border:1px solid #000;padding:0 2mm .3mm;font-family:'Times New Roman','Liberation Serif',Times,serif;font-size:7.6pt;line-height:1.17}
""" % TIMBRADO_SRC
CARIMBO = ['TB TRANSPORTES RODOVIARIOS EIRELI', 'RODOVIA BR 101, KM 83, SALA 02', 'SERTAOZINHO| Barra Velha - SC CEP 88390-000', 'TELEFONE 4734461009',
           'INSCRIÇÃO ESTADUAL 256.129.126', 'CNPJ 12.140.895/0001-49']


def comunicado(dia=7, mes=10, ano=2026, destino='FIAÇÃO ITAJAÍ S.A.', nfds=('3191402', '3202880')):
    rot = 'NFD' if len(nfds) == 1 else 'NFDs'
    return pw(f'''<div class="timb">
<div class="c" style="top:50.4mm;font-weight:bold">Barra Velha, {dia:02d} de {MESES_EXT[mes - 1]} de {ano}</div>
<div class="c" style="top:67.2mm">A {destino}</div>
<div class="c" style="top:75.6mm;font-weight:bold">COMUNICADO DE RETORNO DE PRODUTOS</div>
<div class="c" style="top:84mm;line-height:5.6mm;white-space:nowrap">Venho por meio deste comunicado informar o retorno dos produtos abaixo para<br>abatimento de nosso déficit convosco.</div>
<div class="c" style="top:97.7mm;font-weight:bold">{rot}: {", ".join(nfds)}</div>
<div class="c" style="top:107.8mm;line-height:5.25mm;white-space:nowrap">Este comunicado tem por objetivo deixar ambas as partes cientes do retorno<br>dos produtos, portanto, baixamos a quantidade acima citada do saldo devedor<br>da TransBen com a vossa.</div>
<div class="c" style="top:130.8mm">Atenciosamente</div>
<div class="carimbo">{"<br>".join(CARIMBO)}</div>
<div class="c" style="top:168mm">__________________, ____/_____/_____</div>
<div class="c" style="top:176.2mm">Local e Data</div>
<div class="c" style="top:185mm">_______________________________________________</div>
<div class="c" style="top:192.7mm">Nome, Assinatura e RG do Recebedor</div>
<div class="c" style="top:201.7mm;color:#E8131B;font-style:italic">*Motorista, traga uma via assinada e carimbada, por gentileza.</div>
</div>''')


def protocolo():
    return pw(f'''<span class="ref">TR-000125 · TR-000124 · TR-000123</span>{timbrado_h()}
<div class="dtitle">Protocolo de notas entregues</div><div class="dsub">Barra Velha, 10/10/2026</div>
<table class="dt"><thead><tr><th style="width:150px">Frota</th><th style="width:150px">Motorista</th><th>Cliente: NFDs</th></tr></thead><tbody>
<tr><td style="white-space:nowrap"><b>2856/1365</b></td><td>CARLOS EDUARDO</td><td>METALÚRGICA SERRA LESTE: 3204126, 3210455, 3186117<br>FIAÇÃO ITAJAÍ: 3191402, 3202880</td></tr>
<tr><td style="white-space:nowrap"><b>3012/1402/1530/1611</b></td><td>ROGÉRIO ALVES</td><td>CERÂMICA ALTO VALE: 3195530</td></tr></tbody></table>
<div class="sig" style="margin-top:70px"><div>Local e data &nbsp;·&nbsp; ______________, ____/____/______</div><div>Recebedor</div></div>
{timbrado_f()}''')


def ficha():
    return pw(f'''<div class="ficha"><div class="fh"><span class="t">FICHA 002 – DEPÓSITO</span><img src="{LOGO_SRC}" alt="Transben"></div>
<div class="frow"><div><div class="fl">FORNECEDOR</div><div class="fv">TÊXTIL VALE AZUL LTDA</div></div><div><div class="fl">CHEGADA NO DEPÓSITO</div><div class="fv">18/09/2026</div></div></div>
<div class="marks"><span class="mk off"><i></i>SOBRA</span><span class="mk"><i>✕</i>DEVOLUÇÃO</span><span class="mk off"><i></i>VENDA</span><span style="margin-left:auto;font-size:13px;color:#6B7280">Avaria · NF de origem 21.005</span></div>
<div class="fmain"><div><div class="fl">NFD</div><div class="fbig">3199447</div><div style="margin-top:10px">{barcode_svg("3199447", 70, 2.4)}</div></div>
<div><div class="fl">QNT. VOLUMES</div><div class="fbig">75</div></div><div><div class="fl">QNT. PALETES</div><div class="fbig">2</div></div></div>
<div class="fbot">DEVOLUÇÃO</div></div>''', land=True)


def carga_tr():
    tr = ''.join(f'<tr><td><b>{n}</b></td><td>{t}</td><td>{o}</td><td class="n">{c}</td><td class="n">{p}</td><td class="n">{str(kg).replace(".", ",")}</td><td class="n">{brl(v)}</td></tr>' for n, t, o, c, p, kg, v in NFDS_TR)
    return pw(f'''<span class="ref">emitido em 10/10/2026 07:12 por Bruno Lima</span>{timbrado_h()}
<div class="row" style="justify-content:space-between;align-items:flex-end"><div><div class="dtitle">Documento de carga · transferência</div><div class="dsub">TR-000124 · Fiação Itajaí S.A. · 44.555.666/0001-81</div></div><div style="margin-bottom:18px">{barcode_svg("TR-000124", 44, 1.4)}</div></div>
<div class="kvd"><div><span>Agendamento</span><b>10/10/2026</b></div><div><span>Filial</span><b>F2 · Itajaí</b></div><div><span>Motorista</span><b>Carlos Eduardo</b></div><div><span>Frota</span><b>2856/1365</b></div>
<div><span>Transportadora</span><b>Transben</b></div><div><span>Frete</span><b>Cortesia</b></div><div><span>Pallets</span><b>2</b></div><div><span>Conferência</span><b>19 de 21 cxs</b></div></div>
<table class="dt"><thead><tr><th>NFD</th><th>Tipo</th><th>NF origem</th><th class="n">Volumes</th><th class="n">Plts</th><th class="n">Peso kg</th><th class="n">Valor</th></tr></thead><tbody>{tr}</tbody>
<tfoot><tr><td colspan="3">2 notas</td><td class="n">21</td><td class="n">2</td><td class="n">141,0</td><td class="n">{brl(24636.30)}</td></tr></tfoot></table>
<p style="margin:12px 0 0;font-size:12px;color:#B45309"><b>Divergência na conferência:</b> NFD 3202880 · faltam 2 caixas de 445612-1.</p>
<div class="sig"><div>Expedição · Matriz Barra Velha</div><div>Motorista · Carlos Eduardo</div></div>
{timbrado_f()}''')


def carga_venda():
    vs = [(3184052, 'Avaria', 12, 1, 18240.50), (3199447, 'Avaria', 75, 2, 11283.75)]
    tr = ''.join(f'<tr><td><b>{n}</b></td><td>{t}</td><td class="n">{c}</td><td class="n">{p}</td><td class="n">{brl(v)}</td></tr>' for n, t, c, p, v in vs)
    return pw(f'''<span class="ref">emitido em 10/10/2026 10:48 por Ana Souza</span>{timbrado_h()}
<div class="dtitle">Documento de carga · venda</div><div class="dsub">Têxtil Vale Azul Ltda · 11.222.333/0001-81</div>
<div class="kvd"><div><span>Data da venda</span><b>10/10/2026</b></div><div><span>Documento</span><b>NF 58.112</b></div><div><span>Valor da venda</span><b>{brl(14500)}</b></div><div><span>Motivo</span><b>Autorizada pelo fornecedor</b></div></div>
<table class="dt"><thead><tr><th>NFD</th><th>Tipo</th><th class="n">Volumes</th><th class="n">Plts</th><th class="n">Valor da nota</th></tr></thead><tbody>{tr}</tbody>
<tfoot><tr><td colspan="2">2 notas</td><td class="n">87</td><td class="n">3</td><td class="n">{brl(29524.25)}</td></tr></tfoot></table>
<div class="sig" style="margin-top:80px"><div>Expedição · Matriz Barra Velha</div><div>Retirado por (nome e documento)</div></div>
{timbrado_f()}''')


def relacao():
    from rodada3a import ROWS
    tr = ''.join(f'<tr><td><b>{n}</b></td><td>{tn}</td><td>{f}</td><td>{ent}</td><td class="n">{d}</td><td class="n">{vol}</td><td class="n">{plt}</td><td class="n">{brl(v)}</td></tr>'
                 for (n, t, tn, f, cnpj, nfo, ent, d, vol, v, s, sn, man, plt) in ROWS)
    return pw(f'''{timbrado_h()}<div class="dtitle">Relação de notas</div><div class="dsub">Visão “Pendentes” · 9 de 128 notas · gerada em 10/10/2026 10:52 por Ana Souza</div>
<table class="dt" style="font-size:11.5px"><thead><tr><th>NFD</th><th>Tipo</th><th>Fornecedor</th><th>Entrada</th><th class="n">Dias</th><th class="n">Vol.</th><th class="n">Plts</th><th class="n">Valor</th></tr></thead><tbody>{tr}</tbody>
<tfoot><tr><td colspan="5">9 notas</td><td class="n">182</td><td class="n">14</td><td class="n">{brl(sum(r[9] for r in ROWS))}</td></tr></tfoot></table>
{timbrado_f()}''')


# ── Etiquetas: impressora térmica Zebra ZT230 (rolo, só preto, até 104 mm de largura). Uma etiqueta por página. ──
LOGO_MONO = 'data:image/png;base64,' + base64.b64encode(open(os.path.join(os.path.dirname(r2.LOGO), 'logo-mono.png'), 'rb').read()).decode()
ETQ_W, ETQ_H = 100, 50   # mm; o tamanho do rolo é configurável no Admin
CHAVE_ETQ = '42260979379491002399550010030000011100000014'
ETQ_CSS = """
.zlab{width:%(w)smm;height:%(h)smm;background:#fff;color:#000;font-family:var(--font);position:relative;overflow:hidden;padding:2.5mm 3mm;display:flex;flex-direction:column}
.zlab .zh{display:flex;justify-content:space-between;align-items:center;border-bottom:.5mm solid #000;padding-bottom:1.2mm}
.zlab .zh img{height:5.5mm;display:block}
.zlab .zh b{font-family:var(--display);font-size:14pt;letter-spacing:.02em}
.zlab .zn{font-family:var(--display);font-weight:700;font-size:25pt;line-height:1;margin-top:1.4mm;letter-spacing:.01em}
.zlab .zf{font-size:8.5pt;font-weight:700;line-height:1.2;text-transform:uppercase;margin-top:.6mm;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.zlab .zs{font-size:7.5pt;line-height:1.2}
.zlab .zb{margin-top:auto;display:flex;flex-direction:column;align-items:center}
.zlab .zb small{font-size:7pt;letter-spacing:.15em;margin-top:.3mm}
.zlab .zq{display:flex;gap:3mm;margin-top:1.5mm}
.zlab .zch{font-size:6.3pt;letter-spacing:.04em;margin-top:auto;font-variant-numeric:tabular-nums}
""" % {'w': ETQ_W, 'h': ETQ_H}


def zbarcode(txt, h_mm=11, mod_mm=0.375):
    """Code 128 em milímetros, com módulos múltiplos do ponto da impressora (0,375 mm = 3 pontos a 203 dpi)."""
    bits = Code128(txt).build()[0]
    rects, i = '', 0
    while i < len(bits):
        if bits[i] == '1':
            j = i
            while j < len(bits) and bits[j] == '1':
                j += 1
            rects += f'<rect x="{i}" y="0" width="{j - i}" height="1"/>'
            i = j
        else:
            i += 1
    n = len(bits)
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{n * mod_mm:.2f}mm" height="{h_mm}mm" viewBox="0 0 {n} 1" preserveAspectRatio="none" shape-rendering="crispEdges" fill="#000">{rects}</svg>'


def zqr(txt, mod_mm=1.0):
    q = qrcode.QRCode(border=0, error_correction=qrcode.constants.ERROR_CORRECT_M)
    q.add_data(txt)
    q.make()
    m = q.get_matrix()
    n = len(m)
    rects = ''.join(f'<rect x="{x}" y="{y}" width="1" height="1"/>' for y, row in enumerate(m) for x, v in enumerate(row) if v)
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{n * mod_mm}mm" height="{n * mod_mm}mm" viewBox="0 0 {n} {n}" shape-rendering="crispEdges" fill="#000">{rects}</svg>'


def etiqueta_caixa(vol, total, nfd='3199447', forn='TÊXTIL VALE AZUL LTDA', tipo='AVARIA', entrada='18/09/2026'):
    return (f'<div class="zlab"><div class="zh"><img src="{LOGO_MONO}" alt="Transben"><b>VOL. {vol}/{total}</b></div>'
            f'<div class="zn">NFD {nfd}</div><div class="zf">{forn}</div><div class="zs">{tipo} · entrada {entrada} · Matriz Barra Velha</div>'
            f'<div class="zb">{zbarcode(nfd)}<small>{nfd}</small></div></div>')


def etiqueta_nf(nfd='3199447', forn='TÊXTIL VALE AZUL LTDA', origem='21.005', vol=75):
    ch = ' '.join(CHAVE_ETQ[k:k + 4] for k in range(0, 44, 4))
    return (f'<div class="zlab"><div class="zh"><img src="{LOGO_MONO}" alt="Transben"><b>NFD</b></div>'
            f'<div class="zq">{zqr(CHAVE_ETQ, 1.0)}<div style="min-width:0"><div class="zn" style="font-size:22pt;margin-top:0">{nfd}</div><div class="zf">{forn}</div>'
            f'<div class="zs">NF de origem {origem}<br>{vol} volumes · avaria</div></div></div><div class="zch">{ch}</div></div>')


def etiquetas_html():
    """Arquivo para a Zebra: página do tamanho da etiqueta, uma etiqueta por página, só preto."""
    labs = [etiqueta_caixa(1, 75), etiqueta_caixa(2, 75), etiqueta_nf()]
    corpo = ''.join(f'<div class="pgz">{l}</div>' for l in labs)
    return (f'<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Etiquetas · Zebra ZT230</title><style>{r2.FONTS}'
            f':root{{--font:"Barlow",Arial,sans-serif;--display:"Barlow Condensed","Barlow",sans-serif}}*{{box-sizing:border-box}}'
            f'html,body{{margin:0;background:#525866;-webkit-print-color-adjust:exact;print-color-adjust:exact}}'
            f'.pgz{{width:{ETQ_W}mm;height:{ETQ_H}mm;margin:16px auto;box-shadow:0 6px 18px -6px rgba(0,0,0,.6)}}'
            f'@media print{{html,body{{background:#fff}}.pgz{{margin:0;box-shadow:none;break-after:page}}.pgz:last-child{{break-after:auto}}}}'
            f'@page{{size:{ETQ_W}mm {ETQ_H}mm;margin:0}}{ETQ_CSS}</style></head><body>{corpo}</body></html>')


def etiquetas_a4_html():
    """Opção folha A4 (impressora comum): as mesmas etiquetas, 10 por folha (2 × 5), com marcas de corte."""
    labs = [etiqueta_caixa(k, 75) for k in range(1, 9)] + [etiqueta_nf(), etiqueta_nf()]
    grade = ''.join(f'<div class="cel">{l}</div>' for l in labs)
    return (f'<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Etiquetas · folha A4</title><style>{r2.FONTS}'
            f':root{{--font:"Barlow",Arial,sans-serif;--display:"Barlow Condensed","Barlow",sans-serif}}*{{box-sizing:border-box}}'
            f'html,body{{margin:0;background:#525866;-webkit-print-color-adjust:exact;print-color-adjust:exact}}'
            f'.folha{{width:210mm;height:296.8mm;margin:24px auto;background:#fff;padding:20mm 5mm 0;box-shadow:0 10px 30px -10px rgba(0,0,0,.5)}}'
            f'.grade{{display:grid;grid-template-columns:repeat(2,{ETQ_W}mm);grid-auto-rows:{ETQ_H}mm;column-gap:0;row-gap:0;justify-content:center}}'
            f'.cel{{outline:.2mm dashed #9CA3AF;outline-offset:-.1mm}}'
            f'.aviso{{text-align:center;font:9px var(--font);color:#9CA3AF;margin-top:4mm}}'
            f'@media print{{html,body{{background:#fff}}.folha{{margin:0;box-shadow:none}}}}'
            f'@page{{size:A4;margin:0}}{ETQ_CSS}</style></head><body><div class="folha"><div class="grade">{grade}</div>'
            f'<div class="aviso">Folha A4 · 10 etiquetas de {ETQ_W} × {ETQ_H} mm · linhas tracejadas = corte</div></div></body></html>')


def etiquetas():
    labs = [etiqueta_caixa(1, 75), etiqueta_caixa(2, 75), etiqueta_nf()]
    grade = ''.join(f'<div style="border:1px dashed #9CA3AF;border-radius:2mm;width:{ETQ_W}mm;height:{ETQ_H}mm;overflow:hidden">{l}</div>' for l in labs)
    return pw(f'''<style>{ETQ_CSS}</style><div class="dtitle" style="margin-top:0">Etiquetas</div><div class="dsub">Zebra ZT230 · rolo de {ETQ_W} × {ETQ_H} mm · só preto · uma etiqueta por vez (tamanho real)</div>
<div style="display:flex;flex-direction:column;align-items:center;gap:5mm;margin-top:3mm">{grade}</div>
<p style="font-size:11px;color:#6B7280;margin-top:5mm;text-align:center">Etiqueta de caixa (uma por volume, 1/75, 2/75…) e etiqueta da NF com QR da chave de acesso. O tamanho do rolo muda no Admin.</p>''')


def pagina():
    frames = [('1 · Comunicado e protocolo', 'comunicado em papel timbrado com carimbo da empresa operacional; protocolo com várias transferências por frota',
               viewer('Comunicado · Protocolo', 'A4 retrato', comunicado() + protocolo())),
              ('2 · Ficha 002 – Depósito', 'paisagem, já preenchida no lançamento, com código de barras da NFD; “Sobra” sai em branco',
               viewer('Ficha 002 – Depósito', 'A4 paisagem', ficha())),
              ('3 · Documentos de carga', 'transferência (com resultado da conferência) e venda',
               viewer('Documentos de carga', 'A4 retrato', carga_tr() + carga_venda())),
              ('4 · Relação de notas e etiquetas', 'relação da lista filtrada; etiquetas da Zebra ZT230 (100 × 50 mm, só preto) de caixa e da NF com QR',
               viewer('Relação · Etiquetas', 'A4 retrato', relacao() + etiquetas()))]
    h = board('Documentos impressos',
              'Rodada 4 · Fase 2. Documentos gerados no navegador, mantendo os modelos atuais com a identidade nova: papel timbrado da matriz financeira, carimbo e local/data da matriz operacional (Admin › Empresas emissoras).',
              frames, CSS + CSS3)
    return h.replace('<title>Rodada 3a ·', '<title>Rodada 4 ·')


if __name__ == '__main__':
    import os
    os.makedirs(OUT, exist_ok=True)
    open(f'{OUT}/4-documentos-impressos.html', 'w', encoding='utf-8').write(pagina())
    print('ok')
