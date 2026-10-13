"""Rodada 7c: seções que faltavam no Painel Admin e os painéis "Por fornecedor" e "Metas" do Modo TV."""
import base64
import os
import subprocess
import sys

import rodada2 as r2
from rodada2 import icon, brl, LOGO_SRC
from rodada3a import shell, board, nav_html
from rodada3b import ADMIN_NAV
from rodada3c import adm_page
from rodada5c import CSS as CSS5C, tv_head, tv_foot

OUT = sys.argv[3]

# Seções novas do Painel Admin nesta rodada
for g, itens in ADMIN_NAV:
    if g == 'Geral':
        for pos, (ic, n) in [(2, ('menu', 'Organização do menu')), (3, ('bookmark', 'Visões e destaques')), (4, ('file-text', 'Visual dos documentos'))]:
            if not any(x == n for _, x in itens):
                itens.insert(pos, (ic, n))
    if g == 'Regras':
        if not any(x == 'Confirmação pela filial' for _, x in itens):
            itens.insert(2, ('link', 'Confirmação pela filial'))

# Miniatura do papel timbrado do comunicado (mesma imagem do PDF aprovado)
_G = os.path.dirname(os.path.abspath(r2.LOGO))
_TMB = subprocess.run(['convert', os.path.join(_G, 'timbrado.jpg'), '-resize', '340x', '-quality', '82', 'jpg:-'], check=True, capture_output=True).stdout
TIMB_SRC = 'data:image/jpeg;base64,' + base64.b64encode(_TMB).decode()

CSS = CSS5C + '''
.adm-nav a{padding:5px 10px;font-size:.84rem}
.adm-nav .t-label{padding:7px 10px 3px}
.two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;align-items:start}
.two.w{grid-template-columns:minmax(0,1.35fr) minmax(0,1fr)}
.rrow{display:grid;grid-template-columns:minmax(0,1fr) 200px;gap:14px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line2);font-size:.875rem}
.rrow:last-child{border-bottom:0}
.rrow b{display:block}.rrow small{display:block;color:var(--ink3);font-size:.78rem;margin-top:2px}
.rrow .input{height:36px}
.fixo{display:inline-flex;align-items:center;gap:6px;font-size:.8rem;color:var(--ink3)}
.foto{position:relative;height:210px;border-radius:10px;overflow:hidden;background:linear-gradient(150deg,#9aa4b8,#5b6478 55%,#3d4456);border:var(--border_w) solid var(--line)}
.foto .cx{position:absolute;left:60px;top:40px;width:180px;height:120px;background:linear-gradient(160deg,#c9a777,#9b7a4c);border-radius:4px;transform:rotate(-6deg);box-shadow:0 10px 20px rgba(0,0,0,.35)}
.foto .cx::after{content:"";position:absolute;left:0;right:0;top:46%;height:12px;background:rgba(255,255,255,.35)}
.foto .stp2{position:absolute;left:0;right:0;bottom:0;background:rgba(10,14,38,.74);color:#fff;font-size:.78rem;padding:6px 10px;display:flex;justify-content:space-between;font-variant-numeric:tabular-nums}
.chk{display:flex;flex-wrap:wrap;gap:6px 16px}
.chk label{display:flex;align-items:center;gap:6px;font-size:.875rem}
.docs{display:grid;grid-template-columns:minmax(0,1fr) 270px;gap:14px;height:100%}
.docs .tpl-list a{padding:7px 10px}
.paper-th{width:100%;aspect-ratio:210/297;background:#fff;border:1px solid var(--line);border-radius:6px;overflow:hidden;position:relative;box-shadow:0 10px 26px -14px rgba(var(--shadow),.5)}
.paper-th img{width:100%;height:100%;object-fit:cover;display:block}
.paper-th .tx{position:absolute;left:11%;right:11%;background:repeating-linear-gradient(#c3c7d4 0 2px,transparent 2px 7px);height:44px}
.paper-th .mk{position:absolute;left:11%;right:11%;border:1.5px dashed #DB1920;border-radius:2px}
.lbl-th{width:100%;aspect-ratio:100/50;background:#fff;border:1.5px solid #111;border-radius:6px;padding:8px 10px;display:grid;grid-template-columns:1fr 64px;gap:8px;color:#111;font-family:var(--display)}
.lbl-th .bc{height:34px;background:repeating-linear-gradient(90deg,#111 0 2px,transparent 2px 4px,#111 4px 5px,transparent 5px 8px)}
.lbl-th .qr{width:64px;height:64px;background:conic-gradient(#111 25%,#fff 0 50%,#111 0 75%,#fff 0) 0 0/12px 12px;border:4px solid #111}
.mtree{display:flex;flex-direction:column;gap:4px}
.mg{border:var(--border_w) solid var(--line);border-radius:var(--r-m);background:var(--surface)}
.mg-h{display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid var(--line2);font-weight:600;font-size:.875rem}
.mg-h .grip,.mi2 .grip{color:var(--ink3)}
.mi2{display:flex;align-items:center;gap:10px;padding:6px 10px 6px 26px;font-size:.875rem;border-bottom:1px solid var(--line2)}
.mi2:last-child{border-bottom:0}
.mi2.off{color:var(--ink3)}
.mi2.off .nm{text-decoration:line-through}
.mi2 .nm{flex:1}
.mi2.drag{background:var(--sel);box-shadow:0 8px 20px -10px rgba(var(--shadow),.5);border-radius:6px}
.mside{background:var(--side);border-radius:var(--r-l);padding:14px 10px;color:var(--sideink);height:100%;overflow:hidden}
.mside .brand img{height:26px}
.mside .nav-item{padding:7px 10px;font-size:.84rem}
.mside .nav-label{font-size:.68rem;padding:0 10px 4px}
.mside .nav-group{margin-top:10px}
.rule{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;gap:10px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line2);font-size:.875rem}
.rule:last-child{border-bottom:0}
.rule .sw2{width:26px;height:26px;border-radius:6px;border:1px solid var(--line)}
.rule code{font-family:var(--font);font-size:.82rem;background:var(--surface2);border:1px solid var(--line);border-radius:5px;padding:1px 6px}
.prev-row{display:grid;grid-template-columns:96px minmax(0,1fr) 44px 108px;gap:10px;align-items:center;padding:9px 12px;border-bottom:1px solid var(--line2);font-size:.84rem}
.prev-row:last-child{border-bottom:0}
.prev-row.hl-r{background:var(--err-bg)}.prev-row.hl-r .d{color:var(--err);font-weight:700}
.prev-row.hl-y{background:var(--warn-bg)}.prev-row.hl-y .d{color:var(--warn);font-weight:700}
.av-ban{display:flex;align-items:center;gap:10px;padding:9px 16px;font-size:.875rem;font-weight:500}
.av-ban.info{background:var(--info-bg);color:var(--info)}.av-ban.warn{background:var(--warn-bg);color:var(--warn)}.av-ban.err{background:var(--err-bg);color:var(--err)}
.av-ban .x{margin-left:auto;opacity:.7}
.where{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.where label{display:flex;gap:8px;align-items:center;padding:10px 12px;border:var(--border_w) solid var(--line);border-radius:var(--r-m);font-size:.84rem}
.where label.on{border-color:var(--primary);box-shadow:inset 0 0 0 1px var(--primary)}
.mphone{width:200px;height:340px;border-radius:26px;background:#0B0F24;padding:6px;margin:0 auto}
.mphone .scr{height:100%;border-radius:21px;background:var(--bg);overflow:hidden;display:flex;flex-direction:column;font-size:.62rem}
.mphone .wb{background:var(--surface);padding:16px 10px 6px;border-bottom:1px solid var(--line)}
.mphone .wb img{height:14px}
.mphone .bd{padding:8px;display:flex;flex-direction:column;gap:6px}
.mphone .cd{background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:7px}
.mphone .bt{margin-top:auto;margin:8px;height:26px;border-radius:7px;background:var(--primary);color:var(--onprimary);display:grid;place-items:center;font-weight:600}
/* TV */
.rk{width:100%;border-collapse:collapse;font-size:1.45rem;color:#C9D0F2}
.rk th{text-align:left;font-family:var(--display);font-weight:600;font-size:1rem;letter-spacing:.1em;text-transform:uppercase;color:#9AA3C7;padding:0 12px 12px}
.rk td{padding:16px 12px;border-top:1px solid #232B52;font-variant-numeric:tabular-nums}
.rk td.n,.rk th.n{text-align:right}
.rk .pos{font-family:var(--display);font-weight:700;color:#5B6590;width:48px}
.rk b{color:#fff;font-weight:600}
.rk .pz{display:flex;align-items:center;gap:10px;justify-content:flex-end}
.rk .pz i{display:block;width:120px;height:12px;border-radius:6px;background:#232B52;overflow:hidden}
.rk .pz i span{display:block;height:100%}
.mt{display:grid;grid-template-columns:1fr 1fr;gap:16px;flex:1;padding:16px 36px 12px;min-height:0}
.mtc{background:#141A36;border:1px solid #232B52;border-radius:16px;padding:22px 26px;display:flex;flex-direction:column;gap:12px}
.mtc .l{font-family:var(--display);font-weight:600;font-size:1.15rem;letter-spacing:.08em;text-transform:uppercase;color:#9AA3C7}
.mtc .vv{display:flex;align-items:baseline;gap:14px}
.mtc .vv b{font-family:var(--display);font-weight:700;font-size:4.4rem;line-height:1;font-variant-numeric:tabular-nums}
.mtc .vv span{font-size:1.3rem;color:#9AA3C7}
.mtc .st{margin-left:auto;font-family:var(--display);font-weight:700;font-size:1.4rem;letter-spacing:.04em;text-transform:uppercase;padding:4px 14px;border-radius:10px}
.mtc .st.ok{background:#123A23;color:#6EE7A8}.mtc .st.no{background:#4A1A16;color:#FF8A80}
.mtc .gb{height:18px;border-radius:9px;background:#232B52;position:relative}
.mtc .gb span{position:absolute;left:0;top:0;bottom:0;border-radius:9px}
.mtc .gb i{position:absolute;top:-6px;bottom:-6px;width:3px;background:#fff;border-radius:2px}
.mtc .gl{display:flex;justify-content:space-between;font-size:1.05rem;color:#9AA3C7}
'''


def sw(t, on=True):
    return f'<span class="switch{" on" if on else ""}"><span class="track"></span>{t}</span>'


def rrow(t, d, campo):
    return f'<div class="rrow"><div><b>{t}</b><small>{d}</small></div><div>{campo}</div></div>'


def prazo(v, un):
    """Prazo configurável: número + unidade (dias, meses ou anos)."""
    ops = ''.join(f'<option{" selected" if u == un else ""}>{u}</option>' for u in ('dias', 'meses', 'anos'))
    return f'<div class="input" style="padding-right:4px"><input value="{v}" style="width:46px"><select style="border:0;background:transparent;font:inherit;color:var(--ink2)">{ops}</select></div>'


def inp(v, suf, dis=False):
    return f'<div class="input"><input value="{v}"{" disabled" if dis else ""}><span class="prefix">{suf}</span></div>'


# ═════════════════════════════ PAINEL ADMIN ═════════════════════════════
def retencao():
    ret = (rrow('Fotos das NFDs', 'Apagadas automaticamente depois do prazo, contado da devolução', prazo('12', 'meses')) +
           rrow('Comprovantes de entrega', 'Canhoto e comunicado assinados. Mínimo fiscal: 5 anos', prazo('5', 'anos')) +
           rrow('XMLs das notas', 'Mínimo fiscal: 5 anos', prazo('5', 'anos')) +
           rrow('PDFs de relatórios gerados', 'Podem ser gerados de novo a qualquer momento', prazo('90', 'dias')) +
           rrow('Registros de acesso', 'Mínimo: 6 meses', prazo('12', 'meses')) +
           rrow('Lixeira', 'Itens excluídos podem ser restaurados até o prazo', prazo('30', 'dias')))
    corpo = f'''<div class="two"><div class="stack" style="gap:14px"><div class="sec" style="padding:8px 18px">{ret}</div>
<span class="t-caption">Todos os prazos podem ser mudados, em dias, meses ou anos. Abaixo do mínimo legal o sistema avisa e não deixa salvar.</span>
<div class="alert info">{icon("calendar-clock", 16)}<span>Próxima limpeza: <b>hoje às 03:00</b>. Vão sair <b>412 fotos (0,6 GB)</b> de notas devolvidas antes de 10/10/2025. Toda limpeza fica na auditoria.</span></div></div>
<div class="sec stack" style="gap:12px"><h3 class="t-h3" style="margin:0">Carimbo das fotos</h3>
<div class="foto"><div class="cx"></div><div class="stp2"><span>18/09/2026 14:20 · NFD 3.199.447</span><span>Ana Souza</span></div></div>
<div class="field"><label>O que vai no carimbo</label><div class="chk"><label><input type="checkbox" checked>Data e hora</label><label><input type="checkbox" checked>Número da NFD</label><label><input type="checkbox" checked>Usuário</label><label><input type="checkbox">Fornecedor</label><label><input type="checkbox">Filial</label></div></div>
<div class="f2"><div class="field"><label>Posição</label><div class="input"><select><option>Faixa embaixo</option></select></div></div><div class="field"><label>Tamanho de cada foto</label><div class="input"><select><option>~300 KB (recomendado)</option></select></div></div></div>
<span class="t-caption">O carimbo é gravado na imagem no próprio celular ou computador, antes de enviar. Fotos já enviadas não mudam.</span></div></div>'''
    return shell(adm_page('Retenção', 'Retenção e carimbo das fotos', 'Por quanto tempo cada arquivo fica guardado e o que vai escrito nas fotos.', corpo, '<button class="btn btn-primary">Salvar</button>'), 'Painel Admin')


def confirmacao_filial():
    corpo = f'''<div class="two w"><div class="sec" style="padding:8px 18px">
{rrow('Link de confirmação', 'Vai no e-mail de transferência para a filial informar a entrega', sw('Ligado'))}
{rrow('O link expira em', 'Depois disso a filial vê “Link expirado” e pede outro', prazo('7', 'dias'))}
{rrow('Lembrar a filial', 'Dias depois da data agendada, se a entrega não for informada', prazo('2', 'dias'))}
{rrow('Repetir o lembrete', 'Até a entrega ser informada ou o link expirar', '<div class="input"><select><option>A cada 2 dias</option><option>Todo dia</option><option>Não repetir</option></select></div>')}
{rrow('Comprovantes', 'O que a filial precisa enviar para confirmar', '<div class="input"><select><option>Pelo menos 1 foto</option><option>Opcional</option><option>Canhoto e comunicado</option></select></div>')}
{rrow('Validação da Matriz', 'Com validação, a transferência só vira “Devolvido” depois que alguém da Matriz confere', sw('Exige validação'))}
{rrow('Quem pode validar', 'Cargos escolhidos aqui', '<div class="chips-in" style="min-height:36px"><span class="mchip">Supervisão</span><span class="mchip">Administrador</span></div>')}
</div>
<div class="stack" style="gap:14px"><div class="sec"><div class="t-label" style="margin-bottom:10px">Como a filial vê</div>
<div class="mphone"><div class="scr"><div class="wb"><img src="{LOGO_SRC}" alt=""></div><div class="bd"><b style="font-family:var(--display);font-size:.9rem;color:var(--title)">FILIAL 2 – ITAJAÍ</b>
<div class="cd"><b>TR-000124</b><br>Fiação Itajaí S.A. · 10/10<br>Frota 2856/1365 · 2 NFDs</div><div class="cd">Comprovantes · <b>pelo menos 1 foto</b></div><div class="cd" style="color:var(--ink3)">Link vale até 17/10</div></div><div class="bt">Informar entrega</div></div></div></div>
<div class="alert warn">{icon("triangle-alert", 16)}<span>Sem validação, a entrega informada pela filial conclui a transferência na hora. Recomendado manter a validação.</span></div></div></div>'''
    return shell(adm_page('Confirmação pela filial', 'Confirmação pela filial', 'O link que a filial recebe para informar a entrega ao fornecedor.', corpo, '<button class="btn btn-primary">Salvar</button>'), 'Painel Admin')


DOCS = [('Comunicado de retorno', 'papel timbrado'), ('Ficha 002 – Depósito', 'A4 paisagem'), ('Protocolo de notas entregues', 'A4'), ('Documentos de carga', 'A4'),
        ('Relação de notas', 'A4'), ('Etiquetas', 'Zebra ou A4'), ('Relatórios em PDF', 'A4'), ('E-mails', 'cabeçalho e rodapé')]


def doc_sel(ativo):
    ops = ''.join(f'<option{" selected" if n == ativo else ""}>{n} · {d}</option>' for n, d in DOCS)
    return f'<div class="field" style="width:400px"><label>Documento</label><div class="input"><select>{ops}</select></div></div>'


def doc_list(ativo):
    return ''.join(f'<a href="#" class="{"on" if n == ativo else ""}"><span>{n}</span><span class="t-caption">{d}</span></a>' for n, d in DOCS)


def visual_comunicado():
    linhas = ''.join(f'<div class="tx" style="top:{t}%"></div>' for t in (26, 37))
    meio = f'''<div class="sec stack" style="gap:12px;overflow:hidden"><div class="ph-row"><h3 class="t-h3" style="margin:0">Comunicado de retorno de produtos</h3><span class="tag ok">Modelo da Transben</span></div>
<div class="field"><label>Papel timbrado (fundo da página)</label><div class="row" style="gap:10px"><div class="input" style="flex:1">{icon("image", 16)}<input value="timbrado-transben-2026.jpg · A4 · 300 dpi" disabled></div><button class="btn btn-secondary">{icon("upload", 16)}Trocar papel timbrado</button></div>
<span class="hint">JPG ou PNG em A4 (210 × 297 mm), ou o PDF do modelo — o sistema extrai a imagem. O texto é posicionado por cima.</span></div>
<div class="f3"><div class="field"><label>Margens laterais</label>{inp('24', 'mm')}</div><div class="field"><label>Início do texto (do topo)</label>{inp('50', 'mm')}</div><div class="field"><label>Fonte</label><div class="input"><select><option>Times · 11 pt</option></select></div></div></div>
<div class="f2"><div class="field"><label>Carimbo da empresa</label><div class="input"><select><option>TB Transportes Rodoviários EIRELI</option></select></div><span class="hint">Vem de Empresas emissoras.</span></div><div class="field"><label>Local e data</label><div class="input"><select><option>Barra Velha, dia de mês de ano</option></select></div></div></div>
<div class="field"><label>Texto do comunicado</label><div class="editor"><div class="tb"><button>B</button><button><i>I</i></button></div><div class="tx" style="min-height:70px">Vimos por meio deste comunicado informar o retorno das mercadorias referentes à(s) NFD(s) <span class="var">{{{{nfds}}}}</span>, emitida(s) por <span class="var">{{{{fornecedor}}}}</span>…</div></div></div>
<div class="row"><button class="btn btn-secondary">{icon("file-down", 16)}Gerar PDF de teste</button><button class="btn btn-ghost">Voltar ao modelo aprovado</button><span style="flex:1"></span><button class="btn btn-primary">Salvar</button></div></div>'''
    prev = f'''<div class="sec stack" style="gap:10px"><div class="t-label">Prévia</div><div class="paper-th"><img src="{TIMB_SRC}" alt="Papel timbrado">{linhas}<div class="mk" style="top:56%;height:12%"></div></div>
<span class="t-caption">Em vermelho, a área do carimbo e da assinatura. A prévia muda na hora ao trocar o papel ou as margens.</span></div>'''
    corpo = f'<div class="docs">{meio}{prev}</div>'
    return shell(adm_page('Visual dos documentos', 'Visual dos documentos', 'Cabeçalho, rodapé, papel timbrado e impressora de cada documento.', corpo, doc_sel("Comunicado de retorno")), 'Painel Admin')


def visual_etiquetas():
    meio = f'''<div class="sec stack" style="gap:12px;overflow:hidden"><h3 class="t-h3" style="margin:0">Etiquetas de caixa e da NF</h3>
<div class="field"><label>Formato padrão</label><div class="where" style="grid-template-columns:1fr 1fr"><label class="on"><input type="radio" name="fm" checked><div><b>Impressora térmica</b><div class="t-caption">Zebra ZT230 · uma etiqueta por página do rolo</div></div></label><label><input type="radio" name="fm"><div><b>Folha A4</b><div class="t-caption">10 por folha, com linhas de corte</div></div></label></div>
<span class="hint">O usuário pode trocar na hora de imprimir (ex.: a Zebra está sem rolo).</span></div>
<div class="f3"><div class="field"><label>Tamanho do rolo (mm)</label><div class="row" style="gap:6px;flex-wrap:nowrap"><div class="input"><input value="100"></div><span>×</span><div class="input"><input value="50"></div></div></div>
<div class="field"><label>Resolução da impressora</label><div class="seg"><button class="on">203 dpi</button><button>300 dpi</button></div></div><div class="field"><label>Margem de segurança</label>{inp('2', 'mm')}</div></div>
<div class="field"><label>O que vai na etiqueta</label><div class="chk"><label><input type="checkbox" checked>Logo (só preto)</label><label><input type="checkbox" checked>Número da NFD grande</label><label><input type="checkbox" checked>Fornecedor</label><label><input type="checkbox" checked>Volume (3/12)</label><label><input type="checkbox" checked>Código de barras</label><label><input type="checkbox" checked>QR da NF</label><label><input type="checkbox">Filial de destino</label></div></div>
<div class="alert info">{icon("info", 16)}<span>A Zebra imprime só em preto. Barras e QR são gerados no tamanho exato dos pontos da impressora para a leitura não falhar.</span></div>
<div class="row"><button class="btn btn-secondary">{icon("printer", 16)}Imprimir etiqueta de teste</button><span style="flex:1"></span><button class="btn btn-primary">Salvar</button></div></div>'''
    prev = f'''<div class="sec stack" style="gap:10px"><div class="t-label">Prévia · 100 × 50 mm</div><div class="lbl-th"><div style="display:flex;flex-direction:column;justify-content:space-between"><b style="font-size:.7rem;letter-spacing:.08em">TRANSBEN · DEVOLUÇÃO</b><b style="font-size:1.5rem;line-height:1">3.199.447</b><span style="font-size:.62rem;font-family:var(--font)">Têxtil Vale Azul Ltda · vol. 3/12</span><div class="bc"></div></div><div class="qr"></div></div>
<span class="t-caption">Tamanho real ao imprimir. A prévia segue o formato e a resolução escolhidos.</span></div>'''
    corpo = f'<div class="docs">{meio}{prev}</div>'
    return shell(adm_page('Visual dos documentos', 'Visual dos documentos', 'Cabeçalho, rodapé, papel timbrado e impressora de cada documento.', corpo, doc_sel("Etiquetas")), 'Painel Admin')


def organizacao_menu():
    grupos = [('Operação', [('scan-barcode', 'Lançamento', 1), ('inbox', 'Notas', 1), ('truck', 'Transferências', 1), ('clipboard-check', 'Conferência', 1)]),
              ('Gestão', [('layout-dashboard', 'Dashboard', 1), ('file-text', 'Relatórios', 1)]),
              ('Cadastros', [('building-2', 'Fornecedores', 1), ('package', 'Catálogo de produtos', 0), ('users', 'Filiais e comerciais', 1)]),
              ('Sistema', [('settings', 'Painel Admin', 1)])]
    t = ''
    for g, itens in grupos:
        t += f'<div class="mg"><div class="mg-h"><span class="grip">{icon("grip-vertical", 16)}</span><span style="flex:1">{g}</span><button class="btn btn-ghost btn-sm">Renomear</button></div>'
        for ic, n, on in itens:
            cls = '' if on else ' off'
            cls += ' drag' if n == 'Relatórios' else ''
            t += f'<div class="mi2{cls}"><span class="grip">{icon("grip-vertical", 15)}</span>{icon(ic, 16)}<span class="nm">{n}</span>{sw("Visível" if on else "Oculto", bool(on))}</div>'
        t += '</div>'
    corpo = f'''<div class="two w" style="height:100%"><div class="stack" style="gap:10px;overflow:hidden"><div class="mtree">{t}</div>
<div class="row"><button class="btn btn-ghost btn-sm">{icon("plus", 14)}Novo grupo</button><span class="t-caption">Arraste itens e grupos para mudar a ordem. Itens ocultos somem para todos; quem não tem permissão já não vê a tela.</span></div></div>
<div class="stack" style="gap:10px;min-height:0"><div class="t-label">Prévia do menu</div><div class="mside"><div class="brand"><img src="{LOGO_SRC}" alt="Transben"></div><nav>{nav_html("Notas")}</nav></div>
<div class="row"><span class="t-caption" style="flex:1">Favoritos de cada usuário continuam no topo.</span><button class="btn btn-primary">Salvar</button></div></div></div>'''
    return shell(adm_page('Organização do menu', 'Organização do menu', 'Ordem, grupos e itens ocultos do menu, iguais para todos os usuários.', corpo), 'Painel Admin')


def visoes_destaques():
    vs = [('Paradas há mais de 30 dias', 'Notas', 'Todos', 'Natã Barbosa'), ('Avarias · Filial 3', 'Notas', 'Operação', 'Carla Martins'),
          ('Saídas da semana', 'Transferências', 'Todos', 'Carla Martins'), ('Rejeições do mês', 'Notas', 'Gestão', 'Natã Barbosa')]
    vt = ''.join(f'<tr><td><b>{n}</b></td><td>{t}</td><td><span class="tag {"navy" if p == "Todos" else "mut"}">{p}</span></td></tr>' for n, t, p, q in vs)
    rules = [('var(--err-bg)', 'Pendente', 'parada há', '> 30 dias', 'vermelho', 1), ('var(--warn-bg)', 'Pendente', 'parada há', '> 20 dias', 'amarelo', 1),
             ('var(--info-bg)', 'Em transferência', 'agendada para', 'hoje', 'azul', 0)]
    rl = ''.join(f'<div class="rule"><span class="sw2" style="background:{c}"></span><span><code>{s}</code> {a} {v} → <b>{cor}</b></span>{sw("", bool(o))}<button class="icon-btn" aria-label="Editar" style="width:30px;height:30px">{icon("pencil", 14)}</button></div>' for c, s, a, v, cor, o in rules)
    pv = ''.join(f'<div class="prev-row {h}"><span class="plate">{n}</span><span>{f}</span><span class="d">{d} d</span><span class="status st-pendente">Pendente</span></div>' for n, f, d, h in
                 [('3.184.052', 'Têxtil Vale Azul Ltda', 57, 'hl-r'), ('3.195.530', 'Cerâmica Alto Vale', 27, 'hl-y'), ('3.204.126', 'Metalúrgica Serra Leste', 9, '')])
    corpo = f'''<div class="two"><div class="sec"><div class="ph-row" style="margin-bottom:8px"><h3 class="t-h3" style="margin:0">Visões publicadas</h3><button class="btn btn-ghost btn-sm">{icon("plus", 14)}Publicar visão</button></div>
<table class="grid" style="font-size:.875rem"><thead><tr><th>Visão</th><th>Tela</th><th>Para</th></tr></thead><tbody>{vt}</tbody></table>
<span class="t-caption" style="display:block;margin-top:8px">Publicar transforma uma visão salva (filtros, colunas e ordem) em aba para todos ou para um cargo. Cada usuário pode esconder as que não usa.</span></div>
<div class="stack" style="gap:14px"><div class="sec"><div class="ph-row" style="margin-bottom:4px"><h3 class="t-h3" style="margin:0">Destaques globais</h3><button class="btn btn-ghost btn-sm">{icon("plus", 14)}Nova regra</button></div>{rl}
<span class="t-caption" style="display:block;margin-top:6px">A primeira regra que bater vale. As cores seguem o tema (claro, escuro, alto contraste).</span></div>
<div class="sec" style="padding:0;overflow:hidden"><div class="t-label" style="padding:10px 12px 6px">Prévia na lista de notas</div>{pv}</div></div></div>'''
    return shell(adm_page('Visões e destaques', 'Visões publicadas e destaques', 'Abas prontas para todos e cores automáticas nas listas.', corpo), 'Painel Admin')


def aviso_geral():
    ban = f'<div class="av-ban warn">{icon("megaphone", 16)}<span><b>Inventário do depósito na sexta às 14h:</b> separar as notas paradas na doca 4.</span><span class="x">{icon("x", 14)}</span></div>'
    corpo = f'''<div class="two w"><div class="stack" style="gap:14px"><div class="sec stack" style="gap:12px"><div class="ph-row"><h3 class="t-h3" style="margin:0">Aviso geral</h3>{sw("Publicado")}</div>
<div class="field"><label>Texto</label><div class="input"><input value="Inventário do depósito na sexta às 14h: separar as notas paradas na doca 4."></div><span class="hint">Até 140 caracteres · 74 usados</span></div>
<div class="field"><label>Tipo</label><div class="seg"><button>Informação</button><button class="on">Atenção</button><button>Urgente</button></div></div>
<div class="f2"><div class="field"><label>Mostrar a partir de</label><div class="input">{icon("calendar", 16)}<input value="10/10/2026 07:00"></div></div><div class="field"><label>Até</label><div class="input">{icon("calendar", 16)}<input value="11/10/2026 14:00"></div></div></div>
<div class="field"><label>Onde aparece</label><div class="where"><label class="on"><input type="checkbox" checked>Topo do sistema</label><label class="on"><input type="checkbox" checked>Modo TV</label><label><input type="checkbox">Tela de login</label></div></div>
<div class="row"><span class="switch"><span class="track"></span>Pode ser fechado pelo usuário</span></div></div>
<div class="sec stack" style="gap:10px"><div class="ph-row"><h3 class="t-h3" style="margin:0">Manutenção programada</h3>{sw("Agendada")}</div>
<div class="f2"><div class="field"><label>Início</label><div class="input">{icon("calendar", 16)}<input value="10/10/2026 18:00"></div></div><div class="field"><label>Volta prevista</label><div class="input">{icon("calendar", 16)}<input value="10/10/2026 18:30"></div></div></div>
<span class="t-caption">Avisa todos 1 hora antes. Durante a manutenção, o sistema mostra a tela “Sistema em manutenção” e o coletor guarda as leituras.</span></div></div>
<div class="stack" style="gap:10px"><div class="t-label">Prévia</div><div class="sec" style="padding:0;overflow:hidden">{ban}<div style="padding:14px;display:flex;flex-direction:column;gap:8px"><div style="height:12px;width:40%;background:var(--line);border-radius:3px"></div><div style="height:26px;background:var(--surface2);border:1px solid var(--line);border-radius:6px"></div><div style="height:26px;background:var(--surface2);border:1px solid var(--line);border-radius:6px"></div></div></div>
<div class="sec" style="padding:0;overflow:hidden;background:#0A0E22;border-color:#232B52"><div class="tv-av" style="margin:12px;font-size:.84rem">{icon("megaphone", 16)}Inventário do depósito na sexta às 14h: separar as notas paradas na doca 4.</div></div>
<span class="t-caption">Histórico dos avisos na auditoria.</span><button class="btn btn-primary" style="align-self:flex-end">Salvar</button></div></div>'''
    return shell(adm_page('Aviso geral', 'Aviso geral', 'Recado para todos no topo do sistema e no Modo TV.', corpo), 'Painel Admin')


# ═════════════════════════════ MODO TV ═════════════════════════════
def tv_fornecedor():
    fs = [('Metalúrgica Serra Leste', 58, 214320.00, 16.2, 94), ('Têxtil Vale Azul Ltda', 47, 186540.10, 21.8, 81), ('Fiação Itajaí S.A.', 39, 142880.40, 14.1, 97),
          ('Cerâmica Alto Vale', 31, 98450.00, 19.5, 88), ('Casa & Mesa Utilidades', 26, 41210.75, 24.6, 69), ('Plásticos Rio Novo', 22, 38120.30, 17.0, 91)]
    tr = ''
    for k, (f, q, v, t, p) in enumerate(fs):
        cor = '#6EE7A8' if p >= 85 else ('#FFD27A' if p >= 75 else '#FF8A80')
        tr += (f'<tr><td class="pos">{k + 1}</td><td><b>{f}</b></td><td class="n"><b>{q}</b></td><td class="n">{brl(v)}</td><td class="n">{str(t).replace(".", ",")} d</td>'
               f'<td class="n"><span class="pz"><i><span style="width:{p}%;background:{cor}"></span></i><b style="color:{cor}">{p}%</b></span></td></tr>')
    return f'''<div class="tv"><div class="band"></div>{tv_head("Por fornecedor · outubro")}
<div style="flex:1;padding:18px 36px 10px;min-height:0"><div class="tc" style="height:100%"><table class="rk"><thead><tr><th></th><th>Fornecedor</th><th class="n">Devolvidas</th><th class="n">Valor</th><th class="n">Tempo médio</th><th class="n">No prazo</th></tr></thead><tbody>{tr}</tbody></table></div></div>
{tv_foot(2)}</div>'''


def tv_metas():
    ms = [('Tempo médio até a devolução', '18,4', 'dias', 'meta ≤ 20 dias', True, 92, 100), ('Transferências conferidas', '92', '%', 'meta ≥ 80%', True, 92, 80),
          ('Notas pendentes', '128', 'notas', 'meta ≤ 100 notas', False, 100, 78), ('Notas paradas', '17', 'notas', 'meta ≤ 10 notas', False, 100, 59)]
    cards = ''
    for n, v, u, m, ok, w, mk in ms:
        cor = '#6EE7A8' if ok else '#FF8A80'
        cards += (f'<div class="mtc"><div class="row" style="flex-wrap:nowrap"><span class="l">{n}</span><span class="st {"ok" if ok else "no"}">{"Na meta" if ok else "Fora"}</span></div>'
                  f'<div class="vv"><b style="color:{cor}">{v}</b><span>{u}</span></div><div class="gb"><span style="width:{w}%;background:{cor}"></span><i style="left:{mk}%"></i></div><div class="gl"><span>{m}</span><span>{"falta pouco" if not ok and n == "Notas pendentes" else ""}</span></div></div>')
    return f'''<div class="tv"><div class="band"></div>{tv_head("Metas do mês")}<div class="mt">{cards}</div>{tv_foot(3)}</div>'''


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    p5 = board('Painel Admin · o que faltava',
               'Rodada 7 · Seções do Painel Admin que estavam no menu sem tela: retenção e carimbo das fotos, confirmação pela filial, visual dos documentos (papel timbrado do comunicado e impressora de etiquetas), organização do menu, visões publicadas e destaques globais, e aviso geral com manutenção programada.',
               [('1 · Retenção e carimbo das fotos', 'prazos de guarda com os mínimos legais; o que vai escrito nas fotos', retencao()),
                ('2 · Confirmação pela filial', 'prazo do link, lembrete, comprovantes e validação da Matriz', confirmacao_filial()),
                ('3 · Visual dos documentos · comunicado', 'trocar o papel timbrado, margens, carimbo e texto, com prévia', visual_comunicado()),
                ('4 · Visual dos documentos · etiquetas', 'Zebra ou A4, tamanho do rolo, 203/300 dpi e conteúdo', visual_etiquetas()),
                ('5 · Organização do menu', 'ordem, grupos e itens ocultos para todos, com prévia', organizacao_menu()),
                ('6 · Visões publicadas e destaques', 'abas para todos ou por cargo; regras de cor nas listas', visoes_destaques()),
                ('7 · Aviso geral e manutenção', 'texto, tipo, período, onde aparece; manutenção agendada', aviso_geral())], CSS)
    p6 = board('Modo TV · painéis restantes',
               'Rodada 7 · Os painéis 3 e 4 do Modo TV (os dois primeiros foram aprovados na rodada 5).',
               [('1 · Por fornecedor', 'painel 3 de 4: ranking do mês com prazo cumprido', tv_fornecedor()),
                ('2 · Metas', 'painel 4 de 4: cada meta com valor atual e marca da meta', tv_metas())], CSS)
    for n, h in [('5-painel-admin.html', p5), ('6-modo-tv.html', p6)]:
        open(f'{OUT}/{n}', 'w', encoding='utf-8').write(h.replace('<title>Rodada 3a ·', '<title>Rodada 7 ·'))
    print('ok')
