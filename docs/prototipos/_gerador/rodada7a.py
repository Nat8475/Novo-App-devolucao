"""Rodada 7a: acesso não autorizado e telas de erro; tour do primeiro acesso, dicas, atalhos e ajuda."""
import sys

import rodada2 as r2
from rodada2 import icon, brl, LOGO_SRC, TB_SRC
from rodada3a import shell, board, lancamento_vazio
from rodada3b import CSS as CSS3B, fornecedor_cadastro
from rodada3c import CSS as CSS3C, adm_page, usuarios

OUT = sys.argv[3]

GOOGLE = ('<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">'
          '<path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>'
          '<path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>'
          '<path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>'
          '<path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>')

CSS = CSS3C + '''
/* login e telas fora do sistema */
.lgn{height:100%;display:grid;grid-template-columns:1.25fr 1fr;background:var(--surface)}
.lgn-art{position:relative;background:var(--navy);overflow:hidden;color:#fff;padding:56px 72px 120px;display:flex;flex-direction:column;justify-content:center}
.lgn-art::before{content:"";position:absolute;left:0;right:0;top:0;height:6px;background:var(--red)}
.lgn-art::after{content:"";position:absolute;left:0;right:0;bottom:0;height:10px;background:var(--red)}
.lgn-logo{position:absolute;left:72px;top:48px}
.lgn-logo img{display:block;height:64px;background:#fff;padding:12px 16px;border-radius:10px}
.lgn-art h2{margin:0;font-family:var(--display);font-weight:700;font-size:68px;line-height:.94;text-transform:uppercase;max-width:12ch}
.lgn-art p{margin:18px 0 0;font-size:17px;line-height:1.5;color:#C3CAF0;max-width:38ch}
.lgn-foot{position:absolute;left:72px;bottom:40px;font-size:13.5px;color:#8F99CF}
.lgn-form{display:flex;align-items:center;justify-content:center;padding:0 64px}
.lgn-box{width:100%;max-width:440px;display:flex;flex-direction:column;gap:14px}
.lgn-box h3{margin:0;font-family:var(--display);font-weight:700;font-size:34px;text-transform:uppercase;color:var(--title);line-height:1.05}
.lgn-box p{margin:0;font-size:15.5px;line-height:1.55;color:var(--ink2)}
.ri2{width:60px;height:60px;border-radius:16px;display:grid;place-items:center}
.ri2.err{background:var(--err-bg);color:var(--err)}.ri2.warn{background:var(--warn-bg);color:var(--warn)}.ri2.mut{background:var(--surface2);color:var(--ink2);border:var(--border_w) solid var(--line)}.ri2.info{background:var(--info-bg);color:var(--info)}
.acct{display:flex;align-items:center;gap:12px;padding:12px 14px;border:var(--border_w) solid var(--line);border-radius:var(--r-l);background:var(--surface2)}
.acct .av{width:38px;height:38px;border-radius:50%;background:#6A3A9E;color:#fff;display:grid;place-items:center;font-weight:700;font-size:.85rem;flex:none}
.acct b{display:block;font-size:.95rem}.acct span{display:block;font-size:.84rem;color:var(--ink3)}
.g-btn2{height:50px;border-radius:10px;border:1.5px solid var(--title);background:var(--surface);display:flex;align-items:center;justify-content:center;gap:12px;font-weight:600;font-size:15.5px;color:var(--title)}
.steps{margin:0;padding:0 0 0 20px;font-size:.92rem;line-height:1.7;color:var(--ink2)}
.small-note{font-size:.8rem;color:var(--ink3);line-height:1.5}
/* erro dentro do sistema */
.err-pg{height:100%;display:grid;place-items:center}
.err-box{max-width:560px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:14px}
.err-box .code{font-family:var(--display);font-weight:700;font-size:96px;line-height:.9;color:var(--title);letter-spacing:.02em}
.err-box h2{margin:0;font-family:var(--display);font-size:2rem;text-transform:uppercase;color:var(--title)}
.err-box p{margin:0;color:var(--ink2);line-height:1.55}
.err-id{display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:8px;background:var(--surface2);border:var(--border_w) solid var(--line);font-family:ui-monospace,Consolas,monospace;font-size:.84rem;color:var(--ink2)}
.err-det{width:100%;text-align:left}
.lock-ov{position:absolute;inset:0;background:rgba(10,14,38,.55);backdrop-filter:blur(3px);display:grid;place-items:center;z-index:20}
.mdl2{width:480px;padding:26px;display:flex;flex-direction:column;gap:14px}
.mnt{height:100%;background:var(--navy);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center;position:relative}
.mnt::before{content:"";position:absolute;left:0;right:0;top:0;height:6px;background:var(--red)}
.mnt .lg2{background:#fff;padding:12px 16px;border-radius:10px}.mnt .lg2 img{height:44px;display:block}
.mnt h2{margin:12px 0 0;font-family:var(--display);font-size:3.2rem;text-transform:uppercase;letter-spacing:.03em}
.mnt p{margin:0;font-size:1.15rem;color:#C3CAF0;max-width:46ch;line-height:1.5}
.mnt .when{display:flex;gap:28px;margin-top:10px}
.mnt .when div{padding:14px 22px;border-radius:12px;background:rgba(255,255,255,.08);text-align:left}
.mnt .when span{display:block;font-size:.8rem;color:#9AA3C7;text-transform:uppercase;letter-spacing:.08em}
.mnt .when b{font-family:var(--display);font-size:1.6rem}
.mnt .ft2{position:absolute;bottom:34px;font-size:.9rem;color:#8F99CF}
/* tour, dicas e ajuda */
.spot{position:absolute;border-radius:14px;box-shadow:0 0 0 9999px rgba(10,14,38,.62);z-index:20;pointer-events:none;outline:3px solid #fff;outline-offset:2px}
.tour{position:absolute;z-index:21;width:380px;padding:18px 20px;display:flex;flex-direction:column;gap:10px}
.tour::before{content:"";position:absolute;top:-8px;left:40px;width:16px;height:16px;background:var(--surface);border-left:var(--border_w) solid var(--line);border-top:var(--border_w) solid var(--line);transform:rotate(45deg)}
.tour .stp{font-size:.78rem;font-weight:600;color:var(--ink3);letter-spacing:.06em;text-transform:uppercase}
.tour h4{margin:0;font-family:var(--display);font-size:1.35rem;text-transform:uppercase;color:var(--title)}
.tour p{margin:0;font-size:.9rem;line-height:1.55;color:var(--ink2)}
.pdots{display:flex;gap:5px}.pdots i{width:7px;height:7px;border-radius:50%;background:var(--line)}.pdots i.on{background:var(--primary);width:18px;border-radius:4px}
.welcome{width:640px;overflow:hidden;display:flex;flex-direction:column}
.welcome .hero{background:var(--navy);color:#fff;padding:28px 30px 24px;position:relative}
.welcome .hero::after{content:"";position:absolute;left:0;right:0;bottom:0;height:5px;background:var(--red)}
.welcome .hero h2{margin:12px 0 0;font-family:var(--display);font-size:2.3rem;text-transform:uppercase;line-height:1}
.welcome .hero p{margin:8px 0 0;color:#C3CAF0;line-height:1.5}
.welcome .bd{padding:22px 30px;display:flex;flex-direction:column;gap:14px}
.wl{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.wl div{border:var(--border_w) solid var(--line);border-radius:var(--r-m);padding:12px;font-size:.84rem;color:var(--ink2);line-height:1.45}
.wl b{display:flex;align-items:center;gap:6px;color:var(--ink);font-size:.9rem;margin-bottom:4px}
.wl .i{color:var(--primary)}
[data-tema="escuro"] .wl .i{color:var(--ink)}
.hlp-w{position:relative;display:inline-flex;vertical-align:middle;margin-left:4px}
.hlp{width:18px;height:18px;border-radius:50%;border:1.5px solid var(--ink3);color:var(--ink3);display:inline-grid;place-items:center;font-size:.7rem;font-weight:700;line-height:1;cursor:help}
.hlp.on{border-color:var(--primary);background:var(--primary);color:var(--onprimary)}
.tip{position:absolute;left:-14px;bottom:28px;width:320px;z-index:15;padding:12px 14px;font-size:.84rem;line-height:1.5;color:var(--ink2);font-weight:400;white-space:normal}
.tip b{color:var(--ink)}
.tip::before{content:"";position:absolute;bottom:-7px;left:16px;width:12px;height:12px;background:var(--surface);border-right:var(--border_w) solid var(--line);border-bottom:var(--border_w) solid var(--line);transform:rotate(45deg)}
.tip a{color:var(--info);font-weight:600;text-decoration:none}
.kgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 28px}
.krow{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid var(--line2);font-size:.9rem}
.krow .ks{display:flex;gap:4px;flex:none}
.krow kbd{font-size:.8rem;padding:2px 8px;min-width:26px;text-align:center;color:var(--ink);background:var(--surface2)}
.kmd{width:760px;padding:24px 26px;display:flex;flex-direction:column;gap:12px}
.kgrp{font-family:var(--display);font-weight:600;font-size:.78rem;letter-spacing:.12em;text-transform:uppercase;color:var(--ink3);margin-top:8px}
.ktab{width:100%;border-collapse:collapse;font-size:.9rem}
.ktab td{padding:9px 10px;border-bottom:1px solid var(--line2)}
.ktab tr.g td{font-family:var(--display);font-weight:600;font-size:.78rem;letter-spacing:.1em;text-transform:uppercase;color:var(--ink3);background:var(--surface2)}
.ktab td.k{width:215px}.ktab td.a{width:110px;text-align:right}
.krec{white-space:nowrap;display:inline-flex;align-items:center;gap:8px;height:34px;padding:0 10px;border-radius:8px;border:2px solid var(--primary);background:var(--sel);font-size:.84rem;color:var(--ink)}
.help{width:420px}
.hsearch{display:flex;align-items:center;gap:10px;height:42px;padding:0 12px;border:var(--border_w) solid var(--line);border-radius:var(--r-m);background:var(--surface);color:var(--ink3)}
.hsearch input{border:0;outline:0;background:transparent;flex:1;font:inherit;color:var(--ink)}
.hart{display:flex;gap:12px;align-items:flex-start;padding:10px 4px;border-bottom:1px solid var(--line2);font-size:.875rem}
.hart:last-child{border-bottom:0}
.hart .i{color:var(--ink3);margin-top:2px}
.hart b{display:block}.hart span{display:block;font-size:.8rem;color:var(--ink3);margin-top:2px}
.hq{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.hq a{display:flex;align-items:center;gap:8px;padding:10px 12px;border:var(--border_w) solid var(--line);border-radius:var(--r-m);font-size:.84rem;color:var(--ink);text-decoration:none;background:var(--surface)}
.hq a .i{color:var(--primary)}
[data-tema="escuro"] .hq a .i{color:var(--ink)}
.news{border-left:3px solid var(--red);padding:2px 0 2px 12px;font-size:.84rem;line-height:1.5;color:var(--ink2)}
.news b{color:var(--ink)}
'''


def lgn_art():
    return f'''<div class="lgn-art"><div class="lgn-logo"><img src="{LOGO_SRC}" alt="Transben Transportes"></div>
<h2>Controle de devoluções</h2><p>Lançamento de NFDs, transferências para as filiais e devolução aos fornecedores, num só lugar.</p>
<div class="lgn-foot">RMS Transben · ambiente de produção</div></div>'''


# ═════════════════════════════ ACESSO E ERROS ═════════════════════════════
def nao_autorizado():
    box = f'''<div class="lgn-box"><span class="ri2 err">{icon("shield-x", 30)}</span>
<h3>Acesso não autorizado</h3>
<p>Esta conta Google não está cadastrada no RMS Transben. <b>Fale com o administrador</b> do sistema para liberar o acesso.</p>
<div class="acct"><span class="av">JO</span><div style="flex:1;min-width:0"><b>João Oliveira</b><span>joao.oliveira@gmail.com</span></div><button class="btn btn-ghost btn-sm">{icon("copy", 14)}Copiar</button></div>
<div><div class="t-label" style="margin-bottom:6px">O que fazer</div><ol class="steps"><li>Fale com o administrador do sistema e peça o cadastro deste e-mail.</li><li>Se você usa outra conta no trabalho, entre com ela.</li></ol></div>
<button class="g-btn2">{GOOGLE}Entrar com outra conta</button>
<div class="small-note">A tentativa foi registrada na auditoria (10/10 · 09:16).</div></div>'''
    return f'<div class="lgn">{lgn_art()}<div class="lgn-form">{box}</div></div>'


def desativado():
    box = f'''<div class="lgn-box"><span class="ri2 mut">{icon("user-x", 30)}</span>
<h3>Acesso desativado</h3>
<p>O usuário <b>Fernanda Rocha</b> foi desativado pelo administrador em 12/09/2026. As sessões abertas foram encerradas.</p>
<div class="acct"><span class="av" style="background:#0F6B64">FR</span><div><b>Fernanda Rocha</b><span>fernanda.rocha@transben.com.br</span></div></div>
<p style="font-size:.9rem">Se isso foi um engano, fale com o administrador para reativar o acesso.</p>
<button class="g-btn2">{GOOGLE}Entrar com outra conta</button></div>'''
    return f'<div class="lgn">{lgn_art()}<div class="lgn-form">{box}</div></div>'


def sessao_expirada():
    base = lancamento_vazio()
    ov = f'''<div class="lock-ov"><div class="modal mdl2"><span class="ri2 warn">{icon("clock", 28)}</span>
<h2 class="t-h2" style="margin:0;color:var(--title)">Sua sessão expirou</h2>
<p style="margin:0;color:var(--ink2);line-height:1.55">Você ficou <b>8 horas</b> sem usar o sistema. Entre de novo para continuar de onde parou: <b>as 2 leituras deste lançamento foram guardadas</b> neste computador.</p>
<div class="acct"><span class="av" style="background:var(--red)">AS</span><div><b>Ana Souza</b><span>ana.souza@transben.com.br</span></div></div>
<button class="g-btn2" style="width:100%">{GOOGLE}Entrar de novo</button>
<span class="small-note">O tempo sem uso até desconectar é definido no Painel Admin. Com “manter conectado”, a sessão dura até 30 dias.</span></div></div>'''
    return base + ov


def sem_permissao():
    c = f'''<div class="err-pg"><div class="err-box"><span class="ri2 info">{icon("lock", 30)}</span><h2>Sem permissão para esta tela</h2>
<p>O cargo <b>Operação</b> não inclui <b>Baixa para venda</b>. Se você precisa fazer isso, peça ao administrador para ajustar o cargo ou fazer a baixa por você.</p>
<div class="row" style="justify-content:center"><button class="btn btn-primary">{icon("inbox", 16)}Voltar para Notas</button><button class="btn btn-secondary">{icon("copy", 16)}Copiar pedido para o administrador</button></div>
<span class="small-note">Os botões que o seu cargo não permite já aparecem desabilitados nas telas. Esta tela aparece quando a ação vem de um link.</span></div></div>'''
    return shell(c, 'Notas')


def nao_encontrada():
    c = f'''<div class="err-pg"><div class="err-box"><div class="code">404</div><h2>Não encontramos esta página</h2>
<p>O endereço <b>/notas/3.199.477</b> não corresponde a nenhuma nota. Pode ser um erro de digitação no número ou um link antigo.</p>
<div class="pop" style="width:100%;padding:12px 14px;text-align:left"><div class="t-label" style="margin-bottom:8px">Você quis dizer</div>
<div class="row" style="justify-content:space-between"><span class="row" style="gap:10px"><span class="plate">3.199.447</span><span class="tipo tipo-avaria">Avaria</span><span class="forn">Têxtil Vale Azul Ltda</span></span><a href="#" class="t-small" style="color:var(--info);font-weight:600">Abrir</a></div></div>
<div class="row" style="justify-content:center"><button class="btn btn-secondary">{icon("search", 16)}Buscar <kbd style="margin-left:6px">Ctrl K</kbd></button><button class="btn btn-primary">{icon("house", 16)}Ir para a tela inicial</button></div>
<span class="small-note">Se a nota foi excluída, ela pode estar na <a href="#" style="color:var(--info);font-weight:600">Lixeira</a> por 30 dias.</span></div></div>'''
    return shell(c, '')


def erro_inesperado():
    c = f'''<div class="err-pg"><div class="err-box"><span class="ri2 err">{icon("triangle-alert", 30)}</span><h2>Algo deu errado</h2>
<p>Não foi possível carregar a <b>Ficha do fornecedor</b>. Nenhum dado foi perdido. O erro foi registrado e o responsável pelo sistema já foi avisado.</p>
<span class="err-id">{icon("hash", 14)}ERR-20261010-0917-4F2A</span>
<div class="row" style="justify-content:center"><button class="btn btn-primary">{icon("refresh-cw", 16)}Tentar de novo</button><button class="btn btn-secondary">{icon("arrow-left", 16)}Voltar</button></div>
<details class="err-det sec" style="padding:10px 14px" open><summary class="t-small" style="font-weight:600;color:var(--ink2);cursor:pointer">Detalhes para o suporte</summary>
<div class="t-caption" style="margin-top:8px;line-height:1.6">Tela: Fornecedores › Metalúrgica Serra Leste · 10/10/2026 09:17 · Ana Souza<br>Mensagem: tempo esgotado ao consultar o banco de dados (D1)<br>Copie o código acima se for falar com o administrador.</div></details></div></div>'''
    toast = f'''<div class="toast err" style="position:absolute;right:24px;bottom:24px;z-index:12"><span class="ti">{icon("wifi-off", 16)}</span><div><strong>Sem conexão com a internet</strong><span>Tentando de novo em 10 s. O que você digitou fica guardado.</span></div></div>'''
    return shell(c, 'Fornecedores', toast)


def manutencao():
    return f'''<div class="mnt"><span class="lg2"><img src="{LOGO_SRC}" alt="Transben"></span><h2>Sistema em manutenção</h2>
<p>Estamos atualizando o RMS Transben. As leituras feitas no coletor durante a manutenção ficam guardadas no aparelho e são enviadas quando o sistema voltar.</p>
<div class="when"><div><span>Início</span><b>10/10 · 18:00</b></div><div><span>Volta prevista</span><b>10/10 · 18:30</b></div></div>
<span class="ft2">Aviso publicado pelo administrador · a página se atualiza sozinha quando o sistema voltar</span></div>'''


# ═════════════════════════════ TOUR, DICAS, ATALHOS E AJUDA ═════════════════════════════
def tour_boasvindas():
    passos = [('scan-barcode', 'Lançamento', 'Leia o código do DANFE; o resto vem da SEFAZ.'), ('inbox', 'Notas', 'Tudo o que está no depósito, com filtros e visões.'),
              ('truck', 'Transferências', 'Programe a saída e acompanhe a entrega.')]
    wl = ''.join(f'<div><b>{icon(i, 16)}{t}</b>{d}</div>' for i, t, d in passos)
    ov = f'''<div class="overlay" style="z-index:20"><div class="modal welcome"><div class="hero"><img src="{LOGO_SRC}" alt="Transben" style="height:30px;background:#fff;padding:6px 8px;border-radius:6px"><h2>Bem-vinda, Ana</h2>
<p>Em 1 minuto mostramos onde fica cada coisa. Você pode pular e rever quando quiser no botão de ajuda.</p></div>
<div class="bd"><div class="wl">{wl}</div>
<div class="row" style="justify-content:space-between"><div class="pdots"><i class="on"></i><i></i><i></i><i></i><i></i><i></i></div>
<div class="row" style="gap:8px"><button class="btn btn-ghost">Pular o tour</button><button class="btn btn-primary">Começar{icon("arrow-right", 16)}</button></div></div></div></div></div>'''
    return lancamento_vazio() + ov


def tour_passo():
    spot = '<div class="spot" style="left:280px;top:164px;width:1132px;height:80px"></div>'
    pop = f'''<div class="pop tour" style="left:300px;top:262px"><span class="stp">Passo 2 de 6</span><h4>Leia o código de barras</h4>
<p>Aponte o leitor para o código do DANFE impresso. A nota entra na lista na hora, com fornecedor, itens e valores. Sem leitor? Clique na câmera ou digite a chave.</p>
<div class="row" style="justify-content:space-between;margin-top:4px"><div class="pdots"><i></i><i class="on"></i><i></i><i></i><i></i><i></i></div><div class="row" style="gap:6px"><button class="btn btn-ghost btn-sm">Voltar</button><button class="btn btn-primary btn-sm">Próximo{icon("arrow-right", 14)}</button></div></div></div>'''
    return lancamento_vazio() + spot + pop


def dicas():
    h = fornecedor_cadastro()
    tip = ('<span class="pop tip"><b>Freetime</b> é quantos dias a mercadoria pode ficar no depósito sem cobrança de armazenagem. '
           'Vazio usa o padrão geral (15 dias), definido em Painel Admin › Prazos e alertas. <a href="#">Saiba mais</a></span>')
    h = h.replace('<span><b>Freetime</b> (dias de armazenagem sem cobrança)</span>',
                  f'<span><b>Freetime</b><span class="hlp-w"><span class="hlp on">?</span>{tip}</span></span>', 1)
    h = h.replace('<span><b>Alerta de nota parada</b></span>', '<span><b>Alerta de nota parada</b><span class="hlp-w"><span class="hlp">?</span></span></span>', 1)
    h = h.replace('Incluir contatos do fornecedor em cópia nos e-mails de NFD</span>', 'Incluir contatos do fornecedor em cópia nos e-mails de NFD<span class="hlp-w"><span class="hlp">?</span></span></span>', 1)
    h = h.replace('<h3 class="t-h3">Outras unidades</h3>', '<h3 class="t-h3">Outras unidades<span class="hlp-w"><span class="hlp">?</span></span></h3>', 1)
    return h


ATALHOS = [('Geral', [('Busca rápida (notas, fornecedores, transferências, telas)', ['Ctrl', 'K']), ('Abrir/fechar o menu', ['Ctrl', 'B']),
                      ('Lista de atalhos', ['?']), ('Fechar janela ou painel', ['Esc'])]),
           ('Ir para', [('Novo lançamento', ['Alt', 'L']), ('Nova transferência', ['Alt', 'T']), ('Conferência', ['Alt', 'C']), ('Dashboard', ['Alt', 'D']),
                        ('Central de notificações', ['Alt', 'N'])]),
           ('Nas listas', [('Próxima / anterior', ['J', 'K']), ('Abrir a nota selecionada', ['Enter']), ('Marcar / desmarcar', ['X']), ('Filtrar', ['F'])])]


def kbds(ks):
    return ''.join(f'<kbd>{k}</kbd>' for k in ks)


def lista_atalhos():
    cols = ''
    for g, itens in ATALHOS:
        cols += f'<div class="kgrp" style="grid-column:1/-1">{g}</div>' + ''.join(f'<div class="krow"><span>{a}</span><span class="ks">{kbds(k)}</span></div>' for a, k in itens)
    ov = f'''<div class="overlay" style="z-index:20"><div class="modal kmd"><div class="ph-row"><h2 class="t-h2" style="margin:0;color:var(--title)">Atalhos de teclado</h2><div class="row" style="gap:6px"><a href="#" class="t-small" style="color:var(--info);font-weight:600">Alterar meus atalhos</a><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div></div>
<div class="kgrid">{cols}</div>
<div class="t-caption">Aperte <kbd>?</kbd> em qualquer tela para ver esta lista. Os atalhos não funcionam enquanto você digita num campo.</div></div></div>'''
    from rodada3a import notas_lista
    return notas_lista() + ov


def perfil_atalhos():
    rows, rows2 = '', ''
    for g, itens in ATALHOS:
        if g == 'Nas listas':
            rows, rows2 = rows2, rows
        rows += f'<tr class="g"><td colspan="3">{g}</td></tr>'
        for a, k in itens:
            if a == 'Nova transferência':
                cell = f'<span class="krec">{icon("keyboard", 14)}Aperte a nova combinação…</span>'
                act = '<button class="btn btn-ghost btn-sm">Cancelar</button>'
            elif a == 'Conferência':
                cell = f'<span class="ks" style="display:inline-flex;gap:4px">{kbds(["Alt", "Q"])}</span> <span class="tag mut" style="margin-left:6px">alterado</span>'
                act = '<button class="btn btn-ghost btn-sm">Padrão</button>'
            else:
                cell = f'<span class="ks" style="display:inline-flex;gap:4px">{kbds(k)}</span>'
                act = '<button class="btn btn-ghost btn-sm">Alterar</button>'
            rows += f'<tr><td>{a}</td><td class="k">{cell}</td><td class="a">{act}</td></tr>'
    conteudo = f'''<div class="pg-head" style="margin-bottom:14px"><div><h1 class="t-display">Meu perfil</h1><div class="meta">Os atalhos ficam na sua conta. O padrão é definido pelo administrador.</div></div><button class="btn btn-ghost">{icon("rotate-ccw", 16)}Voltar todos ao padrão</button></div>
<div class="views" style="margin-bottom:16px"><button class="view">Perfil</button><button class="view">Preferências</button><button class="view">Notificações</button><button class="view on">Atalhos</button></div>
<div style="display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:16px;align-items:start"><div class="sec" style="padding:6px 8px;overflow:hidden"><table class="ktab"><tbody>{rows2}</tbody></table></div>
<div class="stack"><div class="sec" style="padding:6px 8px;overflow:hidden"><table class="ktab"><tbody>{rows}</tbody></table></div>
<div class="alert warn">{icon("triangle-alert", 16)}<span><b>Alt + Q</b> estava livre. Se a combinação já for usada por outro atalho ou pelo navegador (ex.: Ctrl + W), o sistema avisa e não deixa salvar.</span></div></div></div>'''
    return shell(conteudo, '')


def ajuda():
    arts = [('file-text', 'Como lançar uma NFD de rejeição', 'Lançamento · 2 min'), ('file-text', 'Programar uma transferência com várias notas', 'Transferências · 3 min'),
            ('file-text', 'O que fazer quando a SEFAZ não encontra a nota', 'Lançamento · 1 min'), ('file-text', 'Reenviar um e-mail que falhou', 'E-mails · 1 min')]
    ar = ''.join(f'<div class="hart">{icon(i, 16)}<div><b>{t}</b><span>{d}</span></div></div>' for i, t, d in arts)
    painel = f'''<div class="scrim2"></div><aside class="panel det help" aria-label="Ajuda"><div class="det-h" style="padding-bottom:14px"><div class="ph-row"><span class="t-h3">Ajuda</span><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div>
<label class="hsearch" style="margin-top:12px">{icon("search", 16)}<input placeholder="Como faço para…" aria-label="Buscar na ajuda"></label></div>
<div class="det-b" style="gap:14px;padding-top:4px">
<div><div class="t-label" style="margin-bottom:8px">Nesta tela · Lançamento</div>{ar}</div>
<div class="hq"><a href="#">{icon("map", 16)}Rever o tour</a><a href="#">{icon("keyboard", 16)}Atalhos <kbd style="margin-left:auto">?</kbd></a><a href="#">{icon("circle-help", 16)}Ligar as dicas</a><a href="#">{icon("mail", 16)}Falar com o administrador</a></div>
<div><div class="t-label" style="margin-bottom:8px">O que há de novo</div><div class="news"><b>Versão 12 · 08/10</b><br>Frota com cavalo e reboques na transferência; motivo da rejeição digitado do papel.</div></div>
</div></aside>'''
    base = lancamento_vazio().replace(f'<button class="icon-btn bell" aria-label="Notificações">',
                                      f'<button class="icon-btn" aria-label="Ajuda" style="background:var(--sel)">{icon("circle-help")}</button><button class="icon-btn bell" aria-label="Notificações">', 1)
    return _sobre(base, painel)


def _sobre(shell_html, extra):
    """Coloca um painel por cima do conteúdo (antes de fechar .main)."""
    i = shell_html.rfind('</div></div>')
    return shell_html[:i] + extra + shell_html[i:]


def admin_tour():
    h = usuarios()
    novo = f'''<div class="scrim2"></div><aside class="panel det" style="width:480px" aria-label="Editar usuário">
<div class="det-h"><div class="ph-row"><span class="t-h3">Editar usuário</span><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div></div>
<div class="det-b" style="gap:14px">
<div class="acct"><span class="av" style="background:#2846A8">BL</span><div><b>Bruno Lima</b><span>bruno.lima@gmail.com · último acesso há 2 h</span></div></div>
<div class="field"><label>Cargo</label><div class="input"><select><option>Operação</option></select></div></div>
<div class="sec stack" style="gap:10px"><b>Ajuda</b>
<div class="row" style="justify-content:space-between"><span class="t-small">Tour do primeiro acesso</span><span class="tag ok">concluído em 02/09</span></div>
<button class="btn btn-secondary btn-sm" style="align-self:flex-start">{icon("map", 14)}Reapresentar o tour no próximo acesso</button>
<span class="t-caption">Útil quando a pessoa muda de cargo ou quando uma tela muda bastante.</span></div>
<div class="row"><span class="switch on"><span class="track"></span>Ativo</span></div>
</div><div class="det-f"><button class="btn btn-primary">Salvar</button><button class="btn btn-ghost">Cancelar</button></div></aside>'''
    i = h.find('<div class="scrim2"></div>')
    j = h.find('</aside>', i) + len('</aside>')
    return h[:i] + novo + h[j:]


if __name__ == '__main__':
    import os
    os.makedirs(OUT, exist_ok=True)
    p1 = board('Acesso e erros',
               'Rodada 7 · Telas de acesso e de erro: conta não cadastrada, usuário desativado, sessão expirada, sem permissão, página não encontrada, erro inesperado (com falta de internet) e sistema em manutenção.',
               [('1 · Acesso não autorizado', 'conta Google sem cadastro; o que fazer e tentativa registrada na auditoria', nao_autorizado()),
                ('2 · Acesso desativado', 'usuário desativado pelo administrador', desativado()),
                ('3 · Sessão expirada', 'por cima da tela, sem perder o que estava sendo feito', sessao_expirada()),
                ('4 · Sem permissão', 'o cargo não permite a ação (chegou por um link)', sem_permissao()),
                ('5 · Página não encontrada', 'número digitado errado ou link antigo, com sugestão', nao_encontrada()),
                ('6 · Erro inesperado', 'código do erro para o suporte; aviso de falta de internet', erro_inesperado()),
                ('7 · Sistema em manutenção', 'aviso com horário; o coletor guarda as leituras', manutencao())], CSS)
    p2 = board('Tour, dicas, atalhos e ajuda',
               'Rodada 7 · Ajuda dentro do sistema: tour do primeiro acesso, dicas nos campos menos óbvios, lista e personalização dos atalhos, painel de ajuda e o Admin reapresentando o tour.',
               [('1 · Tour · boas-vindas', 'primeiro acesso de cada usuário; pode pular', tour_boasvindas()),
                ('2 · Tour · passo a passo', 'destaca uma parte da tela por vez (6 passos)', tour_passo()),
                ('3 · Dicas nos campos', 'ícone ? nos campos menos óbvios; clique abre a explicação', dicas()),
                ('4 · Lista de atalhos', 'tecla ? em qualquer tela', lista_atalhos()),
                ('5 · Meu perfil · atalhos', 'trocar a combinação de cada atalho; aviso de conflito', perfil_atalhos()),
                ('6 · Painel de ajuda', 'artigos da tela atual, rever o tour, atalhos, novidades', ajuda()),
                ('7 · Admin · reapresentar o tour', 'em Usuários, para quem mudou de cargo', admin_tour())], CSS)
    for n, h in [('1-acesso-e-erros.html', p1), ('2-tour-dicas-atalhos-e-ajuda.html', p2)]:
        open(f'{OUT}/{n}', 'w', encoding='utf-8').write(h.replace('<title>Rodada 3a ·', '<title>Rodada 7 ·'))
    print('ok')
