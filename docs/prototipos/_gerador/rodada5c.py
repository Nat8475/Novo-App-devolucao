"""Rodada 5 (Fase 3) · Modo TV, e no Painel Admin: Modo TV, metas e conquistas, produtividade e consumo, webhooks."""
import sys

import rodada2 as r2
from rodada2 import icon, brl, num, LOGO_SRC
from rodada3a import shell, board
from rodada3b import ADMIN_NAV
from rodada3c import adm_page, CSS as CSS3C
from rodada5a import CSS as CSS5A, line_chart, bars_h, MESES, ENT, SAI

OUT = sys.argv[3]

# Novas seções do Painel Admin nesta rodada
for g, itens in ADMIN_NAV:
    if g == 'Regras' and not any(n == 'Metas e conquistas' for _, n in itens):
        itens.append(('target', 'Metas e conquistas'))
    if g == 'Sistema':
        for ic, n in [('tv', 'Modo TV'), ('activity', 'Produtividade e consumo'), ('webhook', 'Webhooks')]:
            if not any(x == n for _, x in itens):
                itens.append((ic, n))

CSS = CSS3C + CSS5A + '''
.adm-nav a{padding:6px 10px}
.adm-nav .t-label{padding:8px 10px 4px}
.tv{height:100%;background:#0A0E22;color:#E8EBF5;display:flex;flex-direction:column;font-family:var(--font)}
.tv>.band{height:6px;background:#DB1920;flex:none}
.tv-h{display:flex;align-items:center;gap:24px;padding:18px 36px 14px}
.tv-h .tlogo{background:#fff;padding:8px 12px;border-radius:8px}.tv-h .tlogo img{height:30px;display:block}
.tv-h .tt{font-family:var(--display);font-weight:700;font-size:1.9rem;letter-spacing:.06em;text-transform:uppercase}
.tv-h .clk{margin-left:auto;text-align:right;font-family:var(--display);font-variant-numeric:tabular-nums}
.tv-h .clk b{display:block;font-size:2.6rem;line-height:1;font-weight:700}
.tv-h .clk span{font-size:1rem;color:#9AA3C7;letter-spacing:.06em;text-transform:uppercase}
.tv-av{margin:0 36px;padding:10px 18px;border-radius:10px;background:#3A2A06;color:#FFD27A;font-size:1.15rem;font-weight:600;display:flex;gap:12px;align-items:center}
.tv-g{flex:1;display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:auto 1fr;gap:16px;padding:16px 36px 12px;min-height:0}
.tc{background:#141A36;border:1px solid #232B52;border-radius:16px;padding:18px 22px;display:flex;flex-direction:column;gap:6px;min-height:0}
.tc .l{font-family:var(--display);font-weight:600;font-size:1.05rem;letter-spacing:.1em;text-transform:uppercase;color:#9AA3C7}
.tc .v{font-family:var(--display);font-weight:700;font-size:5.6rem;line-height:1;font-variant-numeric:tabular-nums}
.tc .v.red{color:#FF6B6B}
.tc .s{font-size:1.1rem;color:#C9D0F2;font-variant-numeric:tabular-nums}
.tc.wide{grid-column:span 2}
.sh{display:grid;grid-template-columns:140px 1fr 140px;gap:12px;align-items:center;padding:22px 0;border-bottom:1px solid #232B52;font-size:1.5rem}
.sh:last-child{border-bottom:0}
.sh .id{font-family:var(--display);font-weight:700;letter-spacing:.04em}
.sh .ok{color:#6EE7A8}.sh .wait{color:#9AA3C7}.sh .late{background:transparent;color:#FF6B6B;padding:0}
.tv-f{display:flex;align-items:center;gap:10px;padding:0 36px 18px;color:#9AA3C7;font-size:.95rem}
.dots{display:flex;gap:6px}.dots i{width:28px;height:5px;border-radius:3px;background:#2B345F}.dots i.on{background:#DB1920}
.tv .hb{grid-template-columns:220px minmax(0,1fr) 80px;font-size:1.5rem;color:#C9D0F2}
.tv .hb .tr{height:34px;background:#232B52;border-radius:6px}
.tv .hb .tr span{border-radius:6px}
.tv .hb b{color:#fff}
.tv-off{height:100%;background:#0A0E22;color:#E8EBF5;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center}
.tv-off .tlogo{background:#fff;padding:12px 16px;border-radius:10px}.tv-off .tlogo img{height:40px;display:block}
.tv-off h2{margin:10px 0 0;font-family:var(--display);font-size:3rem;letter-spacing:.04em;text-transform:uppercase}
.tv-off p{margin:0;font-size:1.3rem;color:#9AA3C7;max-width:40ch}
.pnl{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.pn{border:var(--border_w) solid var(--line);border-radius:var(--r-m);padding:10px;display:flex;gap:10px;align-items:center;font-size:.875rem;background:var(--surface)}
.pn .th{width:64px;height:40px;border-radius:6px;background:#141A36;flex:none;position:relative;overflow:hidden}
.pn .th::after{content:"";position:absolute;left:6px;right:6px;bottom:6px;height:12px;border-radius:2px;background:#2B345F}
.pn.on{border-color:var(--primary);box-shadow:inset 0 0 0 1px var(--primary)}
.pn small{display:block;color:var(--ink3);font-size:.75rem}
.pn input{margin-left:auto}
.wh{display:grid;grid-template-columns:minmax(0,1fr) 390px;gap:16px;height:100%}
.evs{display:grid;grid-template-columns:1fr 1fr;gap:2px 16px}
.evs label{display:flex;gap:8px;align-items:center;font-size:.84rem;padding:4px 0}
.code{font-family:ui-monospace,Consolas,Menlo,monospace;font-size:.75rem;line-height:1.55;background:#0F1430;color:#C9D0F2;border-radius:10px;padding:12px 14px;white-space:pre;overflow:hidden}
.code .k{color:#8FB4FF}.code .s{color:#9BE3B0}.code .n{color:#FFD27A}
.prod td.bar2{width:34%}
.prod .bx{height:10px;border-radius:999px;background:var(--line2);overflow:hidden;display:flex}
.prod .bx span{display:block;height:100%}
'''


def tv_head(painel):
    return (f'<div class="tv-h"><span class="tlogo"><img src="{LOGO_SRC}" alt="Transben"></span><span class="tt">{painel}</span>'
            f'<div class="clk"><b>09:42</b><span>Quinta · 10 de outubro</span></div></div>'
            f'<div class="tv-av">{icon("megaphone", 22)}Inventário do depósito na sexta às 14h: separar as notas paradas na doca 4.</div>')


def tv_foot(k):
    d = ''.join(f'<i class="{"on" if i == k else ""}"></i>' for i in range(4))
    return f'<div class="tv-f"><div class="dots">{d}</div><span>Painel {k + 1} de 4 · troca a cada 20 s · atualizado às 09:40</span></div>'


def tv_situacao():
    sai = [('TR-000125', 'Metalúrgica Serra Leste · F1', 'frota 2856/1365', 'ok', 'Conferida'), ('TR-000124', 'Fiação Itajaí S.A. · F2', 'frota 2856/1365', 'ok', 'Conferida'),
           ('TR-000126', 'Têxtil Vale Azul Ltda · F3', 'frota 2856/1365', 'late', 'Vencida')]
    sh = ''.join(f'<div class="sh"><span class="id">{i}</span><span>{f}</span><span class="{c}">{s}</span></div>' for i, f, fr, c, s in sai)
    return f'''<div class="tv"><div class="band"></div>{tv_head("Situação agora")}
<div class="tv-g"><div class="tc"><span class="l">Pendentes</span><span class="v">128</span><span class="s">{brl(486312.40)} · 214 plts</span></div>
<div class="tc"><span class="l">Em transferência</span><span class="v">24</span><span class="s">{brl(182406.10)}</span></div>
<div class="tc"><span class="l">Notas paradas</span><span class="v red">17</span><span class="s">além do prazo</span></div>
<div class="tc"><span class="l">Lançadas hoje</span><span class="v">14</span><span class="s">média do mês: 15</span></div>
<div class="tc wide"><span class="l">Saídas de hoje · frota 2856/1365 · Carlos Eduardo</span>{sh}</div>
<div class="tc wide"><span class="l">Tempo em armazenagem</span><div class="stack" style="gap:34px;margin-top:24px">{bars_h([("0–7 dias", 38), ("8–15 dias", 31), ("16–30 dias", 42), ("mais de 30 dias", 17)], "#5B74D6")}</div></div></div>
{tv_foot(0)}</div>'''


def tv_ranking():
    return f'''<div class="tv"><div class="band"></div>{tv_head("Mês de outubro")}
<div class="tv-g" style="grid-template-rows:1fr 1fr"><div class="tc wide" style="grid-row:span 2"><span class="l">Entradas × saídas · 12 meses</span><div style="flex:1;display:flex;align-items:center">{line_chart([ENT, SAI], MESES, 620, 500, ("#7C93F0", "#FF6B6B")).replace("var(--line2)", "#232B52").replace("var(--ink3)", "#9AA3C7")}</div>
<div class="row" style="gap:20px;font-size:1.1rem;color:#C9D0F2"><span><i style="display:inline-block;width:14px;height:14px;background:#7C93F0;border-radius:3px;margin-right:6px"></i>Entradas</span><span><i style="display:inline-block;width:14px;height:14px;background:#FF6B6B;border-radius:3px;margin-right:6px"></i>Saídas</span></div></div>
<div class="tc"><span class="l">Devolvidas no mês</span><span class="v">329</span><span class="s" style="color:#6EE7A8">+12,4% vs. setembro</span></div>
<div class="tc"><span class="l">Tempo médio</span><span class="v">18,4<span style="font-size:1.6rem;color:#9AA3C7"> dias</span></span><span class="s" style="color:#6EE7A8">meta ≤ 20 dias ✓</span></div>
<div class="tc wide"><span class="l">Conquista do mês</span><div class="row" style="gap:18px;margin-top:6px"><span style="width:64px;height:64px;border-radius:50%;background:#17215A;color:#FFD27A;display:grid;place-items:center">{icon("trophy", 32)}</span><div><div style="font-family:var(--display);font-weight:700;font-size:2rem">Recorde de devoluções</div><div class="s">329 notas devolvidas em outubro</div></div></div><div class="s" style="margin-top:auto;color:#9AA3C7">Também no mês: 100% conferidas · lançamento no mesmo dia · sem reabertura</div></div></div>
{tv_foot(1)}</div>'''


def tv_off():
    return f'''<div class="tv-off"><span class="tlogo"><img src="{LOGO_SRC}" alt="Transben"></span><h2>Link desativado</h2><p>Este endereço do Modo TV foi revogado pelo administrador. Peça o link novo para continuar exibindo os painéis.</p>
<span style="color:#8F99CF;font-size:1rem;margin-top:20px">rms.transben.com.br/tv/9fQ2-xxxx</span></div>'''


def adm_tv():
    pnls = [('Situação agora', 'pendentes, transferências, paradas, saídas de hoje', 1), ('Mês atual', 'tendência, devolvidas, tempo médio, conquista', 1), ('Por fornecedor', 'ranking do mês', 1),
            ('Metas', 'barras de cada meta', 1), ('Por filial', 'transferências e entregas', 0), ('Motivos', 'principais motivos', 0)]
    pn = ''.join(f'<div class="pn{" on" if o else ""}"><span class="th"></span><div><b>{n}</b><small>{d}</small></div><input type="checkbox"{" checked" if o else ""} aria-label="Exibir"></div>' for n, d, o in pnls)
    corpo = f'''<div class="stack" style="gap:14px"><div class="sec stack" style="gap:12px"><div class="ph-row"><h3 class="t-h3" style="margin:0">Link da TV</h3><span class="tag ok">Ativo · aberto hoje 07:02</span></div>
<div class="link-box" style="display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px dashed var(--line);border-radius:var(--r-m);background:var(--surface2);font-size:.84rem">{icon("link", 14)}<span style="flex:1">rms.transben.com.br/tv/K7m3-Rp2Q</span><button class="btn btn-ghost btn-sm">Copiar</button><button class="btn btn-ghost btn-sm">Abrir</button></div>
<div class="row" style="gap:10px"><button class="btn btn-secondary btn-sm">{icon("refresh-cw", 14)}Gerar link novo</button><button class="btn btn-ghost btn-sm" style="color:var(--err)">{icon("ban", 14)}Revogar</button><span class="t-caption">O link mostra só o Modo TV, sem login. Gerar outro revoga o atual.</span></div></div>
<div class="sec"><div class="ph-row" style="margin-bottom:10px"><h3 class="t-h3" style="margin:0">Painéis</h3><span class="t-caption">Arraste para ordenar</span></div><div class="pnl">{pn}</div>
<div class="f3" style="margin-top:14px"><div class="field"><label>Trocar de painel a cada</label><div class="input"><input value="20"><span class="prefix">segundos</span></div></div>
<div class="field"><label>Atualizar dados a cada</label><div class="input"><input value="2"><span class="prefix">minutos</span></div></div><div class="field"><label>Mostrar valores em R$</label><div class="input"><select><option>Sim</option></select></div></div></div>
<div class="row" style="margin-top:12px"><label class="switch on"><span class="track"></span>Mostrar o aviso geral</label><label class="switch on"><span class="track"></span>Mostrar “saídas de hoje”</label></div></div></div>'''
    return shell(adm_page('Modo TV', 'Modo TV', 'Painéis em tela cheia para a TV do depósito.', corpo), 'Painel Admin')


def metas():
    ms = [('Tempo médio até a devolução', '≤', '20', 'dias', 1), ('Notas pendentes', '≤', '100', 'notas', 1), ('Transferências conferidas', '≥', '80', '%', 1), ('Notas paradas', '≤', '10', 'notas', 1), ('Lançamento no mesmo dia', '≥', '95', '%', 0)]
    mt = ''.join(f'<tr><td><b>{n}</b></td><td style="width:64px"><div class="input" style="height:34px"><select><option>{op}</option></select></div></td><td style="width:112px"><div class="input" style="height:34px"><input value="{v}"><span class="prefix">{u}</span></div></td>'
                 f'<td style="width:48px;text-align:right"><span class="switch{" on" if o else ""}" title="{"Ligada" if o else "Desligada"}"><span class="track"></span></span></td></tr>' for n, op, v, u, o in ms)
    cq = [('trophy', 'Recorde de devoluções', 'Mais devoluções que qualquer mês anterior'), ('shield-check', '100% conferidas', 'Todas as transferências da semana conferidas'),
          ('zap', 'Lançamento no mesmo dia', '95% ou mais das NFDs lançadas no dia da chegada'), ('timer', 'Tempo médio < 15 d', 'Tempo médio do mês abaixo de 15 dias'),
          ('inbox', 'Zero notas paradas', 'Nenhuma nota além do prazo no fim do mês'), ('star', 'Sem reabertura', 'Nenhuma nota reaberta no mês')]
    cl = ''.join(f'<div class="litem"><span class="bdg" style="padding:0;background:transparent;border:0"><span class="bi" style="width:30px;height:30px">{icon(i, 15)}</span></span><div style="flex:1"><b>{n}</b><div class="t-caption">{d}</div></div><span class="switch on"><span class="track"></span></span></div>' for i, n, d in cq)
    corpo = f'''<div class="lg"><div class="sec"><div class="ph-row" style="margin-bottom:8px"><h3 class="t-h3" style="margin:0">Metas</h3><button class="btn btn-ghost btn-sm">{icon("plus", 14)}Nova meta</button></div>
<table class="rank"><tbody>{mt}</tbody></table><span class="t-caption" style="display:block;margin-top:8px">O indicador fica verde ou vermelho no dashboard e no Modo TV.</span></div>
<div class="sec"><div class="ph-row" style="margin-bottom:8px"><h3 class="t-h3" style="margin:0">Conquistas do mês</h3></div>{cl}</div></div>'''
    return shell(adm_page('Metas e conquistas', 'Metas e conquistas', 'Metas do dashboard e conquistas mantidas do sistema atual.', corpo), 'Painel Admin')


def produtividade():
    us = [('Ana Souza', '#B42318', 142, 38, 12), ('Diego Prado', '#2846A8', 96, 4, 41), ('Bruno Lima', '#1C6E37', 31, 44, 6), ('Carla Martins', '#6A3A9E', 28, 12, 19), ('Fernanda Rocha', '#0F6B64', 15, 2, 0)]
    mx = 190
    tr = ''.join(f'<tr><td><div class="urow"><span class="av" style="background:{c}">{"".join(x[0] for x in n.split()[:2])}</span><b>{n}</b></div></td><td class="n">{a}</td><td class="n">{b}</td><td class="n">{d}</td>'
                 f'<td class="bar2"><div class="bx"><span style="width:{a / mx * 100:.0f}%;background:var(--primary)"></span><span style="width:{b / mx * 100:.0f}%;background:var(--transf)"></span><span style="width:{d / mx * 100:.0f}%;background:var(--avaria)"></span></div></td></tr>' for n, c, a, b, d in us)
    cons = [('Meu DANFE', '312 consultas pagas', brl(9.36), 31, 'no mês · R$ 0,03 cada'), ('E-mails', '63 de 500 hoje', 'pico 212 em 03/10', 13, 'limite diário do Gmail'),
            ('Armazenamento', '3,2 GB de 10 GB', 'fotos 2,9 GB · PDFs 0,3 GB', 32, 'aviso a partir de 80%'), ('PDFs de relatório', '10 de 1.000 no mês', '12 no reserva (PDFShift) de 50', 1, 'gerador principal')]
    cs = ''.join(f'<div class="blk c6"><div class="blk-h"><h3>{n}</h3><span class="lbl2">{e}</span></div><div class="row" style="justify-content:space-between;align-items:baseline"><b style="font-size:1.1rem">{a}</b><span class="lbl2">{b}</span></div>'
                 f'<div class="goal ok"><div class="bar"><span style="width:{p}%;background:var(--primary)"></span></div></div></div>' for n, a, b, p, e in cons)
    corpo = f'''<div class="stack" style="gap:14px"><div class="sec" style="padding:14px 16px"><div class="ph-row" style="margin-bottom:6px"><h3 class="t-h3" style="margin:0">Produtividade · outubro</h3><div class="legend"><span><i style="background:var(--primary)"></i>Lançadas</span><span><i style="background:var(--transf)"></i>Transferidas</span><span><i style="background:var(--avaria)"></i>Conferidas</span></div></div>
<table class="rank prod"><thead><tr><th>Usuário</th><th class="n">Lançadas</th><th class="n">Transferidas</th><th class="n">Conferidas</th><th></th></tr></thead><tbody>{tr}</tbody></table></div>
<div class="dgrid">{cs}</div></div>'''
    return shell(adm_page('Produtividade e consumo', 'Produtividade e consumo', 'Só no Painel Admin: quem fez o quê e quanto o sistema está usando dos serviços.', corpo), 'Painel Admin')


def webhooks():
    evs = [('NFD lançada', 1), ('E-mail de NFD enviado', 0), ('NFD arquivada / localizada no CD', 0), ('Transferência criada', 1), ('Transferência reagendada / cancelada', 1), ('Conferência concluída', 0),
           ('Entrega registrada', 1), ('Venda registrada', 1), ('Nota reaberta', 0), ('Fornecedor criado', 0)]
    ev = ''.join(f'<label><input type="checkbox"{" checked" if c else ""}>{n}</label>' for n, c in evs)
    hist = [('10/10 09:05', 'entrega.registrada', '200', 'ok', '1ª'), ('10/10 08:41', 'entrega.registrada', '200', 'ok', '1ª'), ('09/10 18:30', 'venda.registrada', '503', 'err', '3ª · de novo 09:30'),
            ('09/10 16:58', 'transferencia.reagendada', '200', 'ok', '1ª'), ('09/10 14:20', 'nfd.lancada', '200', 'ok', '2ª')]
    reenviar = f'<button class="icon-btn" aria-label="Reenviar" title="Reenviar" style="width:30px;height:30px">{icon("rotate-ccw", 15)}</button>'
    ht = ''.join(f'<tr><td class="n" style="white-space:nowrap">{d}</td><td><code style="font-size:.78rem">{e}</code></td><td><span class="tag {"ok" if s == "ok" else "warn"}">{c}</span></td><td class="lbl2" style="white-space:nowrap">{t}</td>'
                 f'<td style="width:36px">{reenviar if s == "err" else ""}</td></tr>' for d, e, c, s, t in hist)
    js = ('{\n  <span class="k">"versao"</span>: <span class="n">1</span>,\n  <span class="k">"evento"</span>: <span class="s">"entrega.registrada"</span>,\n'
          '  <span class="k">"id"</span>: <span class="s">"evt_01J9ZQ…"</span>,\n  <span class="k">"quando"</span>: <span class="s">"2026-10-10T09:05:12-03:00"</span>,\n'
          '  <span class="k">"por"</span>: <span class="s">"Ana Souza"</span>,\n  <span class="k">"dados"</span>: {\n    <span class="k">"transferencia"</span>: <span class="s">"TR-000124"</span>,\n'
          '    <span class="k">"fornecedor"</span>: <span class="s">"44.555.666/0001-81"</span>,\n    <span class="k">"nfds"</span>: [<span class="s">"3191402"</span>, <span class="s">"3202880"</span>],\n'
          '    <span class="k">"valor"</span>: <span class="n">24636.30</span>\n  }\n}')
    corpo = f'''<div class="wh"><div class="stack" style="gap:12px">
<div class="sec stack" style="gap:12px"><div class="ph-row"><div class="row" style="gap:10px"><h3 class="t-h3" style="margin:0">n8n · financeiro</h3><span class="tag ok">Ligado</span></div><div class="row" style="gap:6px"><button class="btn btn-secondary btn-sm">{icon("send", 14)}Enviar teste</button></div></div>
<div class="f2"><div class="field"><label>Endereço</label><div class="input"><input value="https://n8n.transben.com.br/webhook/rms"></div></div><div class="field"><label>Chave secreta</label><div class="input"><span class="mask" style="flex:1;white-space:nowrap">•••••• 9c1e</span><button class="btn btn-ghost btn-sm">Trocar</button></div></div></div>
<div class="field"><label>Eventos enviados a este endereço</label><div class="evs">{ev}</div></div></div>
<div class="sec" style="padding:14px 16px"><div class="ph-row" style="margin-bottom:6px"><h3 class="t-h3" style="margin:0">Histórico de entregas</h3></div>
<table class="rank"><tbody>{ht}</tbody></table><span class="lbl2" style="display:block;margin-top:6px">Sem resposta, tenta de novo em 1 min, 10 min, 1 h e 6 h.</span></div></div>
<div class="stack" style="gap:12px"><div class="sec" style="padding:12px"><div class="t-label" style="margin-bottom:8px">Outros endereços</div><div class="litem"><span style="flex:1"><b>ERP · débitos</b><div class="t-caption">2 eventos · desligado</div></span><span class="switch"><span class="track"></span></span></div>
<div class="litem"><span style="flex:1"><b>Painel BI</b><div class="t-caption">10 eventos · ligado</div></span><span class="switch on"><span class="track"></span></span></div><button class="btn btn-ghost btn-sm" style="margin-top:6px">{icon("plus", 14)}Novo webhook</button></div>
<div class="sec" style="padding:12px"><div class="t-label" style="margin-bottom:8px">Exemplo da mensagem</div><div class="code">{js}</div>
<span class="t-caption" style="display:block;margin-top:8px">Sem anexos e só os dados necessários (LGPD). Assinada com a chave secreta no cabeçalho.</span></div></div></div>'''
    return shell(adm_page('Webhooks', 'Webhooks', 'Avisos para outras ferramentas (n8n, ERP, BI) quando algo acontece no sistema.', corpo), 'Painel Admin')


def pagina_tv():
    h = board('Modo TV',
              'Rodada 5 · Fase 3. Painéis para a TV do depósito: tela escura, letras grandes, relógio, aviso geral e “saídas de hoje”; alterna sozinho. Acesso por link exclusivo que o Admin gera e revoga.',
              [('1 · Situação agora', 'painel 1 de 4', tv_situacao()), ('2 · Mês atual', 'painel 2 de 4', tv_ranking()), ('3 · Link revogado', 'o que a TV mostra quando o Admin revoga o link', tv_off()),
               ('4 · Modo TV no Painel Admin', 'link, painéis, intervalos e opções', adm_tv())], CSS)
    return h.replace('<title>Rodada 3a ·', '<title>Rodada 5 ·')


def pagina_admin():
    h = board('Painel Admin · gestão',
              'Rodada 5 · Fase 3. Metas e conquistas, produtividade por usuário com consumo dos serviços, e webhooks de saída.',
              [('1 · Metas e conquistas', 'metas com operador e valor; conquistas ligáveis', metas()), ('2 · Produtividade e consumo', 'por usuário; Meu DANFE em R$, e-mails do dia, armazenamento e PDFs', produtividade()),
               ('3 · Webhooks', 'eventos por endereço, chave secreta, teste, histórico com reenvio e exemplo da mensagem', webhooks())], CSS)
    return h.replace('<title>Rodada 3a ·', '<title>Rodada 5 ·')


if __name__ == '__main__':
    import os
    os.makedirs(OUT, exist_ok=True)
    open(f'{OUT}/3-modo-tv.html', 'w', encoding='utf-8').write(pagina_tv())
    open(f'{OUT}/4-admin-metas-consumo-e-webhooks.html', 'w', encoding='utf-8').write(pagina_admin())
    print('ok')
