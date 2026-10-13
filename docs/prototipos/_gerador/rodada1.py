"""Rodada 1 de design: três direções visuais (login + lista de notas)."""
import base64
import os
import re
import sys
from html import escape

PK = sys.argv[1]          # pasta com os pacotes extraídos
LOGO = sys.argv[2]        # logo PNG
OUT = sys.argv[3]         # pasta de saída
os.makedirs(OUT, exist_ok=True)

ICONS = f'{PK}/lucide-static-1.52.0/package/icons'


def font_face(family, pkg, prefix, weights):
    css = ''
    for w in weights:
        path = f'{PK}/{pkg}/package/files/{prefix}-latin-{w}-normal.woff2'
        data = base64.b64encode(open(path, 'rb').read()).decode()
        css += (f"@font-face{{font-family:'{family}';font-style:normal;font-weight:{w};font-display:swap;"
                f"src:url(data:font/woff2;base64,{data}) format('woff2')}}\n")
    return css


def icon(name, size=18, cls='i'):
    svg = open(f'{ICONS}/{name}.svg', encoding='utf-8').read()
    svg = re.sub(r'<!--.*?-->', '', svg, flags=re.S).strip()
    inner = re.search(r'>(.*)</svg>', svg, re.S).group(1).strip()
    inner = re.sub(r'\s+', ' ', inner)
    return (f'<svg class="{cls}" width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
            f'stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{inner}</svg>')


LOGO_SRC = 'data:image/png;base64,' + base64.b64encode(open(LOGO, 'rb').read()).decode()


def brl(v):
    return 'R$ ' + f'{v:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.')


def num(v):
    return f'{v:,}'.replace(',', '.')


# ── Dados fictícios ─────────────────────────────────────────────
NOTAS = [
    # nfd, tipo, fornecedor, cnpj, nf origem, entrada, dias, volumes, valor, status, filial
    (3184052, 'Avaria', 'Têxtil Vale Azul Ltda', '11.222.333/0001-81', 20981, '12/08', 57, 12, 18240.50, 'Pendente', 'F3'),
    (3186117, 'Rejeição', 'Metalúrgica Serra Leste', '22.333.444/0001-81', 7745, '21/08', 48, 34, 41892.00, 'Pendente', 'F1'),
    (3190288, 'Avaria', 'Casa & Mesa Utilidades', '33.444.555/0001-81', 115320, '29/08', 40, 6, 3120.75, 'Pendente', 'F3'),
    (3191402, 'Avaria', 'Fiação Itajaí S.A.', '44.555.666/0001-81', 66810, '02/09', 36, 3, 1985.40, 'Em Transferência', 'F2'),
    (3193977, 'Falta', 'Plásticos Rio Novo', '55.666.777/0001-81', 3302, '08/09', 30, 0, 742.20, 'Arquivada', 'F1'),
    (3195530, 'Avaria', 'Cerâmica Alto Vale', '66.777.888/0001-81', 48211, '11/09', 27, 22, 9874.30, 'Pendente', 'F4'),
    (3197769, 'Falta', 'Confecções Brisa Sul', '77.888.999/0001-81', 948, '16/09', 22, 0, 2916.00, 'Arquivada', 'F3'),
    (3199447, 'Avaria', 'Têxtil Vale Azul Ltda', '11.222.333/0001-81', 21005, '18/09', 20, 75, 11283.75, 'Pendente', 'F3'),
    (3201015, 'Avaria', 'Casa & Mesa Utilidades', '33.444.555/0001-81', 115902, '22/09', 16, 9, 4410.00, 'Em Transferência', 'F3'),
    (3202880, 'Rejeição', 'Fiação Itajaí S.A.', '44.555.666/0001-81', 67044, '25/09', 13, 18, 22650.90, 'Pendente', 'F2'),
    (3204126, 'Avaria', 'Metalúrgica Serra Leste', '22.333.444/0001-81', 7811, '29/09', 9, 4, 1260.00, 'Pendente', 'F1'),
    (3205391, 'Avaria', 'Cerâmica Alto Vale', '66.777.888/0001-81', 48390, '01/10', 7, 2, 688.40, 'Devolvido', 'F4'),
    (3206744, 'Avaria', 'Plásticos Rio Novo', '55.666.777/0001-81', 3360, '03/10', 5, 5, 2045.10, 'Pendente', 'F1'),
    (3208012, 'Falta', 'Têxtil Vale Azul Ltda', '11.222.333/0001-81', 21077, '06/10', 2, 0, 518.60, 'Pendente', 'F3'),
]
SELECIONADAS = {3184052, 3199447}
PRAZO = 30   # dias para "parada" (destaque global de exemplo)

NAV = [
    ('Operação', [('scan-barcode', 'Lançamento', None), ('inbox', 'Notas', '128'), ('truck', 'Transferências', '24'),
                  ('clipboard-check', 'Conferência', None)]),
    ('Gestão', [('layout-dashboard', 'Dashboard', None), ('file-text', 'Relatórios', None)]),
    ('Cadastros', [('building-2', 'Fornecedores', '3'), ('users', 'Filiais e comerciais', None)]),
    ('Sistema', [('settings', 'Painel Admin', None)]),
]

VISOES = [('Todas', '312', False), ('Pendentes', '128', True), ('Paradas', '17', False),
          ('Em transferência', '24', False), ('Avarias · Filial 3', '41', False)]


def nav_html(estilo):
    out = ''
    for grupo, itens in NAV:
        out += f'<div class="nav-group"><div class="nav-label">{grupo}</div>'
        for ic, nome, badge in itens:
            ativo = ' is-active' if nome == 'Notas' else ''
            cur = ' aria-current="page"' if ativo else ''
            b = f'<span class="nav-count">{badge}</span>' if badge else ''
            out += f'<a class="nav-item{ativo}" href="#"{cur}>{icon(ic)}<span class="nav-text">{nome}</span>{b}</a>'
        out += '</div>'
    return out


def tipo_html(t):
    return f'<span class="tipo tipo-{t.lower().replace("ç", "c").replace("ã", "a")}">{t}</span>'


def status_html(s):
    k = s.lower().replace(' ', '-').replace('ê', 'e').replace('ã', 'a')
    return f'<span class="status st-{k}"><span class="st-mark" aria-hidden="true"></span>{s}</span>'


def linhas_html(nfd_fmt):
    out = ''
    for (nfd, tipo, forn, cnpj, nfo, ent, dias, vol, valor, st, fil) in NOTAS:
        sel = nfd in SELECIONADAS
        parada = st == 'Pendente' and dias > PRAZO
        cls = ' class="is-selected"' if sel else ''
        dias_cls = 'dias is-late' if parada else 'dias'
        dias_txt = f'{dias} d' if st not in ('Devolvido', 'Arquivada') else '—'
        out += (f'<tr{cls}>'
                f'<td class="c-sel"><input type="checkbox" aria-label="Selecionar NFD {nfd}"{" checked" if sel else ""}></td>'
                f'<td class="c-nfd">{nfd_fmt(nfd)}</td>'
                f'<td>{tipo_html(tipo)}</td>'
                f'<td class="c-forn"><span class="forn">{escape(forn)}</span><span class="cnpj">{cnpj} · {fil}</span></td>'
                f'<td class="num">{num(nfo)}</td>'
                f'<td class="num">{ent}</td>'
                f'<td class="num"><span class="{dias_cls}">{dias_txt}</span></td>'
                f'<td class="num">{vol if vol else "—"}</td>'
                f'<td class="num c-valor">{brl(valor)}</td>'
                f'<td>{status_html(st)}</td>'
                f'<td class="c-more"><button class="icon-btn" aria-label="Mais ações">{icon("ellipsis", 16)}</button></td>'
                f'</tr>')
    return out


def tabela_html(nfd_fmt):
    cab = ('<tr><th class="c-sel"><input type="checkbox" aria-label="Selecionar todas"></th>'
           '<th>NFD</th><th>Tipo</th><th>Fornecedor</th><th class="num">NF origem</th><th class="num">Entrada</th>'
           '<th class="num">Parada há</th><th class="num">Vol.</th><th class="num">Valor</th><th>Status</th><th></th></tr>')
    return f'<table class="grid"><thead>{cab}</thead><tbody>{linhas_html(nfd_fmt)}</tbody></table>'


def lista_html(d):
    """Tela de lista de notas, com marcação comum e ganchos por direção."""
    sel_total = sum(n[8] for n in NOTAS if n[0] in SELECIONADAS)
    visoes = ''.join(
        f'<button class="view{" is-active" if a else ""}" aria-pressed="{str(a).lower()}">{v}<span class="view-count">{c}</span></button>'
        for v, c, a in VISOES)
    return f'''
<div class="app">
  {d.get("topband", "")}
  <aside class="side" aria-label="Menu principal">
    <div class="brand">{d["brand"]}</div>
    <nav>{nav_html(d)}</nav>
    <div class="side-foot">
      <div class="avatar" aria-hidden="true">AS</div>
      <div class="who"><strong>Ana Souza</strong><span>Operação · Matriz</span></div>
      <button class="icon-btn" aria-label="Sair">{icon("log-out", 16)}</button>
    </div>
  </aside>
  <main class="main">
    <header class="top">
      <label class="search">{icon("search", 16)}<input placeholder="Buscar NFD, fornecedor, chave…" aria-label="Busca rápida"><kbd>Ctrl K</kbd></label>
      <div class="top-actions">
        <button class="icon-btn has-dot" aria-label="Notificações, 3 novas">{icon("bell")}</button>
      </div>
    </header>
    <section class="page">
      <div class="page-head">
        {d["title"]}
        <div class="head-actions">
          <button class="btn btn-ghost">{icon("download", 16)}Exportar</button>
          <button class="btn btn-primary">{icon("scan-barcode", 16)}Novo lançamento</button>
        </div>
      </div>
      {d.get("summary", "")}
      <div class="views" role="toolbar" aria-label="Visões salvas">{visoes}<button class="view view-add">{icon("plus", 14)}Salvar visão</button></div>
      <div class="filters">
        <button class="chip is-on">Status: Pendente <span aria-hidden="true">×</span></button>
        <button class="chip">Tipo: todos {icon("chevron-down", 14)}</button>
        <button class="chip">Fornecedor {icon("chevron-down", 14)}</button>
        <button class="chip">Filial {icon("chevron-down", 14)}</button>
        <button class="chip">Entrada: últimos 90 dias {icon("chevron-down", 14)}</button>
        <div class="filters-right">
          <div class="seg" role="group" aria-label="Visualização">
            <button class="seg-btn is-on" aria-pressed="true">{icon("table-2", 16)}Tabela</button>
            <button class="seg-btn" aria-pressed="false">{icon("square-kanban", 16)}Quadro</button>
          </div>
          <button class="icon-btn" aria-label="Colunas">{icon("columns-3")}</button>
        </div>
      </div>
      <div class="bulk" role="region" aria-label="Ações em lote">
        <span class="bulk-count"><strong>2 selecionadas</strong> · {brl(sel_total)}</span>
        <button class="btn btn-sm btn-on-bulk">{icon("truck", 16)}Programar transferência</button>
        <button class="btn btn-sm btn-on-bulk">{icon("package-check", 16)}Baixa para venda</button>
        <button class="btn btn-sm btn-on-bulk">{icon("mail", 16)}Reenviar e-mail</button>
        <button class="btn btn-sm btn-link">Limpar seleção</button>
      </div>
      <div class="table-wrap">{tabela_html(d["nfd_fmt"])}</div>
      <div class="table-foot">
        <span>Mostrando <strong>1–14</strong> de <strong>128</strong> notas pendentes</span>
        <span class="foot-total">Total filtrado <strong>{brl(486312.40)}</strong></span>
        <div class="pager"><button class="btn btn-sm btn-ghost" disabled>Anterior</button><button class="btn btn-sm btn-ghost">Próxima</button></div>
      </div>
    </section>
  </main>
</div>'''


BASE_CSS = '''
*,*::before,*::after{box-sizing:border-box}
html,body{margin:0}
button,input{font:inherit;color:inherit}
button{cursor:pointer}
button:disabled{cursor:not-allowed;opacity:.45}
a{color:inherit;text-decoration:none}
.num{text-align:right;font-variant-numeric:tabular-nums}
.i{flex:none}
.frame{width:1440px;height:900px;overflow:hidden;position:relative;margin:0 auto 48px;border-radius:14px;box-shadow:0 30px 80px -30px rgba(10,15,35,.35),0 2px 6px rgba(10,15,35,.08)}
.board{padding:40px 0 8px}
.board-head{width:1440px;margin:0 auto 22px;display:flex;align-items:baseline;justify-content:space-between;gap:24px}
.board-head h1{margin:0;font-size:28px;line-height:1.15}
.board-head p{margin:6px 0 0;max-width:72ch;line-height:1.55}
.board-cap{width:1440px;margin:0 auto 10px;font-size:13px;letter-spacing:.02em}
.board-head .board-cap{width:auto;margin:0;white-space:nowrap}
.app{display:grid;grid-template-columns:var(--side-w) 1fr;height:100%;position:relative}
.side{display:flex;flex-direction:column;min-height:0}
nav{flex:1;overflow:auto}
.nav-group{margin-top:18px}
.nav-item{display:flex;align-items:center;gap:11px}
.nav-text{flex:1}
.side-foot{display:flex;align-items:center;gap:10px}
.who{display:flex;flex-direction:column;flex:1;min-width:0}
.main{display:flex;flex-direction:column;min-width:0;min-height:0}
.top{display:flex;align-items:center;gap:16px}
.search{display:flex;align-items:center;gap:10px;flex:1;max-width:560px}
.search input{border:0;background:transparent;outline:0;flex:1;min-width:0}
.top-actions{margin-left:auto;display:flex;gap:6px}
.icon-btn{display:inline-grid;place-items:center;border:0;background:transparent;position:relative}
.has-dot::after{content:"";position:absolute;top:7px;right:7px;width:7px;height:7px;border-radius:50%}
.page{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.page-head{display:flex;align-items:flex-end;justify-content:space-between;gap:24px}
.head-actions{display:flex;gap:10px}
.btn{display:inline-flex;align-items:center;gap:8px;white-space:nowrap}
.views{display:flex;gap:4px;flex-wrap:wrap;align-items:center}
.view{display:inline-flex;align-items:center;gap:8px;border:0;background:transparent}
.view-count{font-variant-numeric:tabular-nums}
.filters{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.filters-right{margin-left:auto;display:flex;gap:8px;align-items:center}
.chip{display:inline-flex;align-items:center;gap:6px}
.seg{display:inline-flex}
.seg-btn{display:inline-flex;align-items:center;gap:6px;border:0;background:transparent}
.bulk{display:flex;align-items:center;gap:10px}
.bulk-count{margin-right:6px}
.table-wrap{flex:1;min-height:0;overflow:auto}
.grid{width:100%;border-collapse:separate;border-spacing:0}
.grid th{position:sticky;top:0;z-index:1;text-align:left;white-space:nowrap}
.grid td{white-space:nowrap;vertical-align:middle}
.c-sel{width:44px;text-align:center}
.c-more{width:44px;text-align:right}
.c-forn .forn,.c-forn .cnpj{display:block}
.status{display:inline-flex;align-items:center;gap:7px;white-space:nowrap}
.table-foot{display:flex;align-items:center;gap:24px}
.foot-total{margin-left:auto}
.pager{display:flex;gap:6px}
input[type=checkbox]{width:16px;height:16px;margin:0;cursor:pointer}
.login{height:100%;display:grid}
'''


# ═══════════════════════════════════════════════════════════════
# A · FROTA (pintura dos caminhões Transben)
# ═══════════════════════════════════════════════════════════════
def direcao_frota():
    fonts = (font_face('Barlow', 'fontsource-barlow-5.3.0', 'barlow', [400, 500, 600, 700]) +
             font_face('Barlow Condensed', 'fontsource-barlow-condensed-5.3.0', 'barlow-condensed', [600, 700]))
    css = '''
:root{
  --navy:#17215A; --navy-2:#212D72; --blue:#3B509E; --blue-ink:#2B3C86; --red:#DB1920;
  --bg:#EEF0F5; --surface:#FFFFFF; --ink:#11173A; --ink-2:#4B5373; --ink-3:#6C7391; --line:#DDE1EB; --line-2:#EBEDF3;
  --side-w:252px; --sel:#E9EDFB;
  --late:#B42318; --late-bg:#FEF0EE;
  --font:'Barlow',system-ui,sans-serif; --display:'Barlow Condensed','Barlow',sans-serif;
}
body{background:#C9CEDC;font-family:var(--font);color:var(--ink)}
::selection{background:#CBD4F5;color:var(--ink)}
:focus-visible{outline:2px solid var(--blue);outline-offset:2px}
.board-head h1{font-family:var(--display);font-size:34px;text-transform:uppercase;letter-spacing:.01em}
.board-head p,.board-cap{color:#2A3157}
.frame{background:var(--bg)}
/* faixa de pintura no topo */
.topband{position:absolute;inset:0 0 auto 0;height:4px;background:var(--red);z-index:3}
.side{background:var(--navy);color:#DCE1F5;padding:22px 14px 16px}
.brand{padding:4px 6px 4px}
.brand-plate{display:flex;align-items:center;gap:10px}
.brand-plate img{display:block;height:30px;width:auto;background:#fff;padding:6px 8px;border-radius:6px}
.brand-name{font-family:var(--display);font-weight:700;font-size:15px;letter-spacing:.08em;text-transform:uppercase;color:#fff;line-height:1.1;margin-top:14px}
.brand-sub{font-size:12px;color:#9AA4D4;letter-spacing:.02em}
.nav-label{font-family:var(--display);font-weight:600;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#8790C2;padding:0 10px 6px}
.nav-item{padding:9px 10px;border-radius:8px;font-weight:500;font-size:14.5px;color:#D5DAF2}
.nav-item .i{color:#8F99CF}
.nav-item:hover{background:rgba(255,255,255,.06);color:#fff}
.nav-item.is-active{background:#fff;color:var(--navy);font-weight:600}
.nav-item.is-active .i{color:var(--red)}
.nav-count{font-size:12px;font-variant-numeric:tabular-nums;color:#AEB6E0}
.nav-item.is-active .nav-count{color:var(--blue-ink)}
.side-foot{border-top:1px solid rgba(255,255,255,.12);padding:14px 6px 0;margin-top:10px}
.avatar{width:34px;height:34px;border-radius:50%;background:var(--red);color:#fff;display:grid;place-items:center;font-weight:700;font-size:13px}
.who strong{font-size:14px;color:#fff;font-weight:600}.who span{font-size:12px;color:#9AA4D4}
.side .icon-btn{color:#9AA4D4;width:32px;height:32px;border-radius:8px}
.top{height:64px;padding:0 32px;background:var(--surface);border-bottom:1px solid var(--line)}
.search{height:40px;padding:0 12px;border-radius:8px;background:var(--bg);color:var(--ink-3)}
.search input{color:var(--ink);font-size:14.5px}.search input::placeholder{color:var(--ink-3)}
kbd{font-family:var(--font);font-size:12px;color:var(--ink-3);border:1px solid var(--line);border-radius:5px;padding:1px 6px;background:#fff}
.top .icon-btn{width:40px;height:40px;border-radius:8px;color:var(--ink-2)}
.has-dot::after{background:var(--red);box-shadow:0 0 0 2px #fff}
.page{padding:26px 32px 18px;gap:16px}
.title{margin:0;font-family:var(--display);font-weight:700;font-size:40px;line-height:1;text-transform:uppercase;letter-spacing:.005em;color:var(--navy)}
.title-meta{margin-top:8px;font-size:14.5px;color:var(--ink-2)}
.title-meta strong{color:var(--ink);font-weight:600}
.btn{height:40px;padding:0 16px;border-radius:8px;font-weight:600;font-size:14.5px;border:1px solid transparent}
.btn-primary{background:var(--navy);color:#fff}
.btn-primary:hover{background:var(--navy-2)}
.btn-ghost{background:#fff;border-color:var(--line);color:var(--ink)}
.btn-sm{height:34px;padding:0 12px;font-size:13.5px}
.views{border-bottom:1px solid var(--line);gap:2px}
.view{padding:10px 14px 12px;font-weight:600;font-size:14.5px;color:var(--ink-2);position:relative}
.view-count{font-size:12.5px;color:var(--ink-3);font-weight:500;background:var(--line-2);padding:1px 7px;border-radius:999px}
.view.is-active{color:var(--navy)}
.view.is-active::after{content:"";position:absolute;left:10px;right:10px;bottom:-1px;height:3px;background:var(--red);border-radius:3px 3px 0 0}
.view.is-active .view-count{background:var(--navy);color:#fff}
.view-add{color:var(--blue-ink);font-weight:500}
.chip{height:34px;padding:0 12px;border-radius:8px;border:1px solid var(--line);background:#fff;font-size:13.5px;font-weight:500;color:var(--ink-2)}
.chip.is-on{background:var(--navy);border-color:var(--navy);color:#fff}
.seg{border:1px solid var(--line);border-radius:8px;background:#fff;padding:3px}
.seg-btn{height:28px;padding:0 10px;border-radius:6px;font-size:13.5px;font-weight:600;color:var(--ink-2)}
.seg-btn.is-on{background:var(--bg);color:var(--navy)}
.filters .icon-btn{width:36px;height:36px;border:1px solid var(--line);border-radius:8px;background:#fff;color:var(--ink-2)}
.bulk{background:var(--navy);color:#fff;border-radius:10px;padding:8px 10px 8px 16px;font-size:14px}
.bulk-count{color:#C9D0F2}.bulk-count strong{color:#fff}
.btn-on-bulk{background:rgba(255,255,255,.1);color:#fff}
.btn-on-bulk:hover{background:rgba(255,255,255,.18)}
.btn-link{background:transparent;color:#C9D0F2;margin-left:auto}
.table-wrap{background:var(--surface);border:1px solid var(--line);border-radius:12px}
.grid{font-size:14px}
.grid th{background:#F6F7FA;font-family:var(--display);font-weight:600;font-size:12.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--ink-3);padding:11px 12px;border-bottom:1px solid var(--line)}
.grid th.num{text-align:right}
.grid td{padding:9px 12px;border-bottom:1px solid var(--line-2);height:56px}
.grid tbody tr:hover td{background:#F8F9FC}
.grid tr.is-selected td{background:var(--sel)}
input[type=checkbox]{accent-color:var(--navy)}
/* placa da frota */
.c-nfd .plate{display:inline-block;font-family:var(--display);font-weight:700;font-size:16px;letter-spacing:.04em;color:var(--navy);border:1.5px solid var(--navy);border-radius:5px;padding:2px 7px 1px;font-variant-numeric:tabular-nums;background:#fff}
.forn{font-weight:600;color:var(--ink)}
.cnpj{font-size:12.5px;color:var(--ink-3);font-variant-numeric:tabular-nums;margin-top:2px}
.tipo{display:inline-block;font-family:var(--display);font-weight:600;font-size:13.5px;letter-spacing:.06em;text-transform:uppercase}
.tipo-avaria{color:#A15C07}.tipo-falta{color:#1D4ED8}.tipo-rejeicao{color:#B42318}
.dias{font-weight:500;color:var(--ink-2)}
.dias.is-late{color:var(--late);background:var(--late-bg);padding:3px 8px;border-radius:6px;font-weight:700}
.c-valor{font-weight:600}
.status{font-size:13.5px;font-weight:600;padding:4px 10px 4px 8px;border-radius:999px}
.st-mark{width:8px;height:8px;border-radius:50%;background:currentColor}
.st-pendente{background:#EAF0FF;color:#2846A8}
.st-em-transferencia{background:#E6F6F4;color:#0F766E}
.st-devolvido{background:#E8F6EC;color:#1E7A3C}
.st-arquivada{background:#EFF0F4;color:#555C77}
.c-more .icon-btn{width:32px;height:32px;border-radius:8px;color:var(--ink-3)}
.table-foot{font-size:14px;color:var(--ink-2)}
.table-foot strong{color:var(--ink);font-variant-numeric:tabular-nums}
/* ── login ── */
.login{grid-template-columns:1.25fr 1fr;background:#fff}
.login-art{position:relative;background:var(--navy);overflow:hidden;color:#fff;padding:56px 72px 120px;display:flex;flex-direction:column;justify-content:center}
.login-art .topband{height:6px}
.livery-band{position:absolute;left:0;right:0;bottom:0;height:10px;background:var(--red)}
.art-logo{position:absolute;left:72px;top:48px}
.art-logo img{display:block;height:72px;width:auto;background:#fff;padding:14px 18px;border-radius:10px}
.art-foot{position:absolute;left:72px;bottom:44px;font-size:13.5px;color:#8F99CF;letter-spacing:.01em}
.fleet{display:inline-flex;align-items:center;gap:12px;font-family:var(--display);font-weight:600;font-size:16px;letter-spacing:.16em;text-transform:uppercase;color:#C3CAF0}
.fleet .plate{color:#fff;border:1.5px solid #fff;border-radius:5px;padding:2px 8px 1px;letter-spacing:.06em}
.login-art h2{margin:26px 0 0;font-family:var(--display);font-weight:700;font-size:72px;line-height:.94;text-transform:uppercase;max-width:12ch}
.login-art p{margin:18px 0 0;font-size:17px;line-height:1.5;color:#C3CAF0;max-width:38ch}
.login-form{position:relative;display:flex;align-items:center;justify-content:center;padding:0 64px}
.login-box{width:100%;max-width:420px;text-align:center}
.login-form h3{margin:0;font-family:var(--display);font-weight:700;font-size:36px;text-transform:uppercase;color:var(--navy)}
.login-form p{margin:10px auto 0;font-size:16px;line-height:1.55;color:var(--ink-2);max-width:40ch}
.g-btn{width:100%;margin-top:30px;height:52px;border-radius:10px;border:1.5px solid var(--navy);background:#fff;display:flex;align-items:center;justify-content:center;gap:12px;font-weight:600;font-size:16px;color:var(--navy)}
.g-btn:hover{background:var(--navy);color:#fff}
.login-note{margin-top:22px;font-size:13.5px;color:var(--ink-3);line-height:1.5}
.login-foot{position:absolute;left:96px;bottom:44px;font-size:12.5px;color:var(--ink-3)}
'''
    d = {
        'nfd_fmt': lambda n: f'<span class="plate">{num(n)}</span>',
        'topband': '<div class="topband" aria-hidden="true"></div>',
        'brand': (f'<div class="brand-plate"><img src="{LOGO_SRC}" alt="Transben"></div>'
                  '<div class="brand-name">Controle de devoluções</div><div class="brand-sub">Base Barra Velha</div>'),
        'title': ('<div><h1 class="title">Notas</h1>'
                  '<div class="title-meta"><strong>128 pendentes</strong> · 17 paradas há mais de 30 dias · '
                  '<strong>R$ 486.312,40</strong> em mercadoria aguardando devolução</div></div>'),
    }
    login = f'''
<div class="login">
  <div class="login-art">
    <div class="topband" aria-hidden="true"></div>
    <div class="art-logo"><img src="{LOGO_SRC}" alt="Transben Transportes"></div>
    <div class="fleet"><span class="plate">BR-101</span>Base Barra Velha · km 83</div>
    <h2>Controle de devoluções</h2>
    <p>Lançamento de NFDs, transferências para as filiais e devolução aos fornecedores, num só lugar.</p>
    <div class="art-foot">RMS Transben · ambiente de produção</div>
    <div class="livery-band" aria-hidden="true"></div>
  </div>
  <div class="login-form">
    <div class="login-box">
    <h3>Entrar</h3>
    <p>Use a conta Google cadastrada pelo administrador.</p>
    <button class="g-btn">{GOOGLE}Entrar com Google</button>
    <div class="login-note">Acesso restrito à equipe da Matriz. Se o seu e-mail não estiver cadastrado, fale com o administrador do sistema.</div>
    </div>
  </div>
</div>'''
    return 'A · Frota', fonts + css, login, lista_html(d)


# ═══════════════════════════════════════════════════════════════
# B · ETIQUETA (etiqueta sorter + formulário do DANFE)
# ═══════════════════════════════════════════════════════════════
def direcao_etiqueta():
    fonts = (font_face('Plex Cond', 'fontsource-ibm-plex-sans-condensed-5.3.0', 'ibm-plex-sans-condensed', [400, 500, 600, 700]) +
             font_face('Plex Mono', 'fontsource-ibm-plex-mono-5.3.0', 'ibm-plex-mono', [400, 500, 600]))
    css = '''
:root{
  --paper:#FFFFFF; --stock:#ECEAE3; --ink:#121212; --ink-2:#45443F; --ink-3:#6B6962; --rule:#1C1C1C; --hair:#D6D3CA; --hair-2:#E8E6DF;
  --red:#DB1920; --side-w:244px; --sel:#FFF3C4;
  --font:'Plex Cond',system-ui,sans-serif; --mono:'Plex Mono',ui-monospace,monospace;
}
body{background:#D9D6CC;font-family:var(--font);color:var(--ink)}
::selection{background:var(--ink);color:#fff}
:focus-visible{outline:2px solid var(--red);outline-offset:2px}
.board-head h1{font-size:30px;font-weight:700;text-transform:uppercase;letter-spacing:.02em}
.board-head p,.board-cap{color:#2F2E2A}
.frame{background:var(--stock)}
.side{background:var(--paper);border-right:1.5px solid var(--rule);padding:0 0 14px}
.brand{border-bottom:1.5px solid var(--rule)}
.brand-band{background:var(--ink);color:#fff;font-weight:700;font-size:15px;letter-spacing:.06em;text-transform:uppercase;padding:9px 16px 8px}
.brand-plate{padding:14px 16px 12px;display:flex;align-items:center;justify-content:space-between}
.brand-plate img{height:26px;width:auto;display:block}
.brand-field{padding:0 16px 12px;display:grid;grid-template-columns:1fr 1fr;gap:0;border-top:1px solid var(--hair)}
.field-l{font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3);padding-top:7px}
.field-v{font-family:var(--mono);font-size:12.5px;font-weight:500}
nav{padding:0 10px}
.nav-label{font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--ink-3);padding:0 8px 6px;border-bottom:1px solid var(--hair);margin:0 0 4px}
.nav-item{padding:8px 8px;font-size:14.5px;font-weight:500;color:var(--ink-2);border-radius:2px}
.nav-item .i{color:var(--ink-3)}
.nav-item:hover{background:var(--stock);color:var(--ink)}
.nav-item.is-active{background:var(--ink);color:#fff;font-weight:600}
.nav-item.is-active .i{color:#fff}
.nav-count{font-family:var(--mono);font-size:12px;color:var(--ink-3)}
.nav-item.is-active .nav-count{color:#fff}
.side-foot{border-top:1.5px solid var(--rule);margin:10px 0 0;padding:12px 16px 0}
.avatar{width:32px;height:32px;border:1.5px solid var(--ink);display:grid;place-items:center;font-weight:700;font-size:13px}
.who strong{font-size:14px;font-weight:600}.who span{font-size:12px;color:var(--ink-3)}
.side .icon-btn{width:30px;height:30px;color:var(--ink-2)}
.top{height:58px;padding:0 28px;background:var(--paper);border-bottom:1.5px solid var(--rule)}
.search{height:38px;padding:0 10px;border:1px solid var(--rule);background:#fff;color:var(--ink-3)}
.search input{font-size:14.5px;color:var(--ink)}.search input::placeholder{color:var(--ink-3)}
kbd{font-family:var(--mono);font-size:11.5px;color:var(--ink-2);border:1px solid var(--hair);padding:1px 6px}
.top .icon-btn{width:38px;height:38px;color:var(--ink)}
.has-dot::after{background:var(--red);border-radius:0}
.page{padding:22px 28px 16px;gap:14px}
.title{margin:0;background:var(--ink);color:#fff;display:inline-block;font-weight:700;font-size:30px;letter-spacing:.04em;text-transform:uppercase;padding:6px 14px 4px;line-height:1.1}
.btn{height:38px;padding:0 14px;border-radius:2px;font-weight:600;font-size:14.5px;border:1.5px solid var(--rule);background:#fff;color:var(--ink)}
.btn-primary{background:var(--ink);color:#fff}
.btn-primary:hover{background:#2C2C2C}
.btn-ghost:hover{background:var(--stock)}
.btn-sm{height:32px;padding:0 10px;font-size:13.5px}
/* resumo em campos de formulário (DANFE) */
.summary{display:grid;grid-template-columns:repeat(5,1fr);border:1.5px solid var(--rule);background:var(--paper)}
.sf{padding:7px 12px 9px;border-right:1px solid var(--rule)}
.sf:last-child{border-right:0}
.sf .field-l{padding:0}
.sf .sv{font-family:var(--mono);font-size:22px;font-weight:500;margin-top:3px;letter-spacing:-.01em;font-variant-numeric:tabular-nums}
.sf.alert .sv{color:var(--red)}
.views{gap:0;border:1.5px solid var(--rule);background:var(--paper);align-self:flex-start}
.view{padding:7px 14px;font-weight:600;font-size:13.5px;text-transform:uppercase;letter-spacing:.05em;color:var(--ink-2);border-right:1px solid var(--hair)}
.view-count{font-family:var(--mono);font-size:12px;color:var(--ink-3);letter-spacing:0}
.view.is-active{background:var(--ink);color:#fff}
.view.is-active .view-count{color:#fff}
.view-add{border-right:0;color:var(--ink);text-transform:none;letter-spacing:0}
.chip{height:32px;padding:0 10px;border:1px solid var(--rule);background:#fff;font-size:13.5px;font-weight:500;color:var(--ink-2)}
.chip.is-on{background:var(--sel);border-color:var(--ink);color:var(--ink);font-weight:600}
.seg{border:1px solid var(--rule);background:#fff}
.seg-btn{height:30px;padding:0 10px;font-size:13.5px;font-weight:600;color:var(--ink-2)}
.seg-btn.is-on{background:var(--ink);color:#fff}
.filters .icon-btn{width:32px;height:32px;border:1px solid var(--rule);background:#fff}
.bulk{border:1.5px solid var(--rule);background:var(--sel);padding:6px 8px 6px 12px;font-size:14px}
.bulk-count strong{font-weight:700}
.btn-on-bulk{background:#fff}
.btn-link{border-color:transparent;background:transparent;margin-left:auto;text-decoration:underline;text-underline-offset:3px}
.table-wrap{background:var(--paper);border:1.5px solid var(--rule)}
.grid{font-size:14px}
.grid th{background:var(--paper);font-size:10.5px;letter-spacing:.09em;text-transform:uppercase;color:var(--ink-3);font-weight:600;padding:8px 10px 7px;border-bottom:1.5px solid var(--rule);border-right:1px solid var(--hair)}
.grid th:last-child{border-right:0}
.grid th.num{text-align:right}
.grid td{padding:8px 10px;border-bottom:1px solid var(--hair);border-right:1px solid var(--hair-2);height:52px}
.grid td:last-child{border-right:0}
.grid tbody tr:hover td{background:#FAF9F5}
.grid tr.is-selected td{background:var(--sel)}
input[type=checkbox]{accent-color:var(--ink)}
.c-nfd{font-family:var(--mono);font-weight:600;font-size:14.5px;letter-spacing:-.01em}
.num{font-family:var(--mono);font-size:13.5px}
.forn{font-weight:600;font-size:14.5px}
.cnpj{font-family:var(--mono);font-size:11.5px;color:var(--ink-3);margin-top:1px}
.tipo{display:inline-block;font-weight:700;font-size:12.5px;letter-spacing:.07em;text-transform:uppercase;padding:2px 7px 1px;border:1.5px solid currentColor}
.tipo-avaria{color:#9A4A00}.tipo-falta{color:#1D3FAF}.tipo-rejeicao{color:#B3141A}
.dias{font-family:var(--mono)}
.dias.is-late{background:var(--red);color:#fff;padding:2px 6px;font-weight:600}
.c-valor{font-weight:600}
/* status como campo marcado da Ficha 002 */
.status{font-size:13.5px;font-weight:600;text-transform:uppercase;letter-spacing:.04em}
.st-mark{width:13px;height:13px;border:1.5px solid var(--ink);background:currentColor;box-shadow:inset 0 0 0 2px #fff}
.st-pendente{color:#1D3FAF}.st-em-transferencia{color:#0B6B63}.st-devolvido{color:#1D6B33}.st-arquivada{color:#6B6962}
.status{color:var(--ink)}
.st-pendente .st-mark{background:#2949C0}.st-em-transferencia .st-mark{background:#0B7A70}.st-devolvido .st-mark{background:#1F7A3A}.st-arquivada .st-mark{background:#fff}
.c-more .icon-btn{width:30px;height:30px;color:var(--ink-2)}
.table-foot{font-size:14px;color:var(--ink-2)}
.table-foot strong{font-family:var(--mono);color:var(--ink);font-weight:600}
/* ── login ── */
.login{background:var(--stock);place-items:center;grid-template-columns:1fr}
.label-card{width:500px;background:var(--paper);border:1.5px solid var(--rule);box-shadow:0 24px 50px -24px rgba(0,0,0,.35),0 2px 4px rgba(0,0,0,.06)}
.label-top{display:flex;justify-content:space-between;align-items:center;padding:18px 22px}
.label-top img{height:34px;width:auto;display:block}
.label-top .field-v{font-size:12px;color:var(--ink-3);text-align:right;line-height:1.5}
.cut{border-top:1.5px dashed var(--ink-3);margin:0 22px;position:relative}
.cut span{position:absolute;top:-9px;left:0;background:var(--paper);padding-right:8px;font-size:11px;color:var(--ink-3);letter-spacing:.02em}
.band{background:var(--ink);color:#fff;margin:22px 0 0;padding:10px 22px 8px;font-weight:700;font-size:30px;letter-spacing:.03em;text-transform:uppercase;line-height:1.05}
.band small{display:block;font-size:15px;font-weight:600;letter-spacing:.06em;margin-top:2px}
.label-body{padding:18px 22px 22px}
.label-body .grid2{display:grid;grid-template-columns:1fr 1fr;border:1px solid var(--rule)}
.label-body .grid2>div{padding:6px 10px 8px}
.label-body .grid2>div+div{border-left:1px solid var(--rule)}
.g-btn{margin-top:18px;width:100%;height:52px;border:1.5px solid var(--rule);background:var(--ink);color:#fff;display:flex;align-items:center;justify-content:center;gap:12px;font-weight:600;font-size:16px}
.g-btn svg{background:#fff;padding:3px;box-sizing:content-box}
.g-btn:hover{background:#2C2C2C}
.login-note{margin-top:14px;font-size:13.5px;color:var(--ink-2);line-height:1.5}
'''
    d = {
        'nfd_fmt': lambda n: num(n),
        'brand': (f'<div class="brand-band">Controle de devoluções</div>'
                  f'<div class="brand-plate"><img src="{LOGO_SRC}" alt="Transben"></div>'
                  '<div class="brand-field"><div><div class="field-l">Base</div><div class="field-v">BARRA VELHA</div></div>'
                  '<div><div class="field-l">Rodovia</div><div class="field-v">BR-101 KM 83</div></div></div>'),
        'title': '<div><h1 class="title">Notas</h1></div>',
        'summary': ('<div class="summary" role="group" aria-label="Resumo">'
                    '<div class="sf"><div class="field-l">Pendentes</div><div class="sv">128</div></div>'
                    '<div class="sf alert"><div class="field-l">Paradas há mais de 30 dias</div><div class="sv">17</div></div>'
                    '<div class="sf"><div class="field-l">Em transferência</div><div class="sv">24</div></div>'
                    '<div class="sf"><div class="field-l">Volumes no depósito</div><div class="sv">1.842</div></div>'
                    '<div class="sf"><div class="field-l">Valor aguardando devolução</div><div class="sv">R$ 486.312,40</div></div>'
                    '</div>'),
    }
    login = f'''
<div class="login">
  <div class="label-card">
    <div class="label-top"><img src="{LOGO_SRC}" alt="Transben Transportes"><div class="field-v">BASE BARRA VELHA<br>BR-101 · KM 83</div></div>
    <div class="band">Controle de devoluções<small>Logística reversa · Havan → fornecedores</small></div>
    <div class="label-body">
      <div class="grid2"><div><div class="field-l">Acesso</div><div class="field-v">EQUIPE DA MATRIZ</div></div><div><div class="field-l">Autenticação</div><div class="field-v">CONTA GOOGLE</div></div></div>
      <button class="g-btn">{GOOGLE}Entrar com Google</button>
      <div class="login-note">Só entra quem foi cadastrado pelo administrador. Se o seu e-mail não estiver na lista, fale com ele.</div>
    </div>
    <div class="cut"><span>RMS Transben · ambiente de produção</span></div>
    <div style="height:18px"></div>
  </div>
</div>'''
    return 'B · Etiqueta', fonts + css, login, lista_html(d)


# ═══════════════════════════════════════════════════════════════
# C · PADRÃO DE MERCADO (canon)
# ═══════════════════════════════════════════════════════════════
def direcao_padrao():
    fonts = font_face('Inter', 'fontsource-inter-5.3.0', 'inter', [400, 500, 600, 700])
    css = '''
:root{
  --bg:#FAFAFB; --surface:#FFFFFF; --ink:#18181B; --ink-2:#52525B; --ink-3:#71717A; --line:#E4E4E7; --line-2:#F0F0F2;
  --primary:#3B509E; --primary-2:#33468C; --sel:#EEF1FB; --side-w:240px;
  --font:'Inter',system-ui,sans-serif;
}
body{background:#E7E7EA;font-family:var(--font);color:var(--ink);font-feature-settings:"cv11","ss01"}
::selection{background:#D9DFF6}
:focus-visible{outline:2px solid var(--primary);outline-offset:2px}
.board-head h1{font-size:26px;font-weight:600;letter-spacing:-.02em}
.board-head p,.board-cap{color:#3F3F46}
.frame{background:var(--bg)}
.side{background:var(--surface);border-right:1px solid var(--line);padding:18px 12px 14px}
.brand{padding:2px 8px 6px}
.brand img{height:28px;width:auto;display:block}
.brand-sub{margin-top:10px;font-size:13px;font-weight:600;color:var(--ink)}
.nav-label{font-size:12px;font-weight:500;color:var(--ink-3);padding:0 8px 6px}
.nav-item{padding:7px 8px;border-radius:6px;font-size:14px;font-weight:500;color:var(--ink-2)}
.nav-item .i{color:var(--ink-3)}
.nav-item:hover{background:var(--line-2);color:var(--ink)}
.nav-item.is-active{background:var(--line-2);color:var(--ink)}
.nav-item.is-active .i{color:var(--primary)}
.nav-count{font-size:12px;color:var(--ink-3);font-variant-numeric:tabular-nums}
.side-foot{border-top:1px solid var(--line);padding:12px 8px 0;margin-top:8px}
.avatar{width:30px;height:30px;border-radius:50%;background:#E0E5F7;color:var(--primary);display:grid;place-items:center;font-weight:600;font-size:12px}
.who strong{font-size:13.5px;font-weight:600}.who span{font-size:12px;color:var(--ink-3)}
.side .icon-btn{width:30px;height:30px;border-radius:6px;color:var(--ink-3)}
.top{height:56px;padding:0 28px;background:var(--surface);border-bottom:1px solid var(--line)}
.search{height:36px;padding:0 10px;border:1px solid var(--line);border-radius:8px;background:#fff;color:var(--ink-3)}
.search input{font-size:14px;color:var(--ink)}.search input::placeholder{color:var(--ink-3)}
kbd{font-family:var(--font);font-size:11.5px;color:var(--ink-3);border:1px solid var(--line);border-radius:4px;padding:0 5px}
.top .icon-btn{width:36px;height:36px;border-radius:8px;color:var(--ink-2)}
.has-dot::after{background:#DC2626;box-shadow:0 0 0 2px #fff}
.page{padding:24px 28px 16px;gap:14px}
.title{margin:0;font-size:24px;font-weight:600;letter-spacing:-.02em}
.title-meta{margin-top:4px;font-size:14px;color:var(--ink-3)}
.btn{height:36px;padding:0 14px;border-radius:8px;font-weight:500;font-size:14px;border:1px solid var(--line);background:#fff;color:var(--ink)}
.btn-primary{background:var(--primary);border-color:var(--primary);color:#fff}
.btn-primary:hover{background:var(--primary-2)}
.btn-sm{height:30px;padding:0 10px;font-size:13px}
.views{gap:2px;background:var(--line-2);padding:3px;border-radius:9px;align-self:flex-start}
.view{padding:5px 11px;border-radius:7px;font-size:13.5px;font-weight:500;color:var(--ink-2)}
.view-count{font-size:12px;color:var(--ink-3)}
.view.is-active{background:#fff;color:var(--ink);box-shadow:0 1px 2px rgba(0,0,0,.08)}
.view-add{color:var(--ink-3)}
.chip{height:30px;padding:0 10px;border:1px dashed #D4D4D8;border-radius:8px;background:#fff;font-size:13px;font-weight:500;color:var(--ink-2)}
.chip.is-on{border-style:solid;border-color:#C7CEEA;background:var(--sel);color:var(--primary)}
.seg{border:1px solid var(--line);border-radius:8px;background:#fff;padding:2px}
.seg-btn{height:26px;padding:0 9px;border-radius:6px;font-size:13px;font-weight:500;color:var(--ink-2)}
.seg-btn.is-on{background:var(--line-2);color:var(--ink)}
.filters .icon-btn{width:32px;height:32px;border:1px solid var(--line);border-radius:8px;background:#fff;color:var(--ink-2)}
.bulk{border:1px solid #C7CEEA;background:var(--sel);border-radius:10px;padding:6px 8px 6px 14px;font-size:13.5px;color:var(--ink-2)}
.bulk-count strong{color:var(--ink)}
.btn-link{border-color:transparent;background:transparent;margin-left:auto;color:var(--ink-2)}
.table-wrap{background:var(--surface);border:1px solid var(--line);border-radius:10px}
.grid{font-size:13.5px}
.grid th{background:#fff;font-size:12.5px;font-weight:500;color:var(--ink-3);padding:10px 12px;border-bottom:1px solid var(--line)}
.grid th.num{text-align:right}
.grid td{padding:8px 12px;border-bottom:1px solid var(--line-2);height:52px}
.grid tbody tr:hover td{background:#FAFAFB}
.grid tr.is-selected td{background:var(--sel)}
input[type=checkbox]{accent-color:var(--primary)}
.c-nfd{font-weight:600;font-variant-numeric:tabular-nums}
.forn{font-weight:500}
.cnpj{font-size:12px;color:var(--ink-3);font-variant-numeric:tabular-nums;margin-top:1px}
.tipo{display:inline-block;font-size:12.5px;font-weight:500;padding:2px 8px;border-radius:6px;border:1px solid}
.tipo-avaria{color:#9A4A00;background:#FFF7ED;border-color:#FED7AA}.tipo-falta{color:#1D4ED8;background:#EFF6FF;border-color:#BFDBFE}.tipo-rejeicao{color:#B91C1C;background:#FEF2F2;border-color:#FECACA}
.dias{color:var(--ink-2)}
.dias.is-late{color:#B91C1C;font-weight:600}
.c-valor{font-weight:500}
.status{font-size:12.5px;font-weight:500;color:var(--ink-2)}
.st-mark{width:7px;height:7px;border-radius:50%}
.st-pendente .st-mark{background:#3B82F6}.st-em-transferencia .st-mark{background:#14B8A6}.st-devolvido .st-mark{background:#22C55E}.st-arquivada .st-mark{background:#A1A1AA}
.c-more .icon-btn{width:28px;height:28px;border-radius:6px;color:var(--ink-3)}
.table-foot{font-size:13.5px;color:var(--ink-3)}
.table-foot strong{color:var(--ink);font-weight:600;font-variant-numeric:tabular-nums}
/* ── login ── */
.login{background:var(--bg);place-items:center;grid-template-columns:1fr}
.l-card{width:400px;background:#fff;border:1px solid var(--line);border-radius:14px;padding:36px 36px 30px;box-shadow:0 12px 32px -16px rgba(24,24,27,.18)}
.l-card img{height:36px;width:auto;display:block}
.l-card h3{margin:28px 0 0;font-size:22px;font-weight:600;letter-spacing:-.02em}
.l-card p{margin:8px 0 0;font-size:14.5px;line-height:1.55;color:var(--ink-3)}
.g-btn{margin-top:24px;width:100%;height:44px;border:1px solid var(--line);border-radius:9px;background:#fff;display:flex;align-items:center;justify-content:center;gap:10px;font-weight:500;font-size:14.5px}
.g-btn:hover{background:var(--bg)}
.login-note{margin-top:18px;font-size:12.5px;color:var(--ink-3);line-height:1.5;text-align:center}
'''
    d = {
        'nfd_fmt': lambda n: num(n),
        'brand': f'<img src="{LOGO_SRC}" alt="Transben"><div class="brand-sub">Controle de devoluções</div>',
        'title': ('<div><h1 class="title">Notas</h1>'
                  '<div class="title-meta">128 pendentes · 17 paradas há mais de 30 dias · R$ 486.312,40 aguardando devolução</div></div>'),
    }
    login = f'''
<div class="login">
  <div class="l-card">
    <img src="{LOGO_SRC}" alt="Transben Transportes">
    <h3>Entrar no Controle de Devoluções</h3>
    <p>Use a conta Google cadastrada pelo administrador.</p>
    <button class="g-btn">{GOOGLE}Entrar com Google</button>
    <div class="login-note">Acesso restrito à equipe da Matriz.</div>
  </div>
</div>'''
    return 'C · Padrão de mercado', fonts + css, login, lista_html(d)


# Logotipo "G" do Google (marca oficial de botão de login)
GOOGLE = ('<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">'
          '<path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>'
          '<path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>'
          '<path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>'
          '<path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>')

DESCRICOES = {
    'A · Frota': ('A pintura dos caminhões Transben levada para a tela: azul-marinho de baú, faixa vermelha, letreiro condensado e o número da NFD como placa de frota.',
                  'Proposta principal'),
    'B · Etiqueta': ('A etiqueta sorter e o formulário do DANFE: papel branco, tinta preta, faixas invertidas, campos com rótulos pequenos e o status como o quadrado marcado da Ficha 002.',
                     'Alternativa forte'),
    'C · Padrão de mercado': ('O padrão de sistemas administrativos modernos, feito com capricho: neutro, claro, cantos arredondados, azul da Transben como cor de ação.',
                              'Caminho seguro'),
}

ARQ = {'A · Frota': 'a-frota', 'B · Etiqueta': 'b-etiqueta', 'C · Padrão de mercado': 'c-padrao'}

for fn in (direcao_frota, direcao_etiqueta, direcao_padrao):
    nome, css, login, lista = fn()
    desc, papel = DESCRICOES[nome]
    html = f'''<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Rodada 1 · {nome}</title>
<style>{BASE_CSS}{css}</style></head>
<body>
<div class="board">
  <div class="board-head"><div><h1>{nome}</h1><p>{desc}</p></div><div class="board-cap">{papel} · rodada 1 de design</div></div>
  <div class="board-cap">Tela de login</div>
  <div class="frame" id="login">{login}</div>
  <div class="board-cap">Lista de notas · 2 notas selecionadas, filtro "Pendente", destaque de notas paradas há mais de 30 dias</div>
  <div class="frame" id="lista">{lista}</div>
</div>
</body></html>'''
    open(f'{OUT}/{ARQ[nome]}.html', 'w', encoding='utf-8').write(html)
    print(nome, round(len(html) / 1024), 'KB')
