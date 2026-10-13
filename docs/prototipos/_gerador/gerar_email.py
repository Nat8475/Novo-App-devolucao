"""Gera os protótipos do e-mail de NFD (1 nota e 20 notas), no visual da opção 3 (Resumo em destaque).

Uso: python3 -I gerar_email.py <logo.png> <pasta_saida>
"""
import base64
import random
import sys
from html import escape

LOGO = 'data:image/png;base64,' + base64.b64encode(open(sys.argv[1], 'rb').read()).decode()
SAIDA = sys.argv[2]

AZUL = '#3B509E'
AZUL_ESCURO = '#1F2A55'
VERMELHO = '#DB1920'
TEXTO = '#1F2937'
TEXTO_2 = '#4B5563'
BORDA = '#E5E7EB'
FUNDO = '#F3F4F6'
SUAVE = '#F8FAFC'

TIPOS = {
    'Falta':    {'cor': '#1D4ED8', 'fundo': '#EFF6FF', 'borda': '#BFDBFE'},
    'Avaria':   {'cor': '#B45309', 'fundo': '#FFFBEB', 'borda': '#FDE68A'},
    'Rejeição': {'cor': '#B91C1C', 'fundo': '#FEF2F2', 'borda': '#FECACA'},
}

LIMITE_DETALHADO = 5   # até 5 notas: um bloco por nota; acima: tabela compacta
MAX_ITENS = 3          # itens mostrados por nota no modo detalhado


def brl(v):
    s = f'{v:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.')
    return f'R$ {s}'


def num(v, casas=0):
    s = f'{v:,.{casas}f}'.replace(',', 'X').replace('.', ',').replace('X', '.')
    return s


def nfd_fmt(n):
    return num(n)


def pill(tipo):
    t = TIPOS[tipo]
    return (f'<span style="display:inline-block;padding:2px 10px;border-radius:999px;'
            f'background:{t["fundo"]};border:1px solid {t["borda"]};color:{t["cor"]};'
            f'font-size:12px;font-weight:bold;line-height:18px;white-space:nowrap">{tipo}</span>')


# Visual da opção 3 (Resumo em destaque), compartilhado com os demais e-mails em gerar_email4.py
import gerar_email4 as e4


def kpis(notas):
    pecas = sum(i['qtd'] for n in notas for i in n['itens'])
    return e4.kpis([('Notas', num(len(notas))), ('Peças', num(pecas)), ('Volumes', num(sum(n['volumes'] for n in notas))),
                    ('Peso bruto', num(sum(n['peso'] for n in notas), 1) + ' kg')])


def subtotais_por_tipo(notas):
    tipos = [t for t in TIPOS if any(n['tipo'] == t for n in notas)]
    if len(tipos) < 2:
        return ''
    linhas = []
    for t in tipos:
        sel = [n for n in notas if n['tipo'] == t]
        linhas.append((pill(t), f'{len(sel)} nota{"s" if len(sel) > 1 else ""}', f'<b>{brl(sum(n["valor"] for n in sel))}</b>'))
    return e4.tabela(['Tipo', 'Notas', 'Valor'], linhas, ['left', 'left', 'right'])


def anexos_txt(n):
    partes = []
    if n['fotos']:
        partes.append(f'{n["fotos"]} foto{"s" if n["fotos"] > 1 else ""}')
    partes += ['DANFE', 'XML']
    return ' · '.join(partes)


def bloco_detalhado(n):
    cor = TIPOS[n['tipo']]['cor']
    itens = ''.join(f'<div style="font-size:13px;line-height:20px;color:{TEXTO}">{num(i["qtd"])} {i["un"]} · {escape(i["desc"])}<span style="color:{TEXTO_2}"> · {escape(i["var"])}</span>'
                    f'<span style="float:right">{brl(i["valor"])}</span></div>' for i in n['itens'][:MAX_ITENS])
    resto = len(n['itens']) - MAX_ITENS
    if resto > 0:
        itens += f'<div style="font-size:12px;color:{TEXTO_2}">+ {resto} ite{"ns" if resto > 1 else "m"}</div>'
    origem = 'NF de venda rejeitada inteira' if n['tipo'] == 'Rejeição' else f'NF de origem <b>{n["nf_origem"]}</b> · {n["pdevol"]}% devolvido'
    motivo = ''
    if n.get('motivo'):
        motivo += (f'<div style="font-size:13px;line-height:20px;color:{TEXTO};padding-top:6px"><b>Motivo:</b> {escape(n["motivo"])}'
                   f' <span style="font-size:11px;color:{TEXTO_2}">· como a Havan escreveu na nota</span></div>')
    if n.get('obs'):
        motivo += f'<div style="font-size:13px;line-height:20px;color:{TEXTO}"><b>Obs. do lançamento:</b> {escape(n["obs"])}</div>'
    pallets = f' · {n["pallets"]} pallet{"s" if n["pallets"] > 1 else ""}' if n.get('pallets') else ''
    rotulo = 'NF' if n['tipo'] == 'Rejeição' else 'NFD'
    return e4.linha(f'''<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-radius:12px;background:{e4.SOFT}"><tr>
<td style="width:6px;background:{cor};border-radius:12px 0 0 12px"></td><td style="padding:12px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="font-size:16px;font-weight:bold;color:{TEXTO}">{rotulo} {nfd_fmt(n["numero"])} &nbsp;{pill(n["tipo"])}</td>
<td align="right" style="font-size:16px;font-weight:bold;color:{e4.NAVY};white-space:nowrap">{brl(n["valor"])}</td></tr></table>
<div style="font-size:12px;line-height:18px;color:{TEXTO_2};padding-top:4px">{origem} · emitida em {n["emissao"]}</div>{motivo}
<div style="border-top:1px solid #E3E6EE;margin-top:8px;padding-top:6px">{itens}</div>
<div style="font-size:12px;line-height:18px;color:{TEXTO_2};padding-top:6px">{num(n["volumes"])} {n["especie"]} · {num(n["peso"], 1)} kg{pallets} · anexos: {anexos_txt(n)}</div>
</td></tr></table>''', '10px 22px 0')


def tabela_compacta(notas):
    linhas = []
    for n in notas:
        principal = n['itens'][0]['desc']
        extra = len(n['itens']) - 1
        detalhe = escape(principal) + (f' +{extra}' if extra else '')
        if n.get('motivo'):
            detalhe += ' · ' + escape(n['motivo'])
        origem = 'rejeitada' if n['tipo'] == 'Rejeição' else f'NF {n["nf_origem"]}'
        sem_foto = '' if n['fotos'] or n['tipo'] == 'Falta' else ' <span title="sem fotos">⚠️</span>'
        linhas.append((f'<b>{nfd_fmt(n["numero"])}</b>{sem_foto}<div style="font-size:12px;color:{TEXTO_2};padding-top:2px">{origem} · {detalhe}</div>',
                       pill(n['tipo']), num(sum(i['qtd'] for i in n['itens'])), f'<span style="white-space:nowrap">{brl(n["valor"])}</span>'))
    return e4.tabela(['NFD / NF', 'Tipo', 'Peças', 'Valor'], linhas, ['left', 'left', 'right', 'right'])


def aviso_sem_fotos(notas):
    sem = [nfd_fmt(n['numero']) for n in notas if not n['fotos'] and n['tipo'] != 'Falta']
    return e4.caixa(f'⚠️ <b>Sem fotos:</b> NFD {", ".join(sem)}', 'amarelo') if sem else ''


def resumo_anexos(notas, parte):
    fotos = sum(n['fotos'] for n in notas)
    txt = f'📎 <b>Em anexo:</b> {len(notas)} DANFEs · {len(notas)} XMLs · {fotos} fotos'
    if parte:
        txt += (f'<br><span style="color:{TEXTO_2}">Por causa do tamanho, os anexos foram divididos: esta é a <b>parte {parte[0]} de {parte[1]}</b>. '
                f'A parte {parte[1]} chega como resposta nesta mesma conversa.</span>')
    return e4.caixa(txt, 'cinza')


def email(cfg, notas):
    detalhado = len(notas) <= LIMITE_DETALHADO
    tipos = sorted({n['tipo'] for n in notas}, key=list(TIPOS).index)
    titulo_tipo = f'NFD de {tipos[0]}' if len(tipos) == 1 and tipos[0] != 'Rejeição' else ('NF rejeitada' if tipos == ['Rejeição'] else 'Devoluções')
    pecas = sum(i['qtd'] for n in notas for i in n['itens'])
    vol = sum(n['volumes'] for n in notas)
    plts = sum(n.get('pallets', 0) for n in notas)
    resumo = f'{len(notas)} nota{"s" if len(notas) > 1 else ""} · {num(pecas)} peças · {num(vol)} volumes' + (f' · {plts} pallets' if plts else '')
    if len(notas) > 1:
        intro = f'Seguem as {len(notas)} notas de devolução de <b>{escape(cfg["forn"])}</b> lançadas hoje. Os arquivos estão em anexo.'
    else:
        intro = f'Segue a nota de devolução de <b>{escape(cfg["forn"])}</b> lançada hoje. Os arquivos estão em anexo.'
    corpo = (kpis(notas) + subtotais_por_tipo(notas) + (''.join(bloco_detalhado(n) for n in notas) if detalhado else tabela_compacta(notas))
             + aviso_sem_fotos(notas) + ('' if detalhado else resumo_anexos(notas, cfg.get('parte'))))
    if cfg.get('obs'):
        corpo += e4.caixa(f'<b>Observações:</b> {escape(cfg["obs"])}', 'cinza')
    meta = dict(cfg, rotulo=titulo_tipo, titulo=cfg['forn'], destaque=brl(sum(n['valor'] for n in notas)), destaque_sub=resumo,
                sub=f'CNPJ {cfg["cnpj"]} · Lançado por <b style="color:{TEXTO}">{escape(cfg["usuario"])}</b> · {escape(cfg["filial"])} · Comercial: {escape(cfg["comercial"])}',
                intro=intro, para=cfg.get('para', 'e-mails fixos + comerciais do fornecedor'), cor_rotulo=TIPOS[tipos[0]]['cor'] if len(tipos) == 1 else VERMELHO)
    return e4.email(meta, corpo)


# ── 1 NFD: baseada na nota de teste test/fixtures/nfe/nfd-avaria.xml ──
uma = [{
    'numero': 3000002, 'tipo': 'Avaria', 'nf_origem': '2002', 'pdevol': '100', 'emissao': '18/09/2026',
    'motivo': 'DEVOLUCAO - PRODUTO TROCADO', 'obs': 'Caixas com lacre rompido.',
    'volumes': 75, 'especie': 'caixas', 'peso': 234.0, 'pallets': 2, 'fotos': 4,
    'valor': 11283.75,
    'itens': [{'qtd': 225, 'un': 'PC', 'desc': 'PRODUTO TESTE B', 'var': 'COR TESTE', 'valor': 11283.75}],
}]
cfg1 = {
    'forn': 'FORNECEDOR TESTE AVARIA LTDA', 'cnpj': '22.333.444/0001-81', 'cod_havan': '90000002',
    'usuario': 'Ana Souza', 'filial': 'Filial 3 – Brusque', 'comercial': 'João Lima',
    'ref': 'LAN-000123', 'data': '18/09/2026 · 14:32',
    'assunto': 'NFD Avaria · FORNECEDOR TESTE AVARIA LTDA · 1 nota · R$ 11.283,75',
    'preview': '1 NFD de avaria lançada por Ana Souza · 225 peças · 75 volumes · R$ 11.283,75',
}

# ── 20 NFDs: dados fictícios, mesmo fornecedor, tipos misturados ──
random.seed(7)
produtos = ['ESCORREDOR LOUCAS 41CM', 'JOGO DE CAMA QUEEN 3PCS', 'TOALHA BANHO 70X140', 'PANELA ANTIADERENTE 24CM',
            'COPO VIDRO 300ML CX6', 'TAPETE SALA 1,5X2M', 'PORTA-RETRATO 10X15', 'GARRAFA TÉRMICA 1L']
motivos = ['DEVOLUCAO - PRODUTO TROCADO', 'MEDIDAS FORA DA TOLERANCIA', 'EMBALAGEM DANIFICADA', None, None]
tipos20 = ['Avaria'] * 12 + ['Falta'] * 6 + ['Rejeição'] * 2
random.shuffle(tipos20)
vinte = []
for k, tipo in enumerate(tipos20):
    itens = []
    for _ in range(random.choice([1, 1, 2, 3, 4])):
        qtd = random.choice([6, 12, 24, 30, 48, 60])
        unit = random.choice([8.9, 19.9, 24.3, 35.0, 50.15, 79.9])
        itens.append({'qtd': qtd, 'un': 'PC', 'desc': random.choice(produtos), 'var': 'DIVERSOS', 'valor': round(qtd * unit, 2)})
    vinte.append({
        'numero': (4100000 + k * 37) if tipo != 'Rejeição' else 5200 + k,
        'tipo': tipo, 'nf_origem': str(1000 + k * 13), 'pdevol': str(random.choice([3, 8, 15, 22])),
        'emissao': '17/09/2026',
        'motivo': random.choice(motivos) if tipo == 'Avaria' else None,
        'volumes': random.choice([1, 2, 4, 6, 10]), 'especie': 'caixas', 'peso': random.choice([4.5, 12.0, 26.4, 58.3]),
        'pallets': 0, 'fotos': 0 if tipo == 'Falta' else random.choice([0, 2, 3, 4, 5]) if k % 9 else 0,
        'valor': round(sum(i['valor'] for i in itens), 2), 'itens': itens,
    })
total20 = sum(n['valor'] for n in vinte)
cfg20 = {
    'forn': 'FORNECEDOR TESTE LTDA', 'cnpj': '11.222.333/0001-81', 'cod_havan': '90000001',
    'usuario': 'Ana Souza', 'filial': 'Filial 3 – Brusque', 'comercial': 'João Lima',
    'ref': 'LAN-000124', 'data': '18/09/2026 · 16:05',
    'assunto': f'Devoluções · FORNECEDOR TESTE LTDA · 20 notas · {brl(total20)}',
    'preview': f'Parte 1 de 2 · 20 notas (12 avarias, 6 faltas, 2 rejeições) lançadas por Ana Souza · {brl(total20)}',
    'obs': 'Mercadoria separada na doca 4, aguardando transferência.',
    'parte': (1, 2),
}

if __name__ == '__main__':
    open(f'{SAIDA}/email-nfd-1-nota.html', 'w', encoding='utf-8').write(email(cfg1, uma))
    open(f'{SAIDA}/email-nfd-20-notas.html', 'w', encoding='utf-8').write(email(cfg20, vinte))
    print('ok', brl(total20))
