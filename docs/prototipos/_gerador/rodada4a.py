"""Rodada 4 (Fase 2) · Transferências: lista, nova, detalhe, reagendar, registrar entrega e protocolo."""
import sys

import rodada2 as r2
from rodada2 import icon, brl, num
from rodada3a import shell, board
from rodada3b import CSS as CSS3B

OUT = sys.argv[3]

CSS = CSS3B + '''
.seg button{white-space:nowrap}
.split aside .aside{align-self:stretch}
.f3w{display:grid;grid-template-columns:1.5fr 1fr 1fr;gap:14px}
.e3{display:grid;grid-template-columns:430px minmax(0,1fr);gap:18px;height:calc(100% - 228px)}
.e3 .cfg{display:flex;flex-direction:column;gap:10px;overflow:hidden}
.e3 .cfg .sec{padding:10px 14px}
.e3 .cfg .sec h3{margin:0 0 8px;font-size:.95rem}
.e3 .rcpt{display:grid;grid-template-columns:48px minmax(0,1fr);gap:6px 8px;align-items:start;font-size:.8rem}
.e3 .rcpt>span:nth-child(odd){color:var(--ink3);padding-top:4px}
.e3 .rcpt .row{gap:4px}
.e3 .mchip{height:24px;font-size:.78rem}
.e3 .anx{display:grid;grid-template-columns:1fr;gap:3px;font-size:.84rem}
.e3 .anx label{white-space:nowrap}
.e3 .anx label{display:flex;align-items:center;gap:8px}
.e3 .anx small{color:var(--ink3);margin-left:auto;font-variant-numeric:tabular-nums}
.e3 .prev{background:var(--surface);border:var(--border_w) solid var(--line);border-radius:var(--r-l);display:flex;flex-direction:column;overflow:hidden}
.e3 .prev .bar{display:flex;align-items:center;justify-content:space-between;padding:10px 14px;border-bottom:var(--border_w) solid var(--line)}
.e3 .prev iframe{flex:1;border:0;width:100%;background:#F3F4F6}
.emailcfg{display:flex;flex-direction:column;gap:6px;padding:10px 12px;border:var(--border_w) solid var(--line);border-radius:var(--r-m);background:var(--surface2);font-size:.8rem;color:var(--ink2)}
.emailcfg b{color:var(--ink)}
.frw{display:grid;grid-template-columns:1fr 1.7fr .6fr;gap:14px}
.frota{display:flex;align-items:center;gap:6px}
.frota .fz{width:132px;padding:0 10px;gap:6px}
.frota .fz input{width:48px;min-width:48px;flex:none;font-variant-numeric:tabular-nums}
.frota .sl{color:var(--ink3);font-weight:600}
.ptab td:first-child b{white-space:nowrap}
.agenda{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;margin:12px 0}
.dia{background:var(--surface);border:var(--border_w) solid var(--line);border-radius:var(--r-m);padding:8px 10px;font-size:.8rem;color:var(--ink2)}
.dia b{display:block;font-family:var(--display);font-size:1.05rem;color:var(--ink);font-weight:600;letter-spacing:.02em}
.dia .n{display:flex;justify-content:space-between;align-items:center;margin-top:4px;font-variant-numeric:tabular-nums}
.dia.hoje{border-color:var(--primary);box-shadow:inset 0 0 0 1px var(--primary)}
.dia.venc{border-color:var(--err);background:var(--err-bg)}
.dia.venc b,.dia.venc{color:var(--err)}
.tr-id{font-family:var(--display);font-weight:700;letter-spacing:.04em;color:var(--navy);font-variant-numeric:tabular-nums}
[data-tema="escuro"] .tr-id{color:var(--ink)}
.conf{display:inline-flex;align-items:center;gap:5px;font-size:.8rem;color:var(--ink2)}
.conf.ok{color:var(--ok)}.conf.div{color:var(--warn)}
.steps{display:flex;gap:0;margin:4px 0 16px;background:var(--surface);border:var(--border_w) solid var(--line);border-radius:var(--r-l);overflow:hidden}
.step{flex:1;display:flex;align-items:center;gap:10px;padding:12px 16px;font-size:.875rem;color:var(--ink3);border-right:1px solid var(--line2)}
.step:last-child{border-right:0}
.step .sn{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:.8rem;background:var(--surface2);border:1px solid var(--line)}
.step.done{color:var(--ink2)}.step.done .sn{background:var(--ok-bg);color:var(--ok);border-color:transparent}
.step.on{color:var(--ink);font-weight:600;box-shadow:inset 0 -3px 0 var(--red)}.step.on .sn{background:var(--navy);color:#fff;border-color:var(--navy)}
.nsel{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;gap:12px;align-items:center;padding:9px 0;border-bottom:1px solid var(--line2);font-size:.84rem}
.nsel:last-child{border-bottom:0}
.dst{display:flex;flex-direction:column;gap:4px;font-size:.84rem}
.dst small{color:var(--ink3);font-size:.75rem;text-transform:uppercase;letter-spacing:.06em;font-weight:600;margin-top:6px}
.trd{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:20px;height:calc(100% - 92px)}
.trd-main{display:flex;flex-direction:column;gap:14px;overflow:hidden}
.kv4{display:grid;grid-template-columns:repeat(4,1fr);border:var(--border_w) solid var(--line);border-radius:var(--r-m);overflow:hidden;background:var(--surface)}
.kv4 div{padding:10px 12px;border-right:1px solid var(--line2);border-bottom:1px solid var(--line2)}
.kv4 div:nth-child(4n){border-right:0}
.kv4 div:nth-last-child(-n+4){border-bottom:0}
.kv4 span{display:block;font-size:.75rem;color:var(--ink3)}
.kv4 b{display:block;font-size:.9rem;margin-top:2px;font-variant-numeric:tabular-nums}
.side-col{display:flex;flex-direction:column;gap:14px;min-height:0;overflow:hidden}
.tl .dot.ok{background:var(--ok-bg);color:var(--ok);border-color:transparent}
.tl .dot.warn{background:var(--warn-bg);color:var(--warn);border-color:transparent}
.tl .dot.info{background:var(--info-bg);color:var(--info);border-color:transparent}
.tl em{font-style:normal;display:block;margin-top:6px;font-size:.8rem;color:var(--ink2);background:var(--surface2);border:1px solid var(--line2);border-radius:8px;padding:6px 10px}
.cm{display:flex;gap:10px;font-size:.84rem;padding:8px 0;border-bottom:1px solid var(--line2)}
.cm:last-of-type{border-bottom:0}
.cm .av{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:.7rem;color:#fff;flex:none}
.cm b{font-weight:600}.cm small{color:var(--ink3);margin-left:6px}
.cm p{margin:2px 0 0;line-height:1.45}
.mention{color:var(--info);font-weight:600;background:var(--info-bg);border-radius:4px;padding:0 4px}
.cm-in{display:flex;align-items:center;gap:8px;border:var(--border_w) solid var(--line);border-radius:var(--r-m);padding:6px 6px 6px 12px;margin-top:8px;font-size:.84rem;color:var(--ink3);position:relative}
.cm-in span{flex:1}
.ment-pop{position:absolute;left:10px;bottom:44px;width:240px;padding:6px;z-index:2}
.ment-pop div{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:6px;font-size:.84rem;color:var(--ink)}
.ment-pop div.on{background:var(--sel)}
.link-box{display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px dashed var(--line);border-radius:var(--r-m);background:var(--surface2);font-size:.8rem;color:var(--ink2);font-variant-numeric:tabular-nums}
.link-box span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mdl{width:620px;padding:22px;display:flex;flex-direction:column;gap:14px}
.mdl-h{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
.mdl-h h2{margin:0}
.mdl-f{display:flex;justify-content:flex-end;gap:10px;padding-top:6px}
.quote{border-left:3px solid var(--line);padding:6px 12px;font-size:.84rem;color:var(--ink2);line-height:1.5;background:var(--surface2);border-radius:0 8px 8px 0}
.quote b{color:var(--ink)}
.ent{position:absolute;top:0;right:0;bottom:0;width:520px;z-index:10;display:flex;flex-direction:column}
.ent-b{flex:1;overflow:hidden;padding:18px 22px;display:flex;flex-direction:column;gap:14px}
.files{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.file{border:var(--border_w) solid var(--line);border-radius:var(--r-m);padding:8px;font-size:.75rem;color:var(--ink2);background:var(--surface)}
.file .ph-t{width:auto;height:84px;margin-bottom:6px}
.proto{width:900px;padding:22px;display:flex;flex-direction:column;gap:14px}
.ptab{width:100%;border-collapse:collapse;font-size:.875rem}
.ptab th{font-family:var(--display);font-weight:600;font-size:.78rem;letter-spacing:.1em;text-transform:uppercase;color:var(--ink3);text-align:left;padding:8px 10px;border-bottom:var(--border_w) solid var(--line)}
.ptab td{padding:9px 10px;border-bottom:1px solid var(--line2);vertical-align:top}
.ptab td .sub{display:block;color:var(--ink);font-size:.84rem;padding:1px 0}
'''

TRS = [('TR-000126', 'Têxtil Vale Azul Ltda', 'F3 · Brusque', 2, '08/10', 'venc', 'Carlos Eduardo', '2856/1365', 3, 'Tabela', 'div', 'transf', '29.524,25'),
       ('TR-000125', 'Metalúrgica Serra Leste', 'F1 · Joinville', 3, '10/10', 'hoje', 'Carlos Eduardo', '2856/1365', 4, 'Valor + ICMS', 'ok', 'transf', '46.632,00'),
       ('TR-000124', 'Fiação Itajaí S.A.', 'F2 · Itajaí', 2, '10/10', 'hoje', 'Carlos Eduardo', '2856/1365', 2, 'Cortesia', 'ok', 'transf', '24.636,30'),
       ('TR-000123', 'Cerâmica Alto Vale', 'F4 · Rio do Sul', 1, '11/10', '', 'Rogério Alves', '3012/1402/1530/1611', 2, 'Tabela', 'nao', 'transf', '9.874,30'),
       ('TR-000122', 'Casa & Mesa Utilidades', 'F3 · Brusque', 4, '14/10', '', 'Rogério Alves', '418', 3, 'Valor', 'nao', 'transf', '12.418,90'),
       ('TR-000121', 'Plásticos Rio Novo', 'F1 · Joinville', 2, '14/10', 'reag', 'Rogério Alves', '3012/1402/1530/1611', 2, 'Tabela', 'nao', 'transf', '13.622,20'),
       ('TR-000119', 'Confecções Brisa Sul', 'Nenhuma', 1, '07/10', '', 'Carlos Eduardo', '2856/1365', 1, 'Cortesia', 'ok', 'devolvido', '4.120,00'),
       ('TR-000118', 'Têxtil Vale Azul Ltda', 'F3 · Brusque', 3, '06/10', '', 'Rogério Alves', '3012/1402/1530/1611', 2, 'Tabela', 'ok', 'devolvido', '18.904,60')]
SEL_TR = {'TR-000125', 'TR-000124'}


def conf_html(c):
    return {'ok': f'<span class="conf ok">{icon("circle-check", 15)}Conferida</span>',
            'div': f'<span class="conf div">{icon("triangle-alert", 15)}Divergência</span>',
            'nao': '<span class="conf">—</span>'}[c]


def conf_cell(c):
    if c == 'Conferida':
        return f'<span class="conf ok">{icon("circle-check", 15)}{c}</span>'
    return f'<span class="conf div">{icon("triangle-alert", 15)}{c}</span>'


def tabela_tr(sel=SEL_TR):
    tr = ''
    for (i, f, fil, n, ag, flag, mot, fr, plt, frete, conf, st, val) in TRS:
        cls = ' class="sel"' if i in sel else ''
        agh = {'venc': f'<span class="late">{ag} · vencida</span>', 'hoje': f'<b>{ag}</b> <span class="tag navy">hoje</span>',
               'reag': f'{ag} <span class="tag mut">reagendada</span>'}.get(flag, ag)
        stn = 'Em Transferência' if st == 'transf' else 'Concluída'
        stc = 'transf' if st == 'transf' else 'devolvido'
        tr += (f'<tr{cls}><td style="width:32px"><input type="checkbox"{" checked" if i in sel else ""} aria-label="Selecionar"></td>'
               f'<td><span class="tr-id">{i}</span></td><td><span class="forn">{f}</span><span class="sub">{n} NFD{"s" if n > 1 else ""} · R$ {val}</span></td>'
               f'<td>{fil}</td><td class="num">{agh}</td><td><span class="forn" style="font-weight:500">{mot}</span><span class="sub" style="white-space:normal;max-width:120px">Frota {fr.replace("/", "/<wbr>")}</span></td>'
               f'<td class="num">{plt}</td><td>{frete}</td><td>{conf_html(conf)}</td><td><span class="status st-{stc}">{stn}</span></td>'
               f'<td style="width:36px;padding:0 4px"><button class="icon-btn" aria-label="Mais ações" style="width:32px">{icon("ellipsis", 16)}</button></td></tr>')
    return (f'<div class="tw"><table class="grid"><thead><tr><th><input type="checkbox" aria-label="Todas"></th><th>Nº</th><th>Fornecedor</th><th>Filial</th>'
            f'<th class="num"><span class="sort">Agendamento {icon("arrow-up", 14)}</span></th><th>Motorista</th><th class="num">Plts</th><th>Frete</th><th>Conferência</th><th>Status</th><th></th></tr></thead><tbody>{tr}</tbody></table></div>')


def cab_tr():
    dias = [('Ter', '08/10', 1, 'venc'), ('Qua', '09/10', 0, ''), ('Qui', '10/10', 2, 'hoje'), ('Sex', '11/10', 1, ''), ('Sáb', '12/10', 0, ''), ('Dom', '13/10', 0, ''), ('Seg', '14/10', 2, '')]
    ag = ''.join(f'<div class="dia {c}">{d}<b>{dt}</b><div class="n"><span>{q or "—"} transf.</span>{"<span>vencida</span>" if c == "venc" else ""}</div></div>' for d, dt, q, c in dias)
    return f'''<div class="pg-head" style="margin-bottom:6px"><div><h1 class="t-display">Transferências</h1><div class="meta"><b>24 em transferência</b> · <b style="color:var(--err)">1 vencida</b> · 2 para hoje · 58 pallets na rua</div></div>
<div class="row"><button class="btn btn-secondary">{icon("download", 16)}Exportar</button><button class="btn btn-primary">{icon("plus", 16)}Nova transferência</button></div></div>
<div class="views"><button class="view on">Em transferência<span class="cnt">24</span></button><button class="view">Vencidas<span class="cnt">1</span></button><button class="view">Concluídas<span class="cnt">412</span></button><button class="view">Canceladas<span class="cnt">9</span></button><button class="view">Todas<span class="cnt">446</span></button></div>
<div class="agenda">{ag}</div>
<div class="tbar" style="margin-top:0"><button class="chip">Filial {icon("chevron-down", 14)}</button><button class="chip">Fornecedor {icon("chevron-down", 14)}</button><button class="chip">Motorista ou frota {icon("chevron-down", 14)}</button><button class="chip">Frete {icon("chevron-down", 14)}</button><button class="chip">Conferência {icon("chevron-down", 14)}</button></div>'''


def lista():
    conteudo = f'''<div class="lt">{cab_tr()}
<div class="bulk"><span><b>2 selecionadas</b> · mesma frota (2856/1365) · 5 NFDs · 6 pallets</span><button class="btn btn-sm">{icon("file-check-2", 16)}Gerar protocolo</button><button class="btn btn-sm">{icon("printer", 16)}Comunicados</button><button class="btn btn-sm">{icon("file-text", 16)}Documentos de carga</button><button class="btn btn-sm bl">Limpar seleção</button></div>
{tabela_tr()}</div>'''
    return shell(conteudo, 'Transferências')


def nova():
    notas = [(3191402, 'avaria', 'Avaria', 3, 1, 1985.40), (3202880, 'rejeicao', 'Rejeição', 18, 1, 22650.90)]
    ns = ''.join(f'<div class="nsel"><span class="plate">{num(n)}</span><span><span class="tipo tipo-{t}">{tn}</span><span class="t-caption" style="display:block">{v} cxs · {p} plt</span></span><b class="num">{brl(val)}</b><button class="icon-btn" aria-label="Remover" style="width:30px;height:30px">{icon("x", 14)}</button></div>' for n, t, tn, v, p, val in notas)
    conteudo = f'''<div class="crumb"><a href="#">Transferências</a>{icon("chevron-right", 14)}<span>Nova</span></div>
<div class="pg-head" style="margin-bottom:10px"><div><h1 class="t-display">Nova transferência</h1><div class="meta">Fiação Itajaí S.A. · 44.555.666/0001-81</div></div></div>
<div class="steps"><div class="step done"><span class="sn">{icon("check", 14)}</span>Notas</div><div class="step on"><span class="sn">2</span>Dados da saída</div><div class="step"><span class="sn">3</span>Anexos e e-mail</div></div>
<div class="split" style="height:calc(100% - 236px)"><div class="col-main">
<div class="sec"><h3 class="t-h3">Frete e agendamento</h3>
<div class="f3w"><div class="field"><label>Tipo de frete</label><div class="seg"><button class="on">Tabela</button><button>Valor + ICMS</button><button>Valor</button><button>Cortesia</button></div></div>
<div class="field"><label>Valor do frete</label><div class="input"><span class="prefix">R$</span><input value="1.240,00"></div><span class="hint">Calculado pelo setor de fretes</span></div>
<div class="field"><label>Agendamento</label><div class="input">{icon("calendar", 16)}<input value="10/10/2026"></div></div></div>
<div class="f2" style="margin-top:12px"><div class="field"><label>Transportadora</label><div class="input"><input value="Transben"></div></div><div class="field"><label>Nº do pedido</label><div class="input"><input placeholder="Opcional"></div></div></div></div>
<div class="sec"><h3 class="t-h3">Veículo</h3><div class="frw"><div class="field"><label>Motorista</label><div class="input">{icon("user", 16)}<input value="Carlos Eduardo"></div></div>
<div class="field"><label>Frota · cavalo e reboques</label><div class="frota"><div class="input fz"><input value="2856"><span class="prefix">cavalo</span></div><span class="sl">/</span><div class="input fz"><input value="1365"><span class="prefix">reboque</span></div><button class="btn btn-ghost btn-sm">{icon("plus", 14)}Reboque</button></div><span class="hint">Até 3 reboques (bitrem, rodotrem). Aparece como <b>2856/1365</b>.</span></div>
<div class="field"><label>Pallets</label><div class="input"><input value="2"></div><span class="hint">Soma do lançamento: 2</span></div></div></div>
<div class="sec"><h3 class="t-h3">Filial que entrega</h3><div class="f2"><div class="field"><label>Filial</label><div class="input"><select><option>Filial 2 – Itajaí (do fornecedor)</option></select></div><span class="hint">Pode trocar, ou escolher “Nenhuma” quando a Matriz entrega direto.</span></div>
<div class="field"><label>Observações</label><div class="input"><input placeholder="Aparecem no e-mail e no documento de carga"></div></div></div></div>
</div>
<aside class="stack" style="gap:14px">
<div class="aside" style="gap:8px"><div class="ph-row"><h3 class="t-h3">2 notas</h3><a href="#" class="t-small" style="color:var(--info);font-weight:600">Adicionar</a></div>{ns}
<div class="sumrow" style="border:0"><span>21 caixas · 2 pallets</span><b>{brl(24636.30)}</b></div><span class="t-caption">Só notas pendentes do mesmo fornecedor.</span></div>
<div class="aside" style="gap:4px"><h3 class="t-h3">Quem recebe o e-mail</h3><div class="dst"><small>Para</small><span>3 e-mails fixos</span><small>Cópia</small><span>Marina Costa, Paulo Reis (comerciais)</span><span>filial2@transben.com.br</span></div></div>
</aside></div>
<div class="row" style="position:absolute;left:28px;right:28px;bottom:20px;justify-content:flex-end"><button class="btn btn-ghost" style="margin-right:auto">Cancelar</button><button class="btn btn-secondary">Voltar</button><button class="btn btn-primary">Próximo: anexos e e-mail{icon("arrow-right", 16)}</button></div>'''
    return shell(conteudo, 'Transferências')



def nova_email():
    from html import escape
    email = open(f'{OUT}/emails/email-transferencia.html', encoding='utf-8').read()
    chip = lambda t, x=True: f'<span class="mchip">{t}{"<button aria-label=Remover>" + icon("x", 11) + "</button>" if x else ""}</span>'
    anexos = [('Documento de carga', '1 PDF · 210 KB', 1), ('Comunicado de retorno', '1 PDF · 180 KB', 1), ('DANFEs', '2 PDF · 320 KB', 1), ('XMLs', '2 arquivos · 24 KB', 1), ('Fotos', '7 · 3,4 MB', 0)]
    ax = ''.join(f'<label><input type="checkbox"{" checked" if c else ""}>{n}<small>{t}</small></label>' for n, t, c in anexos)
    conteudo = f'''<div class="crumb"><a href="#">Transferências</a>{icon("chevron-right", 14)}<span>Nova</span></div>
<div class="pg-head" style="margin-bottom:10px"><div><h1 class="t-display">Nova transferência</h1><div class="meta">Fiação Itajaí S.A. · 2 NFDs · sai em 10/10 pela Filial 2 – Itajaí</div></div></div>
<div class="steps"><div class="step done"><span class="sn">{icon("check", 14)}</span>Notas</div><div class="step done"><span class="sn">{icon("check", 14)}</span>Dados da saída</div><div class="step on"><span class="sn">3</span>Anexos e e-mail</div></div>
<div class="e3"><div class="cfg">
<div class="sec"><div class="ph-row"><h3 class="t-h3">E-mail de transferência</h3><label class="switch on"><span class="track"></span>Enviar e-mail</label></div>
<div class="rcpt"><span>Para</span><div class="row">{chip("3 e-mails fixos", False)}</div>
<span>Cópia</span><div class="row">{chip("Marina Costa")}{chip("Paulo Reis")}{chip("Filial 2 – Itajaí (2)")}<span class="t-caption" style="padding:3px 4px;color:var(--info);font-weight:600">+ adicionar</span></div></div></div>
<div class="sec"><div class="field"><label>Assunto</label><div class="input" style="height:36px"><input value="Transferência TR-000124 · Fiação Itajaí S.A. · 2 NFDs · 10/10"></div></div>
<div class="field" style="margin-top:8px"><label>Mensagem adicional <span class="t-caption" style="font-weight:400">(opcional, entra antes das notas)</span></label><div class="input" style="height:36px"><input placeholder="Ex.: carga com 2 pallets fechados"></div></div></div>
<div class="sec"><h3 class="t-h3">Anexos <span class="t-caption" style="font-weight:400;text-transform:none;letter-spacing:0">· 734 KB</span></h3><div class="anx">{ax}</div>
<label class="switch on" style="margin-top:8px;font-size:.84rem"><span class="track"></span>Link para a filial confirmar a entrega (expira em 7 dias)</label></div>
<div class="sec"><div class="row" style="gap:12px;flex-wrap:nowrap"><div class="sig" style="flex:1;padding:6px"><div class="sp" style="width:90px;height:32px">assinatura</div><div style="font-size:.8rem"><b>Bruno Lima</b><br><span style="color:var(--ink3)">Operação</span></div></div>
<div class="stack" style="gap:4px;font-size:.84rem"><label class="check"><input type="radio" name="env2" checked>Enviar agora</label><label class="check"><input type="radio" name="env2">Agendar</label></div></div></div>
</div>
<div class="prev"><div class="bar"><span class="t-small" style="color:var(--ink2)">Prévia · como os destinatários vão ver</span><div class="seg"><button class="on">Computador</button><button>Celular</button></div></div>
<iframe title="Prévia do e-mail de transferência" srcdoc="{escape(email, quote=True)}"></iframe></div></div>
<div class="row" style="position:absolute;left:28px;right:28px;bottom:20px;justify-content:flex-end"><button class="btn btn-ghost" style="margin-right:auto">Cancelar</button><button class="btn btn-secondary">Voltar</button><button class="btn btn-primary">{icon("send", 16)}Criar transferência e enviar e-mail</button></div>'''
    return shell(conteudo, 'Transferências')

def detalhe_conteudo():
    notas = [(3191402, 'avaria', 'Avaria', 3, 1, 1985.40, 'Conferida'), (3202880, 'rejeicao', 'Rejeição', 18, 1, 22650.90, '−2 caixas')]
    tr = ''.join(f'<tr><td><span class="plate">{num(n)}</span></td><td><span class="tipo tipo-{t}">{tn}</span></td><td class="num">{v}</td><td class="num">{p}</td><td class="num">{brl(val)}</td>'
                 f'<td>{conf_cell(c)}</td></tr>' for n, t, tn, v, p, val, c in notas)
    return f'''<div class="crumb"><a href="#">Transferências</a>{icon("chevron-right", 14)}<span>TR-000124</span></div>
<div class="pg-head" style="margin-bottom:14px"><div><div class="row" style="gap:12px"><h1 class="t-display">TR-000124</h1><span class="status st-transf">Em Transferência</span></div><div class="meta">Fiação Itajaí S.A. · 44.555.666/0001-81 · criada por Bruno Lima em 07/10</div></div>
<div class="row"><button class="btn btn-secondary">{icon("printer", 16)}Imprimir {icon("chevron-down", 14)}</button><button class="btn btn-secondary">{icon("calendar-clock", 16)}Reagendar</button><button class="btn btn-ghost">Cancelar</button><button class="btn btn-primary">{icon("package-check", 16)}Registrar entrega</button></div></div>
<div class="trd"><div class="trd-main">
<div class="kv4"><div><span>Agendamento</span><b>10/10 · hoje</b></div><div><span>Filial</span><b>F2 · Itajaí</b></div><div><span>Motorista</span><b>Carlos Eduardo</b></div><div><span>Frota</span><b>2856/1365</b></div>
<div><span>Frete</span><b>Cortesia</b></div><div><span>Pallets</span><b>2</b></div><div><span>Caixas</span><b>21</b></div><div><span>Valor</span><b>{brl(24636.30)}</b></div></div>
<div class="tw"><table class="grid"><thead><tr><th>NFD</th><th>Tipo</th><th class="num">Cxs</th><th class="num">Plts</th><th class="num">Valor</th><th>Conferência</th></tr></thead><tbody>{tr}</tbody></table></div>
<div class="sec" style="padding:14px 16px"><div class="ph-row" style="margin-bottom:6px"><h3 class="t-h3" style="margin:0">Comentários</h3><span class="t-caption">2</span></div>
<div class="cm"><span class="av" style="background:#2846A8">BL</span><div><b>Bruno Lima</b><small>07/10 · 16:40</small><p><span class="mention">@Carla Martins</span> as 2 caixas que faltaram na conferência estão na doca 4?</p></div></div>
<div class="cm"><span class="av" style="background:#1C6E37">CM</span><div><b>Carla Martins</b><small>08/10 · 08:12</small><p>Achei 1 na doca 4, já separei. A outra não está no CD.</p></div></div>
<div class="cm-in"><span>Escreva um comentário… use @ para avisar alguém</span><button class="btn btn-secondary btn-sm">Enviar</button></div></div>
</div>
<div class="side-col"><div class="sec" style="padding:14px 16px;flex:1;min-height:0;overflow:hidden"><h3 class="t-h3">Linha do tempo</h3><ul class="tl">
<li><span class="dot info">{icon("link", 14)}</span><div><b>Link da filial aberto</b><span>hoje · 07:55 · Filial 2 – Itajaí</span></div></li>
<li><span class="dot warn">{icon("scan-barcode", 14)}</span><div><b>Conferência com divergência</b><span>07/10 · 17:20 · Diego Prado · 19 de 21 caixas</span><em>NFD 3.202.880: faltam 2 caixas de 445612-1 (12 peças)</em></div></li>
<li><span class="dot">{icon("calendar-clock", 14)}</span><div><b>Reagendada de 09/10 para 10/10</b><span>07/10 · 16:58 · Bruno Lima · motivo: veículo em manutenção</span><em>Resposta enviada na mesma conversa</em></div></li>
<li><span class="dot">{icon("mail", 14)}</span><div><b>E-mail de transferência enviado</b><span>07/10 · 16:35 · para 6 destinatários · 4 anexos</span></div></li>
<li><span class="dot red">{icon("truck", 14)}</span><div><b>Transferência criada</b><span>07/10 · 16:32 · Bruno Lima · 2 NFDs</span></div></li></ul></div>
<div class="sec" style="padding:14px 16px"><div class="ph-row" style="margin-bottom:8px"><h3 class="t-h3" style="margin:0">Link da filial</h3><span class="tag ok">Ativo · expira em 6 dias</span></div>
<div class="link-box">{icon("link", 14)}<span>rms.transben.com.br/f/7Kq2-9XwP</span><button class="btn btn-ghost btn-sm">Copiar</button></div>
<div class="row" style="margin-top:8px;justify-content:space-between"><span class="t-caption">Confirmação fica aguardando validação</span><button class="btn btn-ghost btn-sm" style="color:var(--err)">Revogar</button></div></div>
</div></div>'''


def detalhe():
    return shell(detalhe_conteudo(), 'Transferências')


def reagendar():
    sobre = f'''<div class="overlay"><div class="modal mdl"><div class="mdl-h"><div><h2 class="t-h2" style="color:var(--title)">Reagendar TR-000124</h2><div class="t-caption" style="margin-top:4px">Agendada para 10/10 · Fiação Itajaí S.A.</div></div><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div>
<div class="f2"><div class="field"><label>Nova data</label><div class="input">{icon("calendar", 16)}<input value="14/10/2026"></div></div><div class="field"><label>Motorista e frota</label><div class="input"><select><option>Manter: Carlos Eduardo · 2856/1365</option></select></div></div></div>
<div class="field"><label>Motivo</label><textarea class="ta">Filial pediu para entregar junto com a carga de segunda.</textarea></div>
<div class="emailcfg"><label class="switch on" style="color:var(--ink);font-size:.875rem"><span class="track"></span>Responder na mesma conversa do e-mail</label>
<span><b>Para e cópia:</b> os mesmos da transferência (3 fixos · 2 comerciais · Filial 2) <a href="#" style="color:var(--info);font-weight:600">editar</a></span>
<span><b>Anexos:</b> <label class="check" style="display:inline-flex;font-size:.8rem"><input type="checkbox">Documento de carga atualizado</label> · <b>Assinatura:</b> Bruno Lima · <b>Envio:</b> agora</span></div>
<div class="quote"><b>Re: Transferência TR-000124 · Fiação Itajaí S.A.</b><br>A entrega foi <b>reagendada de 10/10 para 14/10</b>. Motivo: filial pediu para entregar junto com a carga de segunda. Demais dados sem alteração.</div>
<div class="mdl-f"><button class="btn btn-secondary">Cancelar</button><button class="btn btn-primary">Reagendar e enviar</button></div></div></div>'''
    return shell(detalhe_conteudo(), 'Transferências', sobre)


def entrega():
    sobre = f'''<div class="scrim2"></div><aside class="panel ent" aria-label="Registrar entrega">
<div class="det-h"><div class="ph-row"><h2 class="t-h2" style="margin:0;color:var(--title)">Registrar entrega</h2><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div>
<div class="t-caption" style="margin-top:4px">TR-000124 · 2 NFDs passam para Devolvido</div></div>
<div class="ent-b">
<div class="alert info">{icon("link", 16)}<span><b>A Filial 2 confirmou pelo link</b> hoje às 08:41 e enviou 3 arquivos. Confira e valide.</span></div>
<div class="f2"><div class="field"><label>Data da entrega</label><div class="input">{icon("calendar", 16)}<input value="10/10/2026"></div></div><div class="field"><label>Quem recebeu</label><div class="input"><input value="Juliana Pires"></div></div></div>
<div><div class="t-label" style="margin-bottom:8px">Comprovantes <span class="t-caption" style="text-transform:none;letter-spacing:0">(opcionais)</span></div>
<div class="files"><div class="file"><div class="ph-t">{icon("image", 22)}<span class="stamp">10/10 08:39 · TR-000124</span></div>Canhoto assinado</div><div class="file"><div class="ph-t">{icon("image", 22)}<span class="stamp">10/10 08:40 · TR-000124</span></div>Comunicado · pág. 1</div><div class="file"><div class="ph-t">{icon("image", 22)}<span class="stamp">10/10 08:40 · TR-000124</span></div>Comunicado · pág. 2</div></div>
<div class="drop" style="margin-top:8px">{icon("upload", 16)}Adicionar canhoto ou comunicado</div></div>
<div class="field"><label>Observação</label><div class="input"><input placeholder="Opcional"></div></div>
<div class="emailcfg"><label class="switch on" style="color:var(--ink);font-size:.875rem"><span class="track"></span>Avisar na mesma conversa do e-mail</label>
<span><b>Para e cópia:</b> os mesmos da transferência <a href="#" style="color:var(--info);font-weight:600">editar</a> · <b>Assinatura:</b> Ana Souza</span>
<span><b>Anexos:</b> <label class="check" style="display:inline-flex;font-size:.8rem"><input type="checkbox" checked>Canhoto</label> <label class="check" style="display:inline-flex;font-size:.8rem"><input type="checkbox" checked>Comunicado (2 págs.)</label> · <a href="#" style="color:var(--info);font-weight:600">Ver prévia</a></span></div>
</div>
<div class="det-f"><button class="btn btn-primary">{icon("check", 16)}Validar entrega</button><button class="btn btn-secondary">Recusar confirmação</button></div>
</aside>'''
    return shell(detalhe_conteudo(), 'Transferências', sobre)


def protocolo():
    sobre = f'''<div class="overlay"><div class="modal proto"><div class="mdl-h"><div><h2 class="t-h2" style="color:var(--title)">Gerar protocolo de notas entregues</h2><div class="t-caption" style="margin-top:4px">3 transferências selecionadas</div></div><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div>
<div class="alert warn">{icon("triangle-alert", 16)}<span><b>Frotas diferentes:</b> TR-000123 vai na frota 3012/1402/1530/1611 e as outras na 2856/1365. O protocolo terá uma linha para cada frota. Confira antes de imprimir.</span></div>
<table class="ptab"><thead><tr><th>Frota</th><th>Motorista</th><th>Cliente: NFDs</th><th>Transferências</th></tr></thead><tbody>
<tr><td><b>2856/1365</b></td><td>Carlos Eduardo</td><td><span class="sub">METALÚRGICA SERRA LESTE: 3204126, 3210455, 3186117</span><span class="sub">FIAÇÃO ITAJAÍ: 3191402, 3202880</span></td><td>TR-000125, TR-000124</td></tr>
<tr><td><b>3012/1402/1530/1611</b></td><td>Rogério Alves</td><td><span class="sub">CERÂMICA ALTO VALE: 3195530</span></td><td>TR-000123</td></tr></tbody></table>
<div class="f2"><div class="field"><label>Data do protocolo</label><div class="input">{icon("calendar", 16)}<input value="10/10/2026"></div></div><div class="field"><label>Local</label><div class="input"><input value="Barra Velha"></div></div></div>
<div class="t-caption">O protocolo fica registrado na linha do tempo de cada transferência.</div>
<div class="mdl-f"><button class="btn btn-secondary">Cancelar</button><button class="btn btn-primary">{icon("printer", 16)}Gerar e imprimir</button></div></div></div>'''
    conteudo = f'<div class="lt">{cab_tr()}{tabela_tr(SEL_TR | {"TR-000123"})}</div>'
    return shell(conteudo, 'Transferências', sobre)


def pagina():
    h = board('Transferências',
              'Rodada 4 · Fase 2. Lista com agenda da semana e vencidas, nova transferência em etapas, detalhe com linha do tempo e comentários, reagendamento, registro de entrega (com a confirmação vinda da filial) e protocolo de notas entregues.',
              [('1 · Lista', 'agenda dos próximos dias, vencida em destaque, conferência e seleção para gerar protocolo', lista()),
               ('2 · Nova transferência', 'etapa 2 de 3: frete, agendamento, veículo, pallets e filial; destinatários ao lado', nova()),
               ('2b · Nova transferência · anexos e e-mail', 'etapa 3 de 3: destinatários, cópias, assunto, mensagem, anexos, link da filial, assinatura, agendar e prévia ao vivo', nova_email()),
               ('3 · Detalhe', 'dados, notas com resultado da conferência, linha do tempo, comentários com @menção e link da filial', detalhe()),
               ('4 · Reagendar', 'nova data, motivo e resposta na mesma conversa do e-mail', reagendar()),
               ('5 · Registrar entrega', 'confirmação enviada pela filial aguardando validação; comprovantes com carimbo', entrega()),
               ('6 · Protocolo', 'várias transferências num só protocolo, com aviso de frotas diferentes', protocolo())], CSS)
    return h.replace('<title>Rodada 3a ·', '<title>Rodada 4 ·')


if __name__ == '__main__':
    import os
    os.makedirs(OUT, exist_ok=True)
    open(f'{OUT}/1-transferencias.html', 'w', encoding='utf-8').write(pagina())
    print('ok')
