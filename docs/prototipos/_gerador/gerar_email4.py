"""Gera os protótipos dos e-mails da Fase 2 e define o visual de todos os e-mails (opção 3 · Resumo em destaque).

Transferência, reagendamento e entrega (respostas na mesma conversa), venda, reabertura e alerta.
Uso: python3 -I gerar_email4.py <logo.png> <pasta_saida>
"""
import base64
import os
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
TIPOS = {'Falta': ('#1D4ED8', '#EFF6FF', '#BFDBFE'), 'Avaria': ('#B45309', '#FFFBEB', '#FDE68A'), 'Rejeição': ('#B91C1C', '#FEF2F2', '#FECACA')}


def brl(v):
    return 'R$ ' + f'{v:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.')


def pill(tipo):
    c, f, b = TIPOS[tipo]
    return (f'<span style="display:inline-block;padding:2px 10px;border-radius:999px;background:{f};border:1px solid {b};color:{c};'
            f'font-size:12px;font-weight:bold;line-height:18px;white-space:nowrap">{tipo}</span>')


# ── Visual dos e-mails: opção 3 · Resumo em destaque (escolhida na rodada 6) ──
NAVY = '#17215A'
SOFT = '#F5F6FA'
COND = "'Barlow Condensed','Arial Narrow',Arial,sans-serif"
FONTES = '<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;600;700&family=Barlow+Condensed:wght@600;700&display=swap" rel="stylesheet">'
PAD = '0 22px'


def linha(conteudo, pad='14px 22px 0'):
    return f'<tr><td style="padding:{pad}">{conteudo}</td></tr>'


def kpis(celulas):
    tds = ''.join(f'<td class="kpi" valign="top" style="padding:4px"><div style="background:{SOFT};border-radius:10px;padding:10px 12px">'
                  f'<div style="font-size:17px;line-height:22px;font-weight:bold;color:{NAVY};white-space:nowrap">{v}</div>'
                  f'<div style="font-size:11px;line-height:16px;color:#6B7280">{r}</div></div></td>' for r, v in celulas)
    return linha(f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>{tds}</tr></table>', '12px 18px 0')


def dados(linhas):
    tr = ''.join(f'<tr><td valign="top" style="padding:6px 12px 6px 0;font-size:13px;color:{TEXTO_2};width:38%">{k}</td>'
                 f'<td valign="top" style="padding:6px 0;font-size:13px;color:{TEXTO};font-weight:bold">{v}</td></tr>' for k, v in linhas)
    return linha(f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0">{tr}</table>')


def tabela(cab, linhas, alinhar):
    n = len(cab)
    h = ''.join(f'<th align="{a}" style="padding:0 12px 6px;font-size:11px;font-weight:normal;color:#6B7280">{c}</th>' for c, a in zip(cab, alinhar))
    body = ''
    for row in linhas:
        tds = ''
        for i, (c, a) in enumerate(zip(row, alinhar)):
            raio = 'border-radius:10px 0 0 10px;' if i == 0 else 'border-radius:0 10px 10px 0;' if i == n - 1 else ''
            tds += f'<td align="{a}" valign="top" style="padding:10px 12px;background:{SOFT};border-bottom:4px solid #FFFFFF;{raio}font-size:13px;color:{TEXTO}">{c}</td>'
        body += f'<tr>{tds}</tr>'
    return linha(f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate"><tr>{h}</tr>{body}</table>')


def caixa(txt, cor='azul'):
    f, c = {'azul': ('#EEF1FA', '#1E2A6B'), 'amarelo': ('#FFF7E6', '#92400E'), 'verde': ('#EDF8F0', '#166534'), 'cinza': (SOFT, TEXTO)}[cor]
    return linha(f'<div style="padding:10px 14px;border-radius:10px;background:{f};font-size:13px;line-height:20px;color:{c}">{txt}</div>', '10px 22px 0')


def botao(txt):
    return linha(f'<a href="#" style="display:block;text-align:center;background:{NAVY};color:#FFFFFF;text-decoration:none;font-size:15px;font-weight:bold;line-height:20px;padding:14px 18px;border-radius:12px">{txt}</a>', '16px 22px 0')


def citacao(txt):
    return linha(f'<div style="border-left:3px solid #D5D9E4;padding:6px 0 6px 12px;font-size:12px;line-height:18px;color:#6B7280">{txt}</div>', '18px 22px 0')


def assinatura(cfg):
    if cfg.get('automatico'):
        return ''
    return linha(f'<div style="width:280px;max-width:100%;height:64px;border:1px dashed #9CA3AF;border-radius:10px;font-size:12px;color:#6B7280;text-align:center;line-height:64px">'
                 f'Assinatura de {escape(cfg["usuario"])} (imagem)</div>', '20px 22px 0')


def rodape(cfg):
    if cfg.get('rodape'):
        return cfg['rodape']
    if cfg.get('automatico'):
        return 'Mensagem automática do <b>RMS · Controle de Devoluções Transben</b>. Destinatários e frequência em Painel Admin › Prazos e alertas.'
    return 'Enviado pelo <b>RMS · Controle de Devoluções Transben</b>. Em caso de dúvidas, responda este e-mail.'


def destaque(cfg):
    """Bloco azul do topo: rótulo, título e o número principal (ou o próprio título, quando não há número)."""
    cor = cfg.get('cor_rotulo', VERMELHO)
    chip = (f'<span style="display:inline-block;background:{cor};color:#FFFFFF;border-radius:999px;padding:3px 10px;font-size:11px;line-height:16px;'
            f'font-weight:bold;letter-spacing:.8px;text-transform:uppercase">{cfg["rotulo"]}</span>')
    if cfg.get('destaque'):
        miolo = (f'<div style="font-size:16px;line-height:22px;font-weight:bold;color:#FFFFFF;padding-top:10px">{escape(cfg["titulo"])}</div>'
                 f'<div style="font-family:{COND};font-size:36px;line-height:42px;font-weight:bold;color:#FFFFFF;padding-top:2px">{cfg["destaque"]}</div>'
                 f'<div style="font-size:13px;line-height:20px;color:#C9D0F2">{cfg.get("destaque_sub", "")}</div>')
        abaixo = f'<div style="font-size:12px;line-height:18px;color:{TEXTO_2};padding-top:8px">{cfg["sub"]}</div>' if cfg.get('sub') else ''
    else:
        miolo = (f'<div style="font-family:{COND};font-size:30px;line-height:36px;font-weight:bold;color:#FFFFFF;padding-top:8px">{escape(cfg["titulo"])}</div>'
                 f'<div style="font-size:13px;line-height:20px;color:#C9D0F2;padding-top:2px">{cfg.get("sub", "")}</div>')
        abaixo = ''
    return linha(f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{NAVY};border-radius:14px;border-collapse:separate;overflow:hidden">'
                 f'<tr><td style="padding:16px 20px 16px">{chip}{miolo}</td></tr><tr><td style="height:4px;line-height:4px;font-size:0;background:{VERMELHO}">&nbsp;</td></tr></table>{abaixo}')


def faixa_teste(cfg):
    if not cfg.get('teste'):
        return ''
    return linha(f'<div style="padding:10px 14px;border-radius:10px;background:#FFD400;color:#111111;font-size:13px;line-height:20px">'
                 f'<b style="letter-spacing:1px">⚠ AMBIENTE DE TESTES</b><br>Este e-mail <b>não foi enviado</b> aos destinatários reais. {cfg["teste"]}</div>', '14px 22px 0')


def email(cfg, corpo):
    intro = linha(f'<div style="font-size:15px;line-height:23px;color:{TEXTO}">{cfg["intro"]}</div>') if cfg.get('intro') else ''
    return f'''<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">{FONTES}
<title>{escape(cfg["assunto"])}</title>
<style>
  body{{margin:0;padding:0;background:{FUNDO}}}
  @media (max-width:600px){{
    .card{{width:100%!important;border-radius:0!important}}
    .kpi{{display:inline-block!important;width:48%!important;box-sizing:border-box}}
    .hm{{display:none!important}}
  }}
</style></head>
<body style="margin:0;padding:0;background:{FUNDO};font-family:Barlow,Arial,Helvetica,sans-serif">

<!-- PRÉVIA DA CAIXA DE ENTRADA: não faz parte do e-mail -->
<div style="max-width:640px;margin:16px auto 0;padding:12px 16px;border:1px dashed #9CA3AF;border-radius:10px;background:#FFFFFF;font-family:Arial,sans-serif;font-size:13px;line-height:21px;color:{TEXTO}">
  <div style="font-size:11px;color:#6B7280;text-transform:uppercase;letter-spacing:.6px;padding-bottom:4px">Prévia na caixa de entrada (não faz parte do e-mail)</div>
  <b>Assunto:</b> {escape(cfg["assunto"])}<br>
  <b>Para:</b> {cfg["para"]}<br>
  <b>Texto de prévia:</b> <span style="color:#6B7280">{escape(cfg["preview"])}</span>
</div>

<span style="display:none!important;visibility:hidden;opacity:0;color:transparent;height:0;width:0;overflow:hidden">{escape(cfg["preview"])}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{FUNDO}"><tr><td align="center" style="padding:16px 8px 32px">
<table role="presentation" class="card" width="640" cellpadding="0" cellspacing="0" style="width:640px;max-width:640px;background:#FFFFFF;border-radius:18px;border-collapse:separate;overflow:hidden">
  <tr><td style="padding:18px 22px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td valign="middle"><img src="{LOGO}" width="124" alt="Transben" style="display:block;border:0;width:124px;height:auto"></td>
    <td valign="middle" align="right"><span style="display:inline-block;background:#EEF0F7;color:{NAVY};border-radius:999px;padding:4px 12px;font-size:12px;line-height:18px;font-weight:bold;white-space:nowrap">{cfg["ref"]} · {cfg["data"]}</span></td>
  </tr></table></td></tr>
  {faixa_teste(cfg)}
  {destaque(cfg)}
  {intro}
  {corpo}
  {assinatura(cfg)}
  <tr><td align="center" style="padding:22px 22px 22px;font-size:11px;line-height:17px;color:#9CA3AF">{rodape(cfg)}</td></tr>
</table></td></tr></table>
</body></html>
'''


NFDS = [('3.191.402', 'Avaria', '66.810', 3, 1, 1985.40), ('3.202.880', 'Rejeição', '67.044', 18, 1, 22650.90)]
TAB_NFDS = tabela(['NFD', 'Tipo', 'Cxs', 'Plts', 'Valor'], [(f'<b>{n}</b><div style="font-size:12px;color:{TEXTO_2}">NF {o}</div>', pill(t), c, p, brl(v)) for n, t, o, c, p, v in NFDS],
                  ['left', 'left', 'right', 'right', 'right'])
ORIGINAL = ('<b>Em 07/10/2026 16:35, Bruno Lima escreveu:</b><br>Transferência TR-000124 · Fiação Itajaí S.A. · 2 NFDs · agendada para 10/10 · '
            'Filial 2 – Itajaí · motorista Carlos Eduardo, frota 2856/1365…')
BASE = {'ref': 'TR-000124', 'usuario': 'Bruno Lima', 'para': 'e-mails fixos · cópia: comerciais do fornecedor e Filial 2 – Itajaí'}

emails = {}

# ── Transferência ──
cfg = dict(BASE, data='07/10/2026 · 16:35', rotulo='Transferência programada', titulo='Fiação Itajaí S.A.', destaque='Sai em 10/10',
           destaque_sub='pela Filial 2 – Itajaí · 2 NFDs · 21 caixas · 2 pallets · ' + brl(24636.30),
           sub='CNPJ 44.555.666/0001-81 · Comercial: Marina Costa, Paulo Reis',
           assunto='Transferência TR-000124 · Fiação Itajaí S.A. · 2 NFDs · 10/10',
           preview='2 NFDs saem em 10/10 pela Filial 2 – Itajaí · frota 2856/1365 · 21 caixas · 2 pallets',
           intro='Programamos a devolução das notas abaixo. A <b>Filial 2 – Itajaí</b> fará a entrega ao fornecedor.')
corpo = (kpis([('Agendada', '10/10'), ('Notas', '2'), ('Caixas', '21'), ('Pallets', '2')])
         + dados([('Filial que entrega', 'Filial 2 – Itajaí'), ('Motorista', 'Carlos Eduardo'), ('Frota', '2856/1365'), ('Frete', 'Cortesia'), ('Transportadora', 'Transben')])
         + TAB_NFDS
         + caixa('📎 <b>Em anexo:</b> documento de carga · comunicado de retorno · 2 DANFEs · 2 XMLs · 7 fotos', 'cinza')
         + caixa('<b>Filial:</b> depois da entrega, use o botão abaixo para enviar a foto do canhoto e do comunicado assinados. O link vale até 16/10.', 'azul')
         + botao('Confirmar entrega desta transferência'))
emails['email-transferencia.html'] = email(cfg, corpo)

# ── Reagendamento (resposta na mesma conversa) ──
cfg = dict(BASE, data='07/10/2026 · 16:58', rotulo='Reagendamento', cor_rotulo='#B45309', titulo='Nova data: 14/10',
           sub='TR-000124 · Fiação Itajaí S.A. · 2 NFDs',
           assunto='Re: Transferência TR-000124 · Fiação Itajaí S.A. · 2 NFDs · 10/10',
           preview='Reagendada de 10/10 para 14/10 · motivo: filial pediu para entregar junto com a carga de segunda',
           intro='A entrega desta transferência foi <b>reagendada</b>. Os demais dados continuam iguais.')
corpo = (dados([('Data', f'<span style="text-decoration:line-through;color:{TEXTO_2};font-weight:normal">10/10</span> &nbsp;→&nbsp; 14/10'),
                ('Motivo', 'Filial pediu para entregar junto com a carga de segunda'), ('Motorista e frota', 'Carlos Eduardo · 2856/1365 (sem alteração)')])
         + citacao(ORIGINAL))
emails['email-reagendamento.html'] = email(cfg, corpo)

# ── Entrega (resposta na mesma conversa) ──
cfg = dict(BASE, data='10/10/2026 · 09:05', rotulo='Entrega concluída', cor_rotulo='#166534', titulo='Entregue em 10/10',
           sub='TR-000124 · Fiação Itajaí S.A. · 2 NFDs', usuario='Ana Souza',
           assunto='Re: Transferência TR-000124 · Fiação Itajaí S.A. · 2 NFDs · 10/10',
           preview='Entregue em 10/10 · recebido por Juliana Pires · confirmado pela Filial 2 via link',
           intro='As notas desta transferência foram <b>entregues ao fornecedor</b> e passaram para <b>Devolvido</b>.')
corpo = (dados([('Entregue em', '10/10/2026'), ('Recebido por', 'Juliana Pires'), ('Confirmação', 'Filial 2 – Itajaí, pelo link · validada por Ana Souza')])
         + caixa('📎 <b>Em anexo:</b> canhoto assinado · comunicado assinado e carimbado (2 páginas)', 'verde')
         + citacao(ORIGINAL))
emails['email-entrega.html'] = email(cfg, corpo)

# ── Venda ──
cfg = dict(BASE, ref='VEN-000031', data='10/10/2026 · 10:48', rotulo='Baixa para venda', cor_rotulo='#6A3A9E', titulo='Têxtil Vale Azul Ltda', destaque=brl(14500), destaque_sub='valor da venda · 2 notas · NF 58.112',
           sub='CNPJ 11.222.333/0001-81 · Comercial: João Lima', usuario='Ana Souza', para='e-mails fixos que recebem venda (ex.: financeiro)',
           assunto='Venda · Têxtil Vale Azul Ltda · 2 notas · R$ 14.500,00',
           preview='2 notas baixadas para venda · motivo: autorizada pelo fornecedor · NF 58.112',
           intro='As notas abaixo <b>não voltam ao fornecedor</b>: a mercadoria foi vendida.')
corpo = (kpis([('Notas', '2'), ('Caixas', '87'), ('Valor das notas', brl(29524.25))])
         + dados([('Motivo', 'Autorizada pelo fornecedor'), ('Documento', 'NF 58.112 · 10/10/2026')])
         + tabela(['NFD', 'Tipo', 'Cxs', 'Valor'], [('<b>3.184.052</b>', pill('Avaria'), '12', brl(18240.50)), ('<b>3.199.447</b>', pill('Avaria'), '75', brl(11283.75))], ['left', 'left', 'right', 'right'])
         + caixa('📎 <b>Em anexo:</b> documento de carga da venda', 'cinza'))
emails['email-venda.html'] = email(cfg, corpo)

# ── Reabertura ──
cfg = dict(BASE, ref='NFD 3.179.922', data='10/10/2026 · 11:20', rotulo='Reabertura', cor_rotulo=AZUL, titulo='Têxtil Vale Azul Ltda',
           sub='CNPJ 11.222.333/0001-81', usuario='Carla Martins', para='e-mails fixos que recebem reabertura',
           assunto='Reabertura · NFD 3.179.922 · Têxtil Vale Azul Ltda',
           preview='NFD 3.179.922 voltou para Pendente · nota baixada por engano',
           intro='A nota abaixo voltou para <b>Pendente</b>.')
corpo = (dados([('NFD', '3.179.922 · Avaria · ' + brl(5120)), ('Situação anterior', 'Devolvido em 06/10 (TR-000118)'),
                ('Motivo', 'Nota baixada por engano: a mercadoria ainda está na doca 2.'), ('Reaberta por', 'Carla Martins')])
         + caixa('A TR-000118 continua no histórico como foi, com a anotação desta reabertura.', 'cinza'))
emails['email-reabertura.html'] = email(cfg, corpo)

# ── Alerta ──
cfg = dict(BASE, ref='ALERTA', data='10/10/2026 · 08:00', rotulo='Alerta · nota parada', titulo='Notas paradas além do prazo', destaque='17 notas', destaque_sub=brl(214380.20) + ' parados em 5 fornecedores',
           sub='Regra de cada fornecedor · padrão 30 dias', usuario='RMS', automatico=True, para='destinatários do alerta “Nota parada” (Admin › Alertas)',
           assunto='Alerta · 17 notas paradas além do prazo · R$ 214.380,20',
           preview='17 notas paradas em 5 fornecedores · a mais antiga há 57 dias',
           intro='Resumo do que precisa de atenção hoje. Este e-mail não é enviado quando não há nada a mostrar.')
corpo = (kpis([('Fornecedores', '5'), ('Mais antiga', '57 dias'), ('Prazo padrão', '30 dias')])
         + tabela(['Fornecedor', 'Notas', 'Mais antiga', 'Valor'],
                  [('<b>Metalúrgica Serra Leste</b><div style="font-size:12px;color:#4B5563">prazo próprio · 20 dias</div>', '5', '48 dias', brl(58230.00)),
                   ('<b>Têxtil Vale Azul Ltda</b>', '4', '57 dias', brl(41120.50)),
                   ('<b>Casa & Mesa Utilidades</b>', '3', '40 dias', brl(12050.75)),
                   ('<b>Fiação Itajaí S.A.</b>', '3', '36 dias', brl(80313.95)),
                   ('<b>Cerâmica Alto Vale</b>', '2', '31 dias', brl(22665.00))], ['left', 'right', 'right', 'right'])
         + caixa('Prazo de cada fornecedor em Painel Admin › Prazos e alertas. Notas de falta arquivadas não entram neste alerta.', 'cinza'))
emails['email-alerta.html'] = email(cfg, corpo)

if __name__ == '__main__':
    os.makedirs(SAIDA, exist_ok=True)
    for n, h in emails.items():
        open(os.path.join(SAIDA, n), 'w', encoding='utf-8').write(h)
    print('ok', len(emails))
