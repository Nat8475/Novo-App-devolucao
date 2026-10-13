"""Rodada 4 (Fase 2) · Celular e coletor: página da filial (sem login), conferência por bipagem e aplicativo instalado."""
import sys

import rodada2 as r2
from rodada2 import icon, brl, num, LOGO_SRC, TB_SRC
from rodada3a import board
from rodada3b import CSS as CSS3B

OUT = sys.argv[3]

CSS = CSS3B + '''
.phones{height:100%;display:flex;flex-direction:column;background:var(--bg)}
.phones>.band{height:4px;background:var(--red);flex:none}
.prow3{flex:1;display:flex;justify-content:center;align-items:center;gap:64px}
.pcol{display:flex;flex-direction:column;align-items:center;gap:10px}
.plabel{font-family:var(--display);font-weight:600;font-size:.9rem;letter-spacing:.06em;text-transform:uppercase;color:var(--ink2)}
.phone{width:360px;height:790px;border-radius:46px;background:#0B0F24;padding:9px;box-shadow:0 30px 60px -24px rgba(var(--shadow),.55)}
.scr{height:100%;border-radius:38px;overflow:hidden;background:var(--bg);display:flex;flex-direction:column;position:relative;font-size:.9rem}
.sbar{height:36px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:6px 26px 0;font-size:.8rem;font-weight:600;color:var(--ink)}
.sbar .ic{display:flex;gap:5px;align-items:center}
.sbar.dark{background:var(--side);color:#fff}
.abar{flex:none;display:flex;align-items:center;gap:10px;padding:8px 14px 12px;background:var(--side);color:#fff}
.abar .t{font-family:var(--display);font-weight:700;font-size:1.25rem;letter-spacing:.03em;text-transform:uppercase;flex:1}
.abar .icon-btn{color:#fff;width:40px;height:40px}
.abar+.rb{height:3px;background:var(--red);flex:none}
.wbar{flex:none;display:flex;align-items:center;justify-content:space-between;padding:6px 16px 12px;background:var(--surface);border-bottom:1px solid var(--line)}
.wbar img{height:26px}
.body{flex:1;min-height:0;overflow:hidden;padding:14px;display:flex;flex-direction:column;gap:12px}
.card2{background:var(--surface);border:var(--border_w) solid var(--line);border-radius:16px;padding:14px}
.card2 h4{margin:0 0 8px;font-family:var(--display);font-size:1rem;letter-spacing:.04em;text-transform:uppercase;color:var(--title)}
.kvm{display:grid;grid-template-columns:1fr 1fr;gap:8px 12px;font-size:.84rem}
.kvm span{display:block;font-size:.72rem;color:var(--ink3)}
.kvm b{font-variant-numeric:tabular-nums}
.big-btn{height:54px;border-radius:14px;font-size:1rem;width:100%}
.foot{flex:none;padding:12px 14px 22px;background:var(--surface);border-top:1px solid var(--line);display:flex;flex-direction:column;gap:8px}
.shot{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.shot .ph-t{width:auto;height:76px;border-radius:10px}
.shot .add{height:76px;border-radius:10px;border:1.5px dashed var(--line);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font-size:.72rem;color:var(--ink2);background:var(--surface);text-align:center}
.nfds{display:flex;flex-wrap:wrap;gap:6px}
.res{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:12px;padding:24px}
.res .ri{width:76px;height:76px;border-radius:50%;display:grid;place-items:center}
.res .ri.ok{background:var(--ok-bg);color:var(--ok)}
.res .ri.err{background:var(--err-bg);color:var(--err)}
.res .ri.mut{background:var(--surface2);color:var(--ink2);border:1px solid var(--line)}
.res h3{margin:0;font-family:var(--display);font-size:1.6rem;text-transform:uppercase;letter-spacing:.02em;color:var(--title)}
.res p{margin:0;color:var(--ink2);line-height:1.5;max-width:30ch}
.res a.btn{text-decoration:none}
/* conferência */
.vf{height:150px;border-radius:16px;background:linear-gradient(160deg,#1a2240,#0b0f24);position:relative;overflow:hidden;flex:none}
.vf::before{content:"";position:absolute;inset:26px 60px;border:3px solid rgba(255,255,255,.85);border-radius:14px}
.vf::after{content:"";position:absolute;left:60px;right:60px;top:50%;height:2px;background:var(--red);box-shadow:0 0 12px var(--red)}
.vf .vt{position:absolute;left:0;right:0;bottom:8px;text-align:center;color:#C9D0F2;font-size:.75rem}
.ctr{display:flex;align-items:baseline;justify-content:space-between}
.ctr .n{font-family:var(--display);font-weight:700;font-size:2.3rem;color:var(--title);font-variant-numeric:tabular-nums;line-height:1}
.ctr .n small{font-size:1.1rem;color:var(--ink3)}
.pbar{height:10px;border-radius:999px;background:var(--line2);overflow:hidden}
.pbar span{display:block;height:100%;background:var(--ok)}
.item{padding:10px 0;border-bottom:1px solid var(--line2);font-size:.84rem}
.item:last-child{border-bottom:0}
.item .l1{display:flex;justify-content:space-between;gap:8px;align-items:center}
.item .l1 b{font-weight:600}
.item .l2{display:flex;justify-content:space-between;color:var(--ink3);font-size:.75rem;margin-top:3px;font-variant-numeric:tabular-nums}
.cnt2{font-family:var(--display);font-weight:700;font-size:1.05rem;font-variant-numeric:tabular-nums}
.cnt2.ok{color:var(--ok)}.cnt2.falta{color:var(--err)}.cnt2.sobra{color:var(--warn)}
.snack{position:absolute;left:12px;right:12px;bottom:98px;display:flex;gap:10px;align-items:center;padding:12px 14px;border-radius:14px;background:#1F2433;color:#fff;font-size:.84rem;box-shadow:0 12px 30px -10px rgba(0,0,0,.5)}
.snack .si{width:30px;height:30px;border-radius:50%;background:var(--warn);color:#fff;display:grid;place-items:center;flex:none}
.sheet{position:absolute;left:0;right:0;bottom:0;background:var(--surface);border-radius:22px 22px 0 0;padding:10px 16px 22px;display:flex;flex-direction:column;gap:12px;box-shadow:0 -20px 50px -20px rgba(0,0,0,.45);z-index:3}
.sheet .grab{width:44px;height:5px;border-radius:999px;background:var(--line);align-self:center}
.sheet h4{margin:0;font-family:var(--display);font-size:1.2rem;text-transform:uppercase;letter-spacing:.02em;color:var(--title)}
.dim{position:absolute;inset:0;background:rgba(10,14,38,.5);z-index:2}
.opt{display:flex;gap:10px;align-items:center;padding:11px 12px;border:var(--border_w) solid var(--line);border-radius:12px;font-size:.84rem}
.opt.on{border-color:var(--primary);box-shadow:inset 0 0 0 1px var(--primary)}
.opt small{display:block;color:var(--ink3);font-size:.72rem}
.stepper{display:flex;align-items:center;border:var(--border_w) solid var(--line);border-radius:12px;overflow:hidden;height:48px}
.stepper button{width:52px;height:100%;border:0;background:var(--surface2);font-size:1.3rem;color:var(--ink)}
.stepper span{flex:1;text-align:center;font-weight:700;font-size:1.1rem;font-variant-numeric:tabular-nums}
.off{flex:none;display:flex;align-items:center;gap:8px;padding:9px 14px;background:var(--warn-bg);color:var(--warn);font-size:.8rem;font-weight:600}
.trc{display:flex;flex-direction:column;gap:6px;padding:12px;border:var(--border_w) solid var(--line);border-radius:14px;background:var(--surface)}
.trc .l1{display:flex;justify-content:space-between;align-items:center}
.trc .l2{font-size:.78rem;color:var(--ink3)}
.home{flex:1;background:linear-gradient(170deg,#2a3a7a,#121a3f 60%,#0b0f24);padding:30px 22px;display:grid;grid-template-columns:repeat(4,1fr);gap:22px 10px;align-content:start}
.app-ic{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:.68rem;color:#fff}
.app-ic i{width:58px;height:58px;border-radius:15px;background:rgba(255,255,255,.16);display:block}
.app-ic.rms i{background:#fff;display:grid;place-items:center;font-style:normal;box-shadow:0 0 0 3px rgba(219,25,32,.0)}
.app-ic.rms img{width:46px}
.splash{flex:1;background:var(--side);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;color:#fff;position:relative}
.splash .lg{background:#fff;padding:14px 18px;border-radius:14px}
.splash .lg img{height:40px;display:block}
.splash::after{content:"";position:absolute;left:0;right:0;top:0;height:4px;background:var(--red)}
.brw{flex:none;display:flex;align-items:center;gap:8px;padding:6px 12px 10px;background:var(--surface);border-bottom:1px solid var(--line)}
.brw .url{flex:1;height:34px;border-radius:999px;background:var(--surface2);display:flex;align-items:center;gap:6px;padding:0 12px;font-size:.78rem;color:var(--ink2)}
'''

SB = f'<div class="sbar"><span>9:41</span><span class="ic">{icon("signal", 14)}{icon("wifi", 14)}{icon("battery-full", 16)}</span></div>'
SB_D = f'<div class="sbar dark"><span>9:41</span><span class="ic">{icon("signal", 14)}{icon("wifi", 14)}{icon("battery-full", 16)}</span></div>'
SB_OFF = f'<div class="sbar dark"><span>9:41</span><span class="ic">{icon("signal", 14)}{icon("wifi-off", 14)}{icon("battery-full", 16)}</span></div>'


def phone(label, scr):
    return f'<div class="pcol"><div class="plabel">{label}</div><div class="phone"><div class="scr">{scr}</div></div></div>'


def phones(*ps):
    return f'<div class="phones"><div class="band"></div><div class="prow3">{"".join(ps)}</div></div>'


# ═════════════════════════════ PÁGINA DA FILIAL ═════════════════════════════
def fil_head():
    return f'{SB}<div class="wbar"><img src="{LOGO_SRC}" alt="Transben"><span class="t-caption">Entrega de devolução</span></div>'


def fil_dados():
    return f'''<div class="card2"><div class="ph-row" style="margin-bottom:8px"><h4 style="margin:0">TR-000124</h4><span class="status st-transf">Em transferência</span></div>
<div class="kvm"><div><span>Fornecedor</span><b>Fiação Itajaí S.A.</b></div><div><span>Agendada</span><b>10/10/2026</b></div><div><span>Motorista</span><b>Carlos Eduardo</b></div><div><span>Frota</span><b>2856/1365</b></div><div><span>Caixas</span><b>21</b></div><div><span>Pallets</span><b>2</b></div></div>
<div style="margin-top:10px"><span class="t-caption">NFDs</span><div class="nfds" style="margin-top:4px"><span class="plate">3.191.402</span><span class="plate">3.202.880</span></div></div></div>'''


def filial_inicio():
    scr = f'''{fil_head()}<div class="body">
<div><div class="t-h2" style="color:var(--title)">Filial 2 – Itajaí</div><div class="t-caption" style="margin-top:2px">Confirme a entrega desta devolução ao fornecedor.</div></div>
{fil_dados()}
<div class="card2"><h4>Comprovantes</h4><div class="shot"><div class="add">{icon("camera", 22)}Canhoto assinado</div><div class="add">{icon("camera", 22)}Comunicado</div><div class="add">{icon("image-plus", 22)}Da galeria</div></div>
<div class="t-caption" style="margin-top:8px">Opcional, mas ajuda a Matriz a validar mais rápido.</div></div></div>
<div class="foot"><button class="btn btn-primary big-btn">Informar entrega</button></div>'''
    return phone('a · Abrir o link', scr)


def filial_preenchida():
    scr = f'''{fil_head()}<div class="body">
<div class="card2"><h4>Comprovantes</h4><div class="shot"><div class="ph-t">{icon("image", 20)}<span class="stamp">10/10 08:39</span></div><div class="ph-t">{icon("image", 20)}<span class="stamp">10/10 08:40</span></div><div class="ph-t">{icon("image", 20)}<span class="stamp">10/10 08:40</span></div></div>
<div class="row" style="margin-top:8px;gap:8px"><button class="btn btn-secondary btn-sm">{icon("camera", 14)}Mais fotos</button><span class="t-caption">3 fotos com data e hora</span></div></div>
<div class="card2 stack" style="gap:12px"><h4 style="margin:0">Dados da entrega</h4>
<div class="field"><label>Data da entrega</label><div class="input" style="height:48px">{icon("calendar", 16)}<input value="10/10/2026"></div></div>
<div class="field"><label>Quem recebeu no fornecedor</label><div class="input" style="height:48px"><input value="Juliana Pires"></div></div>
<div class="field"><label>Observação</label><div class="input" style="height:48px"><input placeholder="Opcional"></div></div></div></div>
<div class="foot"><button class="btn btn-primary big-btn">{icon("check", 18)}Confirmar entrega</button><span class="t-caption" style="text-align:center">TR-000124 · Fiação Itajaí S.A. · 2 NFDs</span></div>'''
    return phone('b · Fotos e dados', scr)


def filial_ok():
    scr = f'''{fil_head()}<div class="res"><div class="ri ok">{icon("check", 40)}</div><h3>Entrega informada</h3>
<p>Obrigado! A Matriz vai conferir os comprovantes e concluir a transferência.</p>
<div class="card2" style="width:100%;text-align:left;margin-top:8px"><div class="kvm"><div><span>Transferência</span><b>TR-000124</b></div><div><span>Entregue em</span><b>10/10/2026</b></div><div><span>Recebido por</span><b>Juliana Pires</b></div><div><span>Comprovantes</span><b>3 fotos</b></div></div></div>
<span class="t-caption">Pode fechar esta página.</span></div>'''
    return phone('c · Enviado', scr)


def estado(label, ic, cls, titulo, texto, extra=''):
    scr = f'{fil_head()}<div class="res"><div class="ri {cls}">{icon(ic, 36)}</div><h3>{titulo}</h3><p>{texto}</p>{extra}</div>'
    return phone(label, scr)


# ═════════════════════════════ CONFERÊNCIA ═════════════════════════════
def app_bar(t, sb=SB_D, back=True):
    b = f'<button class="icon-btn" aria-label="Voltar">{icon("arrow-left", 20)}</button>' if back else f'<button class="icon-btn" aria-label="Menu">{icon("menu", 20)}</button>'
    return f'{sb}<div class="abar">{b}<span class="t">{t}</span><button class="icon-btn" aria-label="Mais">{icon("ellipsis-vertical", 20)}</button></div><div class="rb"></div>'


def conf_escolher():
    trs = [('TR-000125', 'Metalúrgica Serra Leste', 'hoje · frota 2856/1365 · 3 NFDs · 26 cxs', ''), ('TR-000124', 'Fiação Itajaí S.A.', 'hoje · frota 2856/1365 · 2 NFDs · 21 cxs', 'and'),
           ('TR-000123', 'Cerâmica Alto Vale', '11/10 · frota 3012/1402/1530/1611 · 1 NFD · 22 cxs', ''), ('TR-000122', 'Casa & Mesa Utilidades', '14/10 · frota 418 · 4 NFDs · 31 cxs', '')]
    lst = ''.join(f'<div class="trc"><div class="l1"><span class="tr-id" style="font-family:var(--display);font-weight:700;color:var(--title)">{i}</span>'
                  f'{"<span class=" + chr(34) + "tag warn" + chr(34) + ">em andamento · 19/21</span>" if s else ""}</div><b>{f}</b><span class="l2">{d}</span></div>' for i, f, d, s in trs)
    scr = f'''{app_bar("Conferência", back=False)}<div class="body">
<div class="scan" style="height:54px">{icon("scan-line", 20)}<input placeholder="Bipe o documento de carga"></div>
<div class="t-label">Para sair hoje e próximos dias</div>{lst}</div>'''
    return phone('a · Escolher transferência', scr)


ITENS = [('445612-1', 'Escorredor louças 41cm', '3.202.880', 6, 12, 10, 'falta'), ('445613-1', 'Porta-talheres inox', '3.202.880', 12, 6, 6, 'ok'),
         ('448866-2', 'Toalha banho 70x140', '3.191.402', 6, 3, 3, 'ok')]


def itens_html(destaque=None, manual=False):
    out = ''
    for cod, d, nfd, pc, esp, lido, st in ITENS:
        cls = 'falta' if lido < esp else 'sobra' if lido > esp else 'ok'
        extra = ''
        if manual and cod == '445612-1':
            extra = f'<div style="margin-top:5px"><span class="tag warn">+4 peças manuais · 64 de 72 pç</span></div>'
        out += (f'<div class="item"{" style=" + chr(34) + "background:var(--sel);margin:0 -14px;padding:10px 14px" + chr(34) if destaque == cod else ""}>'
                f'<div class="l1"><b>{d}</b><span class="cnt2 {cls}">{lido}/{esp} cx</span></div>'
                f'<div class="l2"><span>{cod} · NFD {nfd}</span><span>{pc} pç/cx · {lido * pc} de {esp * pc} pç</span></div>{extra}</div>')
    return out


def conf_bipando():
    scr = f'''{app_bar("TR-000124")}<div class="body">
<div class="vf"><span class="vt">Aponte para o QR da etiqueta · leitura contínua</span></div>
<div class="card2" style="padding:12px 14px"><div class="ctr"><span class="n">19<small> / 21 caixas</small></span><span class="t-caption">2 NFDs · 3 itens</span></div><div class="pbar" style="margin-top:8px"><span style="width:90%"></span></div></div>
<div class="card2" style="padding:4px 14px">{itens_html("445612-1")}</div></div>
<div class="snack"><span class="si">{icon("copy", 16)}</span><span><b>Caixa já lida</b> · série 2942 de 445612-1. Não contou de novo.</span></div>
<div class="foot"><div class="row" style="gap:8px;flex-wrap:nowrap"><button class="btn btn-secondary" style="flex:1;height:48px">{icon("keyboard", 16)}Digitar</button><button class="btn btn-primary" style="flex:1.4;height:48px">Concluir</button></div></div>'''
    return phone('b · Bipando as caixas', scr)


def conf_desconhecido():
    scr = f'''{app_bar("TR-000125")}<div class="body">
<div class="vf"><span class="vt">Aponte para o QR da etiqueta</span></div>
<div class="card2" style="padding:12px 14px"><div class="ctr"><span class="n">7<small> / 26 caixas</small></span></div></div></div>
<div class="dim"></div><div class="sheet"><div class="grab"></div><h4>Caixa nova no catálogo</h4>
<div class="t-caption">GTIN <b style="color:var(--ink)">17896459704572</b> ainda não está ligado a um produto da Metalúrgica Serra Leste. Escolha o item da nota:</div>
<div class="opt on"><input type="radio" checked aria-label="Escolher"><div><b>Escorredor louças 41cm</b><small>445612-1 · NFD 3.186.117 · 72 pç</small></div></div>
<div class="opt"><input type="radio" aria-label="Escolher"><div><b>Escorredor louças 50cm</b><small>445614-1 · NFD 3.186.117 · 36 pç</small></div></div>
<div class="field"><label>Peças por caixa</label><div class="stepper"><button>−</button><span>6</span><button>+</button></div><span class="hint">Impresso na etiqueta como “Embalagem: 6 PC”.</span></div>
<button class="btn btn-primary big-btn">Ligar e contar esta caixa</button><span class="t-caption" style="text-align:center">Da próxima vez será automático.</span></div>'''
    return phone('c · Código desconhecido', scr)


def conf_offline():
    scr = f'''{app_bar("TR-000124", SB_OFF)}<div class="off">{icon("cloud-off", 16)}Sem internet · 7 leituras guardadas no aparelho</div><div class="body">
<div class="vf"><span class="vt">Pode continuar bipando</span></div>
<div class="card2" style="padding:12px 14px"><div class="ctr"><span class="n">14<small> / 21 caixas</small></span><span class="t-caption">7 aguardando envio</span></div><div class="pbar" style="margin-top:8px"><span style="width:66%"></span></div></div>
<div class="card2" style="padding:4px 14px"><div class="t-label" style="padding:8px 0 2px">Últimas leituras</div>
<div class="read ok"><span class="ri">{icon("check", 14)}</span><div><code>445612-1</code> · série 2948<small>09:41 · {icon("clock", 11)} aguardando envio</small></div><span></span></div>
<div class="read ok"><span class="ri">{icon("check", 14)}</span><div><code>445612-1</code> · série 2947<small>09:41 · {icon("clock", 11)} aguardando envio</small></div><span></span></div>
<div class="read ok" style="border:0"><span class="ri">{icon("check", 14)}</span><div><code>445613-1</code> · série 0311<small>09:40 · enviado</small></div><span></span></div></div></div>
<div class="foot"><button class="btn btn-primary" style="height:48px" disabled>Concluir quando voltar a internet</button></div>'''
    return phone('d · Sem internet', scr)


def conf_manual():
    scr = f'''{app_bar("TR-000124")}<div class="body"><div class="card2" style="padding:4px 14px">{itens_html()}</div></div>
<div class="dim"></div><div class="sheet"><div class="grab"></div><h4>Peças fora da caixa</h4>
<div class="t-caption"><b style="color:var(--ink)">Escorredor louças 41cm</b> · 445612-1 · NFD 3.202.880</div>
<div class="field"><label>Quantidade de peças</label><div class="stepper"><button>−</button><span>4</span><button>+</button></div></div>
<div class="field"><label>Motivo</label><div class="input" style="height:48px"><input value="Peças soltas no pallet"></div></div>
<div class="alert info" style="font-size:.8rem">{icon("info", 14)}<span>Fica marcado como <b>lançamento manual</b> na conferência.</span></div>
<button class="btn btn-primary big-btn">Somar 4 peças</button></div>'''
    return phone('e · Peças fora da caixa', scr)


def conf_concluir():
    scr = f'''{app_bar("TR-000124")}<div class="body">
<div class="alert warn">{icon("triangle-alert", 16)}<span><b>Faltam 8 peças</b> em 1 item. A saída não é bloqueada; a divergência vai para a linha do tempo.</span></div>
<div class="card2" style="padding:4px 14px">{itens_html(manual=True)}</div>
<div class="card2"><div class="kvm"><div><span>Caixas lidas</span><b>19 de 21</b></div><div><span>Manuais</span><b>4 peças</b></div><div><span>Repetidas ignoradas</span><b>2</b></div><div><span>Tempo</span><b>6 min</b></div></div></div>
<div class="field"><label>Observação</label><div class="input" style="height:48px"><input placeholder="Opcional"></div></div></div>
<div class="foot"><button class="btn btn-primary big-btn">Concluir com divergência</button><button class="btn btn-ghost">Continuar bipando</button></div>'''
    return phone('f · Concluir', scr)


# ═════════════════════════════ APLICATIVO ═════════════════════════════
def app_instalar():
    scr = f'''{SB}<div class="brw">{icon("lock", 14)}<div class="url">rms.transben.com.br</div>{icon("ellipsis-vertical", 18)}</div>
<div class="body" style="opacity:.35">{conf_escolher_body()}</div>
<div class="dim" style="background:rgba(10,14,38,.25)"></div><div class="sheet"><div class="grab"></div>
<div class="row" style="gap:12px;flex-wrap:nowrap"><div style="width:56px;height:56px;border-radius:14px;background:#fff;border:1px solid var(--line);display:grid;place-items:center;flex:none"><img src="{TB_SRC}" alt="" style="width:42px"></div><div><b>Instalar o RMS Transben</b><div class="t-caption">Abre em tela cheia, com ícone na tela inicial. Sem loja de aplicativos.</div></div></div>
<button class="btn btn-primary big-btn">Instalar</button><button class="btn btn-ghost">Agora não</button></div>'''
    return phone('a · Aviso de instalar', scr)


def conf_escolher_body():
    return '<div class="trc"><b>TR-000125</b><span class="l2">hoje · 26 cxs</span></div><div class="trc"><b>TR-000124</b><span class="l2">hoje · 21 cxs</span></div><div class="trc"><b>TR-000123</b><span class="l2">11/10 · 22 cxs</span></div>'


def app_home():
    ics = ''.join('<div class="app-ic"><i></i>App</div>' for _ in range(6))
    scr = f'''<div class="sbar dark" style="background:#2a3a7a"><span>9:41</span><span class="ic">{icon("signal", 14)}{icon("wifi", 14)}{icon("battery-full", 16)}</span></div>
<div class="home">{ics}<div class="app-ic rms"><i><img src="{TB_SRC}" alt=""></i>RMS Transben</div>{"".join('<div class="app-ic"><i></i>App</div>' for _ in range(5))}</div>'''
    return phone('b · Ícone na tela inicial', scr)


def app_splash():
    scr = f'''<div class="splash"><div class="lg"><img src="{LOGO_SRC}" alt="Transben"></div><div style="font-family:var(--display);font-weight:700;letter-spacing:.12em;text-transform:uppercase">Controle de devoluções</div>
<div style="position:absolute;bottom:40px;font-size:.75rem;color:#C9D0F2">Ambiente de produção · v12</div></div>'''
    return phone('c · Abertura', scr)


def pagina():
    exp = '<a class="btn btn-secondary" href="#" style="margin-top:6px">Falar com a Matriz</a>'
    frames = [
        ('1 · Página da filial', 'link do e-mail, sem login, pensada para celular: dados da transferência, fotos do canhoto e do comunicado, confirmar', phones(filial_inicio(), filial_preenchida(), filial_ok())),
        ('2 · Página da filial · outros estados', 'link expirado, revogado e já confirmado', phones(
            estado('d · Link expirado', 'clock', 'mut', 'Link expirado', 'Este link valia até 16/10/2026. Peça um novo para a Matriz.', exp),
            estado('e · Link revogado', 'ban', 'err', 'Link cancelado', 'A Matriz cancelou este link. Se a entrega já foi feita, avise por telefone ou e-mail.', exp),
            estado('f · Já confirmado', 'circle-check', 'ok', 'Já confirmada', 'Esta entrega já foi informada em 10/10/2026 às 08:41 por Juliana Pires.'))),
        ('3 · Conferência', 'escolher a transferência, bipar caixas com contagem por item e aviso de caixa repetida, ligar código novo ao catálogo', phones(conf_escolher(), conf_bipando(), conf_desconhecido())),
        ('4 · Conferência · sem internet, manual e conclusão', 'leituras guardadas no aparelho; peças fora da caixa; divergência não bloqueia a saída', phones(conf_offline(), conf_manual(), conf_concluir())),
        ('5 · Aplicativo instalado', 'aviso de instalar, ícone na tela inicial e tela de abertura (celular e coletor)', phones(app_instalar(), app_home(), app_splash())),
    ]
    h = board('Celular e coletor',
              'Rodada 4 · Fase 2. Página da filial (sem login), conferência por bipagem (funciona sem internet) e o sistema instalado como aplicativo. No coletor a tela é a mesma; a leitura vem do leitor embutido em vez da câmera.',
              frames, CSS)
    return h.replace('<title>Rodada 3a ·', '<title>Rodada 4 ·')


if __name__ == '__main__':
    import os
    os.makedirs(OUT, exist_ok=True)
    open(f'{OUT}/2-celular-filial-e-conferencia.html', 'w', encoding='utf-8').write(pagina())
    print('ok')
