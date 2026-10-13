"""Rodada 3b (Cadastros): fornecedores, filiais, comerciais, e-mails fixos e empresas emissoras."""
import sys

import rodada2 as r2
from rodada2 import icon, brl, num, LOGO_SRC
from rodada3a import shell, board, LANC_CSS, NOTAS_CSS

OUT = sys.argv[3]

CSS = LANC_CSS + NOTAS_CSS + '''
.split{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:20px;height:calc(100% - 78px)}
.split .col-main{display:flex;flex-direction:column;gap:14px;overflow:hidden}
.split>aside>.aside{align-self:stretch}
.tag{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 8px;border-radius:6px;font-size:.75rem;font-weight:600;white-space:nowrap}
.tag.ok{background:var(--ok-bg);color:var(--ok)}
.tag.warn{background:var(--warn-bg);color:var(--warn)}
.tag.mut{background:var(--surface2);color:var(--ink2);border:1px solid var(--line)}
.tag.navy{background:var(--navy);color:#fff}
[data-tema="escuro"] .tag.navy{background:var(--sel);color:var(--ink)}
.ro{display:flex;align-items:center;gap:8px;height:var(--ctl);padding:0 12px;border-radius:var(--r-m);background:var(--surface2);border:1px dashed var(--line);color:var(--ink);font-size:.9rem}
.ro .i{color:var(--ink3)}
.inherit{display:grid;grid-template-columns:minmax(0,1.3fr) 150px 150px;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line2);font-size:.875rem}
.inherit:last-child{border-bottom:0}
.inherit .src{font-size:.78rem;color:var(--ink3)}
.inherit .src b{color:var(--info);font-weight:600}
.units{display:flex;flex-direction:column;gap:8px}
.unit{display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border:var(--border_w) solid var(--line);border-radius:var(--r-m);font-size:.84rem}
.unit small{display:block;color:var(--ink3);font-size:.75rem}
.hist li{font-size:.8rem}
.need{border-color:var(--warn)!important;box-shadow:0 0 0 3px color-mix(in srgb,var(--warn) 20%,transparent)}
.need-l{color:var(--warn)!important}
.subnav{display:flex;gap:2px;border-bottom:1px solid var(--line);margin-bottom:16px}
.adm{display:grid;grid-template-columns:230px minmax(0,1fr);gap:22px;height:calc(100% - 66px)}
.adm-nav{background:var(--surface);border:var(--border_w) solid var(--line);border-radius:var(--r-l);padding:10px;align-self:start}
.adm-nav .t-label{padding:10px 10px 6px}
.adm-nav a{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;font-size:.875rem;color:var(--ink2);text-decoration:none}
.adm-nav a.on{background:var(--sel);color:var(--ink);font-weight:600}
.adm-nav a .i{color:var(--ink3)}
.adm-nav a.on .i{color:var(--primary)}
[data-tema="escuro"] .adm-nav a.on .i{color:var(--ink)}
.erow{display:grid;grid-template-columns:28px minmax(0,1.2fr) minmax(0,1fr) 150px 80px;gap:12px;align-items:center;padding:12px 16px;border-bottom:1px solid var(--line2);font-size:.875rem}
.erow:last-child{border-bottom:0}
.erow .ei2{width:28px;height:28px;border-radius:50%;background:var(--sel);color:var(--primary);display:grid;place-items:center}
[data-tema="escuro"] .erow .ei2{color:var(--ink)}
.uses{display:flex;gap:6px;flex-wrap:wrap}
.emp{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.emp .sec{display:flex;flex-direction:column;gap:12px}
.emp-h{display:flex;align-items:center;justify-content:space-between;gap:10px}
.matrix{width:100%;border-collapse:collapse;font-size:.875rem}
.matrix th{font-family:var(--display);font-weight:600;font-size:.78rem;letter-spacing:.1em;text-transform:uppercase;color:var(--ink3);text-align:left;padding:8px 10px;border-bottom:var(--border_w) solid var(--line)}
.matrix td{padding:9px 10px;border-bottom:1px solid var(--line2)}
.matrix select{border:var(--border_w) solid var(--line);border-radius:6px;height:30px;background:var(--surface);padding:0 6px;font-size:.84rem}
'''

TAG_INATIVO = '<span class="tag mut">Inativo</span>'
TAG_ATIVO = '<span class="tag ok">Ativo</span>'
TAG_USO = '<span class="tag mut">{}</span>'

# ═════════════════════════════ FORNECEDORES ═════════════════════════════
FORNS = [('Têxtil Vale Azul Ltda', '11.222.333/0001-81', 'F3 · Brusque', 'João Lima', 2, 'Próprio · 20 d', 'Padrão · 30 d', 41, 'ok'),
         ('Têxtil Vale Azul Ltda', '11.222.333/0002-62', 'F5 · Curitiba', 'João Lima', 1, 'Padrão · 15 d', 'Padrão · 30 d', 6, 'ok'),
         ('Metalúrgica Serra Leste', '22.333.444/0001-81', 'F1 · Joinville', 'Marina Costa', 3, 'Padrão · 15 d', 'Próprio · 20 d', 18, 'ok'),
         ('Casa & Mesa Utilidades', '33.444.555/0001-81', 'F3 · Brusque', 'João Lima', 1, 'Padrão · 15 d', 'Padrão · 30 d', 12, 'ok'),
         ('Fiação Itajaí S.A.', '44.555.666/0001-81', 'F2 · Itajaí', 'Marina Costa, Paulo Reis', 2, 'Próprio · 30 d', 'Desligado', 9, 'ok'),
         ('Plásticos Rio Novo', '55.666.777/0001-81', 'F1 · Joinville', 'Paulo Reis', 1, 'Padrão · 15 d', 'Padrão · 30 d', 7, 'ok'),
         ('Cerâmica Alto Vale', '66.777.888/0001-81', 'F4 · Rio do Sul', 'Paulo Reis', 2, 'Padrão · 15 d', 'Padrão · 30 d', 5, 'ok'),
         ('Confecções Brisa Sul', '77.888.999/0001-81', '—', '—', 0, 'Padrão · 15 d', 'Padrão · 30 d', 1, 'inc'),
         ('Indústria Serrana de Vidros', '88.999.000/0001-81', '—', '—', 0, 'Padrão · 15 d', 'Padrão · 30 d', 2, 'inc')]


def fornecedores_lista():
    tr = ''
    for (n, c, f, com, ct, fr, al, ab, s) in FORNS:
        sit = '<span class="tag ok">Completo</span>' if s == 'ok' else '<span class="tag warn">Cadastro incompleto</span>'
        fr_html = f'<span class="{"" if fr.startswith("Padrão") else "need-l" if False else ""}">{fr}</span>'
        tr += (f'<tr><td><span class="forn">{n}</span><span class="sub">{c}</span></td><td>{f}</td><td>{com}</td>'
               f'<td class="num">{ct or "—"}</td><td>{fr_html}</td><td>{al}</td><td class="num">{ab}</td><td>{sit}</td>'
               f'<td style="width:44px"><button class="icon-btn" aria-label="Editar">{icon("pencil", 16)}</button></td></tr>')
    conteudo = f'''<div class="pg-head" style="margin-bottom:8px"><div><h1 class="t-display">Fornecedores</h1><div class="meta"><b>54 fornecedores</b> · 41 empresas · <b style="color:var(--warn)">2 com cadastro incompleto</b></div></div>
<div class="row"><button class="btn btn-secondary">{icon("download", 16)}Exportar</button></div></div>
<div class="views"><button class="view on">Todos<span class="cnt">54</span></button><button class="view">Cadastro incompleto<span class="cnt">2</span></button><button class="view">Com prazo próprio<span class="cnt">9</span></button><button class="view">Inativos<span class="cnt">3</span></button></div>
<div class="tbar"><div class="input" style="width:340px">{icon("search", 16)}<input placeholder="Nome, CNPJ ou código Havan"></div><button class="chip">Filial {icon("chevron-down", 14)}</button><button class="chip">Comercial {icon("chevron-down", 14)}</button>
<div class="r"><label class="switch on"><span class="track"></span>Agrupar por empresa</label></div></div>
<div class="alert warn" style="margin-bottom:12px">{icon("triangle-alert", 16)}<span><b>2 fornecedores foram criados automaticamente</b> a partir de NFDs e estão sem filial e sem e-mails. Enquanto isso, os e-mails deles vão só para os e-mails fixos.</span></div>
<div class="tw"><table class="grid"><thead><tr><th>Fornecedor</th><th>Filial</th><th>Comerciais</th><th class="num">Contatos</th><th>Freetime</th><th>Alerta de nota parada</th><th class="num">Em aberto</th><th>Situação</th><th></th></tr></thead><tbody>{tr}</tbody></table></div>
<div class="tfoot"><span>Unidades da mesma empresa (raiz do CNPJ) aparecem juntas</span></div>'''
    return shell(conteudo, 'Fornecedores')


def secao(t, corpo, extra=''):
    return f'<div class="sec"{extra}><h3 class="t-h3">{t}</h3>{corpo}</div>'


def fornecedor_cadastro(incompleto=False):
    if incompleto:
        nome, cnpj, ie, end, cod = 'Confecções Brisa Sul', '77.888.999/0001-81', '255.270.186', 'Rua das Palmeiras, 410 · Centro · Brusque/SC', '44064145'
        filial = f'<div class="input need"><select><option>Escolha a filial que atende este fornecedor</option></select></div><span class="hint" style="color:var(--warn);font-weight:600">Obrigatório para completar o cadastro.</span>'
        com = f'<div class="chips-in need"><input style="border:0;outline:0;background:transparent;flex:1;height:28px" placeholder="Adicionar comercial"></div>'
        contatos = f'<div class="chips-in need"><input style="border:0;outline:0;background:transparent;flex:1;height:28px" placeholder="Adicionar e-mail de contato"></div>'
        banner = f'<div class="alert warn">{icon("triangle-alert", 16)}<span><b>Cadastro incompleto.</b> Criado automaticamente pela NFD 3.197.769 em 16/09. Falta a <b>filial</b> e os <b>e-mails</b>; enquanto isso, os e-mails deste fornecedor vão só para os e-mails fixos.</span></div>'
        aberto = ('1', brl(2916), '0')
        units = '<div class="t-caption">Nenhuma outra unidade cadastrada com a raiz 77.888.999.</div>'
    else:
        nome, cnpj, ie, end, cod = 'Têxtil Vale Azul Ltda', '11.222.333/0001-81', '999.999.991', 'Rua de Teste, 100 · Centro · Brusque/SC', '90000001'
        filial = f'<div class="input"><select><option>Filial 3 – Brusque</option></select></div>'
        com = f'<div class="chips-in"><span class="mchip">João Lima<button aria-label="Remover">{icon("x", 12)}</button></span><input style="border:0;outline:0;background:transparent;flex:1;min-width:100px;height:28px" placeholder="Adicionar"></div>'
        contatos = (f'<div class="chips-in"><span class="mchip">logistica@valeazul.com.br<button aria-label="Remover">{icon("x", 12)}</button></span>'
                    f'<span class="mchip">compras@valeazul.com.br<button aria-label="Remover">{icon("x", 12)}</button></span><input style="border:0;outline:0;background:transparent;flex:1;min-width:120px;height:28px" placeholder="Adicionar e-mail"></div>')
        banner = ''
        aberto = ('41', brl(214380.20), '18')
        units = f'<div class="units"><div class="unit"><div><b>Unidade Curitiba</b><small>11.222.333/0002-62 · Filial 5 – Curitiba</small></div><span class="t-caption">6 em aberto</span></div></div>'
    conteudo = f'''<div class="crumb"><a href="#">Fornecedores</a>{icon("chevron-right", 14)}<span>{nome}</span></div>
<div class="pg-head" style="margin-bottom:12px"><div><h1 class="t-display">{nome}</h1><div class="meta">{cnpj} · código Havan {cod}</div></div>
<div class="row">{'<span class="tag warn">Cadastro incompleto</span>' if incompleto else '<span class="tag ok">Completo</span>'}<button class="btn btn-secondary">Cancelar</button><button class="btn btn-primary">Salvar</button></div></div>
<div class="split"><div class="col-main">{banner}
{secao("Dados da nota fiscal", f'<div class="f3"><div class="field"><label>Razão social</label><div class="ro">{icon("lock", 14)}{nome}</div></div><div class="field"><label>CNPJ</label><div class="ro">{icon("lock", 14)}{cnpj}</div></div><div class="field"><label>Inscrição estadual</label><div class="ro">{icon("lock", 14)}{ie}</div></div></div><div class="field" style="margin-top:12px"><label>Endereço</label><div class="ro">{icon("lock", 14)}{end}</div><span class="hint">Vêm do XML das NFDs. Atualizados automaticamente na próxima nota.</span></div>')}
{secao("Atendimento Transben", f'<div class="f2"><div class="field"><label class="{"need-l" if incompleto else ""}">Filial responsável</label>{filial}</div><div class="field"><label>Comerciais</label>{com}</div></div><div class="field" style="margin-top:12px"><label class="{"need-l" if incompleto else ""}">E-mails de contato do fornecedor</label>{contatos}</div><div class="row" style="margin-top:12px"><span class="switch {"" if incompleto else "on"}"><span class="track"></span>Incluir contatos do fornecedor em cópia nos e-mails de NFD</span></div>')}
{secao("Prazos", f'<div class="inherit"><span><b>Freetime</b> (dias de armazenagem sem cobrança)</span><span class="src">Padrão geral: <b>15 dias</b></span><div class="input"><input value="{"" if incompleto else "20"}" placeholder="usar padrão"><span class="prefix">dias</span></div></div><div class="inherit"><span><b>Alerta de nota parada</b></span><span class="src">Padrão geral: <b>30 dias</b></span><div class="input"><input placeholder="usar padrão"><span class="prefix">dias</span></div></div><div class="inherit"><span>Prazo diferente por tipo <span class="t-caption">(falta, avaria, rejeição)</span></span><span class="src">Padrão: <b>igual para todos</b></span><button class="btn btn-ghost btn-sm">Definir por tipo</button></div><div class="inherit"><span>Frequência do alerta</span><span class="src">Padrão: <b>diário</b></span><div class="input"><select><option>Usar padrão</option></select></div></div>')}
</div>
<aside class="stack" style="gap:14px">
<div class="aside" style="gap:10px"><h3 class="t-h3">Situação</h3><div class="sumrow"><span>Notas em aberto</span><b>{aberto[0]}</b></div><div class="sumrow"><span>Valor em aberto</span><b>{aberto[1]}</b></div><div class="sumrow"><span>Paradas além do prazo</span><b>{aberto[2]}</b></div><a href="#" class="t-small" style="color:var(--info);font-weight:600">Ver notas deste fornecedor</a></div>
<div class="aside" style="gap:10px"><h3 class="t-h3">Outras unidades</h3>{units}</div>
<div class="aside" style="gap:10px"><h3 class="t-h3">Campos personalizados</h3><div class="field"><label>Nº do contrato Havan</label><div class="input"><input value="{"" if incompleto else "HV-2026-0412"}"></div></div><span class="t-caption">Campos criados pelo Admin.</span></div>
</aside></div>'''
    return shell(conteudo, 'Fornecedores')


# ═════════════════════════════ FILIAIS E COMERCIAIS ═════════════════════════════
def filiais():
    rows = [('Matriz', 'Barra Velha/SC', '12.140.895/0001-49', 4, '—', 'matriz'), ('F1', 'Joinville/SC', '12.140.895/0002-20', 2, 14, 'ok'), ('F2', 'Itajaí/SC', '12.140.895/0003-00', 3, 9, 'ok'),
            ('F3', 'Brusque/SC', '12.140.895/0004-91', 2, 22, 'sel'), ('F4', 'Rio do Sul/SC', '12.140.895/0005-72', 1, 6, 'ok'), ('F5', 'Curitiba/PR', '12.140.895/0006-53', 2, 3, 'ok'), ('F6', 'Lages/SC', '12.140.895/0007-34', 1, 0, 'off')]
    tr = ''
    for c, cid, cnpj, em, fo, s in rows:
        badge = {'matriz': '<span class="tag navy">Matriz</span>', 'off': '<span class="tag mut">Inativa</span>'}.get(s, '<span class="tag ok">Ativa</span>')
        tr += (f'<tr{" class=sel" if s == "sel" else ""}><td><span class="plate">{c}</span></td><td><span class="forn">{cid}</span><span class="sub">{cnpj}</span></td>'
               f'<td class="num">{em}</td><td class="num">{fo}</td><td>{badge}</td><td style="width:44px"><button class="icon-btn" aria-label="Editar">{icon("pencil", 16)}</button></td></tr>')
    painel = f'''<div class="scrim2"></div><aside class="panel det" aria-label="Editar filial" style="width:500px">
<div class="det-h"><div class="ph-row"><span class="t-h3">Editar filial</span><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div></div>
<div class="det-b" style="gap:14px">
<div class="f2" style="grid-template-columns:110px 1fr"><div class="field"><label>Código</label><div class="input"><input value="F3"></div></div><div class="field"><label>Nome</label><div class="input"><input value="Filial 3 – Brusque"></div></div></div>
<div class="field"><label>CNPJ</label><div class="input"><input value="12.140.895/0004-91"></div></div>
<div class="field"><label>Endereço</label><div class="input"><input value="Rod. Antônio Heil, 2400 · Brusque/SC"></div></div>
<div class="field"><label>E-mails da filial</label><div class="chips-in"><span class="mchip">expedicao.f3@transben.com.br<button aria-label="Remover">{icon("x", 12)}</button></span><span class="mchip">gerencia.f3@transben.com.br<button aria-label="Remover">{icon("x", 12)}</button></span><input style="border:0;outline:0;background:transparent;flex:1;min-width:100px;height:28px" placeholder="Adicionar"></div><span class="hint">Recebem em cópia os e-mails de transferência para esta filial.</span></div>
<div class="row"><span class="switch on"><span class="track"></span>Filial ativa</span><span class="switch"><span class="track"></span>É a Matriz</span></div>
<div class="alert info">{icon("info", 16)}<span>22 fornecedores são atendidos por esta filial. Para inativar, transfira-os antes para outra filial.</span></div>
</div><div class="det-f"><button class="btn btn-primary">Salvar</button><button class="btn btn-ghost">Cancelar</button></div></aside>'''
    conteudo = f'''<div class="pg-head" style="margin-bottom:8px"><div><h1 class="t-display">Filiais e comerciais</h1><div class="meta">Quem atende cada fornecedor e quem recebe os e-mails de transferência.</div></div><button class="btn btn-primary">{icon("plus", 16)}Nova filial</button></div>
<div class="views"><button class="view on">Filiais<span class="cnt">7</span></button><button class="view">Comerciais<span class="cnt">5</span></button></div>
<div class="tw" style="margin-top:14px"><table class="grid"><thead><tr><th>Código</th><th>Filial</th><th class="num">E-mails</th><th class="num">Fornecedores</th><th>Situação</th><th></th></tr></thead><tbody>{tr}</tbody></table></div>'''
    return shell(conteudo, 'Filiais e comerciais', painel)


def comerciais():
    rows = [('João Lima', 'joao.lima@transben.com.br', 18, 'sel'), ('Marina Costa', 'marina.costa@transben.com.br', 12, ''), ('Paulo Reis', 'paulo.reis@transben.com.br', 15, ''),
            ('Renata Alves', 'renata.alves@transben.com.br', 9, ''), ('Carlos Mendes', 'carlos.mendes@transben.com.br', 0, 'off')]
    tr = ''.join(f'<tr{" class=sel" if s == "sel" else ""}><td><span class="forn">{n}</span></td><td>{e}</td><td class="num">{q}</td>'
                 f'<td>{TAG_INATIVO if s == "off" else TAG_ATIVO}</td><td style="width:44px"><button class="icon-btn" aria-label="Editar">{icon("pencil", 16)}</button></td></tr>' for n, e, q, s in rows)
    painel = f'''<div class="scrim2"></div><aside class="panel det" aria-label="Editar comercial" style="width:500px">
<div class="det-h"><div class="ph-row"><span class="t-h3">Editar comercial</span><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div></div>
<div class="det-b" style="gap:14px">
<div class="field"><label>Nome</label><div class="input"><input value="João Lima"></div></div>
<div class="field"><label>E-mail</label><div class="input"><input value="joao.lima@transben.com.br"></div></div>
<div class="field"><label>Fornecedores que atende (18)</label><div class="input">{icon("search", 16)}<input placeholder="Adicionar fornecedor"></div>
<div class="units" style="margin-top:8px"><div class="unit"><div><b>Têxtil Vale Azul Ltda</b><small>11.222.333/0001-81 · F3</small></div><button class="icon-btn" aria-label="Remover">{icon("x", 16)}</button></div>
<div class="unit"><div><b>Têxtil Vale Azul Ltda · Curitiba</b><small>11.222.333/0002-62 · F5</small></div><button class="icon-btn" aria-label="Remover">{icon("x", 16)}</button></div>
<div class="unit"><div><b>Casa & Mesa Utilidades</b><small>33.444.555/0001-81 · F3</small></div><button class="icon-btn" aria-label="Remover">{icon("x", 16)}</button></div>
<div class="t-caption">e mais 15</div></div></div>
<div class="row"><span class="switch on"><span class="track"></span>Comercial ativo</span></div>
<div class="alert info">{icon("info", 16)}<span>Ao inativar, o sistema pede para escolher quem assume os fornecedores dele.</span></div>
</div><div class="det-f"><button class="btn btn-primary">Salvar</button><button class="btn btn-ghost">Cancelar</button></div></aside>'''
    conteudo = f'''<div class="pg-head" style="margin-bottom:8px"><div><h1 class="t-display">Filiais e comerciais</h1><div class="meta">Quem atende cada fornecedor e quem recebe os e-mails de transferência.</div></div><button class="btn btn-primary">{icon("plus", 16)}Novo comercial</button></div>
<div class="views"><button class="view">Filiais<span class="cnt">7</span></button><button class="view on">Comerciais<span class="cnt">5</span></button></div>
<div class="tw" style="margin-top:14px"><table class="grid"><thead><tr><th>Comercial</th><th>E-mail</th><th class="num">Fornecedores</th><th>Situação</th><th></th></tr></thead><tbody>{tr}</tbody></table></div>'''
    return shell(conteudo, 'Filiais e comerciais', painel)


# ═════════════════════════════ ADMIN: E-MAILS FIXOS E EMPRESAS ═════════════════════════════
ADMIN_NAV = [('Geral', [('megaphone', 'Aviso geral'), ('palette', 'Identidade e padrões'), ('list', 'Listas editáveis'), ('square-pen', 'Campos personalizados')]),
             ('E-mails', [('at-sign', 'E-mails fixos'), ('mail', 'Modelos e envio'), ('building-2', 'Empresas emissoras')]),
             ('Regras', [('clock', 'Prazos e alertas'), ('archive', 'Retenção')]),
             ('Acesso', [('users', 'Usuários'), ('shield-check', 'Cargos e permissões')]),
             ('Sistema', [('plug', 'Integrações'), ('history', 'Auditoria')])]


def admin_nav(ativo):
    out = '<nav class="adm-nav" aria-label="Painel Admin">'
    for g, itens in ADMIN_NAV:
        out += f'<div class="t-label">{g}</div>' + ''.join(f'<a href="#" class="{"on" if n == ativo else ""}">{icon(i, 16)}{n}</a>' for i, n in itens)
    return out + '</nav>'


def emails_fixos():
    rows = [('devolucao@transben.com.br', 'Setor de devoluções', ['NFD', 'Transferência', 'Venda', 'Reabertura']),
            ('logistica@transben.com.br', 'Coordenação de logística', ['NFD', 'Transferência']),
            ('sac@transben.com.br', 'SAC', ['NFD']),
            ('financeiro.barravelha@transben.com.br', 'Acerto de contas', ['Venda'])]
    linhas = ''.join(f'<div class="erow"><span class="ei2">{icon("at-sign", 14)}</span><div><b>{e}</b><div class="t-caption">{d}</div></div>'
                     f'<div class="uses">{"".join(TAG_USO.format(u) for u in us)}</div><span class="switch on"><span class="track"></span>Ativo</span>'
                     f'<button class="icon-btn" aria-label="Editar">{icon("pencil", 16)}</button></div>' for e, d, us in rows)
    conteudo = f'''<div class="pg-head" style="margin-bottom:12px"><div><h1 class="t-display">Painel Admin</h1><div class="meta">Configurações que valem para todos os usuários.</div></div></div>
<div class="adm">{admin_nav("E-mails fixos")}<div class="stack" style="gap:14px">
<div class="ph-row"><div><div class="t-h2">E-mails fixos</div><div class="t-small" style="color:var(--ink2);margin-top:4px">Lista interna que recebe os e-mails do sistema. Escolha em quais tipos de e-mail cada endereço entra.</div></div><button class="btn btn-primary">{icon("plus", 16)}Adicionar e-mail</button></div>
<div class="tw">{linhas}</div>
<div class="alert info">{icon("info", 16)}<span>Além dos e-mails fixos, o sistema inclui automaticamente os <b>comerciais do fornecedor</b> (NFD e transferência) e os <b>e-mails da filial</b> (transferência), conforme os cadastros.</span></div>
<div class="row"><button class="btn btn-secondary">{icon("send", 16)}Enviar e-mail de teste</button><span class="t-caption">Alterações ficam registradas na auditoria.</span></div>
</div></div>'''
    return shell(conteudo, 'Painel Admin')


def empresas():
    def emp(nome, cnpj, ie, end, papel, tag):
        return f'''<div class="sec"><div class="emp-h"><span class="t-h3">{nome}</span><span class="tag {tag}">{papel}</span></div>
<div class="f2"><div class="field"><label>CNPJ</label><div class="input"><input value="{cnpj}"></div></div><div class="field"><label>Inscrição estadual</label><div class="input"><input value="{ie}"></div></div></div>
<div class="field"><label>Endereço</label><div class="input"><input value="{end}"></div></div>
<div class="f2"><div class="field"><label>Telefone</label><div class="input"><input value="{"(47) 3350-0937" if "LTDA" in nome else "(47) 3446-1009"}"></div></div><div class="field"><label>E-mail</label><div class="input"><input value="contato@transben.com.br"></div></div></div></div>'''
    docs = [('Comunicado de retorno', 'Transben Transportes LTDA', 'TB Transportes Rodoviários', 'Barra Velha'),
            ('Ficha 002 – Depósito', 'Transben Transportes LTDA', '—', 'Barra Velha'),
            ('Protocolo de notas entregues', '—', '—', 'Barra Velha'),
            ('Documentos de carga', 'Transben Transportes LTDA', 'TB Transportes Rodoviários', 'Barra Velha'),
            ('Relatórios em PDF', 'Transben Transportes LTDA', '—', '—')]
    trs = ''.join(f'<tr><td><b>{d}</b></td><td><select><option>{a}</option></select></td><td><select><option>{b}</option></select></td><td><select><option>{c}</option></select></td></tr>' for d, a, b, c in docs)
    conteudo = f'''<div class="pg-head" style="margin-bottom:12px"><div><h1 class="t-display">Painel Admin</h1><div class="meta">Configurações que valem para todos os usuários.</div></div></div>
<div class="adm">{admin_nav("Empresas emissoras")}<div class="stack" style="gap:14px;overflow:hidden">
<div class="ph-row"><div><div class="t-h2">Empresas emissoras</div><div class="t-small" style="color:var(--ink2);margin-top:4px">Dados da empresa que aparecem nos documentos: timbrado, carimbo e local e data.</div></div><button class="btn btn-secondary">{icon("plus", 16)}Nova empresa</button></div>
<div class="emp">{emp("Transben Transportes LTDA", "03.523.549/0001-59", "—", "Av. Primeiro de Maio, 900 – Galpão A · Brusque/SC", "Matriz financeira", "navy")}{emp("TB Transportes Rodoviários EIRELI", "12.140.895/0001-49", "256.129.126", "Rodovia BR-101, km 83, sala 02 · Barra Velha/SC", "Matriz operacional", "ok")}</div>
<div class="sec"><h3 class="t-h3">Uso em cada documento</h3><table class="matrix"><thead><tr><th>Documento</th><th>Timbrado</th><th>Carimbo</th><th>Local e data</th></tr></thead><tbody>{trs}</tbody></table></div>
</div></div>'''
    return shell(conteudo, 'Painel Admin')


if __name__ == '__main__':
    import os
    os.makedirs(OUT, exist_ok=True)
    pags = {
        '1-fornecedores.html': board('Fornecedores', 'Rodada 3b · Cadastros. Lista de fornecedores (com os criados automaticamente em destaque), cadastro completo e cadastro incompleto.',
                                     [('1 · Lista de fornecedores', 'agrupada por empresa (raiz do CNPJ); incompletos em destaque', fornecedores_lista()),
                                      ('2 · Cadastro do fornecedor', 'dados do XML travados; filial, comerciais, contatos, cópia, prazos e freetime próprios', fornecedor_cadastro()),
                                      ('3 · Cadastro incompleto', 'criado pela NFD: campos que faltam em destaque', fornecedor_cadastro(True))], CSS),
        '2-filiais-e-comerciais.html': board('Filiais e comerciais', 'Rodada 3b · Cadastros. Filiais (com a Matriz e filial inativa) e comerciais, editados em painel lateral.',
                                             [('1 · Filiais', 'lista e edição da Filial 3', filiais()), ('2 · Comerciais', 'lista e edição, com os fornecedores que cada um atende', comerciais())], CSS + LANC_CSS),
        '3-emails-fixos-e-empresas.html': board('E-mails fixos e empresas', 'Rodada 3b · Cadastros no Painel Admin. E-mails fixos (com os tipos de e-mail que cada um recebe) e empresas emissoras dos documentos.',
                                                [('1 · E-mails fixos', 'cada endereço escolhe em quais e-mails entra', emails_fixos()), ('2 · Empresas emissoras', 'matriz financeira e operacional, e o uso em cada documento', empresas())], CSS),
    }
    for n, h in pags.items():
        open(f'{OUT}/{n}', 'w', encoding='utf-8').write(h)
    print('ok')
