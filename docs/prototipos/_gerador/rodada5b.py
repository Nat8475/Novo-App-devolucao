"""Rodada 5 (Fase 3) · Relatórios (com o PDF), alertas no Painel Admin e central de notificações."""
import sys

import rodada2 as r2
from rodada2 import icon, brl, num, LOGO_SRC
from rodada3a import shell, board
from rodada3b import admin_nav
from rodada3c import adm_page, CSS as CSS3C
from rodada4d import CSS as CSS4D, CSS3 as CSS4D3, viewer, pw, timbrado_h, timbrado_f
from rodada5a import CSS as CSS5A, line_chart, bars_h, MESES, ENT, SAI

OUT = sys.argv[3]

CSS = CSS3C + CSS5A + CSS4D + '''
.rel{display:grid;grid-template-columns:minmax(0,1fr) 400px;gap:20px;height:calc(100% - 70px)}
.rcards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.rc{background:var(--surface);border:var(--border_w) solid var(--line);border-radius:var(--r-l);padding:12px;display:flex;flex-direction:column;gap:6px;font-size:.8rem;color:var(--ink2);line-height:1.4}
.rc b{font-size:.9rem;color:var(--ink)}
.rc .ri{width:32px;height:32px;border-radius:8px;background:var(--sel);color:var(--primary);display:grid;place-items:center}
[data-tema="escuro"] .rc .ri{color:var(--ink)}
.rc.on{border-color:var(--primary);box-shadow:inset 0 0 0 1px var(--primary)}
.al{display:grid;grid-template-columns:300px minmax(0,1fr);gap:16px;height:100%}
.al-list .ai{display:flex;align-items:center;gap:10px;padding:10px;border-radius:8px;font-size:.875rem}
.al-list .ai.on{background:var(--sel);font-weight:600}
.al-list .ai small{display:block;font-size:.75rem;color:var(--ink3);font-weight:400}
.al-list .ai .switch{margin-left:auto}
.dests{display:flex;flex-wrap:wrap;gap:6px;padding:6px 8px;border:var(--border_w) solid var(--line);border-radius:var(--r-m);background:var(--surface);min-height:var(--ctl);align-items:center}
.dchip{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 6px 0 8px;border-radius:6px;font-size:.8rem;background:var(--surface2);border:1px solid var(--line)}
.dchip .k{font-size:.68rem;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--ink3)}
.notif{position:absolute;top:56px;right:22px;width:430px;z-index:11;display:flex;flex-direction:column;max-height:780px}
.notif-h{display:flex;align-items:center;justify-content:space-between;padding:14px 16px 0}
.notif .views{margin:8px 16px 0}
.nt{display:grid;grid-template-columns:34px minmax(0,1fr) 8px;gap:10px;padding:12px 16px;border-bottom:1px solid var(--line2);font-size:.84rem;line-height:1.45}
.nt .ni{width:34px;height:34px;border-radius:50%;display:grid;place-items:center}
.nt .ni.m{background:var(--info-bg);color:var(--info)}.nt .ni.w{background:var(--warn-bg);color:var(--warn)}.nt .ni.e{background:var(--err-bg);color:var(--err)}.nt .ni.o{background:var(--ok-bg);color:var(--ok)}
.nt small{display:block;color:var(--ink3);font-size:.75rem;margin-top:2px}
.nt .un{width:8px;height:8px;border-radius:50%;background:var(--red);margin-top:6px}
.nt.read .un{visibility:hidden}
.nt.read{color:var(--ink2)}
.nfoot{display:flex;justify-content:space-between;padding:10px 16px;font-size:.8rem}
.npref{width:100%;border-collapse:collapse;font-size:.875rem}
.npref th{font-family:var(--display);font-weight:600;font-size:.75rem;letter-spacing:.1em;text-transform:uppercase;color:var(--ink3);text-align:center;padding:8px;border-bottom:var(--border_w) solid var(--line)}
.npref th:first-child{text-align:left}
.npref td{padding:10px 8px;border-bottom:1px solid var(--line2);text-align:center}
.npref td:first-child{text-align:left}
.npref td small{display:block;color:var(--ink3);font-size:.75rem}
.rp-kpi{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px}
.rp-kpi div{border:1px solid #DDE1E8;border-radius:6px;padding:8px 10px}
.rp-kpi span{display:block;font-size:10px;color:#6B7280;text-transform:uppercase;letter-spacing:.06em}
.rp-kpi b{font-family:var(--display);font-size:22px;color:#17215A;font-variant-numeric:tabular-nums}
.rp-sec{font-family:var(--display);font-weight:700;font-size:15px;letter-spacing:.06em;text-transform:uppercase;color:#17215A;margin:14px 0 4px}
'''
CSS += CSS4D3


def relatorios():
    tipos = [('calendar-days', 'Diário', 'Lançadas, saídas e pendências do dia'), ('calendar-range', 'Semanal', 'Movimento da semana e notas paradas'), ('calendar', 'Mensal', 'Fechamento do mês com comparativo', 1),
             ('building-2', 'Por fornecedor', 'Por CNPJ ou agrupado por empresa'), ('tags', 'Por tipo de nota', 'Falta, avaria e rejeição'), ('truck', 'Por tipo de frete', 'Cobrados × cortesia, com valores'),
             ('inbox', 'Pendentes', 'Retrato das notas pendentes'), ('search-x', 'Faltas', 'Arquivadas e localizadas no CD')]
    rc = ''.join(f'<div class="rc{" on" if len(t) > 3 else ""}"><span class="ri">{icon(t[0], 16)}</span><b>{t[1]}</b>{t[2]}</div>' for t in tipos)
    hist = [('Mensal · setembro/2026', '01/10 07:30', 'Agendado', '1,2 MB', 'Principal'), ('Semanal · 29/09 a 05/10', '06/10 07:30', 'Agendado', '640 KB', 'Principal'),
            ('Por tipo de frete · 3º trimestre', '03/10 15:12', 'Bruno Lima', '410 KB', 'Reserva'), ('Pendentes · 02/10', '02/10 09:40', 'Ana Souza', '880 KB', 'Principal'),
            ('Por fornecedor · Metalúrgica Serra Leste', '30/09 11:05', 'Natã Barbosa', '520 KB', 'Principal')]
    ht = ''.join(f'<tr><td><span class="forn">{n}</span><span class="sub">{d} · {u}</span></td><td class="n" style="white-space:nowrap">{t}</td><td><span class="tag mut">{g}</span></td><td><button class="icon-btn" aria-label="Baixar">{icon("download", 16)}</button></td></tr>' for n, d, u, t, g in hist)
    conteudo = f'''<div class="pg-head" style="margin-bottom:12px"><div><h1 class="t-display">Relatórios</h1><div class="meta">PDFs gerados ficam guardados: baixar de novo não gera outra conversão.</div></div></div>
<div class="rel"><div class="stack" style="gap:14px"><div class="rcards">{rc}</div>
<div class="sec"><h3 class="t-h3">Relatório mensal</h3><div class="f3"><div class="field"><label>Mês</label><div class="input"><select><option>Setembro de 2026</option></select></div></div>
<div class="field"><label>Fornecedor ou empresa</label><div class="input"><select><option>Todos</option></select></div></div><div class="field"><label>Filial</label><div class="input"><select><option>Todas</option></select></div></div></div>
<div class="row" style="margin-top:14px;gap:10px"><button class="btn btn-primary">{icon("file-down", 16)}Gerar PDF</button><button class="btn btn-secondary">{icon("table", 16)}Excel</button><button class="btn btn-ghost">{icon("calendar-clock", 16)}Agendar envio</button>
<span class="t-caption" style="margin-left:auto">Já existe um PDF deste período, gerado em 01/10. <a href="#" style="color:var(--info);font-weight:600">Abrir</a></span></div></div></div>
<aside class="aside" style="padding:14px 16px;gap:8px;align-self:stretch"><h3 class="t-h3">Gerados</h3><table class="rank"><tbody>{ht}</tbody></table>
<span class="t-caption">“Reserva” = gerado pelo PDFShift quando o principal falhou. O resultado é o mesmo.</span></aside></div>'''
    return shell(conteudo, 'Relatórios')


def relatorio_pdf():
    tipos = [('Avaria', 241, 862410.20), ('Rejeição', 52, 291300.00), ('Falta', 36, 30510.40)]
    tt = ''.join(f'<tr><td>{t}</td><td class="n">{q}</td><td class="n">{brl(v)}</td></tr>' for t, q, v in tipos)
    rk = [('Metalúrgica Serra Leste', 41, '24 d', '62%'), ('Têxtil Vale Azul Ltda', 38, '19 d', '81%'), ('Fiação Itajaí S.A.', 29, '15 d', '93%'), ('Casa & Mesa Utilidades', 22, '17 d', '88%')]
    rt = ''.join(f'<tr><td>{f}</td><td class="n">{q}</td><td class="n">{t}</td><td class="n">{p}</td></tr>' for f, q, t, p in rk)
    p1 = pw(f'''{timbrado_h()}<div class="dtitle" style="margin-top:22px">Relatório mensal · setembro/2026</div><div class="dsub">Todos os fornecedores e filiais · gerado em 01/10/2026 07:30</div>
<div class="rp-kpi"><div><span>Lançadas</span><b>288</b></div><div><span>Devolvidas</span><b>293</b></div><div><span>Tempo médio</span><b>20,5 d</b></div><div><span>Pendentes no fim</span><b>131</b></div></div>
<div class="rp-sec">Entradas × saídas · 12 meses</div><div style="color:#17215A">{line_chart([ENT[:-1] + [288], SAI[:-1] + [293]], MESES, 660, 170, ("#17215A", "#DB1920"))}</div>
<div class="rp-sec">Devolvidas por tipo</div><table class="dt"><thead><tr><th>Tipo</th><th class="n">Notas</th><th class="n">Valor</th></tr></thead><tbody>{tt}</tbody></table>
{timbrado_f("Página 1 de 4")}''')
    p2 = pw(f'''{timbrado_h()}<div class="rp-sec" style="margin-top:22px">Por fornecedor</div><table class="dt"><thead><tr><th>Fornecedor</th><th class="n">Notas</th><th class="n">Tempo médio</th><th class="n">No prazo</th></tr></thead><tbody>{rt}</tbody></table>
<div class="rp-sec">Fretes</div><table class="dt"><thead><tr><th>Tipo de frete</th><th class="n">Transferências</th><th class="n">Valor</th></tr></thead><tbody>
<tr><td>Tabela</td><td class="n">31</td><td class="n">{brl(38440)}</td></tr><tr><td>Valor + ICMS</td><td class="n">9</td><td class="n">{brl(14210.50)}</td></tr><tr><td>Valor</td><td class="n">6</td><td class="n">{brl(6020)}</td></tr><tr><td>Cortesia</td><td class="n">14</td><td class="n">—</td></tr></tbody>
<tfoot><tr><td>60 transferências</td><td class="n">46 cobradas</td><td class="n">{brl(58670.50)}</td></tr></tfoot></table>
<div class="rp-sec">Notas paradas no fim do mês</div><p style="margin:4px 0 0;font-size:12.5px">19 notas além do prazo, somando {brl(231004.10)}. Lista completa na página 4.</p>
{timbrado_f("Página 2 de 4")}''')
    return viewer('Relatório mensal · setembro/2026', 'A4 retrato · igual no gerador principal e no reserva', p1 + p2)


ALERTAS = [('clock-alert', 'Nota parada', 'Diário · 08:00', 1, 1), ('truck', 'Transferência vencida', 'Diário · 08:00', 1, 0), ('calendar-days', 'Relatório diário', 'Diário · 18:30', 0, 0),
           ('calendar-range', 'Relatório semanal', 'Segunda · 07:30', 1, 0), ('calendar', 'Relatório mensal', 'Dia 1 · 07:30', 1, 0), ('inbox', 'Relatório de pendentes', 'Sexta · 16:00', 1, 0),
           ('building-2', 'Cadastro incompleto', 'Diário · 09:00', 1, 0), ('circle-alert', 'Falhas do sistema', 'Na hora', 1, 0)]


def alertas():
    li = ''.join(f'<div class="ai{" on" if s else ""}">{icon(i, 18)}<div>{n}<small>{f}</small></div><span class="switch{" on" if o else ""}"><span class="track"></span></span></div>' for i, n, f, o, s in ALERTAS)
    dest = (f'<span class="dchip"><span class="k">Cargo</span>Supervisão{icon("x", 12)}</span><span class="dchip"><span class="k">Usuário</span>Natã Barbosa{icon("x", 12)}</span>'
            f'<span class="dchip"><span class="k">Fixo</span>logistica@transben.com.br{icon("x", 12)}</span><span class="dchip"><span class="k">Avulso</span>diretoria@transben.com.br{icon("x", 12)}</span>'
            f'<span style="color:var(--ink3);font-size:.84rem">+ adicionar</span>')
    regras = [('Metalúrgica Serra Leste', '20 dias · diário', 'igual para todos'), ('Fiação Itajaí S.A.', '30 dias · diário', 'Falta 10 · Avaria 30 · Rej. 15'), ('Plásticos Rio Novo', 'alerta desligado', '—')]
    rg = ''.join(f'<tr style="white-space:nowrap"><td><b>{f}</b></td><td>{p}</td><td>{t}</td><td style="width:40px"><button class="icon-btn" aria-label="Editar" style="width:30px;height:30px">{icon("pencil", 14)}</button></td></tr>' for f, p, t in regras)
    corpo = f'''<div class="al"><div class="sec al-list" style="padding:8px;align-self:start">{li}</div>
<div class="stack" style="gap:12px"><div class="sec stack" style="gap:12px"><div class="ph-row"><h3 class="t-h3" style="margin:0">Nota parada</h3><span class="switch on"><span class="track"></span>Ligado</span></div>
<div class="field"><label>Destinatários</label><div class="dests">{dest}</div><span class="hint">Combine usuários, cargos, e-mails fixos, comerciais e filial do fornecedor e e-mails avulsos. Iguais para todos os fornecedores.</span></div>
<div class="f4" style="grid-template-columns:1fr 1fr 1fr 1.3fr"><div class="field"><label>Prazo padrão</label><div class="input"><input value="30"><span class="prefix">dias</span></div></div>
<div class="field"><label>Frequência</label><div class="input"><select><option>Diário</option></select></div></div><div class="field"><label>Horário</label><div class="input"><input value="08:00"></div></div>
<div class="field"><label>Quando não houver nada</label><div class="input"><select><option>Não enviar</option></select></div></div></div>
<div class="row" style="gap:10px"><button class="btn btn-secondary btn-sm">{icon("mail", 14)}Modelo do e-mail</button><button class="btn btn-ghost btn-sm">{icon("eye", 14)}Ver prévia com os dados de hoje</button></div></div>
<div class="sec"><div class="ph-row" style="margin-bottom:6px"><h3 class="t-h3" style="margin:0">Regras por fornecedor</h3><button class="btn btn-ghost btn-sm">{icon("plus", 14)}Adicionar</button></div>
<table class="rank"><thead><tr><th>Fornecedor</th><th>Prazo e frequência</th><th>Por tipo</th><th></th></tr></thead><tbody>{rg}</tbody></table></div></div></div>'''
    return shell(adm_page('Prazos e alertas', 'Alertas', 'Cada tipo de alerta com destinatários, frequência e modelo próprios.', corpo), 'Painel Admin')


def notificacoes():
    its = [('m', 'at-sign', '<b>Bruno Lima</b> mencionou você em <b>TR-000124</b>: “as 2 caixas que faltaram estão na doca 4?”', 'há 5 min', 0),
           ('o', 'link', '<b>Filial 2 – Itajaí</b> confirmou a entrega da <b>TR-000124</b>. Falta validar.', 'há 1 h', 0),
           ('e', 'mail-x', 'E-mail da NFD <b>3.195.530</b> não saiu: anexo acima de 25 MB.', 'ontem 18:30', 0),
           ('w', 'clock-alert', '<b>9 notas</b> vencem o prazo nos próximos 3 dias.', 'hoje 08:00', 1),
           ('m', 'scan-barcode', '<b>14 NFDs</b> lançadas por Diego Prado.', 'ontem 17:02', 1)]
    nt = ''.join(f'<div class="nt{" read" if r else ""}"><span class="ni {c}">{icon(i, 16)}</span><div>{t}<small>{w}</small></div><span class="un"></span></div>' for c, i, t, w, r in its)
    sobre = f'''<div class="pop notif"><div class="notif-h"><h3 class="t-h3" style="margin:0">Notificações</h3><div class="row" style="gap:4px"><button class="btn btn-ghost btn-sm">Marcar todas como lidas</button><button class="icon-btn" aria-label="Preferências">{icon("settings", 16)}</button></div></div>
<div class="views"><button class="view on">Todas<span class="cnt">3</span></button><button class="view">Menções<span class="cnt">1</span></button><button class="view">Falhas<span class="cnt">1</span></button></div>{nt}
<div class="nfoot"><a href="#" style="color:var(--info);font-weight:600">Ver todas</a><span class="t-caption">Resumo diário por e-mail às 18:00</span></div></div>'''
    prefs = [('Menção em comentário', 1, 1, 0), ('NFD nova lançada', 1, 0, 1), ('E-mail com falha', 1, 1, 0), ('Prazo vencendo', 1, 0, 1), ('Entrega confirmada pela filial', 1, 1, 0), ('Transferência vencida', 1, 0, 1)]
    ck = lambda v: f'<input type="checkbox"{" checked" if v else ""} aria-label="Ativar">'
    pt = ''.join(f'<tr><td>{n}</td><td>{ck(a)}</td><td>{ck(b)}</td><td>{ck(c)}</td></tr>' for n, a, b, c in prefs)
    conteudo = f'''<div class="pg-head" style="margin-bottom:10px"><div><h1 class="t-display">Meu perfil</h1><div class="meta">Escolha sobre o que quer ser avisado e por onde.</div></div></div>
<div class="views"><button class="view">Perfil</button><button class="view">Preferências</button><button class="view on">Notificações</button><button class="view">Atalhos</button></div>
<div class="sec" style="margin-top:14px;max-width:760px"><table class="npref"><thead><tr><th>Aviso</th><th>No sistema</th><th>Por e-mail</th><th>Resumo diário</th></tr></thead><tbody>{pt}</tbody></table>
<div class="row" style="margin-top:12px"><div class="field" style="width:220px"><label>Horário do resumo</label><div class="input"><input value="18:00"></div></div></div></div>'''
    return shell(conteudo, '', sobre)


def pagina():
    h = board('Relatórios, alertas e notificações',
              'Rodada 5 · Fase 3. Tela de relatórios com histórico de PDFs, o PDF do relatório mensal, configuração dos alertas no Painel Admin e a central de notificações de cada usuário.',
              [('1 · Relatórios', 'escolher o relatório e o período, gerar ou agendar; PDFs guardados', relatorios()),
               ('2 · Relatório mensal em PDF', 'mesmo HTML no gerador principal (Cloudflare) e no reserva (PDFShift)', relatorio_pdf()),
               ('3 · Alertas (Painel Admin)', 'liga/desliga por tipo, destinatários combinados, frequência, horário e regras por fornecedor', alertas()),
               ('4 · Central de notificações', 'sininho com menções, falhas e prazos; preferências por aviso e canal', notificacoes())], CSS)
    return h.replace('<title>Rodada 3a ·', '<title>Rodada 5 ·')


if __name__ == '__main__':
    import os
    os.makedirs(OUT, exist_ok=True)
    open(f'{OUT}/2-relatorios-alertas-e-notificacoes.html', 'w', encoding='utf-8').write(pagina())
    print('ok')
