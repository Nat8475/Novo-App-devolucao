"""Rodada 4 (Fase 2) · Venda, reabertura, "Localizada no CD", catálogo de produtos, lixeira e exportação."""
import sys

import rodada2 as r2
from rodada2 import icon, brl, num
from rodada3a import shell, board, tabela, cabecalho_notas
from rodada4a import CSS as CSS4A

OUT = sys.argv[3]

# Catálogo e Lixeira entram no menu nesta rodada
for g, itens in r2.NAV:
    if g == 'Cadastros' and not any(n == 'Catálogo de produtos' for _, n, _ in itens):
        itens.append(('package', 'Catálogo de produtos', None))
    if g == 'Sistema' and not any(n == 'Lixeira' for _, n, _ in itens):
        itens.insert(0, ('trash-2', 'Lixeira', None))

CSS = CSS4A + '''
.mdl.w7{width:720px}
.mini-list{border:var(--border_w) solid var(--line);border-radius:var(--r-m);overflow:hidden}
.mini-list .nsel{padding:9px 12px}
.fgrp{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.fgrp .g{border:var(--border_w) solid var(--line);border-radius:var(--r-m);padding:10px 12px}
.fgrp .g .t-label{display:flex;justify-content:space-between;margin-bottom:6px}
.fgrp label{display:flex;align-items:center;gap:8px;font-size:.84rem;padding:4px 0}
.gtins{display:flex;gap:6px;flex-wrap:wrap}
.gtin{display:inline-flex;align-items:center;gap:5px;height:24px;padding:0 8px;border-radius:6px;background:var(--surface2);border:1px solid var(--line);font-size:.78rem;font-variant-numeric:tabular-nums}
.learn{display:inline-flex;align-items:center;gap:4px;font-size:.75rem;color:var(--info);font-weight:600}
.ret{font-variant-numeric:tabular-nums}
.ret.soon{color:var(--err);font-weight:600}
'''


# ═════════════════════════════ VENDA ═════════════════════════════
def venda():
    sobre = f'''<div class="overlay"><div class="modal mdl w7"><div class="mdl-h"><div><h2 class="t-h2" style="color:var(--title)">Baixa para venda</h2><div class="t-caption" style="margin-top:4px">A mercadoria não volta ao fornecedor. Sempre a nota inteira.</div></div><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div>
<div class="mini-list"><div class="nsel"><span class="plate">3.184.052</span><span>Têxtil Vale Azul Ltda <span class="t-caption">· 12 cxs</span></span><b>{brl(18240.50)}</b><span></span></div>
<div class="nsel"><span class="plate">3.199.447</span><span>Têxtil Vale Azul Ltda <span class="t-caption">· 75 cxs</span></span><b>{brl(11283.75)}</b><span></span></div></div>
<div class="field"><label>Motivo da venda</label><div class="input"><select><option>Autorizada pelo fornecedor</option></select></div></div>
<div class="f3"><div class="field"><label>Valor da venda</label><div class="input"><span class="prefix">R$</span><input value="14.500,00"></div><span class="hint">Valor das notas: {brl(29524.25)}</span></div>
<div class="field"><label>Data</label><div class="input">{icon("calendar", 16)}<input value="10/10/2026"></div></div><div class="field"><label>Nº do documento</label><div class="input"><input value="NF 58.112"></div></div></div>
<div class="row" style="gap:20px"><label class="check"><input type="checkbox" checked>Gerar documento de carga da venda</label><label class="switch on"><span class="track"></span>Enviar e-mail de venda</label></div>
<div class="mdl-f"><button class="btn btn-secondary">Cancelar</button><button class="btn btn-primary">{icon("package-check", 16)}Confirmar venda de 2 notas</button></div></div></div>'''
    from rodada3a import SEL
    conteudo = f'<div class="lt">{cabecalho_notas()}{tabela(SEL)}</div>'
    return shell(conteudo, 'Notas', sobre)


# ═════════════════════════════ REABERTURA ═════════════════════════════
DEV = [(3179922, 'avaria', 'Avaria', 'Têxtil Vale Azul Ltda', 'TR-000118 · 06/10', 5120.00, 'devolvido', 'Devolvido'),
       (3205391, 'avaria', 'Avaria', 'Cerâmica Alto Vale', 'TR-000117 · 03/10', 688.40, 'devolvido', 'Devolvido'),
       (3176610, 'rejeicao', 'Rejeição', 'Plásticos Rio Novo', 'NF 57.904 · 01/10', 9310.00, 'venda', 'Venda'),
       (3172215, 'avaria', 'Avaria', 'Casa & Mesa Utilidades', 'TR-000112 · 29/09', 2244.10, 'devolvido', 'Devolvido'),
       (3170048, 'avaria', 'Avaria', 'Fiação Itajaí S.A.', 'TR-000110 · 26/09', 1418.00, 'devolvido', 'Devolvido')]


def reabertura():
    tr = ''.join(f'<tr{" class=" + chr(34) + "sel" + chr(34) if n == 3179922 else ""}><td style="width:40px"><input type="checkbox"{" checked" if n == 3179922 else ""} aria-label="Selecionar"></td><td><span class="plate">{num(n)}</span></td><td><span class="tipo tipo-{t}">{tn}</span></td>'
                 f'<td><span class="forn">{f}</span></td><td>{s}</td><td class="num">{brl(v)}</td><td><span class="status st-{c}">{cn}</span></td></tr>' for n, t, tn, f, s, v, c, cn in DEV)
    tab = f'<div class="tw"><table class="grid"><thead><tr><th></th><th>NFD</th><th>Tipo</th><th>Fornecedor</th><th>Saída</th><th class="num">Valor</th><th>Status</th></tr></thead><tbody>{tr}</tbody></table></div>'
    head = f'''<div class="pg-head" style="margin-bottom:6px"><div><h1 class="t-display">Notas</h1><div class="meta">Devolvidas e vendidas nos últimos 30 dias</div></div></div>
<div class="views"><button class="view">Pendentes<span class="cnt">128</span></button><button class="view">Em transferência<span class="cnt">24</span></button><button class="view on">Devolvidas<span class="cnt">96</span></button><button class="view">Vendidas<span class="cnt">11</span></button><button class="view">Arquivadas<span class="cnt">46</span></button></div><div style="height:14px"></div>'''
    sobre = f'''<div class="overlay"><div class="modal mdl"><div class="mdl-h"><div><h2 class="t-h2" style="color:var(--title)">Reabrir nota</h2><div class="t-caption" style="margin-top:4px">Volta para Pendente para corrigir um erro operacional.</div></div><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div>
<div class="mini-list"><div class="nsel"><span class="plate">3.179.922</span><span>Têxtil Vale Azul Ltda <span class="t-caption">· Devolvido em 06/10</span></span><b>{brl(5120)}</b><span></span></div></div>
<div class="alert info">{icon("info", 16)}<span>A <b>TR-000118</b> continua no histórico como foi, com a anotação de que esta nota foi reaberta.</span></div>
<div class="field"><label>Motivo</label><textarea class="ta">Nota baixada por engano: a mercadoria ainda está na doca 2.</textarea></div>
<label class="switch"><span class="track"></span>Enviar e-mail de reabertura</label>
<div class="mdl-f"><button class="btn btn-secondary">Cancelar</button><button class="btn btn-primary">{icon("rotate-ccw", 16)}Reabrir</button></div></div></div>'''
    return shell(f'<div class="lt">{head}{tab}</div>', 'Notas', sobre)


# ═════════════════════════════ LOCALIZADA NO CD ═════════════════════════════
def localizada():
    arq = [(3197769, 'Confecções Brisa Sul', '16/09', 2916.00), (3193977, 'Plásticos Rio Novo', '08/09', 742.20), (3189034, 'Têxtil Vale Azul Ltda', '30/08', 1288.00), (3185521, 'Casa & Mesa Utilidades', '22/08', 615.90)]
    tr = ''.join(f'<tr{" class=" + chr(34) + "sel" + chr(34) if n == 3197769 else ""}><td><span class="plate">{num(n)}</span></td><td><span class="tipo tipo-falta">Falta</span></td><td><span class="forn">{f}</span></td><td class="num">{d}</td><td class="num">{brl(v)}</td><td><span class="status st-arquivada">Arquivada</span></td></tr>' for n, f, d, v in arq)
    head = f'''<div class="pg-head" style="margin-bottom:6px"><div><h1 class="t-display">Notas</h1><div class="meta">Faltas arquivadas depois do e-mail ao fornecedor</div></div></div>
<div class="views"><button class="view">Pendentes<span class="cnt">128</span></button><button class="view">Em transferência<span class="cnt">24</span></button><button class="view">Devolvidas<span class="cnt">96</span></button><button class="view on">Arquivadas<span class="cnt">46</span></button></div><div style="height:14px"></div>'''
    tab = f'<div class="tw"><table class="grid"><thead><tr><th>NFD</th><th>Tipo</th><th>Fornecedor</th><th class="num">Arquivada em</th><th class="num">Valor</th><th>Status</th></tr></thead><tbody>{tr}</tbody></table></div>'
    sobre = f'''<div class="scrim2"></div><aside class="panel det" aria-label="Detalhe da NFD">
<div class="det-h"><div class="ph-row"><div class="row" style="gap:10px"><span class="plate" style="font-size:1.15rem">3.197.769</span><span class="tipo tipo-falta">Falta</span><span class="status st-arquivada">Arquivada</span></div><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div>
<div class="t-h2" style="margin-top:12px;color:var(--title)">Confecções Brisa Sul</div><div class="t-caption" style="margin-top:2px">77.888.999/0001-81 · NFD emitida em 15/09/2026</div></div>
<div class="det-b">
<div class="kv2"><div><span>NF de origem</span><b>48.770</b></div><div><span>Faltou</span><b>8%</b></div><div><span>Valor</span><b>{brl(2916)}</b></div>
<div><span>E-mail de NFD</span><b>16/09 · 10:12</b></div><div><span>Arquivada</span><b>16/09</b></div><div><span>Itens</span><b>2</b></div></div>
<div class="alert info">{icon("search", 16)}<span>Faltas ficam fora dos alertas de nota parada e da armazenagem. Se a mercadoria aparecer no depósito, use <b>Localizada no CD</b>.</span></div>
<div class="sec" style="padding:14px 16px;border-color:var(--primary);box-shadow:inset 0 0 0 1px var(--primary)"><h3 class="t-h3">Localizada no CD</h3>
<div class="f2"><div class="field"><label>Onde estava</label><div class="input"><input value="Doca 3, pallet sem etiqueta"></div></div><div class="field"><label>Caixas</label><div class="input"><input value="2"></div></div></div>
<div class="row" style="margin-top:12px;gap:10px"><button class="btn btn-secondary">{icon("camera", 16)}Adicionar fotos</button><span class="t-caption">A nota volta para <b>Pendente</b> e segue para transferência.</span></div></div>
<div><div class="t-label" style="margin-bottom:10px">Histórico</div><ul class="tl">
<li><span class="dot">{icon("archive", 14)}</span><div><b>Arquivada automaticamente</b><span>16/09 · 10:12 · depois do e-mail de NFD</span></div></li>
<li><span class="dot">{icon("mail", 14)}</span><div><b>E-mail de NFD enviado</b><span>16/09 · 10:12 · Ana Souza</span></div></li></ul></div></div>
<div class="det-f"><button class="btn btn-primary">{icon("map-pin", 16)}Confirmar: localizada no CD</button><button class="btn btn-secondary">Cancelar</button></div></aside>'''
    return shell(f'<div class="lt">{head}{tab}</div>', 'Notas', sobre)


# ═════════════════════════════ CATÁLOGO ═════════════════════════════
def catalogo():
    prods = [('445612-1', 'Escorredor louças 41cm', ['17896459704572'], 6, 'Conferência · 07/10', 14),
             ('445613-1', 'Porta-talheres inox', ['17896459704589'], 12, 'Conferência · 07/10', 9),
             ('445614-1', 'Escorredor louças 50cm', ['17896459704596', '27896459704593'], 4, 'Editado por Bruno Lima', 6),
             ('445620-3', 'Lixeira pedal 12L', ['17896459705012'], 4, 'Conferência · 28/09', 3),
             ('445631-1', 'Suporte papel toalha', [], 0, 'Da NFD 3.204.126', 2),
             ('445702-2', 'Cesto roupa 40L', ['17896459706200'], 2, 'Conferência · 15/09', 4)]
    tr = ''
    for cod, d, g, pc, orig, q in prods:
        gt = ''.join(f'<span class="gtin">{icon("barcode", 12)}{x}</span>' for x in g) or '<span class="tag warn">sem GTIN · liga na próxima conferência</span>'
        tr += (f'<tr><td><b style="font-variant-numeric:tabular-nums">{cod}</b></td><td>{d}</td><td><div class="gtins">{gt}</div></td><td class="num">{pc or "—"}</td>'
               f'<td>{"<span class=" + chr(34) + "learn" + chr(34) + ">" + icon("scan-barcode", 12) + orig + "</span>" if orig.startswith("Conf") else "<span class=" + chr(34) + "t-caption" + chr(34) + ">" + orig + "</span>"}</td>'
               f'<td class="num">{q}</td><td style="width:44px"><button class="icon-btn" aria-label="Editar">{icon("pencil", 16)}</button></td></tr>')
    conteudo = f'''<div class="pg-head" style="margin-bottom:8px"><div><h1 class="t-display">Catálogo de produtos</h1><div class="meta"><b>412 produtos</b> de 38 fornecedores · 37 ainda sem GTIN</div></div>
<div class="row"><button class="btn btn-secondary">{icon("download", 16)}Exportar</button><button class="btn btn-primary">{icon("plus", 16)}Novo produto</button></div></div>
<div class="tbar"><div class="input" style="width:300px">{icon("search", 16)}<input placeholder="Código Havan, descrição ou GTIN"></div><button class="chip on">Fornecedor: Metalúrgica Serra Leste ×</button><button class="chip">Sem GTIN {icon("chevron-down", 14)}</button></div>
<div class="alert info" style="margin-bottom:12px">{icon("info", 16)}<span>As NFDs vêm sem código de barras. O GTIN da caixa é <b>aprendido na conferência</b> (código desconhecido → item da nota) e pode ser corrigido aqui.</span></div>
<div class="tw"><table class="grid"><thead><tr><th>Código Havan</th><th>Descrição</th><th>GTIN da caixa</th><th class="num">Pç/cx</th><th>Origem do vínculo</th><th class="num">NFDs</th><th></th></tr></thead><tbody>{tr}</tbody></table></div>'''
    return shell(conteudo, 'Catálogo de produtos')


# ═════════════════════════════ LIXEIRA ═════════════════════════════
def lixeira():
    itens = [('NFD', '3.211.004 · Avaria · Têxtil Vale Azul Ltda', 'Lançada em duplicidade', 'Ana Souza', '09/10 15:22', '29 dias', ''),
             ('Foto', 'NFD 3.199.447 · foto 4 de 5', 'Foto tremida', 'Diego Prado', '09/10 11:03', '29 dias', ''),
             ('Transferência', 'TR-000120 · Plásticos Rio Novo', 'Criada com a filial errada', 'Bruno Lima', '02/10 09:40', '22 dias', ''),
             ('Comentário', 'TR-000116 · “confirmar placa”', '—', 'Carla Martins', '18/09 17:10', '8 dias', ''),
             ('NFD', '3.160.882 · Falta · Casa & Mesa Utilidades', 'Teste de lançamento', 'Natã Barbosa', '12/09 08:31', '2 dias', 'soon')]
    tr = ''.join(f'<tr><td style="width:40px"><input type="checkbox" aria-label="Selecionar"></td><td><span class="tag mut">{t}</span></td><td><span class="forn">{d}</span></td><td>{m}</td><td>{u}</td><td class="num">{q}</td>'
                 f'<td class="num"><span class="ret {s}">{r}</span></td><td><button class="btn btn-secondary btn-sm">{icon("rotate-ccw", 14)}Restaurar</button></td></tr>' for t, d, m, u, q, r, s in itens)
    conteudo = f'''<div class="pg-head" style="margin-bottom:8px"><div><h1 class="t-display">Lixeira</h1><div class="meta">Itens excluídos ficam aqui por <b>30 dias</b> (Admin › Retenção) e depois são apagados.</div></div>
<div class="row"><button class="btn btn-ghost" style="color:var(--err)">{icon("trash-2", 16)}Esvaziar lixeira</button></div></div>
<div class="views"><button class="view on">Tudo<span class="cnt">5</span></button><button class="view">NFDs<span class="cnt">2</span></button><button class="view">Transferências<span class="cnt">1</span></button><button class="view">Arquivos<span class="cnt">1</span></button><button class="view">Comentários<span class="cnt">1</span></button></div><div style="height:14px"></div>
<div class="tw"><table class="grid"><thead><tr><th></th><th>Tipo</th><th>Item</th><th>Motivo</th><th>Excluído por</th><th class="num">Quando</th><th class="num">Apaga em</th><th></th></tr></thead><tbody>{tr}</tbody></table></div>
<div class="tfoot"><span>Restaurar uma NFD traz de volta fotos, e-mails e histórico. Excluir e restaurar exigem permissão.</span></div>'''
    return shell(conteudo, 'Lixeira')


# ═════════════════════════════ EXPORTAÇÃO ═════════════════════════════
def exportacao():
    grupos = [('Nota', [('NFD', 1), ('Tipo', 1), ('Status', 1), ('Chave de acesso', 0), ('NF de origem', 1), ('% devolvido', 0), ('Motivo', 1)]),
              ('Fornecedor', [('Razão social', 1), ('CNPJ', 1), ('Código Havan', 0), ('Filial', 1), ('Comerciais', 0), ('Nº do contrato Havan', 0)]),
              ('Valores e volumes', [('Valor', 1), ('Peças', 1), ('Caixas', 1), ('Pallets', 1), ('Peso bruto', 0), ('Dias em armazenagem', 1)]),
              ('Itens', [('Código Havan + variação', 0), ('Descrição', 0), ('Quantidade', 0), ('Valor do item', 0)]),
              ('Transferência', [('Nº', 1), ('Frete', 1), ('Valor do frete', 1), ('Motorista e frota', 0), ('Data de entrega', 1)]),
              ('Venda', [('Motivo da venda', 0), ('Valor da venda', 0), ('Nº do documento', 0)])]
    g = ''.join(f'<div class="g"><div class="t-label"><span>{n}</span><a href="#" style="color:var(--info);text-transform:none;letter-spacing:0">todos</a></div>'
                + ''.join(f'<label><input type="checkbox"{" checked" if c else ""}>{x}</label>' for x, c in cs) + '</div>' for n, cs in grupos)
    sobre = f'''<div class="overlay"><div class="modal mdl" style="width:980px"><div class="mdl-h"><div><h2 class="t-h2" style="color:var(--title)">Exportar 128 notas</h2><div class="t-caption" style="margin-top:4px">Visão “Pendentes” com os filtros atuais</div></div><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div>
<div class="f3"><div class="field"><label>Seleção salva</label><div class="input"><select><option>Fretes – setor de fretes</option></select></div></div><div class="field"><label>Formato</label><div class="seg"><button class="on">Excel</button><button>CSV</button><button>PDF</button></div></div>
<div class="field"><label>Uma linha por</label><div class="seg"><button class="on">Nota</button><button>Item da nota</button></div></div></div>
<div class="fgrp">{g}</div>
<div class="row" style="justify-content:space-between"><span class="t-caption">17 campos · o formato padrão de cada usuário fica nas preferências</span><button class="btn btn-ghost btn-sm">{icon("save", 14)}Salvar como nova seleção</button></div>
<div class="mdl-f"><button class="btn btn-secondary">Cancelar</button><button class="btn btn-primary">{icon("download", 16)}Exportar</button></div></div></div>'''
    conteudo = f'<div class="lt">{cabecalho_notas()}{tabela(set())}</div>'
    return shell(conteudo, 'Notas', sobre)


def pagina():
    h = board('Venda, reabertura e apoio',
              'Rodada 4 · Fase 2. Baixa para venda, reabertura, “Localizada no CD” para faltas arquivadas, catálogo de produtos (usado na conferência), lixeira e exportação com escolha de campos.',
              [('1 · Baixa para venda', 'em lote, nota inteira; motivo, valor, data e número; documento de carga e e-mail', venda()),
               ('2 · Reabertura', 'motivo livre; a transferência continua no histórico', reabertura()),
               ('3 · Localizada no CD', 'falta arquivada que apareceu no depósito volta para Pendente', localizada()),
               ('4 · Catálogo de produtos', 'por fornecedor; GTINs aprendidos na conferência; peças por caixa', catalogo()),
               ('5 · Lixeira', 'restauração e prazo até apagar de vez', lixeira()),
               ('6 · Exportação', 'campos por grupo, formato e seleções salvas para outros setores', exportacao())], CSS)
    return h.replace('<title>Rodada 3a ·', '<title>Rodada 4 ·')


if __name__ == '__main__':
    import os
    os.makedirs(OUT, exist_ok=True)
    open(f'{OUT}/3-venda-reabertura-e-apoio.html', 'w', encoding='utf-8').write(pagina())
    print('ok')
