"""Rodada 7b: detalhe da NFD em janela e em página inteira, aviso de "e-mail já enviado" e consulta no celular."""
import sys

import rodada2 as r2
from rodada2 import icon, brl, num, LOGO_SRC
from rodada3a import shell, board, notas_lista, cabecalho_notas, tabela
from rodada4b import CSS as CSS4B, phone, phones, app_bar, SB_D

OUT = sys.argv[3]

CSS = CSS4B + '''
.ov2{position:absolute;inset:0;background:rgba(10,14,38,.5);z-index:10;display:grid;place-items:center}
.janela{width:1040px;height:780px;display:flex;flex-direction:column;overflow:hidden}
.janela .det-h{padding:20px 26px 0}
.jb{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:22px;padding:18px 26px;overflow:hidden}
.jb .col1{display:flex;flex-direction:column;gap:16px;min-width:0}
.side2{border-left:1px solid var(--line2);padding-left:22px;display:flex;flex-direction:column;gap:14px;min-width:0}
.pi-head{display:flex;align-items:flex-start;justify-content:space-between;gap:20px}
.pi-head .row{flex-wrap:nowrap}
.pi{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:18px;height:calc(100% - 150px);margin-top:14px}
.pi .stack{min-height:0}
.itab{width:100%;border-collapse:collapse;font-size:.875rem}
.itab th{text-align:left;font-size:.75rem;color:var(--ink3);font-weight:600;padding:6px 10px;border-bottom:1px solid var(--line)}
.itab td{padding:9px 10px;border-bottom:1px solid var(--line2);font-variant-numeric:tabular-nums}
.itab .num{text-align:right}
.kv4{grid-template-columns:repeat(4,1fr)}
.kv4 div:nth-child(3n){border-right:1px solid var(--line2)}
.kv4 div:nth-child(4n){border-right:0}
.kv4 div:nth-last-child(-n+3){border-bottom:1px solid var(--line2)}
.kv4 div:nth-last-child(-n+4){border-bottom:0}
.mail-h{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid var(--line2);font-size:.875rem}
.mail-h:last-child{border-bottom:0}
.mail-h .mi{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:var(--ok-bg);color:var(--ok)}
.mail-h .mi.warn{background:var(--warn-bg);color:var(--warn)}
.mail-h b{display:block}.mail-h span{display:block;font-size:.8rem;color:var(--ink3);margin-top:2px}
.rsend{width:660px;padding:24px;display:flex;flex-direction:column;gap:14px}
.sent{border:var(--border_w) solid var(--line);border-radius:var(--r-m);overflow:hidden}
.sent div{display:grid;grid-template-columns:110px minmax(0,1fr) auto;gap:12px;align-items:center;padding:10px 12px;border-bottom:1px solid var(--line2);font-size:.84rem}
.sent div:last-child{border-bottom:0}
.sent small{color:var(--ink3)}
.radio2{display:flex;gap:10px;align-items:flex-start;padding:11px 12px;border:var(--border_w) solid var(--line);border-radius:var(--r-m);font-size:.875rem}
.radio2.on{border-color:var(--primary);box-shadow:inset 0 0 0 1px var(--primary)}
.radio2 small{display:block;color:var(--ink3);font-size:.8rem;margin-top:2px}
.radio2 input{margin-top:3px}
/* celular · consulta */
.msearch{display:flex;align-items:center;gap:8px;height:46px;padding:0 12px;border-radius:12px;background:var(--surface);border:var(--border_w) solid var(--line);color:var(--ink3);flex:none}
.msearch input{border:0;outline:0;background:transparent;flex:1;font:inherit;color:var(--ink)}
.mchips{display:flex;gap:6px;overflow:hidden;flex:none;-webkit-mask-image:linear-gradient(90deg,#000 82%,transparent);mask-image:linear-gradient(90deg,#000 82%,transparent)}
.mchips .chip{white-space:nowrap;height:32px}
.mcard{background:var(--surface);border:var(--border_w) solid var(--line);border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:6px}
.mcard .l1{display:flex;justify-content:space-between;align-items:center;gap:8px}
.mcard .l2{font-weight:600;font-size:.88rem}
.mcard .l3{display:flex;justify-content:space-between;font-size:.78rem;color:var(--ink3);font-variant-numeric:tabular-nums}
.mcard .late{color:var(--err);font-weight:700}
.mtot{font-size:.78rem;color:var(--ink2);display:flex;justify-content:space-between;flex:none}
.tabbar{flex:none;display:grid;grid-template-columns:repeat(4,1fr);background:var(--surface);border-top:1px solid var(--line);padding:6px 4px 18px}
.tabbar a{display:flex;flex-direction:column;align-items:center;gap:3px;font-size:.64rem;letter-spacing:-.01em;color:var(--ink3);text-decoration:none;padding-top:4px}
.tabbar a.on{color:var(--primary);font-weight:700}
[data-tema="escuro"] .tabbar a.on{color:var(--ink)}
.mhead{display:flex;flex-direction:column;gap:6px}
.mhead .row{flex-wrap:nowrap}
.mact{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.mact .btn{height:46px}
.mtl{display:flex;flex-direction:column;gap:10px;font-size:.8rem}
.mtl div{display:flex;gap:10px}
.mtl .i{color:var(--ink3);flex:none;margin-top:1px}
.mtl b{display:block;font-size:.84rem}
.mtl span{color:var(--ink3)}
.drawer{position:absolute;left:0;top:0;bottom:0;width:290px;background:var(--side);color:var(--sideink);z-index:4;display:flex;flex-direction:column;padding:46px 12px 18px;box-shadow:20px 0 50px -20px rgba(0,0,0,.6)}
.drawer .brand img{height:28px;background:#fff;padding:5px 7px;border-radius:6px}
.drawer .nav-item{padding:11px 10px;font-size:.95rem}
.cam{flex:1;background:linear-gradient(170deg,#3a3f52,#14172a);position:relative;display:flex;flex-direction:column;justify-content:flex-end}
.cam .tgt{position:absolute;left:34px;right:34px;top:190px;height:120px;border:3px solid rgba(255,255,255,.9);border-radius:16px}
.cam .tgt::after{content:"";position:absolute;left:10px;right:10px;top:50%;height:2px;background:var(--red);box-shadow:0 0 12px var(--red)}
.cam .bars{position:absolute;left:62px;right:62px;top:225px;height:50px;background:repeating-linear-gradient(90deg,#e8e8e8 0 2px,transparent 2px 4px,#e8e8e8 4px 5px,transparent 5px 8px);opacity:.75}
.cam .hint2{position:absolute;left:0;right:0;top:330px;text-align:center;color:#E3E6F5;font-size:.84rem}
'''

NFD = dict(n='3.199.447', forn='Têxtil Vale Azul Ltda', cnpj='11.222.333/0001-81')


def galeria(n=3):
    return '<div class="gal">' + ''.join(f'<div class="ph-t">{icon("image", 22)}<span class="stamp">18/09 14:2{k} · 3.199.447</span></div>' for k in range(n)) + f'<div class="ph-add">{icon("image-plus", 18)}<span>Adicionar</span></div></div>'


def kv_resumo(cls='kv2'):
    return f'''<div class="kv2 {cls}"><div><span>NF de origem</span><b>21.005</b></div><div><span>Devolvido</span><b>100%</b></div><div><span>Valor</span><b>{brl(11283.75)}</b></div>
<div><span>Entrada</span><b>18/09 · 14:20</b></div><div><span>Parada há</span><b>20 dias</b></div><div><span>Prazo do fornecedor</span><b>30 dias</b></div>
<div><span>Volumes</span><b>75 caixas</b></div><div><span>Pallets</span><b>2</b></div><div><span>Peso bruto</span><b>234,0 kg</b></div>{"<div><span>Freetime</span><b>20 dias · vence 08/10</b></div><div><span>Chave de acesso</span><b>4226 0911 …1003</b></div><div><span>Lançada por</span><b>Ana Souza</b></div>" if cls == "kv4" else ""}</div>'''


EVENTOS = [('mail', 'E-mail de NFD enviado', '18/09 · 14:32 · Ana Souza · para 5 destinatários'), ('camera', '3 fotos adicionadas', '18/09 · 14:21 · Ana Souza'),
           ('scan-barcode', 'NFD lançada', '18/09 · 14:20 · Ana Souza · lida pelo código de barras')]


def eventos(ev=EVENTOS):
    return '<ul class="tl">' + ''.join(f'<li><span class="dot">{icon(i, 14)}</span><div><b>{t}</b><span>{d}</span></div></li>' for i, t, d in ev) + '</ul>'


def cab_nfd(acts):
    return f'''<div class="ph-row"><div class="row" style="gap:10px"><span class="plate" style="font-size:1.15rem">{NFD["n"]}</span><span class="tipo tipo-avaria">Avaria</span><span class="status st-pendente">Pendente</span></div>{acts}</div>
<div class="t-h2" style="margin-top:12px;color:var(--title)">{NFD["forn"]}</div><div class="t-caption" style="margin-top:2px">{NFD["cnpj"]} · Filial 3 – Brusque · Comercial: João Lima · NFD emitida em 18/09/2026</div>'''


ABAS = '<div class="views"><button class="view on">Resumo</button><button class="view">Itens<span class="cnt">1</span></button><button class="view">Anexos<span class="cnt">5</span></button><button class="view">E-mails<span class="cnt">1</span></button><button class="view">Histórico</button></div>'


def janela():
    acts = f'<div class="acts" style="display:flex;gap:6px"><button class="icon-btn" aria-label="Abrir em página inteira">{icon("maximize-2", 18)}</button><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div>'
    ov = f'''<div class="ov2"><div class="modal janela" role="dialog" aria-label="Detalhe da NFD"><div class="det-h">{cab_nfd(acts)}{ABAS}</div>
<div class="jb"><div class="col1">{kv_resumo()}
<div><div class="t-label" style="margin-bottom:6px">Motivo</div><div class="t-body">Devolução – produto trocado <span class="t-caption">(da NFD)</span><br>Caixas com lacre rompido. <span class="t-caption">(observação do lançamento)</span></div></div>
<div><div class="ph-row" style="margin-bottom:8px"><span class="t-label">Fotos</span><a href="#" class="t-small" style="color:var(--info);font-weight:600">Ver todas</a></div>{galeria()}</div></div>
<div class="side2"><div class="t-label">Últimos eventos</div>{eventos()}<div class="t-caption">{icon("keyboard", 13)} <kbd>←</kbd> <kbd>→</kbd> nota anterior e próxima da lista</div></div></div>
<div class="det-f"><button class="btn btn-primary">{icon("truck", 16)}Programar transferência</button><button class="btn btn-secondary">{icon("printer", 16)}Ficha 002</button><button class="btn btn-secondary">{icon("mail", 16)}Reenviar e-mail</button><span class="t-caption" style="margin-left:auto;align-self:center">8 de 128 na lista</span><button class="icon-btn" aria-label="Mais ações">{icon("ellipsis")}</button></div></div></div>'''
    return shell(f'<div class="lt">{cabecalho_notas()}{tabela({3199447})}</div>', 'Notas', ov)


def pagina_inteira():
    acts = (f'<div class="row" style="gap:8px"><button class="btn btn-secondary">{icon("chevron-left", 16)}Anterior</button><button class="btn btn-secondary">Próxima{icon("chevron-right", 16)}</button>'
            f'<button class="btn btn-secondary">{icon("printer", 16)}Ficha 002</button><button class="btn btn-primary">{icon("truck", 16)}Programar transferência</button><button class="icon-btn" aria-label="Mais ações" style="border:var(--border_w) solid var(--line)">{icon("ellipsis")}</button></div>')
    c = f'''<div class="crumb"><a href="#">Notas</a>{icon("chevron-right", 14)}<a href="#">Pendentes</a>{icon("chevron-right", 14)}<span>{NFD["n"]}</span></div>
<div class="pi-head"><div><div class="row" style="gap:10px"><span class="plate" style="font-size:1.3rem">{NFD["n"]}</span><span class="tipo tipo-avaria">Avaria</span><span class="status st-pendente">Pendente</span></div>
<h1 class="t-display" style="margin:10px 0 0;color:var(--title)">{NFD["forn"]}</h1><div class="t-caption" style="margin-top:4px">{NFD["cnpj"]} · Filial 3 – Brusque · Comercial: João Lima · NFD emitida em 18/09/2026</div></div>{acts}</div>
<div style="margin-top:12px">{ABAS}</div>
<div class="pi"><div class="stack" style="gap:14px;overflow:hidden">{kv_resumo("kv4")}
<div class="sec" style="padding:12px 16px"><div class="ph-row" style="margin-bottom:6px"><span class="t-label">Itens</span><span class="t-caption">da NFD</span></div><table class="itab"><thead><tr><th>Código</th><th>Produto</th><th class="num">Qtd.</th><th class="num">Valor</th></tr></thead>
<tbody><tr><td>445612-1</td><td>Produto teste B · cor teste</td><td class="num">225 PC</td><td class="num">{brl(11283.75)}</td></tr></tbody></table></div>
<div class="sec" style="padding:12px 16px"><div class="ph-row" style="margin-bottom:8px"><span class="t-label">Fotos · 3</span><a href="#" class="t-small" style="color:var(--info);font-weight:600">Baixar todas</a></div>{galeria()}</div></div>
<div class="stack" style="gap:14px;overflow:hidden">
<div class="sec" style="padding:12px 16px"><div class="t-label" style="margin-bottom:6px">Motivo</div><div class="t-body">Devolução – produto trocado <span class="t-caption">(da NFD)</span><br>Caixas com lacre rompido. <span class="t-caption">(observação)</span></div></div>
<div class="sec" style="padding:12px 16px"><div class="t-label" style="margin-bottom:10px">Linha do tempo</div>{eventos()}</div>
<div class="sec" style="padding:12px 16px"><div class="t-label" style="margin-bottom:6px">Comentários</div><div class="input">{icon("message-square", 16)}<input placeholder="Escreva um comentário ou @mencione alguém"></div></div></div></div>'''
    return shell(c, 'Notas')


def aba_emails():
    acts = f'<div class="acts" style="display:flex;gap:6px"><button class="icon-btn" aria-label="Abrir em página inteira">{icon("external-link", 18)}</button><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div>'
    abas = ABAS.replace('<button class="view on">Resumo</button>', '<button class="view">Resumo</button>').replace('<button class="view">E-mails<span class="cnt">1</span></button>', '<button class="view on">E-mails<span class="cnt">2</span></button>')
    m = [('ok', 'mail', 'NFD Avaria · Têxtil Vale Azul Ltda · 2 notas · R$ 29.524,25', '18/09 · 14:32 · Ana Souza · 5 destinatários · 8 anexos', 'Enviado'),
         ('warn', 'reply', 'Re: NFD Avaria · Têxtil Vale Azul Ltda · 2 notas', '25/09 · 10:05 · Bruno Lima · reenvio na mesma conversa · 5 destinatários', 'Reenviado')]
    rows = ''.join(f'<div class="mail-h"><span class="mi {c}">{icon(i, 16)}</span><div><b>{a}</b><span>{d}</span></div><div class="row" style="gap:6px"><span class="tag {"ok" if c == "ok" else "warn"}">{s}</span><button class="btn btn-ghost btn-sm">Ver</button></div></div>' for c, i, a, d, s in m)
    sobre = f'''<div class="scrim2"></div><aside class="panel det" aria-label="Detalhe da NFD"><div class="det-h">{cab_nfd(acts)}{abas}</div>
<div class="det-b"><div class="alert info">{icon("info", 16)}<span>O e-mail desta nota <b>já foi enviado 2 vezes</b>. Um novo reenvio vai na mesma conversa, para os fornecedores não receberem um assunto diferente.</span></div>
<div>{rows}</div>
<div><div class="t-label" style="margin-bottom:8px">Destinatários do último envio</div><div class="row" style="gap:6px"><span class="mchip">devolucao@transben.com.br</span><span class="mchip">logistica@transben.com.br</span><span class="mchip">sac@transben.com.br</span><span class="mchip">joao.lima@transben.com.br</span><span class="mchip">logistica@valeazul.com.br</span></div></div></div>
<div class="det-f"><button class="btn btn-secondary">{icon("mail", 16)}Reenviar e-mail</button></div></aside>'''
    return shell(f'<div class="lt">{cabecalho_notas()}{tabela({3199447})}</div>', 'Notas', sobre)


def reenvio():
    ov = f'''<div class="ov2"><div class="modal rsend" role="dialog" aria-label="Reenviar e-mail"><div class="ph-row"><div><h2 class="t-h2" style="margin:0;color:var(--title)">Reenviar e-mail de NFD</h2><div class="t-caption" style="margin-top:4px">2 notas selecionadas · Têxtil Vale Azul Ltda</div></div><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div>
<div class="alert warn">{icon("mail-check", 16)}<span><b>Estas notas já tiveram o e-mail enviado.</b> Confira antes de mandar de novo, para o fornecedor não receber em duplicidade.</span></div>
<div class="sent"><div><span class="plate">3.184.052</span><span>Enviado em <b>12/08 · 10:14</b> por Bruno Lima <small>· 5 destinatários</small></span><a href="#" class="t-small" style="color:var(--info);font-weight:600">Ver</a></div>
<div><span class="plate">3.199.447</span><span>Enviado em <b>18/09 · 14:32</b> por Ana Souza <small>· reenviado em 25/09</small></span><a href="#" class="t-small" style="color:var(--info);font-weight:600">Ver</a></div></div>
<label class="radio2 on"><input type="radio" name="rm" checked><div><b>Responder na mesma conversa</b><small>Assunto “Re: NFD Avaria · Têxtil Vale Azul Ltda…”, para os mesmos destinatários. Recomendado.</small></div></label>
<label class="radio2"><input type="radio" name="rm"><div><b>Enviar um e-mail novo</b><small>As 2 notas num e-mail só, com os destinatários atuais do cadastro.</small></div></label>
<div class="field"><label>Mensagem antes das notas (opcional)</label><div class="input"><input value="Reenviando conforme solicitado por telefone."></div></div>
<div class="mdl-f" style="display:flex;justify-content:flex-end;gap:10px"><button class="btn btn-ghost">Cancelar</button><button class="btn btn-primary">{icon("send", 16)}Reenviar mesmo assim</button></div></div></div>'''
    return notas_lista() + ov


# ═════════════════════════════ CELULAR · CONSULTA ═════════════════════════════
def tabbar(on):
    it = [('inbox', 'Notas'), ('truck', 'Transferências'), ('clipboard-check', 'Conferência'), ('bell', 'Avisos')]
    return '<nav class="tabbar">' + ''.join(f'<a href="#" class="{"on" if n == on else ""}">{icon(i, 20)}{n}</a>' for i, n in it) + '</nav>'


CARDS = [('3.184.052', 'avaria', 'Avaria', 'Têxtil Vale Azul Ltda', '57 d', True, brl(18240.50), '12 cxs · F3'), ('3.186.117', 'rejeicao', 'Rejeição', 'Metalúrgica Serra Leste', '48 d', True, brl(41892), '34 cxs · F1'),
         ('3.190.288', 'avaria', 'Avaria', 'Casa & Mesa Utilidades', '40 d', True, brl(3120.75), '6 cxs · F3'), ('3.195.530', 'avaria', 'Avaria', 'Cerâmica Alto Vale', '27 d', False, brl(9874.30), '22 cxs · F4'),
         ('3.199.447', 'avaria', 'Avaria', 'Têxtil Vale Azul Ltda', '20 d', False, brl(11283.75), '75 cxs · F3')]


def m_lista():
    cards = ''.join(f'<div class="mcard"><div class="l1"><span class="plate">{n}</span><span class="tipo tipo-{t}">{tn}</span></div><div class="l2">{f}</div>'
                    f'<div class="l3"><span class="{"late" if late else ""}">parada há {d}</span><span>{c}</span><b style="color:var(--ink)">{v}</b></div></div>' for n, t, tn, f, d, late, v, c in CARDS)
    scr = f'''{app_bar("Notas", back=False)}<div class="body" style="gap:10px">
<label class="msearch">{icon("search", 18)}<input placeholder="NFD, fornecedor ou chave"><button class="icon-btn" aria-label="Ler código com a câmera" style="width:34px;height:34px">{icon("scan-barcode", 18)}</button></label>
<div class="mchips"><button class="chip on">Pendentes · 128</button><button class="chip">Paradas · 17</button><button class="chip">{icon("sliders-horizontal", 14)}Filtros</button></div>
<div class="mtot"><span>128 notas · mais antigas primeiro</span><b>{brl(486312.40)}</b></div>{cards}</div>{tabbar("Notas")}'''
    return phone('a · Lista de notas', scr)


def m_filtros():
    scr = f'''{app_bar("Notas", back=False)}<div class="body" style="opacity:.35">{"".join('<div class="mcard" style="height:84px"></div>' for _ in range(5))}</div>
<div class="dim"></div><div class="sheet"><div class="grab"></div><div class="ph-row"><h4>Filtros</h4><a href="#" class="t-small" style="color:var(--info);font-weight:600">Limpar</a></div>
<div class="field"><label>Status</label><div class="row" style="gap:6px"><button class="chip on">Pendente</button><button class="chip">Em transferência</button><button class="chip">Devolvido</button></div></div>
<div class="field"><label>Tipo</label><div class="row" style="gap:6px"><button class="chip">Falta</button><button class="chip on">Avaria</button><button class="chip on">Rejeição</button></div></div>
<div class="field"><label>Filial</label><div class="input" style="height:46px"><select><option>Todas</option></select></div></div>
<div class="field"><label>Visão salva</label><div class="input" style="height:46px"><select><option>Avarias · Filial 3</option></select></div></div>
<button class="btn btn-primary big-btn">Ver 96 notas</button></div>'''
    return phone('b · Filtros', scr)


def m_detalhe():
    scr = f'''{app_bar("3.199.447")}<div class="body" style="gap:12px">
<div class="mhead"><div class="row" style="gap:8px"><span class="tipo tipo-avaria">Avaria</span><span class="status st-pendente">Pendente</span><span class="t-caption" style="margin-left:auto">parada há 20 d</span></div>
<div class="t-h3" style="color:var(--title)">{NFD["forn"]}</div><span class="t-caption">{NFD["cnpj"]} · F3 – Brusque</span></div>
<div class="card2"><div class="kvm"><div><span>Valor</span><b>{brl(11283.75)}</b></div><div><span>NF de origem</span><b>21.005 · 100%</b></div><div><span>Volumes</span><b>75 caixas</b></div><div><span>Pallets</span><b>2</b></div><div><span>Entrada</span><b>18/09 · 14:20</b></div><div><span>Prazo</span><b>30 dias</b></div></div></div>
<div class="card2"><div class="ph-row" style="margin-bottom:8px"><h4 style="margin:0">Fotos · 3</h4><a href="#" class="t-small" style="color:var(--info);font-weight:600">Ver</a></div><div class="shot"><div class="ph-t">{icon("image", 20)}</div><div class="ph-t">{icon("image", 20)}</div><div class="add">{icon("camera", 20)}Tirar foto</div></div></div>
<div class="card2"><h4>Últimos eventos</h4><div class="mtl"><div>{icon("mail", 15)}<div><b>E-mail enviado</b><span>18/09 14:32 · Ana Souza</span></div></div><div>{icon("scan-barcode", 15)}<div><b>NFD lançada</b><span>18/09 14:20 · Ana Souza</span></div></div></div></div></div>
<div class="foot"><div class="mact"><button class="btn btn-secondary">{icon("map-pin", 16)}Onde está</button><button class="btn btn-secondary">{icon("share-2", 16)}Compartilhar</button></div></div>'''
    return phone('c · Detalhe da nota', scr)


def m_camera():
    scr = f'''{app_bar("Ler código")}<div class="cam"><div class="tgt"></div><div class="bars"></div><div class="hint2">Aponte para o código de barras do DANFE</div>
<div class="sheet" style="position:relative;border-radius:22px 22px 0 0"><div class="grab"></div><div class="row" style="gap:10px;flex-wrap:nowrap"><span class="ri" style="width:40px;height:40px;border-radius:50%;background:var(--ok-bg);color:var(--ok);display:grid;place-items:center;flex:none">{icon("check", 20)}</span>
<div><b>NFD 3.199.447 encontrada</b><div class="t-caption">Têxtil Vale Azul Ltda · Pendente · 20 d</div></div></div><button class="btn btn-primary big-btn">Abrir a nota</button></div></div>'''
    return phone('d · Buscar pela câmera', scr)


def m_transf():
    trs = [('TR-000125', 'Metalúrgica Serra Leste', 'hoje · F1 · frota 2856/1365', 'ok', 'Conferida'), ('TR-000124', 'Fiação Itajaí S.A.', 'hoje · F2 · frota 2856/1365', 'ok', 'Conferida'),
           ('TR-000126', 'Têxtil Vale Azul Ltda', '08/10 · F3 · vencida', 'warn', 'Divergência'), ('TR-000123', 'Cerâmica Alto Vale', '11/10 · F4 · frota 3012/1402/1530/1611', 'mut', 'A conferir')]
    lst = ''.join(f'<div class="mcard"><div class="l1"><span style="font-family:var(--display);font-weight:700;color:var(--title)">{i}</span><span class="tag {c}">{s}</span></div><div class="l2">{f}</div><div class="l3"><span>{d}</span></div></div>' for i, f, d, c, s in trs)
    scr = f'''{app_bar("Transferências", back=False)}<div class="body" style="gap:10px"><div class="mchips"><button class="chip on">Em transferência · 24</button><button class="chip">Vencidas · 1</button><button class="chip">Hoje · 2</button></div>{lst}</div>{tabbar("Transferências")}'''
    return phone('e · Transferências', scr)


def m_menu():
    from rodada3a import nav_html
    scr = f'''{app_bar("Notas", back=False)}<div class="body" style="opacity:.35">{"".join('<div class="mcard" style="height:84px"></div>' for _ in range(5))}</div><div class="dim"></div>
<div class="drawer"><div class="brand"><img src="{LOGO_SRC}" alt="Transben"></div><nav style="margin-top:6px">{nav_html("Notas")}</nav>
<div class="side-foot"><div class="avatar">AS</div><div class="who"><b>Ana Souza</b><span>Operação · Matriz</span></div></div></div>'''
    return phone('f · Menu ☰', scr)


if __name__ == '__main__':
    import os
    os.makedirs(OUT, exist_ok=True)
    p3 = board('Detalhe da NFD e reenvio',
               'Rodada 7 · Os outros dois jeitos de abrir a nota (a preferência oferece painel lateral, janela e página inteira), a aba de e-mails da nota e o aviso de "e-mail já enviado" ao reenviar.',
               [('1 · Detalhe em janela', 'no meio da tela, sobre a lista; setas passam para a nota anterior e a próxima', janela()),
                ('2 · Detalhe em página inteira', 'endereço próprio da nota (dá para mandar o link); itens, fotos, linha do tempo e comentários', pagina_inteira()),
                ('3 · Aba E-mails da nota', 'tudo o que já foi enviado desta nota', aba_emails()),
                ('4 · Reenviar · aviso de já enviado', 'mostra quando e por quem cada nota já foi enviada; padrão é responder na mesma conversa', reenvio())], CSS)
    p4 = board('Celular · consulta',
               'Rodada 7 · O sistema no celular para consultar: lista de notas com busca e filtros, detalhe da nota, busca pela câmera, transferências e o menu. Lançamento, Admin e relatórios ficam no computador.',
               [('1 · Notas no celular', 'cartões em vez de tabela; filtros num painel de baixo', phones(m_lista(), m_filtros(), m_detalhe())),
                ('2 · Câmera, transferências e menu', 'ler o código do DANFE abre a nota; menu pelo botão ☰', phones(m_camera(), m_transf(), m_menu()))], CSS)
    for n, h in [('3-detalhe-da-nfd-e-reenvio.html', p3), ('4-celular-consulta.html', p4)]:
        open(f'{OUT}/{n}', 'w', encoding='utf-8').write(h.replace('<title>Rodada 3a ·', '<title>Rodada 7 ·'))
    print('ok')
