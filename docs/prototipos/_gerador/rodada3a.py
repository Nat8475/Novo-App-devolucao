"""Rodada 3a (Operação): lançamento automático e manual, lista, quadro, detalhe e busca."""
import sys
from html import escape

import rodada2 as r2
from rodada2 import icon, brl, num, LOGO_SRC, TB_SRC

OUT = sys.argv[3]
EMAIL_PROTO = sys.argv[4] if len(sys.argv) > 4 else ''   # protótipo do e-mail de NFD (prévia)

SHELL_CSS = '''
.frame{width:1440px;height:900px;margin:0 auto 56px;border-radius:14px;overflow:hidden;position:relative;box-shadow:0 30px 80px -30px rgba(var(--shadow),.45),0 2px 6px rgba(var(--shadow),.08)}
.board{padding:36px 0 20px}
.bh{width:1440px;margin:0 auto 28px;display:flex;align-items:flex-end;justify-content:space-between;gap:24px;padding-bottom:18px;border-bottom:3px solid var(--red)}
.bh .t-display{color:var(--title)}
.bh p{margin:8px 0 0;color:var(--ink2);max-width:80ch;line-height:1.55}
.cap{width:1440px;margin:0 auto 12px;display:flex;gap:12px;align-items:baseline}
.cap b{font-family:var(--display);font-size:1.05rem;text-transform:uppercase;letter-spacing:.04em;color:var(--title)}
.cap span{font-size:.875rem;color:var(--ink2)}
/* sistema */
.app{display:grid;grid-template-columns:252px minmax(0,1fr);grid-template-rows:4px 1fr;height:100%;background:var(--bg)}
.app>.band{grid-column:1/-1;background:var(--red)}
.side{background:var(--side);color:var(--sideink);display:flex;flex-direction:column;padding:18px 12px 14px;min-height:0}
.brand{display:flex;align-items:center;gap:10px;padding:0 6px 4px}
.brand img{height:30px;width:auto;background:#fff;padding:6px 8px;border-radius:6px;display:block}
.brand-sub{font-family:var(--display);font-weight:700;font-size:.84rem;letter-spacing:.08em;text-transform:uppercase;color:#fff;padding:12px 6px 0}
.side nav{flex:1;overflow:hidden;margin-top:4px}
.nav-group{margin-top:14px}
.nav-label{font-family:var(--display);font-weight:600;font-size:.72rem;letter-spacing:.14em;text-transform:uppercase;color:var(--sidemut);padding:0 10px 6px}
.nav-item{display:flex;align-items:center;gap:11px;padding:8px 10px;border-radius:8px;font-weight:500;font-size:.9rem;color:var(--sideink);text-decoration:none;white-space:nowrap}
.nav-item .i{color:var(--sidemut)}
.nav-item.is-active{background:var(--sideact);color:var(--sideactink);font-weight:600}
.nav-item.is-active .i{color:var(--red)}
.nav-text{flex:1}
.nav-count{font-size:.75rem;color:var(--sidemut);font-variant-numeric:tabular-nums}
.nav-item.is-active .nav-count{color:var(--sideactink)}
.side-foot{display:flex;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.12);padding:12px 6px 0;margin-top:8px}
.avatar{width:32px;height:32px;border-radius:50%;background:var(--red);color:#fff;display:grid;place-items:center;font-weight:700;font-size:.78rem;flex:none}
.who{flex:1;min-width:0}.who b{display:block;font-size:.84rem;color:#fff}.who span{display:block;font-size:.75rem;color:var(--sidemut)}
.main{display:flex;flex-direction:column;min-width:0;min-height:0;position:relative}
.top{display:flex;align-items:center;gap:14px;height:60px;padding:0 28px;background:var(--surface);border-bottom:var(--border_w) solid var(--line);flex:none}
.top .search{display:flex;align-items:center;gap:10px;height:38px;padding:0 12px;border-radius:8px;background:var(--bg);color:var(--ink3);width:440px}
.top .search input{border:0;outline:0;background:transparent;flex:1;color:var(--ink)}
.top .right{margin-left:auto;display:flex;align-items:center;gap:6px}
.bell{position:relative}
.bell::after{content:"";position:absolute;top:8px;right:8px;width:7px;height:7px;border-radius:50%;background:var(--red);box-shadow:0 0 0 2px var(--surface)}
.pg{flex:1;min-height:0;overflow:hidden;padding:22px 28px}
.pg-head{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:16px}
.pg-head h1{margin:0;color:var(--title)}
.pg-head .meta{margin-top:6px;font-size:.9rem;color:var(--ink2)}
.pg-head .meta b{color:var(--ink)}
.crumb{display:flex;align-items:center;gap:6px;font-size:.84rem;color:var(--ink3);margin-bottom:6px}
.crumb a{color:var(--ink2);text-decoration:none}
'''


def nav_html(ativo):
    out = '<div class="nav-group"><div class="nav-label">Favoritos</div><a class="nav-item" href="#">' + icon('star') + '<span class="nav-text">Avarias · Filial 3</span></a></div>'
    for g, itens in r2.NAV:
        out += f'<div class="nav-group"><div class="nav-label">{g}</div>'
        for ic, n, b in itens:
            a = ' is-active' if n == ativo else ''
            out += f'<a class="nav-item{a}" href="#">{icon(ic)}<span class="nav-text">{n}</span>{f"<span class=nav-count>{b}</span>" if b else ""}</a>'
        out += '</div>'
    return out


def shell(conteudo, ativo='Notas', sobre=''):
    return f'''<div class="app"><div class="band"></div>
<aside class="side"><div class="brand"><img src="{LOGO_SRC}" alt="Transben"></div><div class="brand-sub">Controle de devoluções</div>
<nav>{nav_html(ativo)}</nav>
<div class="side-foot"><div class="avatar">AS</div><div class="who"><b>Ana Souza</b><span>Operação · Matriz</span></div></div></aside>
<div class="main"><header class="top"><label class="search">{icon("search", 16)}<input placeholder="Buscar NFD, fornecedor, chave…" aria-label="Busca rápida"><kbd>Ctrl K</kbd></label>
<div class="right"><button class="icon-btn bell" aria-label="Notificações">{icon("bell")}</button></div></header>
<div class="pg">{conteudo}</div>{sobre}</div></div>'''


def board(titulo, desc, frames, extra_css=''):
    corpo = ''.join(f'<div class="cap"><b>{n}</b><span>{d}</span></div><div class="frame" id="f{i}">{h}</div>' for i, (n, d, h) in enumerate(frames))
    body = f'<div class="board"><div class="bh"><div><div class="t-display">{titulo}</div><p>{desc}</p></div>{r2.controles()}</div>{corpo}</div>'
    return r2.page(f'Rodada 3a · {titulo}', body, r2.CTRL_CSS + SHELL_CSS + extra_css)


# ═════════════════════════════ LANÇAMENTO ═════════════════════════════
LANC_CSS = '''
.ph-row{display:flex;justify-content:space-between;align-items:center;gap:10px}
.lanc{display:grid;grid-template-columns:minmax(0,1fr) 318px;gap:22px;height:calc(100% - 64px)}
.lanc-main{min-height:0;overflow:auto;display:flex;flex-direction:column;gap:14px}
.aside{background:var(--surface);border:var(--border_w) solid var(--line);border-radius:var(--r-l);padding:18px;display:flex;flex-direction:column;gap:14px;align-self:start}
.aside h3{margin:0}
.sumrow{display:flex;justify-content:space-between;gap:12px;font-size:.9rem;padding:6px 0;border-bottom:1px solid var(--line2)}
.sumrow b{font-variant-numeric:tabular-nums}
.sumrow.bad span{color:var(--err)}
.grp{background:var(--surface);border:var(--border_w) solid var(--line);border-radius:var(--r-l)}
.grp-h{display:flex;align-items:center;gap:12px;padding:12px 16px;border-bottom:var(--border_w) solid var(--line)}
.grp-h .gt{font-weight:700;font-size:.95rem}
.grp-h .gs{font-size:.8rem;color:var(--ink3);font-variant-numeric:tabular-nums}
.grp-h .gr{margin-left:auto;display:flex;align-items:center;gap:10px;font-size:.84rem;color:var(--ink2)}
.nrow{display:grid;grid-template-columns:18px auto 64px minmax(0,1.1fr) minmax(0,1fr) auto 118px;gap:12px;align-items:center;padding:0 14px;height:56px;border-bottom:1px solid var(--line2);font-size:.84rem}
.nrow>span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.nrow:last-child{border-bottom:0}
.nrow .k{color:var(--ink3);font-size:.78rem;display:block}
.nrow .v{font-variant-numeric:tabular-nums}
.chev{color:var(--ink3)}
.nbody{padding:6px 14px 16px 44px;border-bottom:1px solid var(--line2);display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:20px}
.nbody .t-label{margin-bottom:8px}
.photos{display:flex;gap:8px;flex-wrap:wrap}
.ph-t{width:96px;height:72px;border-radius:8px;background:linear-gradient(160deg,var(--surface2),var(--line2));border:1px solid var(--line);position:relative;display:grid;place-items:center;color:var(--ink3);overflow:hidden}
.ph-t .stamp{position:absolute;left:0;right:0;bottom:0;background:rgba(10,14,38,.72);color:#fff;font-size:.6rem;line-height:1.25;padding:2px 5px;font-variant-numeric:tabular-nums;white-space:normal}
.ph-add{width:96px;height:72px;border-radius:8px;border:1.5px dashed var(--line);display:grid;place-items:center;color:var(--ink2);font-size:.78rem;text-align:center;line-height:1.3;background:var(--surface)}
.mini-fields{display:grid;grid-template-columns:110px 1fr;gap:12px;align-items:start}
.drop{display:flex;align-items:center;gap:8px;height:var(--ctl);padding:0 12px;border:1.5px dashed var(--line);border-radius:var(--r-m);color:var(--ink2);font-size:.84rem}
.itens{width:100%;border-collapse:collapse;font-size:.84rem}
.itens td{padding:6px 0;border-bottom:1px solid var(--line2)}
.itens td.num{padding-left:10px}
.prow{display:grid;grid-template-columns:24px minmax(0,1fr) auto;gap:12px;align-items:center;padding:12px 16px;border-bottom:1px solid var(--line2);font-size:.875rem}
.prow:last-child{border-bottom:0}
.prow .pi{width:24px;height:24px;border-radius:50%;display:grid;place-items:center}
.prow.err .pi{background:var(--err-bg);color:var(--err)}
.prow.wait .pi{background:var(--info-bg);color:var(--info)}
.prow code{font-variant-numeric:tabular-nums;font-weight:600;font-family:var(--font)}
.prow small{display:block;color:var(--ink3);font-size:.8rem;margin-top:2px}
.spin{animation:spin 1s linear infinite}
.sig{display:flex;align-items:center;gap:12px;padding:10px;border:var(--border_w) solid var(--line);border-radius:var(--r-m)}
.sig .sp{width:120px;height:40px;border-radius:6px;background:var(--surface2);border:1px dashed var(--line);display:grid;place-items:center;font-size:.7rem;color:var(--ink3)}
.lock{display:inline-flex;align-items:center;gap:5px;font-size:.78rem;color:var(--ink3)}
.att{display:flex;gap:6px;flex-wrap:wrap}
.att span{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 9px;border-radius:6px;background:var(--surface2);border:1px solid var(--line);font-size:.8rem}
.scan input::placeholder{color:var(--ink3)}
.big-empty{height:calc(100% - 140px);display:grid;place-items:center}
.sugest{position:absolute;left:0;right:0;top:100%;margin-top:6px;z-index:5;padding:4px}
.sugest .it{display:flex;justify-content:space-between;gap:10px;padding:8px;border-radius:8px;font-size:.8rem}
.sugest .it.on{background:var(--sel)}
.sugest .it small{color:var(--ink3);white-space:nowrap}
.ways{display:grid;grid-template-columns:repeat(3,220px);gap:16px;margin-top:22px}
.way{background:var(--surface);border:var(--border_w) solid var(--line);border-radius:var(--r-l);padding:16px;text-align:left}
.way b{display:block;margin-top:10px;font-size:.9rem}
.way span{display:block;font-size:.8rem;color:var(--ink2);margin-top:4px;line-height:1.45}
.way .wi{width:36px;height:36px;border-radius:10px;background:var(--sel);color:var(--primary);display:grid;place-items:center}
[data-tema="escuro"] .way .wi{color:var(--ink)}
.recent{width:760px;margin-top:28px}
/* prévia */
.overlay{position:absolute;inset:0;background:rgba(10,14,38,.5);display:grid;place-items:center;z-index:10}
.pv{width:1180px;height:780px;display:grid;grid-template-columns:330px 1fr;overflow:hidden}
.pv-l{border-right:var(--border_w) solid var(--line);padding:20px;display:flex;flex-direction:column;gap:14px;overflow:hidden}
.pv-tab{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:var(--r-m);border:var(--border_w) solid var(--line);font-size:.875rem}
.pv-tab.on{border-color:var(--primary);box-shadow:inset 0 0 0 1px var(--primary)}
.pv-tab small{display:block;color:var(--ink3);font-size:.78rem}
.dest{display:flex;flex-direction:column;gap:6px}
.dest .who2{font-size:.78rem;color:var(--ink3);margin-top:6px}
.pv-r{display:flex;flex-direction:column;min-height:0}
.pv-r .bar{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:var(--border_w) solid var(--line)}
.pv-r iframe{flex:1;border:0;width:100%;background:#F3F4F6}
.pv-foot{display:flex;justify-content:flex-end;gap:10px;padding:14px 18px;border-top:var(--border_w) solid var(--line)}
/* resultado */
.res{max-width:880px;margin:10px auto 0}
.res-h{display:flex;align-items:center;gap:16px}
.res-h .ok{width:52px;height:52px;border-radius:50%;background:var(--ok-bg);color:var(--ok);display:grid;place-items:center}
.res-list{margin-top:20px}
/* manual */
.mf{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:22px;height:calc(100% - 70px)}
.mf-main{display:flex;flex-direction:column;gap:14px;overflow:hidden}
.sec{background:var(--surface);border:var(--border_w) solid var(--line);border-radius:var(--r-l);padding:16px 18px}
.sec h3{margin:0 0 12px}
.f4{display:grid;grid-template-columns:2.2fr 1fr .8fr 1.2fr;gap:14px}
.f3{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.f2{display:grid;grid-template-columns:1.2fr 1fr;gap:14px}
.tipo-pick{display:flex;gap:8px}
.tipo-pick label{flex:1;display:flex;align-items:center;gap:8px;height:var(--ctl);padding:0 12px;border:var(--border_w) solid var(--line);border-radius:var(--r-m);font-size:.875rem;background:var(--surface)}
.tipo-pick label.on{border-color:var(--primary);box-shadow:inset 0 0 0 1px var(--primary)}
.forn-pick{display:flex;align-items:center;gap:12px;padding:10px 12px;border:var(--border_w) solid var(--line);border-radius:var(--r-m);background:var(--surface2)}
.forn-pick .fi{width:36px;height:36px;border-radius:8px;background:var(--surface);border:1px solid var(--line);display:grid;place-items:center;color:var(--ink2)}
.manual-tag{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 10px;border-radius:999px;background:var(--warn-bg);color:var(--warn);font-size:.78rem;font-weight:600}
.diff{width:860px;padding:22px}
.diff table{width:100%;border-collapse:collapse;font-size:.875rem;margin-top:14px}
.diff th{font-family:var(--display);font-weight:600;font-size:.78rem;letter-spacing:.1em;text-transform:uppercase;color:var(--ink3);text-align:left;padding:8px 10px;border-bottom:var(--border_w) solid var(--line)}
.diff td{padding:10px;border-bottom:1px solid var(--line2);font-variant-numeric:tabular-nums}
.diff td.old{color:var(--ink2);text-decoration:line-through;text-decoration-color:color-mix(in srgb,var(--err) 60%,transparent)}
.diff td.new{font-weight:600}
.diff tr.same td{color:var(--ink3)}
'''


def note_row(plate, tipo, tn, origem, pct, vol, valor, estado, aberto=False, fotos=0):
    estado_html = {'ok': f'<span class="status st-devolvido">Pronta</span>',
                   'semfoto': f'<span class="status st-venda">Sem fotos</span>',
                   'falta': f'<span class="status st-arquivada">Será arquivada</span>',
                   'motivo': f'<span class="status st-venda">Falta o motivo</span>'}[estado]
    return (f'<div class="nrow"><span class="chev">{icon("chevron-down" if aberto else "chevron-right", 16)}</span>'
            f'<span><span class="plate">{plate}</span></span><span class="tipo tipo-{tipo}">{tn}</span>'
            f'<span><span class="k">NF de origem</span><span class="v">{origem} · {pct}%</span></span>'
            f'<span><span class="k">Volumes</span><span class="v">{vol}</span></span>'
            f'<span class="num"><span class="k">Valor</span><span class="v"><b>{valor}</b></span></span>'
            f'<span style="text-align:right">{estado_html}</span></div>')


def lancamento_andamento():
    corpo_aberto = f'''<div class="nbody">
<div><div class="t-label">Fotos · {icon("camera", 12)} carimbo automático</div><div class="photos">
<div class="ph-t">{icon("image", 22)}<span class="stamp">18/09 14:20 · NFD 3.199.447</span></div>
<div class="ph-t">{icon("image", 22)}<span class="stamp">18/09 14:20 · NFD 3.199.447</span></div>
<div class="ph-t">{icon("image", 22)}<span class="stamp">18/09 14:21 · NFD 3.199.447</span></div>
<div class="ph-add">{icon("image-plus", 18)}<span>Adicionar<br>fotos</span></div></div>
<div class="t-label" style="margin-top:14px">Itens da nota</div>
<table class="itens"><tr><td>Produto teste B · cor teste</td><td class="num">225 PC</td><td class="num">{brl(11283.75)}</td></tr></table>
<div class="t-caption" style="margin-top:6px">Motivo na NFD: devolução – produto trocado</div></div>
<div class="stack" style="gap:12px">
<div class="mini-fields"><div class="field"><label>Pallets</label><div class="input"><input value="2" class="num" style="text-align:left"></div></div>
<div class="field"><label>Comunicado de retorno</label><div class="drop">{icon("paperclip", 16)}Arraste ou escolha o arquivo</div></div></div>
<div class="field"><label>Observações</label><div class="input"><input value="Caixas com lacre rompido."></div></div>
</div></div>'''
    conteudo = f'''<div class="pg-head"><div><h1 class="t-display">Novo lançamento</h1><div class="meta">Leia o código de barras de cada DANFE. As notas são agrupadas por fornecedor: <b>um e-mail por fornecedor</b>.</div></div>
<div class="row"><button class="btn btn-secondary">{icon("file-code-2", 16)}Enviar XML</button><button class="btn btn-secondary">{icon("keyboard", 16)}Lançamento manual</button></div></div>
<div class="lanc"><div class="lanc-main">
<div class="scan">{icon("scan-barcode", 24)}<input placeholder="Leia o próximo DANFE ou digite a chave" aria-label="Leitura de código"><span class="scan-state wait">Pronto para ler</span><button class="icon-btn" aria-label="Usar câmera">{icon("camera")}</button></div>
<div class="grp"><div class="grp-h"><span class="gt">Precisam de atenção</span><span class="gs">não serão lançadas</span></div>
<div class="prow err"><span class="pi">{icon("x", 14)}</span><div><code>NFD 3.180.110 · Metalúrgica Serra Leste</code><small>Já lançada em 02/10 às 09:14 por Bruno Lima</small></div><div class="row" style="gap:6px"><button class="btn btn-ghost btn-sm">Ver nota</button><button class="btn btn-ghost btn-sm">Remover</button></div></div>
<div class="prow err"><span class="pi">{icon("circle-alert", 14)}</span><div><code>4226 1079 3794 9100 2399 5500 1003 2104 5511 0298 7710</code><small>Não encontrada na SEFAZ pelo Meu DANFE</small></div><div class="row" style="gap:6px"><button class="btn btn-ghost btn-sm">{icon("refresh-cw", 14)}Tentar de novo</button><button class="btn btn-ghost btn-sm">Enviar XML</button><button class="btn btn-secondary btn-sm">Lançar manualmente</button></div></div>
<div class="prow wait"><span class="pi">{icon("loader-circle", 14, "i spin")}</span><div><code>4226 1079 3794 9100 2399 5500 1003 2108 0034 1182 3301</code><small>Consultando a SEFAZ… pode levar alguns segundos</small></div><span class="t-caption">aguardando</span></div>
</div>
<div class="grp"><div class="grp-h"><span class="gt">Têxtil Vale Azul Ltda</span><span class="gs">11.222.333/0001-81 · Filial 3 – Brusque</span><span class="gr">2 notas · <b>{brl(29524.25)}</b> {icon("mail", 15)} 1 e-mail</span></div>
{note_row("3.199.447", "avaria", "Avaria", "21.005", 100, "75 caixas · 234,0 kg", brl(11283.75), "ok", True)}{corpo_aberto}
{note_row("3.184.052", "avaria", "Avaria", "20.981", 12, "12 caixas · 61,2 kg", brl(18240.50), "semfoto")}</div>
<div class="grp"><div class="grp-h"><span class="gt">Confecções Brisa Sul</span><span class="gs">77.888.999/0001-81</span><span class="gr">1 nota · <b>{brl(2916)}</b> {icon("mail", 15)} 1 e-mail</span></div>
<div style="padding:10px 16px 0"><div class="alert warn">{icon("triangle-alert", 16)}<span><b>Fornecedor novo.</b> Criado a partir da NFD com cadastro incompleto: falta a filial e os e-mails de contato. O e-mail sai só para os e-mails fixos. <a href="#" style="color:inherit;font-weight:700">Completar cadastro</a></span></div></div>
{note_row("3.197.769", "falta", "Falta", "948", 3, "—", brl(2916), "falta")}</div>
</div>
<aside class="aside"><h3 class="t-h3">Resumo</h3>
<div><div class="sumrow"><span>Notas prontas</span><b>3</b></div><div class="sumrow"><span>E-mails (um por fornecedor)</span><b>2</b></div><div class="sumrow"><span>Consultando</span><b>1</b></div><div class="sumrow bad"><span>Precisam de atenção</span><b>2</b></div><div class="sumrow"><span>Valor total</span><b>{brl(32440.25)}</b></div></div>
<div class="field"><label>Assinatura</label><div class="sig"><div class="sp">imagem da assinatura</div><div style="font-size:.84rem"><b>Ana Souza</b><br><span style="color:var(--ink3)">Operação · Matriz</span></div></div></div>
<div class="field"><label>Envio</label><div class="row" style="gap:16px"><label class="check"><input type="radio" name="env" checked>Enviar agora</label><label class="check"><input type="radio" name="env">Agendar</label></div></div>
<div class="field"><label>Anexos <span class="lock">{icon("lock", 12)}definido pelo Admin</span></label><div class="att"><span>{icon("camera", 13)}Fotos</span><span>{icon("file-text", 13)}DANFE</span><span>{icon("file-code-2", 13)}XML</span></div></div>
<button class="btn btn-secondary">{icon("eye", 16)}Ver prévia dos 2 e-mails</button>
<button class="btn btn-primary" style="height:48px">{icon("send", 16)}Lançar 3 notas e enviar 2 e-mails</button>
<div class="t-caption">A NFD de falta vai para <b>Arquivada</b> depois do e-mail.</div>
</aside></div>'''
    return shell(conteudo, 'Lançamento')



def lancamento_rejeicao():
    """Rejeição: o motivo só existe no papel da nota, então é digitado no lançamento (obrigatório)."""
    sugestoes = [('MERCADORIA EM DESACORDO COM O PEDIDO', 41), ('MERCADORIA EM DESACORDO COM O PEDIDO, EMBALAGENS VIOLADAS', 6), ('MERCADORIA EM DESACORDO COM A NF', 3)]
    sug = ''.join(f'<div class="it{" on" if i == 0 else ""}">{t}<small>{q} notas</small></div>' for i, (t, q) in enumerate(sugestoes))
    corpo_aberto = f'''<div class="nbody">
<div><div class="t-label">Fotos · {icon("camera", 12)} carimbo automático</div><div class="photos">
<div class="ph-t">{icon("image", 22)}<span class="stamp">21/08 15:31 · NF 7.745</span></div>
<div class="ph-t">{icon("image", 22)}<span class="stamp">21/08 15:31 · NF 7.745</span></div>
<div class="ph-add">{icon("image-plus", 18)}<span>Adicionar<br>fotos</span></div></div>
<div class="t-label" style="margin-top:14px">Itens da nota</div>
<table class="itens"><tr><td>Escorredor louças 41cm · branco</td><td class="num">120 PC</td><td class="num">{brl(21480)}</td></tr>
<tr><td>Porta-talheres inox</td><td class="num">96 PC</td><td class="num">{brl(13824)}</td></tr><tr><td class="t-caption" colspan="3">+ 2 itens</td></tr></table></div>
<div class="stack" style="gap:12px">
<div class="field" style="position:relative"><label>Motivo da rejeição <span style="color:var(--err)">*</span></label>
<textarea class="ta is-focus" style="min-height:64px;border-color:var(--focus);box-shadow:0 0 0 3px color-mix(in srgb,var(--focus) 22%,transparent)">MERCADORIA EM DES</textarea>
<span class="hint">Copie como a Havan escreveu no papel da nota. Vai no e-mail e nos relatórios.</span>
<div class="pop sugest" style="position:static;margin-top:6px"><div class="t-label" style="padding:6px 8px 2px">Textos já usados</div>{sug}</div></div>
<div class="mini-fields"><div class="field"><label>Pallets</label><div class="input"><input value="3" class="num" style="text-align:left"></div></div>
<div class="field"><label>Comunicado de retorno</label><div class="drop">{icon("paperclip", 16)}Arraste ou escolha o arquivo</div></div></div>
<div class="field"><label>Observações</label><div class="input"><input value="Havan recusou a carga inteira no recebimento."></div></div>
</div></div>'''
    conteudo = f'''<div class="pg-head"><div><h1 class="t-display">Novo lançamento</h1><div class="meta">Leia o código de barras de cada DANFE. As notas são agrupadas por fornecedor: <b>um e-mail por fornecedor</b>.</div></div>
<div class="row"><button class="btn btn-secondary">{icon("file-code-2", 16)}Enviar XML</button><button class="btn btn-secondary">{icon("keyboard", 16)}Lançamento manual</button></div></div>
<div class="lanc"><div class="lanc-main">
<div class="scan">{icon("scan-barcode", 24)}<input placeholder="Leia o próximo DANFE ou digite a chave" aria-label="Leitura de código"><span class="scan-state wait">Pronto para ler</span><button class="icon-btn" aria-label="Usar câmera">{icon("camera")}</button></div>
<div class="grp"><div class="grp-h"><span class="gt">Metalúrgica Serra Leste</span><span class="gs">22.333.444/0001-81 · Filial 1 – Joinville</span><span class="gr">2 notas · <b>{brl(43152)}</b> {icon("mail", 15)} 1 e-mail</span></div>
{note_row("NF 7.745", "rejeicao", "Rejeição", "7.745", 100, "34 caixas · 296,0 kg", brl(41892), "motivo", True)}{corpo_aberto}
{note_row("3.204.126", "avaria", "Avaria", "7.811", 5, "4 caixas · 18,0 kg", brl(1260), "ok")}</div>
</div>
<aside class="aside"><h3 class="t-h3">Resumo</h3>
<div><div class="sumrow"><span>Notas prontas</span><b>1</b></div><div class="sumrow bad"><span>Falta o motivo da rejeição</span><b>1</b></div><div class="sumrow"><span>E-mails (um por fornecedor)</span><b>1</b></div><div class="sumrow"><span>Valor total</span><b>{brl(43152)}</b></div></div>
<div class="alert info" style="font-size:.84rem">{icon("info", 16)}<span>Na rejeição o motivo <b>não vem no XML</b>: está só no papel. Sem ele a nota não é lançada.</span></div>
<div class="field"><label>Assinatura</label><div class="sig"><div class="sp">imagem da assinatura</div><div style="font-size:.84rem"><b>Ana Souza</b><br><span style="color:var(--ink3)">Operação · Matriz</span></div></div></div>
<button class="btn btn-secondary">{icon("eye", 16)}Ver prévia do e-mail</button>
<button class="btn btn-primary" style="height:48px" disabled>{icon("send", 16)}Lançar 2 notas e enviar 1 e-mail</button>
<div class="t-caption">Preencha o motivo da NF 7.745 para liberar.</div>
</aside></div>'''
    return shell(conteudo, 'Lançamento')

def lancamento_vazio():
    conteudo = f'''<div class="pg-head"><div><h1 class="t-display">Novo lançamento</h1><div class="meta">Comece lendo o código de barras do DANFE impresso.</div></div></div>
<div class="scan" style="height:76px">{icon("scan-barcode", 28)}<input placeholder="Leia o código de barras do DANFE ou digite a chave de 44 dígitos" aria-label="Leitura de código" style="font-size:1.25rem"><span class="scan-state wait">Pronto para ler</span><button class="icon-btn" aria-label="Usar câmera">{icon("camera")}</button></div>
<div style="display:flex;flex-direction:column;align-items:center;margin-top:34px">
<div class="ways">
<div class="way"><div class="wi">{icon("scan-barcode", 20)}</div><b>Leitor de código</b><span>Aponte para o código de barras do DANFE. Cada leitura entra na lista na hora.</span></div>
<div class="way"><div class="wi">{icon("file-code-2", 20)}</div><b>Enviar XML</b><span>Quando já tiver o arquivo da nota. Aceita vários de uma vez.</span></div>
<div class="way"><div class="wi">{icon("keyboard", 20)}</div><b>Lançamento manual</b><span>Sem XML e sem leitura. Requer permissão.</span></div></div>
<div class="recent"><div class="t-label" style="margin-bottom:8px">Lançados hoje</div><div class="tw"><table class="grid"><tbody>
<tr><td><span class="plate">3.206.744</span></td><td><span class="tipo tipo-avaria">Avaria</span></td><td><span class="forn">Plásticos Rio Novo</span></td><td class="num">{brl(2045.10)}</td><td><span class="status st-pendente">Pendente</span></td><td class="t-caption">09:42 · Bruno Lima</td></tr>
<tr><td><span class="plate">3.208.012</span></td><td><span class="tipo tipo-falta">Falta</span></td><td><span class="forn">Têxtil Vale Azul Ltda</span></td><td class="num">{brl(518.60)}</td><td><span class="status st-arquivada">Arquivada</span></td><td class="t-caption">08:15 · Ana Souza</td></tr>
</tbody></table></div></div></div>'''
    return shell(conteudo, 'Lançamento')


def lancamento_previa():
    email = open(EMAIL_PROTO, encoding='utf-8').read()
    srcdoc = escape(email, quote=True)
    sobre = f'''<div class="overlay"><div class="modal pv">
<div class="pv-l"><div class="ph-row"><span class="t-h3">Prévia dos e-mails</span><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div>
<div class="pv-tab on">{icon("mail", 16)}<div><b>Têxtil Vale Azul Ltda</b><small>2 notas · {brl(29524.25)}</small></div></div>
<div class="pv-tab">{icon("mail", 16)}<div><b>Confecções Brisa Sul</b><small>1 nota · {brl(2916)}</small></div></div>
<div class="dest"><div class="t-label">Para</div><div class="row" style="gap:6px"><span class="mchip">devolucao@transben.com.br</span><span class="mchip">logistica@transben.com.br</span><span class="mchip">sac@transben.com.br</span></div>
<div class="t-label" style="margin-top:8px">Cópia</div><div class="row" style="gap:6px"><span class="mchip">joao.lima@transben.com.br</span><span class="mchip">logistica@valeazul.com.br</span></div>
<div class="who2">Fixos + comercial do fornecedor. Contatos do fornecedor em cópia (configurado no cadastro).</div></div>
<div class="field"><label>Assunto</label><div class="input"><input value="NFD Avaria · Têxtil Vale Azul Ltda · 2 notas · R$ 29.524,25"></div></div>
<div class="field"><label>Anexos (8 arquivos · 2,1 MB)</label><div class="att"><span>{icon("camera", 13)}3 fotos</span><span>{icon("file-text", 13)}2 DANFEs</span><span>{icon("file-code-2", 13)}2 XMLs</span></div></div>
</div>
<div class="pv-r"><div class="bar"><span class="t-small" style="color:var(--ink2)">Como os destinatários vão ver</span><div class="seg"><button class="on">Computador</button><button>Celular</button></div></div>
<iframe title="Prévia do e-mail" srcdoc="{srcdoc}"></iframe>
<div class="pv-foot"><button class="btn btn-ghost">Voltar e editar</button><button class="btn btn-primary">{icon("send", 16)}Lançar 3 notas e enviar 2 e-mails</button></div></div>
</div></div>'''
    return shell('<div class="pg-head"><div><h1 class="t-display">Novo lançamento</h1></div></div>', 'Lançamento', sobre)


def lancamento_resultado():
    conteudo = f'''<div class="res"><div class="res-h"><div class="ok">{icon("check", 26)}</div><div><h1 class="t-display" style="margin:0;color:var(--title)">3 notas lançadas</h1>
<div class="meta" style="margin-top:6px;color:var(--ink2)">2 e-mails enviados às 14:32 · 1 NFD de falta arquivada</div></div></div>
<div class="res-list stack">
<div class="tw"><table class="grid"><thead><tr><th>NFD</th><th>Tipo</th><th>Fornecedor</th><th class="num">Valor</th><th>Situação</th><th>E-mail</th></tr></thead><tbody>
<tr><td><span class="plate">3.199.447</span></td><td><span class="tipo tipo-avaria">Avaria</span></td><td><span class="forn">Têxtil Vale Azul Ltda</span></td><td class="num">{brl(11283.75)}</td><td><span class="status st-pendente">Pendente</span></td><td class="t-small">{icon("check", 14)} enviado</td></tr>
<tr><td><span class="plate">3.184.052</span></td><td><span class="tipo tipo-avaria">Avaria</span></td><td><span class="forn">Têxtil Vale Azul Ltda</span></td><td class="num">{brl(18240.50)}</td><td><span class="status st-pendente">Pendente</span></td><td class="t-small">{icon("check", 14)} enviado</td></tr>
<tr><td><span class="plate">3.197.769</span></td><td><span class="tipo tipo-falta">Falta</span></td><td><span class="forn">Confecções Brisa Sul</span></td><td class="num">{brl(2916)}</td><td><span class="status st-arquivada">Arquivada</span></td><td class="t-small">{icon("check", 14)} enviado</td></tr>
</tbody></table></div>
<div class="alert warn">{icon("triangle-alert", 16)}<span><b>2 leituras ficaram de fora.</b> NFD 3.180.110 já estava lançada; uma chave não foi encontrada na SEFAZ. <a href="#" style="color:inherit;font-weight:700">Lançar manualmente</a></span></div>
<div class="alert info">{icon("info", 16)}<span>Confecções Brisa Sul continua com <b>cadastro incompleto</b>. <a href="#" style="color:inherit;font-weight:700">Completar agora</a></span></div>
<div class="row" style="margin-top:6px"><button class="btn btn-primary">{icon("scan-barcode", 16)}Novo lançamento</button><button class="btn btn-secondary">Ver notas lançadas</button><button class="btn btn-ghost">{icon("printer", 16)}Imprimir Fichas 002</button></div>
</div></div>'''
    return shell(conteudo, 'Lançamento')


def lancamento_manual():
    conteudo = f'''<div class="crumb"><a href="#">Lançamento</a>{icon("chevron-right", 14)}<span>Lançamento manual</span></div>
<div class="pg-head" style="margin-bottom:14px"><div><h1 class="t-display">Lançamento manual</h1><div class="meta">Use quando não for possível ler a nota. Ela ficará marcada como <b>lançada manualmente</b>.</div></div><span class="manual-tag">{icon("keyboard", 14)}Manual</span></div>
<div class="mf"><div class="mf-main">
<div class="sec"><h3 class="t-h3">Nota</h3><div class="f4">
<div class="field"><label>Chave de acesso <span style="font-weight:400;color:var(--ink3)">(opcional)</span></label><div class="input"><input value="4226 1079 3794 9100 2399 5500 1003 2104 5511 0298 7710"></div><span class="hint">Com a chave, o sistema tenta buscar o XML depois e completar os dados.</span></div>
<div class="field"><label>Nº da NFD</label><div class="input"><input value="3.210.455"></div></div>
<div class="field"><label>Série</label><div class="input"><input value="1"></div></div>
<div class="field"><label>Emissão</label><div class="input">{icon("calendar", 16)}<input value="10/10/2026"></div></div></div>
<div class="field" style="margin-top:14px"><label>Tipo</label><div class="tipo-pick"><label><input type="radio" name="tp">Falta</label><label class="on"><input type="radio" name="tp" checked>Avaria</label><label><input type="radio" name="tp">Rejeição</label></div></div></div>
<div class="sec"><h3 class="t-h3">Fornecedor e origem</h3><div class="f2">
<div class="field"><label>Fornecedor</label><div class="forn-pick"><div class="fi">{icon("building-2", 18)}</div><div style="flex:1"><b>Metalúrgica Serra Leste</b><div class="t-caption">22.333.444/0001-81 · Filial 1 – Joinville</div></div><button class="btn btn-ghost btn-sm">Trocar</button></div></div>
<div class="field"><label>NF de origem</label><div class="input"><input value="7.902"></div></div></div></div>
<div class="sec"><h3 class="t-h3">Totais</h3><div class="f3">
<div class="field"><label>Volumes</label><div class="input"><input value="8 caixas"></div></div>
<div class="field"><label>Peso bruto</label><div class="input"><input value="42,5"><span class="prefix">kg</span></div></div>
<div class="field"><label>Valor total</label><div class="input"><span class="prefix">R$</span><input value="3.480,00"></div></div></div>
<div class="row" style="margin-top:12px;justify-content:space-between"><span class="t-small" style="color:var(--ink2)">Itens da nota são <b>opcionais</b>.</span><button class="btn btn-secondary btn-sm">{icon("list-plus", 16)}Detalhar itens</button></div></div>
</div>
<aside class="aside"><h3 class="t-h3">Evidências</h3>
<div class="field"><label>Fotos</label><div class="photos"><div class="ph-t">{icon("image", 22)}<span class="stamp">10/10 10:05 · NFD 3.210.455</span></div><div class="ph-add">{icon("image-plus", 18)}<span>Adicionar</span></div></div></div>
<div class="field"><label>Motivo</label><div class="input"><input value="Embalagem danificada"></div></div>
<div class="field"><label>Pallets</label><div class="input"><input value="1"></div></div>
<div class="field"><label>Observações</label><textarea class="ta">Meu DANFE sem resposta da SEFAZ desde as 9h.</textarea></div>
<button class="btn btn-primary" style="height:48px">Lançar nota</button>
<div class="t-caption">Depois de lançar, a nota entra no próximo e-mail do fornecedor ou você envia agora.</div>
</aside></div>'''
    return shell(conteudo, 'Lançamento')


def manual_diff():
    sobre = f'''<div class="overlay"><div class="modal diff">
<div class="ph-row"><span class="t-h3">Completar NFD 3.210.455 com o XML</span><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div>
<p class="t-body" style="color:var(--ink2);margin:8px 0 0">O XML desta nota foi encontrado. Confira as diferenças com o que foi digitado e escolha o que atualizar.</p>
<table><thead><tr><th style="width:40px"></th><th>Campo</th><th>Digitado</th><th>No XML</th></tr></thead><tbody>
<tr><td><input type="checkbox" checked aria-label="Usar XML"></td><td>Valor total</td><td class="old">R$ 3.480,00</td><td class="new">R$ 3.418,20</td></tr>
<tr><td><input type="checkbox" checked aria-label="Usar XML"></td><td>Peso bruto</td><td class="old">42,5 kg</td><td class="new">43,1 kg</td></tr>
<tr><td><input type="checkbox" checked aria-label="Usar XML"></td><td>Itens</td><td class="old">não detalhados</td><td class="new">3 itens</td></tr>
<tr><td><input type="checkbox" checked aria-label="Usar XML"></td><td>Motivo</td><td class="old">Embalagem danificada</td><td class="new">Avaria no transporte</td></tr>
<tr class="same"><td>{icon("check", 14)}</td><td>Fornecedor, NF de origem, tipo, volumes</td><td colspan="2">iguais</td></tr>
</tbody></table>
<div class="row" style="justify-content:flex-end;margin-top:20px"><button class="btn btn-ghost">Manter o digitado</button><button class="btn btn-primary">Atualizar 4 campos</button></div>
</div></div>'''
    return shell('<div class="pg-head"><div><h1 class="t-display">Notas</h1></div></div>', 'Notas', sobre)


# ═════════════════════════════ NOTAS ═════════════════════════════
NOTAS_CSS = '''
.bulk{display:flex;align-items:center;gap:10px;background:var(--navy);color:#fff;border-radius:10px;padding:8px 10px 8px 16px;font-size:.875rem;margin-bottom:12px}
[data-tema="escuro"] .bulk{background:var(--sel)}
.bulk .btn{background:rgba(255,255,255,.1);color:#fff;border-color:transparent}
.bulk .bl{margin-left:auto;background:transparent!important;color:#C9D0F2}
.lt{display:flex;flex-direction:column;height:calc(100% - 66px)}
.tbar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:12px 0}
.tbar .r{margin-left:auto;display:flex;gap:8px;align-items:center}
.tfoot{display:flex;align-items:center;gap:20px;font-size:.875rem;color:var(--ink2);margin-top:12px}
.tfoot .tot{margin-left:auto}.tfoot b{color:var(--ink);font-variant-numeric:tabular-nums}
.manual-i{color:var(--warn);vertical-align:-3px;margin-left:4px}
.kb{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;height:calc(100% - 130px)}
.col{background:var(--surface2);border:var(--border_w) solid var(--line);border-radius:var(--r-l);display:flex;flex-direction:column;min-height:0}
.col-h{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:var(--border_w) solid var(--line)}
.col-h .c{margin-left:auto;font-size:.84rem;color:var(--ink2);font-variant-numeric:tabular-nums}
.col-b{padding:10px;display:flex;flex-direction:column;gap:10px;overflow:hidden}
.kc{background:var(--surface);border:var(--border_w) solid var(--line);border-radius:10px;padding:12px}
.kc .r1{display:flex;justify-content:space-between;align-items:center;gap:8px}
.kc .f{font-weight:600;font-size:.875rem;margin-top:8px}
.kc .r2{display:flex;justify-content:space-between;align-items:center;margin-top:4px;font-size:.84rem;color:var(--ink2);font-variant-numeric:tabular-nums}
.kc .r3{display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:center;margin-top:8px;padding-top:8px;border-top:1px solid var(--line2);font-size:.8rem;color:var(--ink2);font-variant-numeric:tabular-nums}
.kc .r3 b{color:var(--ink);font-weight:600}
.kc .r3 span:last-child{text-align:right}
.kc.sel{box-shadow:0 0 0 2px var(--primary)}
.det{position:absolute;top:0;right:0;bottom:0;width:560px;z-index:10;display:flex;flex-direction:column}
.det-h{padding:18px 22px 0}
.det-h .acts{display:flex;gap:6px}
.det .views{margin-top:14px}
.det-b{flex:1;overflow:hidden;padding:18px 22px;display:flex;flex-direction:column;gap:16px}
.kv2{display:grid;grid-template-columns:repeat(3,1fr);gap:0;border:var(--border_w) solid var(--line);border-radius:var(--r-m);overflow:hidden}
.kv2 div{padding:10px 12px;border-right:1px solid var(--line2);border-bottom:1px solid var(--line2)}
.kv2 div:nth-child(3n){border-right:0}
.kv2 div:nth-last-child(-n+3){border-bottom:0}
.kv2 span{display:block;font-size:.75rem;color:var(--ink3)}
.kv2 b{display:block;font-size:.9rem;margin-top:2px;font-variant-numeric:tabular-nums}
.gal{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.gal .ph-t{width:auto;height:78px}
.det-f{display:flex;gap:8px;padding:14px 22px;border-top:var(--border_w) solid var(--line)}
.scrim2{position:absolute;inset:0;background:rgba(10,14,38,.35);z-index:9}
.cmd-ov{position:absolute;inset:0;background:rgba(10,14,38,.45);z-index:10;display:flex;justify-content:center;padding-top:110px}
.cmdk{width:640px;align-self:flex-start}
.cmdk .q{display:flex;align-items:center;gap:10px;padding:16px 18px;border-bottom:1px solid var(--line);font-size:1.05rem}
.cmdk .q input{border:0;outline:0;background:transparent;flex:1}
.cmdk .grp2{padding:8px}
.cmdk .grp2 .t-label{padding:6px 8px}
.cmdk .it{display:flex;align-items:center;gap:10px;padding:10px 8px;border-radius:8px;font-size:.9rem}
.cmdk .it.on{background:var(--sel)}
.cmdk .it small{margin-left:auto;color:var(--ink3);font-size:.8rem}
.cmdk .ft{display:flex;gap:16px;padding:10px 16px;border-top:1px solid var(--line);font-size:.78rem;color:var(--ink3)}
'''

ROWS = [(3184052, 'avaria', 'Avaria', 'Têxtil Vale Azul Ltda', '11.222.333/0001-81 · F3', 20981, '12/08', 57, 12, 18240.50, 'pendente', 'Pendente', False, 1),
        (3186117, 'rejeicao', 'Rejeição', 'Metalúrgica Serra Leste', '22.333.444/0001-81 · F1', 7745, '21/08', 48, 34, 41892.00, 'pendente', 'Pendente', False, 3),
        (3190288, 'avaria', 'Avaria', 'Casa & Mesa Utilidades', '33.444.555/0001-81 · F3', 115320, '29/08', 40, 6, 3120.75, 'pendente', 'Pendente', False, 1),
        (3191402, 'avaria', 'Avaria', 'Fiação Itajaí S.A.', '44.555.666/0001-81 · F2', 66810, '02/09', 36, 3, 1985.40, 'transf', 'Em Transferência', False, 1),
        (3195530, 'avaria', 'Avaria', 'Cerâmica Alto Vale', '66.777.888/0001-81 · F4', 48211, '11/09', 27, 22, 9874.30, 'pendente', 'Pendente', False, 2),
        (3199447, 'avaria', 'Avaria', 'Têxtil Vale Azul Ltda', '11.222.333/0001-81 · F3', 21005, '18/09', 20, 75, 11283.75, 'pendente', 'Pendente', False, 2),
        (3202880, 'rejeicao', 'Rejeição', 'Fiação Itajaí S.A.', '44.555.666/0001-81 · F2', 67044, '25/09', 13, 18, 22650.90, 'pendente', 'Pendente', False, 2),
        (3204126, 'avaria', 'Avaria', 'Metalúrgica Serra Leste', '22.333.444/0001-81 · F1', 7811, '29/09', 9, 4, 1260.00, 'pendente', 'Pendente', False, 1),
        (3210455, 'avaria', 'Avaria', 'Metalúrgica Serra Leste', '22.333.444/0001-81 · F1', 7902, '10/10', 0, 8, 3480.00, 'pendente', 'Pendente', True, 1)]
SEL = {3184052, 3199447}


def tabela(sel=SEL):
    tr = ''
    for (n, t, tn, f, cnpj, nfo, ent, d, vol, v, s, sn, man, plt) in ROWS:
        cls = ' class="sel"' if n in sel else ''
        mi = f'<span class="manual-i" title="Lançada manualmente">{icon("keyboard", 15)}</span>' if man else ''
        dd = f'<span class="late">{d} d</span>' if d > 30 and s == 'pendente' else f'{d} d'
        tr += (f'<tr{cls}><td style="width:40px"><input type="checkbox"{" checked" if n in sel else ""} aria-label="Selecionar"></td>'
               f'<td><span class="plate">{num(n)}</span>{mi}</td><td><span class="tipo tipo-{t}">{tn}</span></td>'
               f'<td><span class="forn">{f}</span><span class="sub">{cnpj}</span></td><td class="num">{num(nfo)}</td><td class="num">{ent}</td>'
               f'<td class="num">{dd}</td><td class="num">{vol}</td><td class="num">{plt}</td><td class="num">{brl(v)}</td><td><span class="status st-{s}">{sn}</span></td>'
               f'<td style="width:44px"><button class="icon-btn" aria-label="Mais ações">{icon("ellipsis", 16)}</button></td></tr>')
    return (f'<div class="tw" style="flex:1;min-height:0;overflow:hidden"><table class="grid"><thead><tr><th><input type="checkbox" aria-label="Todas"></th><th>NFD</th><th>Tipo</th><th>Fornecedor</th>'
            f'<th class="num">NF origem</th><th class="num">Entrada</th><th class="num"><span class="sort">Parada há {icon("arrow-down", 14)}</span></th><th class="num">Vol.</th><th class="num">Plts</th><th class="num">Valor</th><th>Status</th><th></th></tr></thead><tbody>{tr}</tbody></table></div>')


def cabecalho_notas(seg='tabela'):
    return f'''<div class="pg-head" style="margin-bottom:6px"><div><h1 class="t-display">Notas</h1><div class="meta"><b>128 pendentes</b> · 17 paradas há mais de 30 dias · <b>214 pallets</b> no depósito · <b>R$ 486.312,40</b> aguardando devolução</div></div>
<div class="row"><button class="btn btn-secondary">{icon("download", 16)}Exportar</button><button class="btn btn-primary">{icon("scan-barcode", 16)}Novo lançamento</button></div></div>
<div class="views"><button class="view">Todas<span class="cnt">312</span></button><button class="view on">Pendentes<span class="cnt">128</span></button><button class="view">Paradas<span class="cnt">17</span></button><button class="view">Em transferência<span class="cnt">24</span></button><button class="view">Arquivadas<span class="cnt">46</span></button><button class="view">Avarias · Filial 3<span class="cnt">41</span></button><button class="view" style="color:var(--info)">{icon("plus", 14)}Salvar visão</button></div>
<div class="tbar"><button class="chip on">Status: Pendente ×</button><button class="chip">Tipo: todos {icon("chevron-down", 14)}</button><button class="chip">Fornecedor {icon("chevron-down", 14)}</button><button class="chip">Filial {icon("chevron-down", 14)}</button><button class="chip">Entrada: últimos 90 dias {icon("chevron-down", 14)}</button><button class="chip">Lançamento: todos {icon("chevron-down", 14)}</button>
<div class="r"><div class="seg"><button class="{"on" if seg == "tabela" else ""}">{icon("table-2", 16)}Tabela</button><button class="{"on" if seg == "quadro" else ""}">{icon("square-kanban", 16)}Quadro</button></div><button class="icon-btn" aria-label="Colunas" style="border:var(--border_w) solid var(--line)">{icon("columns-3")}</button></div></div>'''


def notas_lista():
    conteudo = f'''<div class="lt">{cabecalho_notas()}
<div class="bulk"><span><b>2 selecionadas</b> · {brl(29524.25)} · 3 pallets</span><button class="btn btn-sm">{icon("truck", 16)}Programar transferência</button><button class="btn btn-sm">{icon("package-check", 16)}Baixa para venda</button><button class="btn btn-sm">{icon("mail", 16)}Reenviar e-mail</button><button class="btn btn-sm">{icon("printer", 16)}Ficha 002</button><button class="btn btn-sm bl">Limpar seleção</button></div>
{tabela()}
<div class="tfoot"><span>Mostrando <b>1–9</b> de <b>128</b></span><span class="t-caption">{icon("keyboard", 13)} lançada manualmente</span><span class="tot">Total filtrado <b>214 pallets</b> · <b>R$ 486.312,40</b></span><div class="row" style="gap:6px"><button class="btn btn-secondary btn-sm" disabled>Anterior</button><button class="btn btn-secondary btn-sm">Próxima</button></div></div></div>'''
    return shell(conteudo)


def notas_quadro():
    VOLS = {3184052: 12, 3186117: 34, 3190288: 6, 3195530: 22, 3210455: 8, 3191402: 3, 3201015: 9, 3187640: 16, 3205391: 2, 3179922: 7, 3197769: 0, 3193977: 0}
    PLTS = {3184052: 1, 3186117: 3, 3190288: 1, 3195530: 2, 3210455: 1, 3191402: 1, 3201015: 1, 3187640: 2, 3205391: 1, 3179922: 1, 3197769: 0, 3193977: 0}

    def card(n, t, tn, f, v, d, sel=False, man=False):
        vol, plt = VOLS.get(n, 0), PLTS.get(n, 0)
        dd = f'<span class="late">{d} d</span>' if d > 30 else f'{d} d'
        mi = f'<span class="manual-i">{icon("keyboard", 14)}</span>' if man else ''
        return (f'<div class="kc{" sel" if sel else ""}"><div class="r1"><span><span class="plate">{num(n)}</span>{mi}</span><span class="tipo tipo-{t}">{tn}</span></div>'
                f'<div class="f">{f}</div><div class="r2"><span>{brl(v)}</span></div>'
                f'<div class="r3"><span><b>{vol or "—"}</b> cxs</span><span><b>{plt or "—"}</b> plts</span><span>{dd}</span></div></div>')
    cols = [('pendente', 'Pendente', '128', [card(3184052, 'avaria', 'Avaria', 'Têxtil Vale Azul Ltda', 18240.50, 57, True), card(3186117, 'rejeicao', 'Rejeição', 'Metalúrgica Serra Leste', 41892, 48),
                                              card(3190288, 'avaria', 'Avaria', 'Casa & Mesa Utilidades', 3120.75, 40), card(3195530, 'avaria', 'Avaria', 'Cerâmica Alto Vale', 9874.30, 27),
                                              card(3210455, 'avaria', 'Avaria', 'Metalúrgica Serra Leste', 3480, 0, man=True)]),
            ('transf', 'Em Transferência', '24', [card(3191402, 'avaria', 'Avaria', 'Fiação Itajaí S.A.', 1985.40, 36), card(3201015, 'avaria', 'Avaria', 'Casa & Mesa Utilidades', 4410, 16),
                                                  card(3187640, 'rejeicao', 'Rejeição', 'Plásticos Rio Novo', 12880, 22)]),
            ('devolvido', 'Devolvido', '96', [card(3205391, 'avaria', 'Avaria', 'Cerâmica Alto Vale', 688.40, 7), card(3179922, 'avaria', 'Avaria', 'Têxtil Vale Azul Ltda', 5120, 19)]),
            ('arquivada', 'Arquivada', '46', [card(3197769, 'falta', 'Falta', 'Confecções Brisa Sul', 2916, 22), card(3193977, 'falta', 'Falta', 'Plásticos Rio Novo', 742.20, 30)])]
    kb = ''.join(f'<div class="col"><div class="col-h"><span class="status st-{c}">{n}</span><span class="c">{q} notas</span></div><div class="col-b">{"".join(cs)}</div></div>' for c, n, q, cs in cols)
    conteudo = f'<div class="lt">{cabecalho_notas("quadro")}<div class="kb">{kb}</div></div>'
    return shell(conteudo)


def notas_detalhe():
    sobre = f'''<div class="scrim2"></div><aside class="panel det" aria-label="Detalhe da NFD">
<div class="det-h"><div class="ph-row"><div class="row" style="gap:10px"><span class="plate" style="font-size:1.15rem">3.199.447</span><span class="tipo tipo-avaria">Avaria</span><span class="status st-pendente">Pendente</span></div>
<div class="acts"><button class="icon-btn" aria-label="Abrir em página inteira">{icon("external-link", 18)}</button><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div></div>
<div class="t-h2" style="margin-top:12px;color:var(--title)">Têxtil Vale Azul Ltda</div><div class="t-caption" style="margin-top:2px">11.222.333/0001-81 · Filial 3 – Brusque · Comercial: João Lima · NFD emitida em 18/09/2026</div>
<div class="views"><button class="view on">Resumo</button><button class="view">Itens<span class="cnt">1</span></button><button class="view">Anexos<span class="cnt">5</span></button><button class="view">E-mails<span class="cnt">1</span></button><button class="view">Histórico</button></div></div>
<div class="det-b">
<div class="kv2"><div><span>NF de origem</span><b>21.005</b></div><div><span>Devolvido</span><b>100%</b></div><div><span>Valor</span><b>{brl(11283.75)}</b></div>
<div><span>Entrada</span><b>18/09 · 14:20</b></div><div><span>Parada há</span><b>20 dias</b></div><div><span>Prazo do fornecedor</span><b>30 dias</b></div>
<div><span>Volumes</span><b>75 caixas</b></div><div><span>Pallets</span><b>2</b></div><div><span>Peso bruto</span><b>234,0 kg</b></div></div>
<div><div class="t-label" style="margin-bottom:6px">Motivo</div><div class="t-body">Devolução – produto trocado <span class="t-caption">(da NFD)</span><br>Caixas com lacre rompido. <span class="t-caption">(observação do lançamento)</span></div></div>
<div><div class="ph-row" style="margin-bottom:8px"><span class="t-label">Fotos</span><a href="#" class="t-small" style="color:var(--info);font-weight:600">Ver todas</a></div><div class="gal">
<div class="ph-t">{icon("image", 22)}<span class="stamp">18/09 14:20 · 3.199.447</span></div><div class="ph-t">{icon("image", 22)}<span class="stamp">18/09 14:20 · 3.199.447</span></div><div class="ph-t">{icon("image", 22)}<span class="stamp">18/09 14:21 · 3.199.447</span></div><div class="ph-add">{icon("image-plus", 18)}<span>Adicionar</span></div></div></div>
<div><div class="t-label" style="margin-bottom:10px">Últimos eventos</div><ul class="tl">
<li><span class="dot">{icon("mail", 14)}</span><div><b>E-mail de NFD enviado</b><span>18/09 · 14:32 · Ana Souza · para 5 destinatários</span></div></li>
<li><span class="dot">{icon("scan-barcode", 14)}</span><div><b>NFD lançada</b><span>18/09 · 14:20 · Ana Souza · lida pelo código de barras</span></div></li></ul></div>
</div>
<div class="det-f"><button class="btn btn-primary">{icon("truck", 16)}Programar transferência</button><button class="btn btn-secondary">{icon("printer", 16)}Ficha 002</button><button class="icon-btn" aria-label="Mais ações" style="margin-left:auto">{icon("ellipsis")}</button></div>
</aside>'''
    conteudo = f'<div class="lt">{cabecalho_notas()}{tabela({3199447})}</div>'
    return shell(conteudo, 'Notas', sobre)


def notas_busca():
    sobre = f'''<div class="cmd-ov"><div class="pop cmdk"><div class="q">{icon("search")}<input value="vale azul" aria-label="Buscar"><kbd>Esc</kbd></div>
<div class="grp2"><div class="t-label">Notas</div><div class="it on"><span class="plate">3.199.447</span>Avaria · Têxtil Vale Azul Ltda<small>Pendente · 20 d</small></div><div class="it"><span class="plate">3.184.052</span>Avaria · Têxtil Vale Azul Ltda<small>Pendente · 57 d</small></div><div class="it"><span class="plate">3.208.012</span>Falta · Têxtil Vale Azul Ltda<small>Arquivada</small></div></div>
<div class="grp2" style="border-top:1px solid var(--line2)"><div class="t-label">Fornecedores</div><div class="it">{icon("building-2", 16)}Têxtil Vale Azul Ltda<small>11.222.333/0001-81 · 41 notas</small></div></div>
<div class="grp2" style="border-top:1px solid var(--line2)"><div class="t-label">Ações</div><div class="it">{icon("scan-barcode", 16)}Novo lançamento<small><kbd>Alt</kbd> <kbd>L</kbd></small></div><div class="it">{icon("truck", 16)}Nova transferência<small><kbd>Alt</kbd> <kbd>T</kbd></small></div></div>
<div class="ft"><span><kbd>↑</kbd> <kbd>↓</kbd> navegar</span><span><kbd>Enter</kbd> abrir</span><span>Dica: leia o código de barras de um DANFE aqui para abrir a nota</span></div></div></div>'''
    conteudo = f'<div class="lt">{cabecalho_notas()}{tabela(set())}</div>'
    return shell(conteudo, 'Notas', sobre)


if __name__ == '__main__':
    lanc = board('Lançamento',
                 'Rodada 3a · Operação. O fluxo de lançamento de NFDs: tela inicial, leitura em andamento (com problemas e fornecedor novo), prévia dos e-mails, resultado, lançamento manual, o complemento posterior pelo XML e o motivo da rejeição digitado do papel.',
                 [('1 · Tela inicial', 'antes da primeira leitura', lancamento_vazio()),
                  ('2 · Leitura em andamento', 'notas agrupadas por fornecedor; uma aberta com fotos, pallets e comunicado; leituras com problema separadas', lancamento_andamento()),
                  ('3 · Prévia dos e-mails', 'um e-mail por fornecedor, com destinatários, assunto e anexos', lancamento_previa()),
                  ('4 · Resultado', 'o que foi lançado, enviado e o que ficou pendente', lancamento_resultado()),
                  ('5 · Lançamento manual', 'quando não há XML nem leitura; requer permissão', lancamento_manual()),
                  ('6 · Completar com o XML', 'o XML apareceu depois; o usuário escolhe o que atualizar', manual_diff()),
                  ('7 · Rejeição: motivo do papel', 'o motivo da rejeição só está no papel da nota; digitado no lançamento, com os textos já usados como sugestão', lancamento_rejeicao())],
                 LANC_CSS)
    notas = board('Notas',
                  'Rodada 3a · Operação. Lista de notas em tabela e em quadro por status, detalhe da nota no painel lateral e busca rápida (Ctrl+K).',
                  [('1 · Lista em tabela', '2 notas selecionadas com ações em lote; nota lançada manualmente identificada', notas_lista()),
                   ('2 · Quadro por status', 'mesmas notas em colunas; preferência de cada usuário', notas_quadro()),
                   ('3 · Detalhe da nota', 'painel lateral sobre a lista, com abas e ações; pode abrir em página inteira', notas_detalhe()),
                   ('4 · Busca rápida', 'notas, fornecedores e ações num só lugar; também aceita leitura de código', notas_busca())],
                  LANC_CSS + NOTAS_CSS)
    open(f'{OUT}/1-lancamento.html', 'w', encoding='utf-8').write(lanc)
    open(f'{OUT}/2-notas.html', 'w', encoding='utf-8').write(notas)
    print('ok', len(lanc) // 1024, len(notas) // 1024)
