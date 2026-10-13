"""Rodada 5 (Fase 3) · Dashboard (situação agora, análise do período, editar painel) e ficha do fornecedor."""
import sys

import rodada2 as r2
from rodada2 import icon, brl, num
from rodada3a import shell, board
from rodada3b import CSS as CSS3B

OUT = sys.argv[3]

CSS = CSS3B + '''
.dh{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:12px}
.dh h1{margin:0;color:var(--title)}
.dgrid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:12px}
.blk{background:var(--surface);border:var(--border_w) solid var(--line);border-radius:var(--r-l);padding:14px 16px;display:flex;flex-direction:column;gap:10px;min-width:0}
.blk-h{display:flex;align-items:center;justify-content:space-between;gap:8px}
.blk-h h3{margin:0;font-family:var(--display);font-weight:600;font-size:.95rem;letter-spacing:.06em;text-transform:uppercase;color:var(--ink2)}
.blk-h .more{font-size:.78rem;color:var(--info);font-weight:600;text-decoration:none}
.c3{grid-column:span 3}.c4{grid-column:span 4}.c5{grid-column:span 5}.c6{grid-column:span 6}.c7{grid-column:span 7}.c8{grid-column:span 8}.c12{grid-column:span 12}
.big{font-family:var(--display);font-weight:700;font-size:2.5rem;line-height:1;color:var(--title);font-variant-numeric:tabular-nums;text-decoration:none}
.big:hover{text-decoration:underline;text-decoration-thickness:2px}
.big.err{color:var(--err)}
.big small{font-size:1rem;color:var(--ink3);font-weight:600;margin-left:4px}
.kline{display:flex;gap:16px;flex-wrap:wrap;font-size:.84rem;color:var(--ink2);font-variant-numeric:tabular-nums}
.kline b{color:var(--ink);font-weight:600}
.task{display:grid;grid-template-columns:30px minmax(0,1fr) auto;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line2);font-size:.84rem}
.task:last-child{border-bottom:0}
.task .ti{width:30px;height:30px;border-radius:8px;display:grid;place-items:center}
.task .ti.warn{background:var(--warn-bg);color:var(--warn)}.task .ti.err{background:var(--err-bg);color:var(--err)}.task .ti.info{background:var(--info-bg);color:var(--info)}
.task b{font-variant-numeric:tabular-nums}
.task .go{font-size:.78rem;font-weight:600;color:var(--info);white-space:nowrap}
.hb{display:grid;grid-template-columns:86px minmax(0,1fr) 64px;gap:10px;align-items:center;font-size:.8rem;color:var(--ink2);font-variant-numeric:tabular-nums}
.hb .tr{height:12px;border-radius:4px;background:var(--line2);overflow:hidden}
.hb .tr span{display:block;height:100%;border-radius:4px}
.hb b{color:var(--ink);text-align:right}
.ag{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center;font-size:.72rem;color:var(--ink3)}
.ag div{display:flex;flex-direction:column;gap:3px;align-items:center}
.ag i{display:block;width:100%;border-radius:4px;background:var(--transf);font-style:normal}
.ag .hoje{color:var(--ink);font-weight:700}
.cmp{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
.cmp .blk{gap:4px;padding:12px 16px}
.var{display:inline-flex;align-items:center;gap:3px;font-size:.8rem;font-weight:700;padding:2px 7px;border-radius:6px;font-variant-numeric:tabular-nums}
.var.neu{background:var(--surface2);color:var(--ink2)}
.var.up{background:var(--ok-bg);color:var(--ok)}.var.down{background:var(--err-bg);color:var(--err)}
.lbl2{font-size:.78rem;color:var(--ink3)}
.legend{display:flex;gap:14px;font-size:.78rem;color:var(--ink2)}
.legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px;vertical-align:-1px}
.goal{display:flex;flex-direction:column;gap:5px;font-size:.84rem}
.goal .l1{display:flex;justify-content:space-between;gap:8px}
.goal .l1 b{font-variant-numeric:tabular-nums}
.goal .bar{height:8px;border-radius:999px;background:var(--line2);overflow:hidden}
.goal .bar span{display:block;height:100%}
.goal.ok .bar span{background:var(--ok)}.goal.bad .bar span{background:var(--err)}
.goal.ok .st{color:var(--ok)}.goal.bad .st{color:var(--err)}
.rank{width:100%;border-collapse:collapse;font-size:.84rem}
.rank td{padding:7px 4px;border-bottom:1px solid var(--line2);font-variant-numeric:tabular-nums}
.rank th{font-family:var(--display);font-weight:600;font-size:.72rem;letter-spacing:.1em;text-transform:uppercase;color:var(--ink3);text-align:left;padding:4px;border-bottom:var(--border_w) solid var(--line)}
.rank .n{text-align:right}
.rank tr:last-child td{border-bottom:0}
.badges{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.bdg{display:flex;flex-direction:column;align-items:center;text-align:center;gap:3px;padding:7px 4px;border-radius:12px;background:var(--surface2);border:1px solid var(--line2);font-size:.75rem;color:var(--ink2);line-height:1.3}
.bdg .bi{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:var(--navy);color:#FFD27A}
.bdg.off{opacity:.45}
[data-tema="alto-contraste"] .bdg.off{opacity:1;border:2px dashed var(--ink)}.bdg.off .bi{background:var(--line);color:var(--ink3)}
.bdg b{color:var(--ink);font-size:.8rem}
.edit{position:absolute;top:0;right:0;bottom:0;width:440px;z-index:10;display:flex;flex-direction:column}
.edit-b{flex:1;overflow:hidden;padding:16px 22px;display:flex;flex-direction:column;gap:10px}
.bl-item{display:flex;align-items:center;gap:10px;padding:8px 10px;border:var(--border_w) solid var(--line);border-radius:var(--r-m);font-size:.875rem;background:var(--surface)}
.bl-item .grip{color:var(--ink3)}
.bl-item small{margin-left:auto;color:var(--ink3);font-size:.75rem}
.bl-item.off{color:var(--ink3);background:var(--surface2)}
.fic{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:12px}
.unit2{display:flex;justify-content:space-between;font-size:.84rem;padding:7px 0;border-bottom:1px solid var(--line2)}
.unit2:last-child{border-bottom:0}
.stk{display:flex;height:14px;border-radius:5px;overflow:hidden}
.stk span{display:block;height:100%}
svg text{font-family:var(--font)}
'''


def line_chart(series, labels, w=740, h=190, cores=('var(--primary)', 'var(--red)')):
    mx = max(max(s) for s in series) * 1.15
    pl, pb, pt = 34, 22, 8
    iw, ih = w - pl - 6, h - pb - pt
    n = len(labels)
    xs = [pl + iw * i / (n - 1) for i in range(n)]
    g = ''
    for k in range(5):
        y = pt + ih * k / 4
        g += f'<line x1="{pl}" x2="{w - 6}" y1="{y:.1f}" y2="{y:.1f}" style="stroke:var(--line2)"/><text x="{pl - 6}" y="{y + 4:.1f}" text-anchor="end" font-size="10" style="fill:var(--ink3)">{round(mx * (4 - k) / 4)}</text>'
    for i, l in enumerate(labels):
        g += f'<text x="{xs[i]:.1f}" y="{h - 5}" text-anchor="middle" font-size="10" style="fill:var(--ink3)">{l}</text>'
    for s, c in zip(series, cores):
        pts = ' '.join(f'{xs[i]:.1f},{pt + ih * (1 - v / mx):.1f}' for i, v in enumerate(s))
        g += f'<polyline points="{pts}" fill="none" style="stroke:{c}" stroke-width="2.5" stroke-linejoin="round"/>'
        g += ''.join(f'<circle cx="{xs[i]:.1f}" cy="{pt + ih * (1 - v / mx):.1f}" r="3" style="fill:{c}"/>' for i, v in enumerate(s))
    return f'<svg width="100%" viewBox="0 0 {w} {h}" role="img" aria-label="Gráfico de linhas">{g}</svg>'


def bars_h(itens, cor='var(--primary)', fmt=str):
    mx = max(v for _, v in itens)
    return ''.join(f'<div class="hb"><span>{n}</span><span class="tr"><span style="width:{v / mx * 100:.0f}%;background:{cor}"></span></span><b>{fmt(v)}</b></div>' for n, v in itens)


def cab(titulo, meta, extra=''):
    return f'''<div class="dh"><div><h1 class="t-display">{titulo}</h1><div class="meta" style="margin-top:6px;font-size:.9rem;color:var(--ink2)">{meta}</div></div>
<div class="row">{extra}</div></div>'''


def filtros(per='Hoje'):
    return f'''<div class="tbar" style="margin:0 0 12px"><button class="chip on">Período: {per} {icon("chevron-down", 14)}</button><button class="chip">Fornecedor ou empresa {icon("chevron-down", 14)}</button><button class="chip">Filial {icon("chevron-down", 14)}</button><button class="chip">Tipo {icon("chevron-down", 14)}</button>
<div class="r"><div class="seg"><button class="{"on" if per == "Hoje" else ""}">Situação agora</button><button class="{"" if per == "Hoje" else "on"}">Análise do período</button></div></div></div>'''


ACOES = f'<button class="btn btn-secondary">{icon("tv", 16)}Modo TV</button><button class="btn btn-secondary">{icon("layout-grid", 16)}Editar painel</button>'


def situacao():
    tasks = [('warn', 'image-off', '<b>6 notas</b> sem fotos', 'Adicionar'), ('warn', 'file-x', '<b>3 transferências</b> entregues sem comprovante', 'Ver'),
             ('info', 'building-2', '<b>2 fornecedores</b> com cadastro incompleto', 'Completar'), ('err', 'mail-x', '<b>1 e-mail</b> não saiu', 'Reenviar'),
             ('info', 'link', '<b>1 entrega</b> confirmada pela filial aguardando validação', 'Validar')]
    tk = ''.join(f'<div class="task"><span class="ti {c}">{icon(i, 16)}</span><span>{t}</span><a class="go" href="#">{g}</a></div>' for c, i, t, g in tasks)
    tipos = bars_h([('Avaria', 96), ('Rejeição', 21), ('Falta', 11)], 'var(--avaria)')
    arm = bars_h([('0–7 dias', 38), ('8–15 dias', 31), ('16–30 dias', 42), ('> 30 dias', 17)], 'var(--primary)')
    ag = ''.join(f'<div class="{"hoje" if d == "Qui" else ""}"><i style="height:{max(q, .2) * 16}px;{"opacity:.25" if q == 0 else ""}"></i>{d}<b>{q}</b></div>' for d, q in [('Qui', 2), ('Sex', 1), ('Sáb', 0), ('Dom', 0), ('Seg', 2), ('Ter', 3), ('Qua', 1)])
    conteudo = f'''{cab("Dashboard", "Quinta, 10/10/2026 · atualizado às 09:40", ACOES)}{filtros()}
<div class="dgrid">
<div class="blk c4"><div class="blk-h"><h3>Precisa de atenção hoje</h3><span class="tag warn">13</span></div>{tk}</div>
<div class="blk c5"><div class="blk-h"><h3>Pendentes</h3><a class="more" href="#">Ver notas</a></div><a class="big" href="#">128<small>notas</small></a>
<div class="kline"><span><b>{brl(486312.40)}</b></span><span><b>3.912</b> peças</span><span><b>1.204</b> caixas</span><span><b>214</b> pallets</span></div>{tipos}</div>
<div class="blk c3"><div class="blk-h"><h3>Em transferência</h3><a class="more" href="#">Ver</a></div><a class="big" href="#">24</a><div class="kline"><span><b>{brl(182406.10)}</b></span></div>
<div class="alert err" style="padding:8px 10px;font-size:.8rem">{icon("clock-alert", 15)}<span><b>1 vencida</b> desde 08/10 · TR-000126</span></div></div>
<div class="blk c3"><div class="blk-h"><h3>Notas paradas</h3></div><a class="big err" href="#">17</a><div class="kline"><span><b>{brl(214380.20)}</b> parados</span></div><span class="lbl2">Pela regra de cada fornecedor (padrão 30 dias)</span></div>
<div class="blk c3"><div class="blk-h"><h3>Prazo vencendo</h3></div><a class="big" href="#">9</a><div class="kline"><span>nos próximos <b>3 dias</b></span></div><span class="lbl2">4 da Metalúrgica Serra Leste · 3 da Têxtil Vale Azul · 2 outras</span></div>
<div class="blk c3"><div class="blk-h"><h3>Tempo em armazenagem</h3></div>{arm}</div>
<div class="blk c3"><div class="blk-h"><h3>Agenda de saídas</h3><a class="more" href="#">Transferências</a></div><div class="ag" style="align-items:end;height:84px">{ag}</div><span class="lbl2">Hoje: F1 Joinville e F2 Itajaí · frota 2856/1365</span></div>
</div>'''
    return shell(conteudo, 'Dashboard')


MESES = ['nov', 'dez', 'jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out']
ENT = [262, 241, 298, 276, 318, 305, 344, 331, 352, 368, 341, 312]
SAI = [248, 255, 270, 281, 296, 312, 320, 338, 340, 351, 356, 329]


def analise(sobre=''):
    cmp = [('Lançadas', '312', '+8,3%', 'neu', 'vs. 288 em setembro'), ('Devolvidas', '329', '+12,4%', 'up', 'vs. 293'), ('Tempo médio até a devolução', '18,4 d', '−2,1 d', 'up', 'vs. 20,5 dias'), ('Valor devolvido', 'R$ 1,18 mi', '+6,0%', 'up', 'vs. R$ 1,12 mi')]
    cm = ''.join(f'<div class="blk"><span class="lbl2">{n}</span><div class="row" style="gap:10px;align-items:baseline"><a class="big" style="font-size:2rem" href="#">{v}</a><span class="var {c}">{p}</span></div><span class="lbl2">{s}</span></div>' for n, v, p, c, s in cmp)
    metas = [('ok', 'Tempo médio até a devolução', '18,4 de ≤ 20 dias', 92), ('bad', 'Notas pendentes', '128 de ≤ 100', 100), ('ok', 'Transferências conferidas', '86% de ≥ 80%', 100), ('bad', 'Notas paradas', '17 de ≤ 10', 100)]
    mt = ''.join(f'<div class="goal {c}"><div class="l1"><span>{n}</span><b class="st">{v}</b></div><div class="bar"><span style="width:{p}%"></span></div></div>' for c, n, v, p in metas)
    rk = [('Metalúrgica Serra Leste', 41, brl(186200), '24 d', '62%'), ('Têxtil Vale Azul Ltda', 38, brl(214380), '19 d', '81%'), ('Fiação Itajaí S.A.', 29, brl(98120), '15 d', '93%'), ('Casa & Mesa Utilidades', 22, brl(41870), '17 d', '88%'), ('Cerâmica Alto Vale', 18, brl(52300), '21 d', '72%')]
    rt = ''.join(f'<tr><td><a href="#" style="color:var(--ink);font-weight:600;text-decoration:none">{f}</a></td><td class="n">{q}</td><td class="n">{v}</td><td class="n">{t}</td><td class="n">{p}</td></tr>' for f, q, v, t, p in rk)
    mot = bars_h([('Trocado', 88), ('Embalagem', 61), ('Quebrado', 47), ('Medida', 22)], 'var(--avaria)')
    bd = [('trophy', 'Recorde de devoluções', '329 no mês', ''), ('shield-check', '100% conferidas', '3 semanas seguidas', ''), ('zap', 'Lançamento no mesmo dia', '97% das NFDs', ''),
          ('timer', 'Tempo médio < 15 d', 'faltam 3,4 dias', 'off'), ('inbox', 'Zero notas paradas', 'faltam 17', 'off'), ('star', 'Sem reabertura', 'no mês', '')]
    bg = ''.join(f'<div class="bdg {o}"><span class="bi">{icon(i, 16)}</span><b>{n}</b>{s}</div>' for i, n, s, o in bd)
    conteudo = f'''{cab("Dashboard", "Outubro de 2026 comparado a setembro", ACOES)}{filtros("Outubro/2026")}
<div class="cmp" style="margin-bottom:12px">{cm}</div>
<div class="dgrid">
<div class="blk c8"><div class="blk-h"><h3>Tendência · entradas × saídas</h3><div class="legend"><span><i style="background:var(--primary)"></i>Entradas</span><span><i style="background:var(--red)"></i>Saídas</span></div></div>{line_chart([ENT, SAI], MESES, 760, 150)}</div>
<div class="blk c4"><div class="blk-h"><h3>Metas</h3><a class="more" href="#">Configurar</a></div>{mt}</div>
<div class="blk c5"><div class="blk-h"><h3>Por fornecedor</h3><a class="more" href="#">Ranking completo</a></div><table class="rank"><thead><tr><th>Fornecedor</th><th class="n">Notas</th><th class="n">Valor</th><th class="n">Tempo</th><th class="n">No prazo</th></tr></thead><tbody>{rt}</tbody></table></div>
<div class="blk c3"><div class="blk-h"><h3>Motivos de avaria</h3></div>{mot}</div>
<div class="blk c4"><div class="blk-h"><h3>Conquistas do mês</h3><span class="lbl2">4 de 6</span></div><div class="badges">{bg}</div></div>
</div>'''
    return shell(conteudo, 'Dashboard', sobre)


def editar():
    blocos = [('Precisa de atenção hoje', 'Situação', 1), ('Pendentes', 'Situação', 1), ('Em transferência', 'Situação', 1), ('Notas paradas', 'Situação', 1), ('Prazo vencendo', 'Situação', 1),
              ('Tempo em armazenagem', 'Situação', 1), ('Agenda de saídas', 'Situação', 1), ('Falhas', 'Situação', 0), ('Comparativo com o mês anterior', 'Análise', 1), ('Tendência', 'Análise', 1),
              ('Metas', 'Análise', 1), ('Por fornecedor', 'Análise', 1), ('Motivos', 'Análise', 1), ('Conquistas do mês', 'Análise', 1), ('Produtos que mais voltam', 'Análise', 0),
              ('Entradas por dia da semana', 'Análise', 0), ('Fretes', 'Análise', 0), ('Conferência', 'Análise', 0)]
    li = ''.join(f'<div class="bl-item{"" if on else " off"}"><span class="grip">{icon("grip-vertical", 16)}</span><input type="checkbox"{" checked" if on else ""} aria-label="Mostrar">{n}<small>{g}</small></div>' for n, g, on in blocos[:13])
    sobre = f'''<div class="scrim2"></div><aside class="panel edit" aria-label="Editar painel"><div class="det-h"><div class="ph-row"><h2 class="t-h2" style="margin:0;color:var(--title)">Editar painel</h2><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div>
<div class="t-caption" style="margin-top:4px">Só para você. Arraste para mudar a ordem.</div></div>
<div class="edit-b"><div class="f2"><div class="field"><label>Abrir em</label><div class="input"><select><option>Situação agora</option></select></div></div><div class="field"><label>Período padrão</label><div class="input"><select><option>Mês atual</option></select></div></div></div>
<div class="t-label" style="margin-top:4px">Blocos · 18 disponíveis</div>{li}<span class="t-caption">+ 5 blocos desligados abaixo</span></div>
<div class="det-f"><button class="btn btn-primary">Salvar</button><button class="btn btn-ghost">Restaurar padrão</button></div></aside>'''
    return analise(sobre)


def ficha():
    mes = [12, 9, 14, 11, 16, 13, 18, 15, 17, 21, 16, 14]
    trs = [('TR-000125', '10/10', 'F1 · Joinville', '3 NFDs', 'transf', 'Em Transferência'), ('TR-000119', '01/10', 'F1 · Joinville', '2 NFDs', 'devolvido', 'Concluída'), ('TR-000114', '24/09', 'F1 · Joinville', '4 NFDs', 'devolvido', 'Concluída')]
    tt = ''.join(f'<tr><td><b class="tr-id" style="font-family:var(--display);color:var(--title)">{i}</b></td><td>{d}</td><td>{f}</td><td>{n}</td><td><span class="status st-{c}">{s}</span></td></tr>' for i, d, f, n, c, s in trs)
    prods = bars_h([('445612-1', 14), ('445614-1', 6), ('445702-2', 4), ('445620-3', 3)], 'var(--primary)')
    mot = bars_h([('Trocado', 19), ('Embalagem', 11), ('Quebrado', 7)], 'var(--avaria)')
    conteudo = f'''<div class="crumb"><a href="#">Dashboard</a>{icon("chevron-right", 14)}<a href="#">Por fornecedor</a>{icon("chevron-right", 14)}<span>Metalúrgica Serra Leste</span></div>
{cab("Metalúrgica Serra Leste", "22.333.444/0001-81 · Filial 1 – Joinville · Comercial: Marina Costa · prazo próprio de 20 dias", f'<button class="btn btn-secondary">{icon("pencil", 16)}Cadastro</button><button class="btn btn-secondary">{icon("file-text", 16)}Relatório do fornecedor</button>')}
<div class="fic">
<div class="blk c3"><span class="lbl2">Em aberto</span><a class="big" href="#">18</a><div class="stk"><span style="width:72%;background:var(--pend)"></span><span style="width:17%;background:var(--transf)"></span><span style="width:11%;background:var(--arq)"></span></div><span class="lbl2">13 pendentes · 3 em transferência · 2 arquivadas</span></div>
<div class="blk c3"><span class="lbl2">Valor em aberto</span><span class="big" style="font-size:2rem">{brl(186200)}</span><span class="lbl2">5 notas além do prazo</span></div>
<div class="blk c3"><span class="lbl2">Tempo médio até a devolução</span><span class="big">24<small>dias</small></span><span class="var down" style="align-self:flex-start">+4 d vs. média geral</span></div>
<div class="blk c3"><span class="lbl2">Prazo cumprido</span><span class="big">62<small>%</small></span><div class="goal bad"><div class="bar"><span style="width:62%"></span></div></div></div>
<div class="blk c6"><div class="blk-h"><h3>Devoluções por mês</h3><span class="lbl2">12 meses · 186 notas</span></div>{line_chart([mes], MESES, 560, 150)}</div>
<div class="blk c3"><div class="blk-h"><h3>Motivos</h3></div>{mot}</div>
<div class="blk c3"><div class="blk-h"><h3>Produtos que mais voltam</h3></div>{prods}</div>
<div class="blk c7"><div class="blk-h"><h3>Transferências</h3><a class="more" href="#">Todas</a></div><table class="rank"><tbody>{tt}</tbody></table></div>
<div class="blk c5"><div class="blk-h"><h3>Outras unidades da empresa</h3><span class="lbl2">raiz 22.333.444</span></div><div class="unit2"><span><b>Unidade Blumenau</b> · 0002-62</span><span>4 em aberto</span></div><div class="unit2"><span><b>Unidade Lages</b> · 0003-43</span><span>0 em aberto</span></div></div>
</div>'''
    return shell(conteudo, 'Dashboard')


def pagina():
    h = board('Dashboard e ficha do fornecedor',
              'Rodada 5 · Fase 3. Dashboard com “situação agora” e “análise do período” (todos os números abrem a lista filtrada), edição do painel por usuário e a ficha de um fornecedor.',
              [('1 · Situação agora', 'tarefas do dia com atalho, pendentes, transferências, paradas, prazo vencendo, armazenagem e agenda', situacao()),
               ('2 · Análise do período', 'comparativo com o mês anterior, tendência, metas, ranking, motivos e conquistas', analise()),
               ('3 · Editar painel', 'cada usuário escolhe blocos, ordem e período padrão', editar()),
               ('4 · Ficha do fornecedor', 'aberta pelo cadastro, pelo ranking ou por qualquer lista', ficha())], CSS)
    return h.replace('<title>Rodada 3a ·', '<title>Rodada 5 ·')


if __name__ == '__main__':
    import os
    os.makedirs(OUT, exist_ok=True)
    open(f'{OUT}/1-dashboard-e-ficha.html', 'w', encoding='utf-8').write(pagina())
    print('ok')
