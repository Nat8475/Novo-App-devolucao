"""Rodada 6 · Três opções de visual para os e-mails, dentro da identidade A · Frota.

1 · Faixa Frota      — cabeçalho azul-marinho com a faixa vermelha, títulos condensados e números em "placa", como no sistema.
2 · Documento        — visual de documento fiscal: campos em caixas, grade nas tabelas, quase sem cor. O que melhor imprime.
3 · Resumo em destaque — o número principal num bloco azul no topo e cartões abaixo; pensado primeiro para o celular.

As amostras (NFD, transferência, alerta) usam os mesmos dados dos protótipos atuais. Uso: python3 opcoes_email.py <logo.png> <saida>
"""
import os
import sys
from html import escape

import gerar_email as e1
from gerar_email4 import brl

SAIDA = sys.argv[2]
LOGO = e1.LOGO
NAVY, RED, BLUE, INK, INK2, LINE, SOFT = '#17215A', '#DB1920', '#3B509E', '#1F2937', '#4B5563', '#E5E7EB', '#F5F6FA'
COND = "'Barlow Condensed','Arial Narrow',Arial,sans-serif"
BODY = "Barlow,Arial,Helvetica,sans-serif"
TIPO_COR = {'Avaria': '#B45309', 'Rejeição': '#B91C1C', 'Falta': '#1D4ED8'}
FONTES = '<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;600;700&family=Barlow+Condensed:wght@600;700&display=swap" rel="stylesheet">'


def num(v, c=0):
    return f'{v:,.{c}f}'.replace(',', 'X').replace('.', ',').replace('X', '.')


def tr(conteudo, pad='0 28px'):
    return f'<tr><td style="padding:{pad}">{conteudo}</td></tr>'


def documento(m, corpo, fundo, cartao):
    return f'''<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">{FONTES}
<title>{escape(m["assunto"])}</title>
<style>body{{margin:0;padding:0;background:{fundo}}}
@media (max-width:600px){{.card{{width:100%!important;border-radius:0!important}}.k{{display:inline-block!important;width:48%!important;box-sizing:border-box}}.hm{{display:none!important}}.stack{{display:block!important;width:100%!important;text-align:left!important}}}}</style></head>
<body style="margin:0;padding:0;background:{fundo};font-family:{BODY}">
<div style="max-width:640px;margin:16px auto 0;padding:12px 16px;border:1px dashed #9CA3AF;border-radius:10px;background:#FFFFFF;font-family:Arial,sans-serif;font-size:13px;line-height:21px;color:{INK}">
<div style="font-size:11px;color:#6B7280;text-transform:uppercase;letter-spacing:.6px;padding-bottom:4px">Prévia na caixa de entrada (não faz parte do e-mail)</div>
<b>Assunto:</b> {escape(m["assunto"])}<br><b>Texto de prévia:</b> <span style="color:#6B7280">{escape(m["preview"])}</span></div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{fundo}"><tr><td align="center" style="padding:16px 8px 32px">
<table role="presentation" class="card" width="640" cellpadding="0" cellspacing="0" style="width:640px;max-width:640px;{cartao}">{corpo}</table>
</td></tr></table></body></html>'''


# ═════════════════════════════ OPÇÃO 1 · FAIXA FROTA ═════════════════════════════
class Frota:
    nome, fundo = 'Faixa Frota', '#EEF0F5'

    def cartao(self):
        return 'background:#FFFFFF;border-collapse:separate;border-radius:10px;overflow:hidden;border:1px solid #DDE1EA'

    def topo(self, m):
        return (f'<tr><td style="background:{NAVY};padding:16px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>'
                f'<td class="stack" valign="middle"><span style="display:inline-block;background:#FFFFFF;border-radius:6px;padding:7px 10px"><img src="{LOGO}" width="132" alt="Transben" style="display:block;border:0;width:132px;height:auto"></span></td>'
                f'<td class="stack" valign="middle" align="right" style="font-family:{COND};color:#FFFFFF"><div style="font-size:18px;font-weight:700;letter-spacing:1.5px">{m["ref"]}</div>'
                f'<div style="font-family:{BODY};font-size:12px;color:#C9D0F2">{m["data"]}</div></td></tr></table></td></tr>'
                f'<tr><td style="height:4px;line-height:4px;font-size:0;background:{RED}">&nbsp;</td></tr>')

    def titulo(self, m):
        sub = ''.join(f'<div style="font-size:13px;line-height:20px;color:{INK2}">{s}</div>' for s in m['sub'])
        return tr(f'<div style="font-family:{COND};font-size:13px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:{m.get("cor", RED)}">{m["rotulo"]}</div>'
                  f'<div style="font-family:{COND};font-size:28px;line-height:32px;font-weight:700;text-transform:uppercase;color:{NAVY};padding:2px 0 4px">{escape(m["titulo"])}</div>{sub}', '20px 28px 0')

    def texto(self, t):
        return tr(f'<div style="font-size:14px;line-height:22px;color:{INK}">{t}</div>', '16px 28px 0')

    def kpis(self, itens):
        w = int(100 / len(itens))
        tds = ''.join(f'<td class="k" valign="top" style="width:{w}%;padding:10px 12px;border-left:{"0" if i == 0 else "1px solid #DDE1EA"}">'
                      f'<div style="font-family:{COND};font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#6B7280">{r}</div>'
                      f'<div style="font-family:{COND};font-size:22px;line-height:26px;font-weight:700;color:{NAVY};white-space:nowrap">{v}</div></td>' for i, (r, v) in enumerate(itens))
        return tr(f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:2px solid {NAVY};border-bottom:1px solid #DDE1EA"><tr>{tds}</tr></table>', '18px 28px 0')

    def placa(self, n):
        return f'<span style="display:inline-block;border:1.5px solid {NAVY};border-radius:4px;padding:1px 7px;font-family:{COND};font-weight:700;font-size:17px;letter-spacing:.5px;color:{NAVY}">{n}</span>'

    def tipo(self, t):
        return f'<span style="font-family:{COND};font-weight:700;font-size:13px;letter-spacing:1px;text-transform:uppercase;color:{TIPO_COR[t]}">{t}</span>'

    def nota(self, n):
        itens = ''.join(f'<tr><td style="padding:3px 10px 3px 0;font-size:13px;color:{INK2};white-space:nowrap">{num(i["qtd"])} {i["un"]}</td><td style="padding:3px 0;font-size:13px;color:{INK}">{escape(i["desc"])}<span style="color:{INK2}"> · {escape(i["var"])}</span></td>'
                        f'<td align="right" style="padding:3px 0;font-size:13px;white-space:nowrap">{brl(i["valor"])}</td></tr>' for i in n['itens'][:3])
        mot = f'<div style="font-size:13px;line-height:20px;padding-top:6px"><b>Motivo:</b> {escape(n["motivo"])}</div>' if n.get('motivo') else ''
        obs = f'<div style="font-size:13px;line-height:20px"><b>Obs.:</b> {escape(n["obs"])}</div>' if n.get('obs') else ''
        return tr(f'''<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #DDE1EA;border-radius:8px"><tr><td style="padding:14px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td>{self.placa(num(n["numero"]))} &nbsp;{self.tipo(n["tipo"])}</td><td align="right" style="font-family:{COND};font-size:20px;font-weight:700;color:{NAVY};white-space:nowrap">{brl(n["valor"])}</td></tr></table>
<div style="font-size:13px;color:{INK2};padding-top:6px">NF de origem <b style="color:{INK}">{n["nf_origem"]}</b> · {n["pdevol"]}% devolvido · emitida em {n["emissao"]}</div>{mot}{obs}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:10px;border-top:1px solid #DDE1EA"><tr><td style="height:6px"></td></tr>{itens}</table>
<div style="font-size:12px;color:{INK2};padding-top:8px;margin-top:6px;border-top:1px solid #DDE1EA">{n["volumes"]} caixas · {num(n["peso"], 1)} kg · {n["pallets"]} pallets</div></td></tr></table>''', '16px 28px 0')

    def tabela(self, cab, linhas, al):
        th = ''.join(f'<th align="{a}" style="padding:8px;font-family:{COND};font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#6B7280;border-bottom:2px solid {NAVY}">{c}</th>' for c, a in zip(cab, al))
        tb = ''.join('<tr>' + ''.join(f'<td align="{a}" valign="top" style="padding:9px 8px;font-size:13px;color:{INK};border-bottom:1px solid #E5E7EB">{c}</td>' for c, a in zip(l, al)) + '</tr>' for l in linhas)
        return tr(f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0">{th}{tb}</table>', '16px 28px 0')

    def dados(self, linhas):
        return self.tabela(['', ''], [(f'<span style="color:{INK2}">{k}</span>', f'<b>{v}</b>') for k, v in linhas], ['left', 'left']).replace(f'border-bottom:2px solid {NAVY}', 'border:0;padding:0')

    def caixa(self, t, cor='cinza'):
        c = {'cinza': ('#9CA3AF', SOFT, INK), 'azul': (BLUE, '#EEF1FA', '#1E2A6B'), 'amarelo': ('#B45309', '#FFFBEB', '#92400E')}[cor]
        return tr(f'<div style="border-left:4px solid {c[0]};background:{c[1]};padding:10px 14px;font-size:13px;line-height:20px;color:{c[2]}">{t}</div>', '14px 28px 0')

    def botao(self, t):
        return tr(f'<a href="#" style="display:inline-block;background:{NAVY};color:#FFFFFF;text-decoration:none;font-family:{COND};font-size:15px;font-weight:700;letter-spacing:1px;text-transform:uppercase;padding:12px 22px;border-radius:6px;border-bottom:3px solid {RED}">{t}</a>', '18px 28px 0')

    def assinatura(self, u):
        return tr(f'<div style="width:300px;height:70px;border:1px dashed #9CA3AF;border-radius:8px;background:{SOFT};font-size:12px;color:#6B7280;text-align:center;line-height:70px">Assinatura de {u} (imagem)</div>', '22px 28px 0')

    def rodape(self, m):
        return (f'<tr><td style="padding:22px 0 0"></td></tr><tr><td style="background:{NAVY};padding:12px 28px;font-size:12px;line-height:18px;color:#C9D0F2">'
                f'<b style="font-family:{COND};letter-spacing:1px;color:#FFFFFF">RMS · CONTROLE DE DEVOLUÇÕES</b> &nbsp;·&nbsp; {m["rodape"]}</td></tr>')

    def montar(self, m, blocos):
        return documento(m, self.topo(m) + self.titulo(m) + ''.join(blocos) + self.rodape(m), self.fundo, self.cartao())


# ═════════════════════════════ OPÇÃO 2 · DOCUMENTO ═════════════════════════════
class Documento(Frota):
    nome, fundo = 'Documento', '#E9EAEE'
    B = '1px solid #1F2937'
    G = '1px solid #9CA3AF'

    def cartao(self):
        return f'background:#FFFFFF;border:{self.B};border-collapse:collapse'

    def topo(self, m):
        campo = lambda r, v: f'<td style="border:{self.G};padding:4px 8px;font-family:Arial,sans-serif"><div style="font-size:9px;letter-spacing:.6px;text-transform:uppercase;color:#6B7280">{r}</div><div style="font-size:13px;font-weight:bold;color:{INK};white-space:nowrap">{v}</div></td>'
        return (f'<tr><td style="padding:18px 24px 12px;border-bottom:2px solid {INK}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>'
                f'<td class="stack" valign="middle"><img src="{LOGO}" width="150" alt="Transben" style="display:block;border:0;width:150px;height:auto"></td>'
                f'<td class="stack" valign="middle" align="right"><table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>{campo("Referência", m["ref"])}{campo("Data e hora", m["data"])}</tr></table></td></tr></table></td></tr>')

    def titulo(self, m):
        sub = ''.join(f'<div style="font-size:13px;line-height:20px;color:{INK2}">{s}</div>' for s in m['sub'])
        return tr(f'<div style="font-family:Arial,sans-serif;font-size:12px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;color:{INK}"><span style="display:inline-block;width:10px;height:10px;background:{m.get("cor", RED)};margin-right:6px"></span>{m["rotulo"]}</div>'
                  f'<div style="font-family:Arial,sans-serif;font-size:21px;line-height:28px;font-weight:bold;color:{INK};padding:4px 0">{escape(m["titulo"])}</div>{sub}', '16px 24px 0')

    def secao(self, n, t):
        return tr(f'<div style="font-family:Arial,sans-serif;font-size:11px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;color:{INK};border-bottom:{self.B};padding-bottom:4px">{n} · {t}</div>', '18px 24px 0')

    def texto(self, t):
        return tr(f'<div style="font-family:Arial,sans-serif;font-size:14px;line-height:22px;color:{INK}">{t}</div>', '14px 24px 0')

    def kpis(self, itens):
        tds = ''.join(f'<td class="k" valign="top" style="border:{self.G};padding:6px 8px"><div style="font-size:9px;letter-spacing:.6px;text-transform:uppercase;color:#6B7280">{r}</div><div style="font-size:15px;font-weight:bold;color:{INK};white-space:nowrap">{v}</div></td>' for r, v in itens)
        return self.secao(1, 'Resumo') + tr(f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-family:Arial,sans-serif"><tr>{tds}</tr></table>', '8px 24px 0')

    def tabela(self, cab, linhas, al, titulo=(2, 'Notas')):
        th = ''.join(f'<th align="{a}" style="padding:6px 8px;font-size:10px;letter-spacing:.6px;text-transform:uppercase;color:{INK};background:#F3F4F6;border:{self.G}">{c}</th>' for c, a in zip(cab, al))
        tb = ''.join('<tr>' + ''.join(f'<td align="{a}" valign="top" style="padding:7px 8px;font-size:13px;color:{INK};border:{self.G}">{c}</td>' for c, a in zip(l, al)) + '</tr>' for l in linhas)
        sec = self.secao(*titulo) if titulo else ''
        return sec + tr(f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-family:Arial,sans-serif">{th}{tb}</table>', '8px 24px 0')

    def dados(self, linhas):
        tb = ''.join(f'<tr><td style="padding:6px 8px;border:{self.G};font-size:10px;letter-spacing:.6px;text-transform:uppercase;color:#6B7280;width:34%">{k}</td><td style="padding:6px 8px;border:{self.G};font-size:13px;font-weight:bold;color:{INK}">{v}</td></tr>' for k, v in linhas)
        return self.secao(2, 'Dados') + tr(f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-family:Arial,sans-serif">{tb}</table>', '8px 24px 0')

    def nota(self, n):
        linhas = [(f'<b>{num(n["numero"])}</b>', n['tipo'], n['nf_origem'], f'{n["pdevol"]}%', n['volumes'], brl(n['valor']))]
        h = self.tabela(['NFD', 'Tipo', 'NF origem', 'Devolv.', 'Cxs', 'Valor'], linhas, ['left', 'left', 'left', 'right', 'right', 'right'])
        itens = [(f'{num(i["qtd"])} {i["un"]}', f'{escape(i["desc"])} · {escape(i["var"])}', brl(i['valor'])) for i in n['itens'][:3]]
        h += self.tabela(['Qtd.', 'Item', 'Valor'], itens, ['left', 'left', 'right'], None)
        extra = []
        if n.get('motivo'):
            extra.append(('Motivo', escape(n['motivo'])))
        if n.get('obs'):
            extra.append(('Observação', escape(n['obs'])))
        if extra:
            tb = ''.join(f'<tr><td style="padding:6px 8px;border:{self.G};font-size:10px;letter-spacing:.6px;text-transform:uppercase;color:#6B7280;width:34%">{k}</td><td style="padding:6px 8px;border:{self.G};font-size:13px">{v}</td></tr>' for k, v in extra)
            h += tr(f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-family:Arial,sans-serif;margin-top:-1px">{tb}</table>', '0 24px')
        return h

    def caixa(self, t, cor='cinza'):
        rot = {'cinza': 'Anexos e observações', 'azul': 'Para a filial', 'amarelo': 'Atenção'}[cor]
        return tr(f'<div style="border:{self.B};padding:8px 12px;font-family:Arial,sans-serif;font-size:13px;line-height:20px;color:{INK}"><div style="font-size:9px;letter-spacing:.6px;text-transform:uppercase;color:#6B7280;padding-bottom:2px">{rot}</div>{t}</div>', '12px 24px 0')

    def botao(self, t):
        return tr(f'<a href="#" style="display:inline-block;background:{INK};color:#FFFFFF;text-decoration:none;font-family:Arial,sans-serif;font-size:13px;font-weight:bold;text-transform:uppercase;letter-spacing:.6px;padding:10px 18px">{t}</a>', '14px 24px 0')

    def assinatura(self, u):
        return tr(f'<div style="width:300px;height:64px;border:1px dashed #6B7280;font-family:Arial,sans-serif;font-size:12px;color:#6B7280;text-align:center;line-height:64px">Assinatura de {u} (imagem)</div>', '18px 24px 0')

    def rodape(self, m):
        return (f'<tr><td style="padding:18px 24px 16px"><div style="border-top:{self.B};padding-top:8px;font-family:Arial,sans-serif;font-size:11px;line-height:16px;color:#6B7280">'
                f'RMS · Controle de Devoluções Transben · {m["rodape"]}</div></td></tr>')


# ═════════════════════════════ OPÇÃO 3 · RESUMO EM DESTAQUE ═════════════════════════════
class Destaque(Frota):
    nome, fundo = 'Resumo em destaque', '#F3F4F6'

    def cartao(self):
        return 'background:#FFFFFF;border-collapse:separate;border-radius:18px;overflow:hidden'

    def topo(self, m):
        return (f'<tr><td style="padding:18px 22px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>'
                f'<td valign="middle"><img src="{LOGO}" width="120" alt="Transben" style="display:block;border:0;width:120px;height:auto"></td>'
                f'<td valign="middle" align="right"><span style="display:inline-block;background:#EEF0F7;color:{NAVY};border-radius:999px;padding:4px 12px;font-size:12px;font-weight:600;white-space:nowrap">{m["ref"]} · {m["data"]}</span></td></tr></table></td></tr>')

    def titulo(self, m):
        sub = ' · '.join(m['sub'][:1])
        return tr(f'''<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{NAVY};border-radius:14px;border-collapse:separate;overflow:hidden"><tr><td style="padding:18px 20px 16px">
<span style="display:inline-block;background:{m.get("cor", RED)};color:#FFFFFF;border-radius:999px;padding:3px 10px;font-size:11px;font-weight:700;letter-spacing:.8px;text-transform:uppercase">{m["rotulo"]}</span>
<div style="font-size:16px;line-height:22px;font-weight:600;color:#FFFFFF;padding-top:10px">{escape(m["titulo"])}</div>
<div style="font-family:{COND};font-size:38px;line-height:42px;font-weight:700;color:#FFFFFF;padding-top:4px">{m["destaque"]}</div>
<div style="font-size:13px;line-height:20px;color:#C9D0F2">{m["destaque_sub"]}</div></td></tr>
<tr><td style="height:4px;line-height:4px;font-size:0;background:{RED}">&nbsp;</td></tr></table>
<div style="font-size:12px;line-height:18px;color:{INK2};padding-top:8px">{sub}</div>''', '14px 22px 0')

    def texto(self, t):
        return tr(f'<div style="font-size:15px;line-height:23px;color:{INK}">{t}</div>', '14px 22px 0')

    def kpis(self, itens):
        tds = ''.join(f'<td class="k" valign="top" style="padding:4px"><div style="background:{SOFT};border-radius:10px;padding:10px 12px"><div style="font-size:18px;font-weight:700;color:{NAVY};white-space:nowrap">{v}</div>'
                      f'<div style="font-size:11px;color:#6B7280">{r}</div></div></td>' for r, v in itens if r != 'Valor total')
        return tr(f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>{tds}</tr></table>', '12px 18px 0')

    def nota(self, n):
        cor = TIPO_COR[n['tipo']]
        itens = ' · '.join(f'{num(i["qtd"])} {i["un"]} {escape(i["desc"].title())}' for i in n['itens'][:3])
        mot = f'<div style="font-size:13px;line-height:20px;color:{INK};padding-top:6px">{escape(n["motivo"].capitalize())}{" · " + escape(n["obs"]) if n.get("obs") else ""}</div>' if n.get('motivo') else ''
        return tr(f'''<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-radius:12px;background:{SOFT}"><tr><td style="width:6px;background:{cor};border-radius:12px 0 0 12px"></td><td style="padding:12px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="font-size:16px;font-weight:700;color:{INK}">NFD {num(n["numero"])} <span style="display:inline-block;margin-left:6px;padding:1px 8px;border-radius:999px;background:#FFFFFF;color:{cor};font-size:11px;font-weight:700">{n["tipo"]}</span></td>
<td align="right" style="font-size:16px;font-weight:700;color:{NAVY};white-space:nowrap">{brl(n["valor"])}</td></tr></table>
<div style="font-size:12px;color:{INK2};padding-top:4px">NF {n["nf_origem"]} · {n["pdevol"]}% · {n["volumes"]} caixas · {n["pallets"]} pallets · {n["fotos"]} fotos</div>{mot}
<div style="font-size:12px;color:{INK2};padding-top:6px">{itens}</div></td></tr></table>''', '12px 22px 0')

    def tabela(self, cab, linhas, al):
        cards = ''
        for l in linhas:
            cards += (f'<tr><td style="padding:4px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{SOFT};border-radius:10px;border-collapse:separate"><tr>'
                      f'<td style="padding:10px 12px;font-size:13px;color:{INK}">{l[0]}</td>' + ''.join(f'<td align="right" style="padding:10px 12px;font-size:13px;color:{INK};white-space:nowrap">{c}</td>' for c in l[1:]) + '</tr></table></td></tr>')
        return tr(f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0">{cards}</table>', '10px 22px 0')

    def dados(self, linhas):
        tb = ''.join(f'<tr><td style="padding:6px 0;font-size:13px;color:{INK2}">{k}</td><td align="right" style="padding:6px 0;font-size:13px;font-weight:600;color:{INK}">{v}</td></tr>' for k, v in linhas)
        return tr(f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0">{tb}</table>', '12px 22px 0')

    def caixa(self, t, cor='cinza'):
        c = {'cinza': (SOFT, INK), 'azul': ('#EEF1FA', '#1E2A6B'), 'amarelo': ('#FFF7E6', '#92400E')}[cor]
        return tr(f'<div style="background:{c[0]};border-radius:10px;padding:10px 14px;font-size:13px;line-height:20px;color:{c[1]}">{t}</div>', '10px 22px 0')

    def botao(self, t):
        return tr(f'<a href="#" style="display:block;text-align:center;background:{NAVY};color:#FFFFFF;text-decoration:none;font-size:15px;font-weight:700;padding:14px 18px;border-radius:12px">{t}</a>', '16px 22px 0')

    def assinatura(self, u):
        return tr(f'<div style="width:280px;height:64px;border:1px dashed #9CA3AF;border-radius:10px;font-size:12px;color:#6B7280;text-align:center;line-height:64px">Assinatura de {u} (imagem)</div>', '18px 22px 0')

    def rodape(self, m):
        return f'<tr><td align="center" style="padding:20px 22px 22px;font-size:11px;line-height:17px;color:#9CA3AF">RMS · Controle de Devoluções Transben<br>{m["rodape"]}</td></tr>'


# ═════════════════════════════ AMOSTRAS ═════════════════════════════
N = e1.uma[0]
NFD = dict(rotulo='NFD de avaria', titulo='FORNECEDOR TESTE AVARIA LTDA', ref='LAN-000123', data='18/09/2026 · 14:32',
           sub=['CNPJ 22.333.444/0001-81', 'Lançado por <b>Ana Souza</b> · Filial 3 – Brusque · Comercial: João Lima'],
           destaque=brl(11283.75), destaque_sub='1 nota de avaria · 225 peças · 75 caixas · 2 pallets',
           assunto=e1.cfg1['assunto'], preview=e1.cfg1['preview'], rodape='Em caso de dúvidas, responda este e-mail.')
TRF = dict(rotulo='Transferência programada', titulo='Fiação Itajaí S.A.', ref='TR-000124', data='07/10/2026 · 16:35',
           sub=['CNPJ 44.555.666/0001-81', 'Comercial: Marina Costa, Paulo Reis'], destaque='Sai em 10/10',
           destaque_sub='pela Filial 2 – Itajaí · 2 NFDs · 21 caixas · 2 pallets · ' + brl(24636.30),
           assunto='Transferência TR-000124 · Fiação Itajaí S.A. · 2 NFDs · 10/10', preview='2 NFDs saem em 10/10 pela Filial 2 – Itajaí · frota 2856',
           rodape='Em caso de dúvidas, responda este e-mail.')
ALE = dict(rotulo='Alerta · nota parada', titulo='Notas paradas além do prazo', ref='ALERTA', data='10/10/2026 · 08:00',
           sub=['Regra de cada fornecedor · padrão 30 dias'], destaque='17 notas', destaque_sub=brl(214380.20) + ' parados em 5 fornecedores',
           assunto='Alerta · 17 notas paradas além do prazo · R$ 214.380,20', preview='17 notas paradas em 5 fornecedores · a mais antiga há 57 dias',
           rodape='Mensagem automática. Destinatários e frequência em Painel Admin › Prazos e alertas.')


def amostras(t):
    nfd = [t.texto('Segue a nota de devolução de <b>FORNECEDOR TESTE AVARIA LTDA</b> lançada hoje. Os arquivos estão em anexo.'),
           t.kpis([('Notas', '1'), ('Peças', '225'), ('Volumes', '75'), ('Peso bruto', '234,0 kg'), ('Valor total', brl(11283.75))]),
           t.nota(N), t.caixa('📎 <b>Em anexo:</b> DANFE · XML · 4 fotos'), t.assinatura('Ana Souza')]
    trf_l = [('<b>3.191.402</b> · Avaria', '3 cxs', '1 plt', brl(1985.40)), ('<b>3.202.880</b> · Rejeição', '18 cxs', '1 plt', brl(22650.90))]
    trf = [t.texto('Programamos a devolução das notas abaixo. A <b>Filial 2 – Itajaí</b> fará a entrega ao fornecedor.'),
           t.kpis([('Agendada', '10/10'), ('Notas', '2'), ('Caixas', '21'), ('Pallets', '2'), ('Valor total', brl(24636.30))]),
           t.dados([('Filial que entrega', 'Filial 2 – Itajaí'), ('Motorista', 'Carlos Eduardo'), ('Frota', '2856'), ('Frete', 'Cortesia')]),
           t.tabela(['NFD', 'Caixas', 'Pallets', 'Valor'], trf_l, ['left', 'right', 'right', 'right']),
           t.caixa('📎 <b>Em anexo:</b> documento de carga · comunicado de retorno · 2 DANFEs · 2 XMLs · 7 fotos'),
           t.caixa('<b>Filial:</b> depois da entrega, envie a foto do canhoto e do comunicado assinados pelo botão abaixo. O link vale até 16/10.', 'azul'),
           t.botao('Confirmar entrega'), t.assinatura('Bruno Lima')]
    ale_l = [('<b>Metalúrgica Serra Leste</b>', '5 notas', '48 dias', brl(58230.00)), ('<b>Têxtil Vale Azul Ltda</b>', '4 notas', '57 dias', brl(41120.50)),
             ('<b>Fiação Itajaí S.A.</b>', '3 notas', '36 dias', brl(80313.95)), ('<b>Casa & Mesa Utilidades</b>', '3 notas', '40 dias', brl(12050.75)),
             ('<b>Cerâmica Alto Vale</b>', '2 notas', '31 dias', brl(22665.00))]
    ale = [t.texto('Resumo do que precisa de atenção hoje.'), t.kpis([('Notas paradas', '17'), ('Valor parado', brl(214380.20)), ('Fornecedores', '5')]),
           t.tabela(['Fornecedor', 'Notas', 'Mais antiga', 'Valor'], ale_l, ['left', 'right', 'right', 'right']),
           t.caixa('Notas de falta arquivadas não entram neste alerta.')]
    if isinstance(t, Documento):  # numeração das seções no estilo documento
        ale[2] = ale[2].replace('2 · Notas', '2 · Por fornecedor')
        trf[3] = trf[3].replace('2 · Notas', '3 · Notas')
    return {'nfd': t.montar(NFD, nfd), 'transferencia': t.montar(TRF, trf), 'alerta': t.montar(dict(ALE, cor=RED), ale)}


if __name__ == '__main__':
    os.makedirs(SAIDA, exist_ok=True)
    for k, t in (('1', Frota()), ('2', Documento()), ('3', Destaque())):
        for nome, h in amostras(t).items():
            open(f'{SAIDA}/opcao-{k}-email-{nome}.html', 'w', encoding='utf-8').write(h)
    print('ok')
