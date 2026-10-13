"""Rodada 8: telas vazias e carregando, salvar visão, ambiente de testes, lançamento no tablet e no coletor."""
import os
import re
import sys

import rodada2 as r2
from rodada2 import icon, brl, num, LOGO_SRC, TB_SRC
from rodada3a import shell, board, cabecalho_notas, tabela, note_row, nav_html
from rodada3b import CSS as CSS3B
import rodada4a as r4a
import rodada4b as r4b
import rodada5a as r5a
from rodada4b import phone, phones, app_bar, SB_D

OUT = sys.argv[3]

CSS = r4a.CSS + r5a.CSS[len(CSS3B):] + r4b.CSS[len(CSS3B):] + '''
.est{flex:1;min-height:0;display:grid;place-items:center;background:var(--surface);border:var(--border_w) solid var(--line);border-radius:var(--r-l)}
.est .empty{max-width:520px}
.est .empty .ei{width:64px;height:64px;border-radius:16px}
.est .empty .ei.ok{background:var(--ok-bg);color:var(--ok)}
.est .empty strong{font-size:1.4rem;color:var(--title)}
.est .empty p{font-size:.95rem;max-width:46ch}
.mini-list{width:100%;margin-top:10px;border-top:1px solid var(--line2);text-align:left}
.mini-list div{display:flex;align-items:center;gap:10px;padding:9px 4px;border-bottom:1px solid var(--line2);font-size:.875rem}
.mini-list div span:last-child{margin-left:auto;color:var(--ink3);font-size:.8rem}
.skel-row{display:grid;grid-template-columns:40px 110px 80px minmax(0,1.6fr) 90px 80px 70px 60px 50px 110px 110px;gap:14px;align-items:center;padding:16px 14px;border-bottom:1px solid var(--line2)}
.skel.t{height:22px;border-radius:5px}
.slow{display:flex;align-items:center;gap:10px;font-size:.84rem;color:var(--ink2);margin-top:10px}
.setup{display:flex;flex-direction:column;gap:2px}
.setup .st2{display:flex;align-items:center;gap:12px;padding:10px 4px;border-bottom:1px solid var(--line2);font-size:.9rem}
.setup .st2:last-child{border-bottom:0}
.setup .ck{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;flex:none;border:2px solid var(--line)}
.setup .ck.ok{background:var(--ok);border-color:var(--ok);color:#fff}
.setup .st2.ok span.t{color:var(--ink3);text-decoration:line-through}
.setup .st2 a{margin-left:auto;color:var(--info);font-weight:600;font-size:.84rem;text-decoration:none}
.prog{height:8px;border-radius:999px;background:var(--line2);overflow:hidden}.prog span{display:block;height:100%;background:var(--ok)}
.zero{font-family:var(--display);font-weight:700;font-size:2.6rem;color:var(--ink3);line-height:1}
/* salvar visão */
.ov2{position:absolute;inset:0;background:rgba(10,14,38,.5);z-index:10;display:grid;place-items:center}
.vmd{width:620px;padding:24px;display:flex;flex-direction:column;gap:14px}
.saves{display:flex;flex-wrap:wrap;gap:6px}
.saves span{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border-radius:8px;background:var(--surface2);border:var(--border_w) solid var(--line);font-size:.8rem}
.whov{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.whov label{display:flex;gap:8px;align-items:flex-start;padding:10px 12px;border:var(--border_w) solid var(--line);border-radius:var(--r-m);font-size:.84rem}
.whov label.on{border-color:var(--primary);box-shadow:inset 0 0 0 1px var(--primary)}
.whov small{display:block;color:var(--ink3);font-size:.75rem;margin-top:2px}
.vpop{position:absolute;z-index:11;width:430px;padding:10px}
.vrow{display:flex;align-items:center;gap:10px;padding:8px 6px;border-bottom:1px solid var(--line2);font-size:.875rem}
.vrow:last-child{border-bottom:0}
.vrow .grip{color:var(--ink3)}
.vrow .nm{flex:1}
.vrow small{color:var(--ink3);font-size:.75rem}
/* ambiente de testes */
.app.tst{grid-template-rows:4px auto 1fr}
.app.tst>.testenv{grid-column:1/-1;height:30px}
/* tablet */
.tbl-wrap{height:100%;display:flex;align-items:center;justify-content:center;background:var(--bg);flex-direction:column;gap:12px}
.tbl-wrap>.band{position:absolute;left:0;right:0;top:0;height:4px;background:var(--red)}
.tablet{width:1220px;height:820px;border-radius:40px;background:#0B0F24;padding:16px;box-shadow:0 30px 60px -24px rgba(var(--shadow),.55)}
.tablet .ts{height:100%;border-radius:26px;overflow:hidden;background:var(--bg);display:grid;grid-template-columns:76px minmax(0,1fr);grid-template-rows:3px 56px 1fr}
.tablet .ts>.b{grid-column:1/-1;background:var(--red)}
.rail{grid-row:2/4;background:var(--side);display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 0}
.rail img{width:44px;background:#fff;border-radius:8px;padding:4px;margin-bottom:8px}
.rail a{width:56px;height:52px;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;color:var(--sideink);font-size:.6rem;text-decoration:none}
.rail a.on{background:var(--sideact);color:var(--sideactink)}
.rail a.on .i{color:var(--red)}
.ttop{display:flex;align-items:center;gap:12px;padding:0 18px;background:var(--surface);border-bottom:var(--border_w) solid var(--line)}
.ttop .t{font-family:var(--display);font-weight:700;font-size:1.3rem;text-transform:uppercase;color:var(--title);flex:1}
.tmain{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:14px;padding:14px;min-height:0;overflow:hidden}
.tmain .lanc-main{gap:12px}
.tmain .scan{height:64px}
.tmain .nrow{min-height:58px}
.tmain .btn{min-height:44px}
.tside{background:var(--surface);border:var(--border_w) solid var(--line);border-radius:var(--r-l);padding:16px;display:flex;flex-direction:column;gap:12px}
.bigph{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.bigph .ph-t{width:auto;height:96px}
.bigph .ph-add{height:96px;width:auto}
.hwkey{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:var(--warn-bg);color:var(--warn);font-size:.75rem;font-weight:700}
'''


# ═════════════════════════════ TELAS VAZIAS E CARREGANDO ═════════════════════════════
def notas_vazia():
    cab = cabecalho_notas().replace('<b>128 pendentes</b> · 17 paradas há mais de 30 dias · <b>214 pallets</b> no depósito · <b>R$ 486.312,40</b> aguardando devolução', '<b>Nenhuma nota pendente</b> · depósito sem NFDs aguardando devolução')
    for a, b in [('Pendentes<span class="cnt">128</span>', 'Pendentes<span class="cnt">0</span>'), ('Paradas<span class="cnt">17</span>', 'Paradas<span class="cnt">0</span>'), ('Em transferência<span class="cnt">24</span>', 'Em transferência<span class="cnt">3</span>')]:
        cab = cab.replace(a, b)
    ult = ''.join(f'<div><span class="plate">{n}</span><span class="forn">{f}</span><span>{s}</span></div>' for n, f, s in
                  [('3.205.391', 'Cerâmica Alto Vale', 'devolvida ontem'), ('3.191.402', 'Fiação Itajaí S.A.', 'devolvida em 09/10'), ('3.204.126', 'Metalúrgica Serra Leste', 'em transferência')])
    c = f'''<div class="lt">{cab}<div class="est"><div class="empty"><span class="ei ok">{icon("circle-check", 30)}</span><strong>Nenhuma nota pendente</strong>
<p>Todas as NFDs já foram transferidas ou devolvidas. Quando chegar nota nova, ela aparece aqui assim que for lançada.</p>
<div class="row" style="justify-content:center;margin-top:6px"><button class="btn btn-primary">{icon("scan-barcode", 16)}Novo lançamento</button><button class="btn btn-secondary">Ver todas as notas</button></div>
<div class="mini-list"><div class="t-label" style="border:0;padding:12px 4px 4px">Últimas movimentadas</div>{ult}</div></div></div></div>'''
    return shell(c, 'Notas')


def notas_sem_resultado():
    cab = re.sub(r'<button class="chip">Tipo: todos .*?</button>', '<button class="chip on">Tipo: Rejeição ×</button>', cabecalho_notas(), count=1)
    cab = re.sub(r'<button class="chip">Fornecedor .*?</button>', '<button class="chip on">Fornecedor: Plásticos Rio Novo ×</button>', cab, count=1)
    c = f'''<div class="lt">{cab}<div class="est"><div class="empty"><span class="ei">{icon("search-x", 30)}</span><strong>Nenhuma nota com estes filtros</strong>
<p><b>Plásticos Rio Novo</b> não tem NFD de <b>rejeição pendente</b>. Há <b>2 notas de avaria</b> pendentes desse fornecedor e <b>1 rejeição já devolvida</b>.</p>
<div class="row" style="justify-content:center;margin-top:6px"><button class="btn btn-secondary">{icon("filter-x", 16)}Limpar filtros</button><button class="btn btn-secondary">Ver as 2 avarias</button><button class="btn btn-ghost">Procurar em todos os status</button></div></div></div></div>'''
    return shell(c, 'Notas')


def transf_vazia():
    cab = r4a.cab_tr().replace('<b>24 em transferência</b> · <b style="color:var(--err)">1 vencida</b> · 2 para hoje · 58 pallets na rua', '<b>Nenhuma transferência na rua</b> · 41 notas pendentes podem ser programadas')
    cab = cab.replace('Em transferência<span class="cnt">24</span>', 'Em transferência<span class="cnt">0</span>').replace('Vencidas<span class="cnt">1</span>', 'Vencidas<span class="cnt">0</span>')
    for q in ('1 transf.', '2 transf.'):
        cab = cab.replace(f'<span>{q}</span>', '<span>— transf.</span>')
    cab = cab.replace('<span>vencida</span>', '').replace('class="dia venc"', 'class="dia"')
    pr = ''.join(f'<div><span class="forn">{f}</span><span class="t-caption" style="margin-left:8px">{q}</span><span>{d}</span></div>' for f, q, d in
                 [('Têxtil Vale Azul Ltda', '6 NFDs · 9 pallets', 'mais antiga há 57 d'), ('Metalúrgica Serra Leste', '4 NFDs · 5 pallets', 'mais antiga há 48 d'), ('Casa & Mesa Utilidades', '3 NFDs · 2 pallets', 'mais antiga há 40 d')])
    c = f'''<div class="lt">{cab}<div class="est"><div class="empty"><span class="ei">{icon("truck", 30)}</span><strong>Nenhuma transferência em andamento</strong>
<p>Para programar uma saída, escolha as notas pendentes de um fornecedor. Abaixo, os que têm notas esperando há mais tempo.</p>
<div class="row" style="justify-content:center;margin-top:6px"><button class="btn btn-primary">{icon("plus", 16)}Nova transferência</button></div>
<div class="mini-list">{pr}</div></div></div></div>'''
    return shell(c, 'Transferências')


def dash_primeiro_dia():
    passos = [(1, 'Cadastrar os usuários e cargos', 'Usuários'), (1, 'Conectar a conta do Gmail de envio', 'Integrações'), (1, 'Informar a chave do Meu DANFE', 'Integrações'),
              (0, 'Cadastrar os e-mails fixos', 'E-mails fixos'), (0, 'Conferir filiais e comerciais', 'Filiais'), (0, 'Fazer o primeiro lançamento', 'Lançamento')]
    st = ''.join(f'<div class="st2{" ok" if o else ""}"><span class="ck{" ok" if o else ""}">{icon("check", 14) if o else ""}</span><span class="t">{t}</span><a href="#">{a} →</a></div>' for o, t, a in passos)
    kp = ''.join(f'<div class="blk c3"><div class="blk-h"><h3>{n}</h3></div><span class="zero">0</span><span class="t-caption">{d}</span></div>' for n, d in
                 [('Pendentes', 'nenhuma NFD lançada ainda'), ('Em transferência', 'nenhuma saída programada'), ('Notas paradas', 'prazo padrão: 30 dias'), ('Lançadas hoje', 'comece pelo lançamento')])
    c = f'''{r5a.cab("Dashboard", "Primeiro acesso · os números aparecem conforme o sistema for usado.", r5a.ACOES)}
<div class="dgrid">{kp}
<div class="blk c7"><div class="blk-h"><h3>Para começar</h3><span class="t-caption">3 de 6 prontos</span></div><div class="prog"><span style="width:50%"></span></div><div class="setup">{st}</div></div>
<div class="blk c5"><div class="blk-h"><h3>Tendência · 12 meses</h3></div><div class="empty" style="padding:28px 10px"><span class="ei">{icon("chart-line", 24)}</span><strong>Sem histórico ainda</strong><p>O gráfico começa a aparecer depois do primeiro mês de uso.</p></div></div></div>'''
    return shell(c, 'Dashboard')


def notas_carregando():
    sk = ''.join('<div class="skel-row"><div class="skel t" style="width:18px"></div><div class="skel t"></div><div class="skel t"></div><div class="stack" style="gap:6px"><div class="skel" style="width:80%"></div><div class="skel" style="width:50%;height:9px"></div></div>'
                 '<div class="skel"></div><div class="skel"></div><div class="skel"></div><div class="skel"></div><div class="skel"></div><div class="skel"></div><div class="skel t" style="border-radius:999px"></div></div>' for _ in range(9))
    cab = cabecalho_notas().replace('<b>128 pendentes</b> · 17 paradas há mais de 30 dias · <b>214 pallets</b> no depósito · <b>R$ 486.312,40</b> aguardando devolução', 'Carregando as notas…')
    c = f'''<div class="lt">{cab}<div class="tw" style="flex:1;min-height:0;overflow:hidden">{sk}</div>
<div class="slow">{icon("loader-circle", 16, "i spin")}Está demorando mais que o normal. A conexão pode estar lenta; os filtros continuam valendo.</div></div>'''
    return shell(c, 'Notas')


def dash_carregando():
    blk = lambda c, h: f'<div class="blk {c}" style="height:{h}px"><div class="skel" style="width:40%"></div><div class="skel t" style="width:30%;height:36px"></div><div class="skel" style="width:70%"></div></div>'
    c = f'''{r5a.cab("Dashboard", "Atualizando…", r5a.ACOES)}{r5a.filtros()}
<div class="dgrid">{blk("c3", 130)}{blk("c3", 130)}{blk("c3", 130)}{blk("c3", 130)}
<div class="blk c8" style="height:300px"><div class="skel" style="width:30%"></div><div class="skel" style="flex:1;height:auto;border-radius:10px"></div></div>
<div class="blk c4" style="height:300px"><div class="skel" style="width:50%"></div>{"".join('<div class="skel"></div>' for _ in range(7))}</div></div>'''
    return shell(c, 'Dashboard')


# ═════════════════════════════ SALVAR VISÃO E AMBIENTE DE TESTES ═════════════════════════════
def salvar_visao():
    ov = f'''<div class="ov2"><div class="modal vmd" role="dialog" aria-label="Salvar visão"><div class="ph-row"><h2 class="t-h2" style="margin:0;color:var(--title)">Salvar visão</h2><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div>
<div class="field"><label>Nome</label><div class="input"><input value="Avarias · Filial 3 · paradas"></div></div>
<div class="field"><label>O que fica salvo</label><div class="saves"><span>{icon("filter", 13)}Status: Pendente</span><span>{icon("filter", 13)}Tipo: Avaria</span><span>{icon("filter", 13)}Filial: F3 – Brusque</span><span>{icon("filter", 13)}Parada há &gt; 20 dias</span><span>{icon("columns-3", 13)}9 colunas</span><span>{icon("arrow-down", 13)}Mais antigas primeiro</span><span>{icon("table-2", 13)}Tabela</span></div></div>
<div class="field"><label>Quem vê</label><div class="whov"><label class="on"><input type="radio" name="w" checked><div><b>Só eu</b><small>Aba na sua lista de notas</small></div></label>
<label><input type="radio" name="w"><div><b>Um cargo</b><small>Ex.: Operação</small></div></label><label><input type="radio" name="w"><div><b>Todos</b><small>Publicada para a equipe</small></div></label></div>
<span class="hint">{icon("lock", 12)} Publicar para um cargo ou para todos depende da permissão de publicar visões (Admin).</span></div>
<div class="row" style="gap:20px"><span class="switch on"><span class="track"></span>Mostrar como aba</span><span class="switch"><span class="track"></span>Fixar no menu (favoritos)</span><span class="switch"><span class="track"></span>Abrir as Notas nesta visão</span></div>
<div class="row" style="justify-content:flex-end;gap:10px"><button class="btn btn-ghost">Cancelar</button><button class="btn btn-primary">{icon("bookmark", 16)}Salvar visão</button></div></div></div>'''
    return shell(f'<div class="lt">{cabecalho_notas()}{tabela(set())}</div>', 'Notas', ov)


def gerenciar_visoes():
    vs = [('Pendentes', 'padrão do sistema', 'lock', 1), ('Paradas', 'padrão do sistema', 'lock', 1), ('Avarias · Filial 3', 'minha', '', 1),
          ('Paradas há mais de 30 dias', 'publicada por Natã Barbosa · todos', 'pub', 1), ('Rejeições do mês', 'publicada · Gestão', 'pub', 0), ('Avarias · Filial 3 · paradas', 'minha · nova', '', 1)]
    rows = ''
    for n, d, k, vis in vs:
        acts = (f'<span class="switch{" on" if vis else ""}" title="Mostrar como aba"><span class="track"></span></span>' if k != 'lock' else f'<span class="t-caption">{icon("lock", 13)}</span>')
        ed = '' if k else f'<button class="icon-btn" aria-label="Renomear" style="width:30px;height:30px">{icon("pencil", 14)}</button><button class="icon-btn" aria-label="Excluir" style="width:30px;height:30px">{icon("trash-2", 14)}</button>'
        rows += f'<div class="vrow"><span class="grip">{icon("grip-vertical", 15)}</span><div class="nm"><b>{n}</b><br><small>{d}</small></div>{ed}{acts}</div>'
    pop = f'''<div class="pop vpop" style="left:560px;top:150px"><div class="ph-row" style="padding:4px 6px 8px"><span class="t-h3">Minhas abas</span><span class="t-caption">Arraste para ordenar</span></div>{rows}
<div class="t-caption" style="padding:8px 6px 2px">As publicadas por outras pessoas podem ser escondidas, não excluídas.</div></div>'''
    cab = cabecalho_notas().replace('Salvar visão</button>', 'Salvar visão</button><button class="view" style="background:var(--sel)">' + icon("settings-2", 14) + 'Gerenciar</button>', 1)
    return shell(f'<div class="lt">{cab}{tabela(set())}</div>', 'Notas', pop)


def ambiente_testes():
    from rodada3a import lancamento_andamento
    h = lancamento_andamento()
    h = h.replace('<div class="app"><div class="band"></div>', '<div class="app tst"><div class="band"></div><div class="testenv"><span>AMBIENTE DE TESTES</span></div>', 1)
    aviso = (f'<div class="alert warn" style="margin-bottom:12px">{icon("flask-conical", 16)}<span><b>Ambiente de testes.</b> Os e-mails vão só para <b>testes@transben.com.br</b>, '
             f'o Meu DANFE devolve notas de exemplo (sem custo) e nada aparece na produção.</span></div>')
    return h.replace('<div class="pg"><div class="pg-head">', '<div class="pg">' + aviso + '<div class="pg-head">', 1)


# ═════════════════════════════ LANÇAMENTO NO TABLET E NO COLETOR ═════════════════════════════
def rail(on):
    it = [('scan-barcode', 'Lançar'), ('inbox', 'Notas'), ('truck', 'Transf.'), ('clipboard-check', 'Conferir'), ('layout-dashboard', 'Painel')]
    return f'<nav class="rail"><img src="{TB_SRC}" alt="Transben">' + ''.join(f'<a href="#" class="{"on" if n == on else ""}">{icon(i, 20)}{n}</a>' for i, n in it) + '</nav>'


def tablet():
    corpo = f'''<div class="lanc-main" style="display:flex;flex-direction:column;min-height:0;overflow:hidden">
<div class="scan">{icon("scan-barcode", 26)}<input placeholder="Leia o próximo DANFE ou toque na câmera" aria-label="Leitura de código"><span class="scan-state wait">Pronto para ler</span><button class="icon-btn" aria-label="Usar câmera" style="width:48px;height:48px">{icon("camera", 22)}</button></div>
<div class="grp"><div class="grp-h"><span class="gt">Têxtil Vale Azul Ltda</span><span class="gr">2 notas · <b>{brl(29524.25)}</b></span></div>
{note_row("3.199.447", "avaria", "Avaria", "21.005", 100, "75 caixas", brl(11283.75), "ok", True)}
<div class="nbody" style="grid-template-columns:1fr"><div><div class="t-label">Fotos · {icon("camera", 12)} carimbo automático</div><div class="bigph" style="margin-top:8px">
<div class="ph-t">{icon("image", 26)}<span class="stamp">18/09 14:20 · NFD 3.199.447</span></div><div class="ph-t">{icon("image", 26)}<span class="stamp">18/09 14:20 · NFD 3.199.447</span></div><div class="ph-add">{icon("camera", 22)}<span>Tirar foto</span></div><div class="ph-add">{icon("image-plus", 22)}<span>Da galeria</span></div></div></div>
<div class="row" style="gap:12px"><div class="field" style="width:140px"><label>Pallets</label><div class="stepper"><button>−</button><span>2</span><button>+</button></div></div><div class="field" style="flex:1"><label>Observações</label><div class="input" style="height:48px"><input value="Caixas com lacre rompido."></div></div></div></div>
{note_row("3.184.052", "avaria", "Avaria", "20.981", 12, "12 caixas", brl(18240.50), "semfoto")}</div></div>
<aside class="tside"><h3 class="t-h3" style="margin:0">Resumo</h3><div><div class="sumrow"><span>Notas prontas</span><b>1</b></div><div class="sumrow bad"><span>Sem fotos</span><b>1</b></div><div class="sumrow"><span>E-mails</span><b>1</b></div><div class="sumrow"><span>Valor</span><b>{brl(29524.25)}</b></div></div>
<button class="btn btn-secondary" style="height:52px">{icon("eye", 18)}Ver prévia do e-mail</button><button class="btn btn-primary" style="height:56px;margin-top:auto">{icon("send", 18)}Lançar 2 notas e enviar</button></aside>'''
    t = f'''<div class="tablet"><div class="ts"><div class="b"></div>{rail("Lançar")}<div class="ttop"><span class="t">Novo lançamento</span><span class="t-caption">Ana Souza · Matriz</span><button class="icon-btn bell" aria-label="Notificações">{icon("bell")}</button></div>
<div class="tmain">{corpo}</div></div></div>'''
    return f'<div class="tbl-wrap"><div class="band"></div><div class="plabel">Tablet ou coletor grande · deitado</div>{t}</div>'


def col_leitura():
    lst = ''.join(f'<div class="trc"><div class="l1"><span class="plate">{n}</span><span class="tag {c}">{s}</span></div><b>{f}</b><span class="l2">{d}</span></div>' for n, c, s, f, d in
                  [('3.199.447', 'ok', 'Pronta', 'Têxtil Vale Azul Ltda', 'Avaria · 75 cxs · 2 fotos'), ('3.184.052', 'warn', 'Sem fotos', 'Têxtil Vale Azul Ltda', 'Avaria · 12 cxs'), ('3.197.769', 'mut', 'Será arquivada', 'Confecções Brisa Sul', 'Falta · fornecedor novo')])
    scr = f'''{app_bar("Lançamento", back=False)}<div class="body">
<div class="scan" style="height:56px">{icon("scan-line", 20)}<input placeholder="Aperte o gatilho para ler"></div><span class="hwkey">{icon("zap", 12)}Gatilho do coletor lê o DANFE</span>
<div class="t-label">3 lidas · 2 fornecedores</div>{lst}</div>
<div class="foot"><button class="btn btn-primary big-btn">Revisar e lançar</button></div>'''
    return phone('a · Leitura com o gatilho', scr)


def col_nota():
    scr = f'''{app_bar("3.184.052")}<div class="body">
<div class="mhead" style="display:flex;flex-direction:column;gap:4px"><div class="row" style="gap:8px"><span class="tipo tipo-avaria">Avaria</span><span class="tag warn">Sem fotos</span></div><b>Têxtil Vale Azul Ltda</b><span class="t-caption">NF 20.981 · 12% · 12 caixas · {brl(18240.50)}</span></div>
<div class="card2"><h4>Fotos</h4><div class="shot"><div class="add">{icon("camera", 22)}Tirar foto</div><div class="add">{icon("image-plus", 22)}Galeria</div><div class="add" style="opacity:.4"></div></div><span class="t-caption" style="display:block;margin-top:6px">O carimbo com data, hora e NFD entra sozinho.</span></div>
<div class="card2 stack" style="gap:10px"><div class="field"><label>Pallets</label><div class="stepper"><button>−</button><span>1</span><button>+</button></div></div>
<div class="field"><label>Observações</label><div class="input" style="height:48px"><input placeholder="Opcional"></div></div></div></div>
<div class="foot"><button class="btn btn-primary big-btn">Salvar e ler a próxima</button></div>'''
    return phone('b · Completar a nota', scr)


def col_enviar():
    scr = f'''{app_bar("Revisar")}<div class="body">
<div class="card2"><h4>2 e-mails</h4><div class="kvm"><div><span>Têxtil Vale Azul Ltda</span><b>2 notas · {brl(29524.25)}</b></div><div><span>Confecções Brisa Sul</span><b>1 nota · falta</b></div></div></div>
<div class="alert warn" style="font-size:.8rem">{icon("triangle-alert", 15)}<span><b>Fornecedor novo</b> (Confecções Brisa Sul): o e-mail vai só para os fixos até completar o cadastro.</span></div>
<div class="card2"><div class="sumrow"><span>Assinatura</span><b>Ana Souza</b></div><div class="sumrow" style="border:0"><span>Envio</span><b>Agora</b></div></div>
<span class="t-caption">A prévia completa do e-mail fica no computador. No coletor dá para lançar e enviar com os modelos padrão.</span></div>
<div class="foot"><button class="btn btn-primary big-btn">{icon("send", 18)}Lançar 3 notas e enviar 2 e-mails</button></div>'''
    return phone('c · Lançar e enviar', scr)


# ═════════════════════════════ E-MAILS NO MODO ESCURO (SIMULAÇÃO) ═════════════════════════════
DARK_PARCIAL = """<script>
// Simula clientes que escurecem só os fundos claros e clareiam textos escuros (Gmail no Android, Outlook.com)
function lum(c){const m=c.match(/[\\d.]+/g);if(!m)return null;const [r,g,b,a]=m.map(Number);if(a===0)return null;return (0.299*r+0.587*g+0.114*b)/255}
const els=[...document.querySelectorAll('*')];
const orig=els.map(e=>{const cs=getComputedStyle(e);return {bg:lum(cs.backgroundColor),c:lum(cs.color),bd:lum(cs.borderTopColor)}});
const fundo=e=>{let p=e;while(p&&p.nodeType===1){const k=els.indexOf(p);if(k>=0&&orig[k].bg!==null)return orig[k].bg;p=p.parentElement}return 1};
els.forEach((e,k)=>{const o=orig[k];
 if(o.bg!==null&&o.bg>0.6){const v=Math.round(18+(1-o.bg)*60);e.style.backgroundColor='rgb('+v+','+(v+2)+','+(v+6)+')'}
 if(o.c!==null&&o.c<0.6&&fundo(e)>0.6){const v=Math.round(200+o.c*80);e.style.color='rgb('+v+','+v+','+Math.min(255,v+8)+')'}
 if(o.bd!==null&&o.bd>0.7)e.style.borderColor='#3a3f4a'});
document.documentElement.style.background='#121316';document.body.style.background='#121316';
</script>"""
DARK_TOTAL = '<style>html{filter:invert(1) hue-rotate(180deg);background:#fff}img{filter:invert(1) hue-rotate(180deg)}</style>'

EMAILS_ESC = [('../email-nfd-1-nota.html', 'NFD · 1 nota'), ('../email-nfd-20-notas.html', 'NFD · várias notas'),
              ('../rodada-4/emails/email-transferencia.html', 'Transferência'), ('../rodada-4/emails/email-alerta.html', 'Alerta · nota parada'),
              ('../rodada-6-emails-e-pdfs/emails/email-relatorio-diario.html', 'Relatório diário'), ('../rodada-6-emails-e-pdfs/emails/email-acesso-liberado.html', 'Acesso liberado')]

CSS += '''
.esc{height:100%;background:var(--bg);display:grid;grid-template-columns:repeat(3,1fr);gap:18px;padding:18px 22px;position:relative}
.esc>.band{position:absolute;left:0;right:0;top:0;height:4px;background:var(--red)}
.esc .col{display:flex;flex-direction:column;gap:8px;min-height:0}
.esc .col b{font-family:var(--display);text-transform:uppercase;letter-spacing:.06em;color:var(--title);font-size:.95rem}
.esc .col small{color:var(--ink3);font-size:.78rem}
.esc .vp{flex:1;min-height:0;border-radius:12px;overflow:hidden;border:var(--border_w) solid var(--line);position:relative}
.esc iframe{width:680px;height:1230px;border:0;transform:scale(.66);transform-origin:0 0;position:absolute;left:0;top:0}
'''


def email_escuro(arq, nome):
    from html import escape
    src = open(os.path.join(OUT, arq), encoding='utf-8').read()
    def var(extra):
        return escape(src.replace('</body>', extra + '</body>') if '</body>' in src else src + extra, quote=True)
    cols = [('Normal', 'como foi desenhado', escape(src, quote=True)), ('Escurece só os fundos claros', 'Gmail no Android, Outlook.com', var(DARK_PARCIAL)),
            ('Inverte tudo', 'Gmail no iPhone, app do Outlook (pior caso)', var(DARK_TOTAL))]
    c = ''.join(f'<div class="col"><div><b>{t}</b><br><small>{d}</small></div><div class="vp"><iframe title="{nome} · {t}" srcdoc="{s}"></iframe></div></div>' for t, d, s in cols)
    return f'<div class="esc"><div class="band"></div>{c}</div>'


if __name__ == '__main__':
    import os
    os.makedirs(OUT, exist_ok=True)
    p1 = board('Telas vazias e carregando',
               'Rodada 8 · Como as telas principais ficam sem dados e enquanto carregam: lista de notas sem pendentes e com filtro sem resultado, transferências vazias, dashboard no primeiro acesso e o carregamento (esqueleto) das notas e do dashboard.',
               [('1 · Notas · nada pendente', 'mensagem positiva, atalho para lançar e últimas movimentadas', notas_vazia()),
                ('2 · Notas · filtro sem resultado', 'explica o que os filtros escondem e sugere o próximo passo', notas_sem_resultado()),
                ('3 · Transferências · nenhuma na rua', 'sugere os fornecedores com notas esperando há mais tempo', transf_vazia()),
                ('4 · Dashboard · primeiro acesso', 'números zerados e lista "para começar" com atalho para cada configuração', dash_primeiro_dia()),
                ('5 · Notas · carregando', 'esqueleto no formato da tabela; aviso se demorar', notas_carregando()),
                ('6 · Dashboard · carregando', 'esqueleto no formato dos blocos', dash_carregando())], CSS)
    p2 = board('Visões e ambiente de testes',
               'Rodada 8 · Janela de salvar visão (filtros, colunas e ordem com nome), gerenciar as abas e a marcação do ambiente de testes dentro do sistema.',
               [('1 · Salvar visão', 'o que fica salvo, quem vê (só eu, um cargo, todos) e onde aparece', salvar_visao()),
                ('2 · Gerenciar abas', 'ordenar, renomear, excluir as minhas e esconder as publicadas', gerenciar_visoes()),
                ('3 · Ambiente de testes', 'faixa listrada no topo de todas as telas e aviso de para onde vão os e-mails', ambiente_testes())], CSS)
    p3 = board('Lançamento no tablet e no coletor',
               'Rodada 8 · O lançamento fora do computador: tablet deitado (menu em trilho de ícones, alvos de toque grandes) e coletor em pé (leitura pelo gatilho, uma nota por vez, lançar e enviar com os modelos padrão).',
               [('1 · Tablet', 'mesmo fluxo do computador, com fotos e pallets maiores para o toque', tablet()),
                ('2 · Coletor', 'leitura pelo gatilho, completar cada nota e lançar', phones(col_leitura(), col_nota(), col_enviar()))], CSS)
    p4 = board('E-mails no modo escuro',
               'Rodada 8 · Simulação de como os e-mails aparecem nos aplicativos de e-mail com modo escuro. Os e-mails pedem tema claro, mas Gmail e Outlook podem escurecer mesmo assim. É uma simulação: a conferência final é enviando para contas reais.',
               [(f'{k + 1} · {n}', 'normal · escurece os fundos claros · inverte tudo', email_escuro(a, n)) for k, (a, n) in enumerate(EMAILS_ESC)], CSS)
    for n, h in [('4-emails-no-modo-escuro.html', p4), ('1-telas-vazias-e-carregando.html', p1), ('2-visoes-e-ambiente-de-testes.html', p2), ('3-lancamento-tablet-e-coletor.html', p3)]:
        open(f'{OUT}/{n}', 'w', encoding='utf-8').write(h.replace('<title>Rodada 3a ·', '<title>Rodada 8 ·'))
    print('ok')
