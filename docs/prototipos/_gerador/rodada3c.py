"""Rodada 3c (Administração): usuários, cargos, perfil, preferências, Painel Admin, auditoria e histórico de e-mails."""
import sys

import rodada2 as r2
from rodada2 import icon, brl, num, LOGO_SRC, TB_SRC
from rodada3a import shell, board
from rodada3b import CSS as CSS3B, admin_nav

OUT = sys.argv[3]

CSS = CSS3B + '''
.av{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:.78rem;color:#fff;flex:none}
.urow{display:flex;align-items:center;gap:12px}
.perm{display:grid;grid-template-columns:260px minmax(0,1fr);gap:18px;height:100%}
.roles{display:flex;flex-direction:column;gap:6px}
.role{display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:var(--r-m);border:var(--border_w) solid var(--line);background:var(--surface);font-size:.9rem}
.role.on{border-color:var(--primary);box-shadow:inset 0 0 0 1px var(--primary)}
.role small{display:block;color:var(--ink3);font-size:.78rem}
.pgrid{width:100%;border-collapse:collapse;font-size:.875rem}
.pgrid td{padding:9px 10px;border-bottom:1px solid var(--line2)}
.pgrid td:last-child{width:110px}
.pgrid tr.g td{font-family:var(--display);font-weight:600;font-size:.78rem;letter-spacing:.1em;text-transform:uppercase;color:var(--ink3);background:var(--surface2)}
.prefs{display:grid;grid-template-columns:minmax(0,1fr) 420px;gap:20px;height:calc(100% - 70px)}
.pref-list{display:flex;flex-direction:column;gap:14px;overflow:hidden}
.prow2{display:grid;grid-template-columns:160px minmax(0,1fr);gap:16px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line2);font-size:.875rem}
.prow2:last-child{border-bottom:0}
.prow2 > .row{flex-wrap:nowrap;white-space:nowrap;justify-content:space-between}
.prow2 .lb b{display:block}.prow2 .lb span{display:block;font-size:.78rem;color:var(--ink3)}
.sw-row{display:flex;gap:8px;align-items:center}
.cdot{width:28px;height:28px;border-radius:50%;border:2px solid var(--surface);box-shadow:0 0 0 1px var(--ink3)}
.cdot.on{box-shadow:0 0 0 2px var(--ink)}
.locked{display:inline-flex;align-items:center;gap:6px;font-size:.8rem;color:var(--ink3)}
.preview{background:var(--surface);border:var(--border_w) solid var(--line);border-radius:var(--r-l);padding:14px;align-self:start}
.mini{height:250px;border-radius:10px;overflow:hidden;display:grid;grid-template-columns:72px 1fr;grid-template-rows:3px 1fr;border:1px solid var(--line)}
.mini .b{grid-column:1/-1;background:var(--red)}
.mini .s{background:var(--side);padding:10px 8px;display:flex;flex-direction:column;gap:6px}
.mini .s i{display:block;height:8px;border-radius:3px;background:rgba(255,255,255,.18)}
.mini .s i.a{background:#fff}
.mini .m{background:var(--bg);padding:12px;display:flex;flex-direction:column;gap:8px}
.mini .m .h{height:14px;width:40%;background:var(--title);border-radius:3px}
.mini .m .r{height:22px;background:var(--surface);border:1px solid var(--line);border-radius:5px}
.mini .m .p{height:24px;width:90px;background:var(--primary);border-radius:6px;align-self:flex-end}
.integ{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.ig{display:flex;flex-direction:column;gap:12px}
.ig-h{display:flex;align-items:center;gap:12px}
.ig-h .ii{width:40px;height:40px;border-radius:10px;background:var(--sel);color:var(--primary);display:grid;place-items:center}
[data-tema="escuro"] .ig-h .ii{color:var(--ink)}
.ig-h b{display:block}
.ig-h small{display:block;color:var(--ink3);font-size:.8rem}
.ig-h .tag{margin-left:auto}
.bar{height:8px;border-radius:999px;background:var(--line2);overflow:hidden}
.bar span{display:block;height:100%;background:var(--primary)}
.mask{font-variant-numeric:tabular-nums;letter-spacing:.12em}
.tpl{display:grid;grid-template-columns:240px minmax(0,1fr);gap:16px;height:100%}
.tpl-list a{display:flex;flex-direction:column;align-items:flex-start;gap:1px;padding:8px 10px;border-radius:8px;font-size:.875rem;color:var(--ink2);text-decoration:none}
.tpl-list a.on{background:var(--sel);color:var(--ink);font-weight:600}
.vars{display:flex;gap:6px;flex-wrap:wrap}
.var{display:inline-flex;align-items:center;height:24px;padding:0 8px;border-radius:6px;background:var(--info-bg);color:var(--info);font-size:.78rem;font-weight:600;font-variant-numeric:tabular-nums}
.editor{border:var(--border_w) solid var(--line);border-radius:var(--r-m);background:var(--surface)}
.editor .tb{display:flex;gap:4px;padding:6px;border-bottom:1px solid var(--line2)}
.editor .tb button{width:30px;height:28px;border:0;border-radius:6px;background:transparent;color:var(--ink2);font-weight:700}
.editor .tx{padding:12px;font-size:.875rem;line-height:1.6;min-height:120px}
.colors{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.cl{display:flex;align-items:center;gap:10px;padding:10px;border:var(--border_w) solid var(--line);border-radius:var(--r-m)}
.cl .sq{width:28px;height:28px;border-radius:6px}
.cl small{display:block;font-size:.75rem;color:var(--ink3)}
.lg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.litem{display:flex;align-items:center;gap:10px;padding:8px 10px;border-bottom:1px solid var(--line2);font-size:.875rem}
.litem .grip{color:var(--ink3)}
.litem:last-child{border-bottom:0}
.aud td.diff{font-size:.8rem}
.aud .from{color:var(--ink3);text-decoration:line-through}
.aud .to{font-weight:600}
'''


TAG_ADMIN = "<span class='tag navy'>Administrador</span>"
BTN_REENVIAR = "<button class='btn btn-secondary btn-sm'>Reenviar</button>"
BTN_VER = "<button class='btn btn-ghost btn-sm'>Ver</button>"

def adm_page(ativo, titulo, desc, corpo, acao=''):
    return f'''<div class="pg-head" style="margin-bottom:12px"><div><h1 class="t-display">Painel Admin</h1><div class="meta">Configurações que valem para todos os usuários.</div></div></div>
<div class="adm">{admin_nav(ativo)}<div class="stack" style="gap:14px;overflow:hidden">
<div class="ph-row"><div><div class="t-h2">{titulo}</div><div class="t-small" style="color:var(--ink2);margin-top:4px">{desc}</div></div>{acao}</div>{corpo}</div></div>'''


CORES = ['#B42318', '#2846A8', '#1C6E37', '#6A3A9E', '#0F6B64', '#8F4E05']


# ═════════════════════════════ USUÁRIOS, CARGOS, PERFIL ═════════════════════════════
def usuarios():
    us = [('AS', 'Ana Souza', 'ana.souza@transben.com.br', 'Operação', 'agora', 'ok'), ('BL', 'Bruno Lima', 'bruno.lima@gmail.com', 'Operação', 'há 2 h', 'ok'),
          ('CM', 'Carla Martins', 'carla.martins@transben.com.br', 'Supervisão', 'ontem', 'ok'), ('NB', 'Natã Barbosa', 'nata.barbosa@transben.com.br', 'Administrador', 'agora', 'ok'),
          ('DP', 'Diego Prado', 'diego.prado@gmail.com', 'Conferência', 'há 3 dias', 'ok'), ('FR', 'Fernanda Rocha', 'fernanda.rocha@transben.com.br', 'Gestão', '12/09', 'off'),
          ('LG', 'Lucas Gomes', 'lucas.gomes@transben.com.br', '—', 'nunca', 'conv')]
    tr = ''
    for k, (ini, n, e, c, ult, s) in enumerate(us):
        sit = {'ok': '<span class="tag ok">Ativo</span>', 'off': '<span class="tag mut">Desativado</span>', 'conv': '<span class="tag warn">Convite pendente</span>'}[s]
        tr += (f'<tr><td><div class="urow"><span class="av" style="background:{CORES[k % 6]}">{ini}</span><div><span class="forn">{n}</span><span class="sub">{e}</span></div></div></td>'
               f'<td>{TAG_ADMIN if c == "Administrador" else c}</td><td>{ult}</td><td>{sit}</td>'
               f'<td style="width:44px"><button class="icon-btn" aria-label="Editar">{icon("pencil", 16)}</button></td></tr>')
    painel = f'''<div class="scrim2"></div><aside class="panel det" style="width:480px" aria-label="Novo usuário">
<div class="det-h"><div class="ph-row"><span class="t-h3">Novo usuário</span><button class="icon-btn" aria-label="Fechar">{icon("x")}</button></div></div>
<div class="det-b" style="gap:14px">
<div class="field"><label>E-mail da conta Google</label><div class="input">{icon("at-sign", 16)}<input value="lucas.gomes@transben.com.br"></div><span class="hint">Pode ser conta da empresa ou Gmail pessoal. Só entra quem estiver cadastrado aqui.</span></div>
<div class="field"><label>Cargo</label><div class="input"><select><option>Conferência</option></select></div></div>
<div class="alert info">{icon("info", 16)}<span>Nome e foto vêm do Google no primeiro acesso. A pessoa recebe um e-mail avisando que já pode entrar.</span></div>
</div><div class="det-f"><button class="btn btn-primary">Cadastrar</button><button class="btn btn-ghost">Cancelar</button></div></aside>'''
    corpo = f'''<div class="tbar" style="margin-top:0"><div class="input" style="width:300px">{icon("search", 16)}<input placeholder="Nome ou e-mail"></div><button class="chip">Cargo {icon("chevron-down", 14)}</button><button class="chip">Situação {icon("chevron-down", 14)}</button></div>
<div class="tw"><table class="grid"><thead><tr><th>Usuário</th><th>Cargo</th><th>Último acesso</th><th>Situação</th><th></th></tr></thead><tbody>{tr}</tbody></table></div>
<div class="alert warn">{icon("shield-check", 16)}<span>Proteção: o sistema não deixa desativar nem rebaixar o <b>último administrador ativo</b>. Desativar um usuário encerra as sessões dele na hora.</span></div>'''
    return shell(adm_page('Usuários', 'Usuários', 'Quem pode entrar no sistema e com qual cargo.', corpo, f'<button class="btn btn-primary">{icon("user-plus", 16)}Novo usuário</button>'), 'Painel Admin', painel)


PERMS = [('Operação', [('Lançar NFDs e enviar e-mail de NFD', 1), ('Lançamento manual (sem XML)', 0), ('Criar, reagendar e cancelar transferências', 1),
                       ('Registrar entrega', 0), ('Conferência por bipagem', 1), ('Baixa para venda', 0), ('Reabertura', 0), ('Excluir e restaurar da lixeira', 0)]),
         ('Consulta', [('Consultar notas, transferências e relatórios', 1), ('Exportar dados', 1)]),
         ('Cadastros', [('Cadastrar fornecedores', 1), ('Catálogo de produtos', 1), ('Filiais, comerciais e e-mails fixos', 0)]),
         ('Administração', [('Usuários e cargos', 0), ('Painel Admin (configurações)', 0), ('Auditoria', 0), ('Backup e restauração', 0)])]


def cargos():
    roles = [('Administrador', 'todas as permissões · 1 usuário', 'lock'), ('Operação', '9 permissões · 3 usuários', 'on'), ('Supervisão', '14 permissões · 1 usuário', ''),
             ('Conferência', '4 permissões · 2 usuários', ''), ('Gestão', '6 permissões · 1 usuário', '')]
    rl = ''.join(f'<div class="role{" on" if s == "on" else ""}"><div><b>{n}</b><small>{d}</small></div>{icon("lock", 15) if s == "lock" else ""}</div>' for n, d, s in roles)
    rows = ''
    for g, ps in PERMS:
        rows += f'<tr class="g"><td colspan="2">{g}</td></tr>'
        for p, on in ps:
            rows += (f'<tr><td>{p}</td><td><span class="switch{" on" if on else ""}"><span class="track"></span>{"Sim" if on else "Não"}</span></td></tr>')
    corpo = f'''<div class="perm"><div class="roles">{rl}<button class="btn btn-secondary btn-sm" style="margin-top:6px">{icon("plus", 14)}Novo cargo</button>
<div class="t-caption" style="margin-top:6px">O cargo Administrador não pode ser excluído nem perder permissões.</div></div>
<div class="sec" style="overflow:hidden"><div class="ph-row" style="margin-bottom:10px"><div class="field" style="width:280px"><label>Nome do cargo</label><div class="input"><input value="Operação"></div></div><div class="row"><span class="switch"><span class="track"></span>Somente leitura</span><button class="btn btn-primary">Salvar</button></div></div>
<table class="pgrid"><tbody>{rows}</tbody></table></div></div>'''
    return shell(adm_page('Cargos e permissões', 'Cargos e permissões', 'Cada usuário tem um cargo; cada cargo, as permissões marcadas.', corpo), 'Painel Admin')


def perfil():
    conteudo = f'''<div class="pg-head" style="margin-bottom:14px"><div><h1 class="t-display">Meu perfil</h1><div class="meta">Seus dados, sua assinatura de e-mail e suas preferências.</div></div></div>
<div class="views" style="margin-bottom:16px"><button class="view on">Perfil</button><button class="view">Preferências</button><button class="view">Notificações</button><button class="view">Atalhos</button></div>
<div class="lg">
<div class="sec"><h3 class="t-h3">Conta</h3><div class="urow"><span class="av" style="background:var(--red);width:56px;height:56px;font-size:1.1rem">AS</span><div><b style="font-size:1.05rem">Ana Souza</b><div class="t-caption">ana.souza@transben.com.br · conta Google</div></div></div>
<div class="kv2" style="margin-top:14px;grid-template-columns:repeat(2,1fr)"><div><span>Cargo</span><b>Operação</b></div><div><span>Último acesso</span><b>hoje · 08:02</b></div><div><span>Base</span><b>Matriz · Barra Velha</b></div><div><span>Sessão</span><b>Manter conectado</b></div></div>
<div class="t-caption" style="margin-top:10px">Nome e foto vêm da conta Google. Para trocar o cargo, fale com o administrador.</div></div>
<div class="sec"><h3 class="t-h3">Assinatura dos e-mails</h3><div class="sig" style="padding:16px;justify-content:center;height:120px"><div class="sp" style="width:300px;height:80px">imagem da assinatura · 600×160</div></div>
<div class="row" style="margin-top:12px"><button class="btn btn-secondary">{icon("upload", 16)}Trocar imagem</button><button class="btn btn-ghost">Remover</button></div>
<div class="t-caption" style="margin-top:8px">PNG ou JPG até 300 KB. Aparece no fim dos e-mails que você envia.</div></div>
</div>'''
    return shell(conteudo, '')


# ═════════════════════════════ PREFERÊNCIAS ═════════════════════════════
def preferencias():
    def seg(*opts, on=0):
        return '<div class="seg">' + ''.join(f'<button class="{"on" if i == on else ""}">{o}</button>' for i, o in enumerate(opts)) + '</div>'
    rows = [('Posição do menu', 'Lateral ou no topo', seg('Lateral', 'Topo')),
            ('Modo do menu', 'Oculto abre ao encostar o mouse na borda', seg('Expandido', 'Recolhido', 'Oculto')),
            ('Tema', 'Automático segue o computador', seg('Claro', 'Escuro', 'Automático', on=2)),
            ('Cor de destaque', 'Botão principal, filtro ativo e foco', '<div class="sw-row">' + ''.join(f'<span class="cdot{" on" if i == 0 else ""}" style="background:{c}"></span>' for i, c in enumerate(['#17215A', '#2846A8', '#1C6E37', '#7A1F3D', '#2E3342'])) + '<button class="btn btn-ghost btn-sm">Outra cor</button></div>'),
            ('Densidade', 'Compacta mostra mais linhas', seg('Confortável', 'Compacta')),
            ('Tamanho da fonte', '', seg('Pequena', 'Normal', 'Grande', on=1)),
            ('Alto contraste', 'Bordas e textos mais fortes', '<span class="switch"><span class="track"></span>Desligado</span>'),
            ('Animações', '', f'<span class="locked">{icon("lock", 13)}Reduzidas para todos (definido pelo Admin)</span>'),
            ('Tela inicial', '', '<div class="input" style="width:240px"><select><option>Notas · visão Pendentes</option></select></div>'),
            ('Detalhe da nota', 'Onde abre ao clicar numa nota', seg('Painel lateral', 'Janela', 'Página inteira')),
            ('Leitura de código', '', '<div class="row" style="gap:18px"><span class="switch on"><span class="track"></span>Som</span><span class="switch on"><span class="track"></span>Vibração</span><span class="switch on"><span class="track"></span>Leitura contínua</span></div>'),
            ('Prévia ao passar o mouse', 'Resumo da NFD sobre o número', '<span class="switch on"><span class="track"></span>Ligada</span>')]
    lista = ''.join(f'<div class="prow2"><div class="lb"><b>{a}</b><span>{b}</span></div><div>{c}</div></div>' for a, b, c in rows)
    conteudo = f'''<div class="pg-head" style="margin-bottom:14px"><div><h1 class="t-display">Meu perfil</h1><div class="meta">As preferências ficam na sua conta e valem em qualquer computador.</div></div><button class="btn btn-ghost">{icon("rotate-ccw", 16)}Voltar ao padrão</button></div>
<div class="views" style="margin-bottom:16px"><button class="view">Perfil</button><button class="view on">Preferências</button><button class="view">Notificações</button><button class="view">Atalhos</button></div>
<div class="prefs" style="height:calc(100% - 128px)"><div class="sec" style="overflow:hidden;padding-top:6px">{lista}</div>
<div class="preview"><div class="t-label" style="margin-bottom:10px">Prévia</div><div class="mini"><div class="b"></div><div class="s"><i class="a"></i><i></i><i></i><i></i><i></i></div>
<div class="m"><div class="h"></div><div class="r"></div><div class="r"></div><div class="r"></div><div class="r"></div><div class="p"></div></div></div>
<div class="t-caption" style="margin-top:10px">As mudanças aparecem na hora. O que tem cadeado foi travado pelo administrador.</div></div></div>'''
    return shell(conteudo, '')


# ═════════════════════════════ PAINEL ADMIN ═════════════════════════════
def integracoes():
    def card(ic, nome, sub, tag, corpo):
        return f'<div class="sec ig"><div class="ig-h"><span class="ii">{icon(ic, 20)}</span><div><b>{nome}</b><small>{sub}</small></div>{tag}</div>{corpo}</div>'
    corpo = f'''<div class="integ">
{card("file-search", "Meu DANFE", "Busca do XML pela chave de acesso", '<span class="tag ok">Conectado</span>', f'<div class="field"><label>Api-Key</label><div class="input"><input class="mask" value="•••••••••••••••• 7F3A" disabled></div></div><div class="sumrow"><span>Consultas pagas neste mês</span><b>312 · R$ 9,36</b></div><div class="row"><button class="btn btn-secondary btn-sm">Testar conexão</button><button class="btn btn-ghost btn-sm">Trocar chave</button></div>')}
{card("mail", "Conta Gmail de envio", "devolucao@transben.com.br", '<span class="tag ok">Autorizada</span>', f'<div class="sumrow"><span>E-mails hoje</span><b>63 de 500</b></div><div class="bar"><span style="width:12.6%"></span></div><div class="row"><button class="btn btn-secondary btn-sm">Enviar teste</button><button class="btn btn-ghost btn-sm">Autorizar outra conta</button></div>')}
{card("hard-drive", "Armazenamento de arquivos", "Fotos, comprovantes e PDFs de relatórios", '<span class="tag ok">Conectado</span>', f'<div class="sumrow"><span>Espaço usado</span><b>3,2 GB de 10 GB</b></div><div class="bar"><span style="width:32%"></span></div><div class="t-caption">Aviso automático a partir de 80%. Fotos apagadas após 12 meses (Retenção).</div>')}
{card("file-text", "Relatórios em PDF", "Gerador principal e reserva", '<span class="tag ok">Ativo</span>', f'<div class="sumrow"><span>Principal · navegador da Cloudflare</span><b>4 min de 10 hoje</b></div><div class="sumrow"><span>Reserva · PDFShift</span><b>12 de 50 no mês</b></div><div class="row"><button class="btn btn-secondary btn-sm">Gerar PDF de teste</button></div>')}
</div><div class="alert info">{icon("lock", 16)}<span>As chaves ficam criptografadas e nunca aparecem por inteiro. Toda troca fica na auditoria.</span></div>'''
    return shell(adm_page('Integrações', 'Integrações', 'Serviços externos usados pelo sistema.', corpo), 'Painel Admin')


def modelos_email(ativo='NFD'):
    tipos = [('NFD', 'Sempre'), ('Transferência', 'Opcional · marcado'), ('Reagendamento', 'Opcional · marcado'), ('Cancelamento', 'Sempre'), ('Entrega', 'Opcional · desmarcado'),
             ('Venda', 'Opcional · marcado'), ('Reabertura', 'Opcional · desmarcado'), ('Alertas', 'por tipo de alerta')]
    tl = ''.join(f'<a href="#" class="{"on" if n == ativo else ""}"><span>{n}</span><span class="t-caption">{m}</span></a>' for n, m in tipos)
    sw = lambda t, on=True: f'<span class="switch{" on" if on else ""}"><span class="track"></span>{t}</span>'
    if ativo == 'Transferência':
        direita = f'''<div class="row" style="gap:24px;align-items:flex-start;flex-wrap:wrap"><div class="field"><label>Modo de envio</label>
<div class="seg" style="white-space:nowrap"><button>Sempre enviar</button><button class="on">Opcional · marcado</button><button>Opcional · desmarcado</button></div></div>
<div class="field"><label>Destinatários</label><div class="stack" style="gap:6px;font-size:.84rem"><span><b>Para:</b> e-mails fixos que recebem transferência</span><div class="row" style="gap:16px">{sw("Cópia aos comerciais")}{sw("Cópia à filial")}</div></div></div></div>
<div class="field"><label>Anexos padrão (o usuário pode desmarcar ao criar a transferência)</label><div class="row" style="gap:14px;flex-wrap:nowrap">{sw("Doc. de carga")}{sw("Comunicado")}{sw("DANFEs")}{sw("XMLs")}{sw("Fotos", False)}</div></div>
<div class="row" style="gap:24px">{sw("Link para a filial confirmar a entrega")}<div class="field" style="flex-direction:row;align-items:center;gap:8px"><label>expira em</label><div class="input" style="width:110px"><input value="7"><span class="prefix">dias</span></div></div></div>
<div class="field"><label>Assunto</label><div class="input"><input value="Transferência {{transferencia}} · {{fornecedor}} · {{qtd_notas}} NFDs · {{data_agendada}}"></div></div>
<div class="field"><label>Variáveis</label><div class="vars"><span class="var">{{transferencia}}</span><span class="var">{{fornecedor}}</span><span class="var">{{qtd_notas}}</span><span class="var">{{data_agendada}}</span><span class="var">{{filial}}</span><span class="var">{{motorista}}</span><span class="var">{{frota}}</span></div></div>
<div class="field"><label>Texto de abertura</label><div class="editor"><div class="tb"><button>B</button><button><i>I</i></button><button>•</button></div><div class="tx" style="min-height:56px">Programamos a devolução das notas abaixo. A <span class="var">{{filial}}</span> fará a entrega ao fornecedor.</div></div></div>
<span class="t-caption">{icon("info", 13)} Reagendamento, cancelamento e entrega: <b>resposta nesta mesma conversa</b>.</span>
<div class="row"><button class="btn btn-secondary">{icon("eye", 16)}Ver prévia</button><button class="btn btn-ghost">Restaurar modelo padrão</button><span style="flex:1"></span><button class="btn btn-primary">Salvar</button></div>'''
    else:
        direita = f'''<div class="row" style="gap:24px;align-items:flex-start;flex-wrap:wrap"><div class="field"><label>Modo de envio</label>
<div class="seg" style="white-space:nowrap"><button class="on">Sempre enviar</button><button>Opcional · marcado</button><button>Opcional · desmarcado</button></div></div>
<div class="field"><label>Anexos do e-mail de NFD</label><div class="row" style="gap:16px">{sw("Fotos")}{sw("PDF do DANFE")}{sw("XML")}</div></div></div>
<div class="field"><label>Assunto</label><div class="input"><input value="NFD {{tipo}} · {{fornecedor}} · {{qtd_notas}} nota(s) · {{valor_total}}"></div></div>
<div class="field"><label>Variáveis</label><div class="vars"><span class="var">{{tipo}}</span><span class="var">{{fornecedor}}</span><span class="var">{{cnpj}}</span><span class="var">{{qtd_notas}}</span><span class="var">{{valor_total}}</span><span class="var">{{usuario}}</span><span class="var">{{filial}}</span><span class="var">{{comercial}}</span></div></div>
<div class="field"><label>Texto de abertura</label><div class="editor"><div class="tb"><button>B</button><button><i>I</i></button><button>•</button></div><div class="tx">Segue a nota de devolução de <span class="var">{{fornecedor}}</span> lançada hoje. Os arquivos estão em anexo.</div></div></div>
<div class="row"><button class="btn btn-secondary">{icon("eye", 16)}Ver prévia</button><button class="btn btn-ghost">Restaurar modelo padrão</button><span style="flex:1"></span><button class="btn btn-primary">Salvar</button></div>'''
    k = direita.rfind('<div class="row"><button class="btn btn-secondary">')
    corpo = f'''<div class="tpl"><div class="sec tpl-list" style="padding:8px">{tl}</div>
<div class="sec stack" style="gap:14px;overflow:hidden"><div class="stack" style="gap:14px;flex:1;min-height:0;overflow:auto">{direita[:k]}</div>{direita[k:]}</div></div>'''
    return shell(adm_page('Modelos e envio', 'Modelos e envio de e-mails', 'Texto, modo de envio e anexos de cada tipo de e-mail.', corpo), 'Painel Admin')


def listas_campos():
    motivos = ['Autorizada pelo fornecedor', 'Não compensa devolver', 'Fornecedor vai emitir débito']
    fretes = [('Tabela', 'cobrado'), ('Valor + ICMS', 'cobrado'), ('Valor', 'cobrado'), ('Cortesia', 'grátis')]
    status = [('Pendente', '#2846A8', '8,3'), ('Em Transferência', '#0F6B64', '6,3'), ('Devolvido', '#1C6E37', '6,3'), ('Venda', '#6A3A9E', '7,7'), ('Arquivada', '#4F5670', '7,2')]
    campos = [('Nº do contrato Havan', 'Fornecedor', 'Texto'), ('Doca de saída', 'Transferência', 'Lista'), ('Lote do produto', 'NFD', 'Texto')]
    li = lambda t, extra='': f'<div class="litem"><span class="grip">{icon("grip-vertical", 16)}</span><span style="flex:1">{t}</span>{extra}<button class="icon-btn" aria-label="Editar" style="width:30px;height:30px">{icon("pencil", 14)}</button></div>'
    corpo = f'''<div class="lg">
<div class="sec"><div class="ph-row"><h3 class="t-h3" style="margin:0">Motivos de venda</h3><button class="btn btn-ghost btn-sm">{icon("plus", 14)}Adicionar</button></div>{"".join(li(m) for m in motivos)}</div>
<div class="sec"><div class="ph-row"><h3 class="t-h3" style="margin:0">Tipos de frete</h3><button class="btn btn-ghost btn-sm">{icon("plus", 14)}Adicionar</button></div>{"".join(li(f, f'<span class="tag {"mut" if c == "cobrado" else "ok"}">{c}</span>') for f, c in fretes)}</div>
<div class="sec"><div class="ph-row"><h3 class="t-h3" style="margin:0">Status (nome e cor)</h3></div>{"".join(li(n, f'<span class="cl" style="padding:0;border:0"><span class="sq" style="background:{c};width:22px;height:22px"></span></span><span class="t-caption">contraste {k}:1</span>') for n, c, k in status)}</div>
<div class="sec"><div class="ph-row"><h3 class="t-h3" style="margin:0">Campos personalizados</h3><button class="btn btn-ghost btn-sm">{icon("plus", 14)}Novo campo</button></div>{"".join(li(n, f'<span class="tag mut">{o}</span><span class="tag mut">{tp}</span>') for n, o, tp in campos)}
<div class="t-caption" style="margin-top:8px">Campos novos aparecem nos cadastros, nos filtros e na exportação.</div></div>
</div>'''
    return shell(adm_page('Listas editáveis', 'Listas e campos', 'Listas usadas nas telas e campos criados pela empresa.', corpo), 'Painel Admin')


def identidade():
    corpo = f'''<div class="lg">
<div class="sec stack" style="gap:12px"><h3 class="t-h3" style="margin:0">Identidade</h3>
<div class="row" style="gap:16px"><div style="padding:12px 16px;border:1px dashed var(--line);border-radius:10px;background:#fff"><img src="{LOGO_SRC}" alt="Logo" style="height:36px;display:block"></div><div class="stack" style="gap:6px"><button class="btn btn-secondary btn-sm">{icon("upload", 14)}Trocar logo</button><span class="t-caption">SVG ou PNG transparente</span></div></div>
<div class="field"><label>Nome do sistema</label><div class="input"><input value="RMS Transben · Controle de devoluções"></div></div>
<div class="field"><label>Aviso geral</label><div class="input">{icon("megaphone", 16)}<input placeholder="Ex.: sistema em manutenção às 18h"></div></div></div>
<div class="sec stack" style="gap:12px"><h3 class="t-h3" style="margin:0">Padrões dos usuários novos</h3>
<div class="prow2"><div class="lb"><b>Menu</b></div><div class="row"><span>Lateral expandido</span><span class="switch"><span class="track"></span>Travar</span></div></div>
<div class="prow2"><div class="lb"><b>Tema</b></div><div class="row"><span>Automático</span><span class="switch"><span class="track"></span>Travar</span></div></div>
<div class="prow2"><div class="lb"><b>Cor de destaque</b></div><div class="row"><span class="cdot" style="background:#17215A"></span><span class="switch on"><span class="track"></span>Travar</span></div></div>
<div class="prow2"><div class="lb"><b>Animações</b></div><div class="row"><span>Reduzidas</span><span class="switch on"><span class="track"></span>Travar</span></div></div></div>
<div class="sec" style="grid-column:1/-1"><h3 class="t-h3">Formato de dados e sessão</h3><div class="f4" style="grid-template-columns:repeat(4,1fr)">
<div class="field"><label>Casas decimais de peso</label><div class="input"><input value="1"></div></div><div class="field"><label>Formato de data</label><div class="input"><select><option>dd/mm/aaaa</option></select></div></div>
<div class="field"><label>Desconectar após inatividade</label><div class="input"><input value="8"><span class="prefix">horas</span></div></div><div class="field"><label>Manter conectado</label><div class="input"><select><option>Permitido · 30 dias</option></select></div></div></div></div>
</div>'''
    return shell(adm_page('Identidade e padrões', 'Identidade e padrões', 'Como o sistema se apresenta e o que cada usuário novo recebe.', corpo), 'Painel Admin')


# ═════════════════════════════ AUDITORIA E HISTÓRICO DE E-MAILS ═════════════════════════════
def auditoria():
    ev = [('10/10 10:12', 'Natã Barbosa', 'Alterou configuração', 'Prazos e alertas', 'Nota parada · padrão', '30 dias', '25 dias'),
          ('10/10 09:58', 'Ana Souza', 'Lançou NFD', 'NFD 3.210.455', 'Lançamento', '—', 'manual'),
          ('10/10 09:41', 'Carla Martins', 'Alterou fornecedor', 'Têxtil Vale Azul Ltda', 'Freetime', 'padrão (15)', '20 dias'),
          ('10/10 09:30', 'Bruno Lima', 'Exportou dados', 'Notas · Pendentes', 'Arquivo', '—', 'Excel · 128 linhas'),
          ('10/10 08:02', 'Ana Souza', 'Entrou no sistema', 'Sessão', 'Conta Google', '—', 'ana.souza@…'),
          ('09/10 17:20', 'Natã Barbosa', 'Alterou cargo', 'Operação', 'Lançamento manual', 'Sim', 'Não'),
          ('09/10 16:05', '(sistema)', 'Tentativa negada', 'Login', 'E-mail não cadastrado', '—', 'joao@exemplo.com')]
    tr = ''.join(f'<tr><td class="num">{d}</td><td>{u}</td><td><b>{a}</b></td><td>{o}</td><td>{c}</td><td class="diff"><span class="from">{f}</span> → <span class="to">{t}</span></td></tr>' for d, u, a, o, c, f, t in ev)
    corpo = f'''<div class="tbar" style="margin-top:0"><button class="chip">Período: hoje e ontem {icon("chevron-down", 14)}</button><button class="chip">Usuário {icon("chevron-down", 14)}</button><button class="chip">Ação {icon("chevron-down", 14)}</button><button class="chip">Registro {icon("chevron-down", 14)}</button><div class="r"><button class="btn btn-secondary btn-sm">{icon("download", 14)}Exportar</button></div></div>
<div class="tw aud"><table class="grid"><thead><tr><th class="num">Quando</th><th>Quem</th><th>Ação</th><th>Registro</th><th>Campo</th><th>De → para</th></tr></thead><tbody>{tr}</tbody></table></div>
<div class="t-caption">Inclui acessos, visualizações de arquivos, exportações e alterações. Registros de acesso guardados por no mínimo 6 meses.</div>'''
    return shell(adm_page('Auditoria', 'Auditoria', 'Quem fez o quê, quando, e o valor antes e depois.', corpo), 'Painel Admin')


def historico_emails():
    em = [('10/10 14:32', 'NFD', 'NFD Avaria · Têxtil Vale Azul Ltda · 2 notas', 'Ana Souza', 5, 'ok', 'Enviado'),
          ('10/10 14:32', 'NFD', 'NFD Falta · Confecções Brisa Sul · 1 nota', 'Ana Souza', 3, 'ok', 'Enviado'),
          ('10/10 11:05', 'Transferência', 'Transferência TR-000124 · Fiação Itajaí · 3 NFDs', 'Bruno Lima', 6, 'ok', 'Enviado'),
          ('10/10 10:40', 'Reagendamento', 'Re: Transferência TR-000121 · reagendada para 14/10', 'Carla Martins', 6, 'ok', 'Enviado'),
          ('10/10 08:00', 'Alerta', '17 notas paradas há mais de 30 dias', '(sistema)', 4, 'ok', 'Enviado'),
          ('09/10 18:30', 'NFD', 'NFD Avaria · Cerâmica Alto Vale · 1 nota', 'Diego Prado', 4, 'err', 'Falhou'),
          ('11/10 07:30', 'Relatório', 'Relatório semanal · 05 a 11/10', '(sistema)', 3, 'wait', 'Agendado')]
    tags = {'ok': 'ok', 'err': 'warn', 'wait': 'mut'}
    tr = ''.join(f'<tr><td class="num">{d}</td><td><span class="tag mut">{t}</span></td><td><span class="forn">{a}</span></td><td>{u}</td><td class="num">{q}</td>'
                 f'<td><span class="tag {tags[s]}">{st}</span></td><td>{BTN_REENVIAR if s == "err" else BTN_VER}</td></tr>' for d, t, a, u, q, s, st in em)
    conteudo = f'''<div class="pg-head" style="margin-bottom:10px"><div><h1 class="t-display">Histórico de e-mails</h1><div class="meta">Tudo o que o sistema enviou ou vai enviar. <b>63</b> e-mails hoje, de um limite de 500.</div></div></div>
<div class="views"><button class="view on">Todos<span class="cnt">1.284</span></button><button class="view">Falharam<span class="cnt">1</span></button><button class="view">Agendados<span class="cnt">3</span></button></div>
<div class="alert err" style="margin:12px 0">{icon("circle-alert", 16)}<span><b>1 e-mail não saiu.</b> NFD Avaria · Cerâmica Alto Vale: o Gmail recusou um anexo acima de 25 MB. O sistema vai dividir em partes ao reenviar.</span></div>
<div class="tw"><table class="grid"><thead><tr><th class="num">Quando</th><th>Tipo</th><th>Assunto</th><th>Por</th><th class="num">Dest.</th><th>Situação</th><th></th></tr></thead><tbody>{tr}</tbody></table></div>'''
    return shell(conteudo, 'Painel Admin')


if __name__ == '__main__':
    import os
    os.makedirs(OUT, exist_ok=True)
    pags = {
        '1-usuarios-e-cargos.html': board('Usuários e cargos', 'Rodada 3c · Administração. Usuários (com cadastro de novo usuário), cargos e permissões, e o perfil de cada usuário com a assinatura.',
                                          [('1 · Usuários', 'só entra quem está aqui; convite pendente e usuário desativado', usuarios()),
                                           ('2 · Cargos e permissões', 'Administrador protegido; permissões por grupo; somente leitura', cargos()),
                                           ('3 · Meu perfil', 'conta Google e assinatura em imagem', perfil())], CSS),
        '2-preferencias.html': board('Preferências', 'Rodada 3c · Administração. Preferências de cada usuário com prévia ao vivo e opções travadas pelo Admin.',
                                     [('1 · Preferências', 'menu, tema, cor, densidade, fonte, detalhe da nota, leitura e prévia', preferencias())], CSS),
        '3-painel-admin.html': board('Painel Admin', 'Rodada 3c · Administração. Integrações, modelos e envio de e-mails, listas e campos personalizados, identidade e padrões.',
                                     [('1 · Integrações', 'Meu DANFE (com custo do mês), Gmail, armazenamento e PDFs', integracoes()),
                                      ('2 · Modelos e envio de e-mails', 'modo de envio, anexos ligáveis, assunto e texto com variáveis', modelos_email()),
                                      ('3 · Listas e campos', 'motivos de venda, tipos de frete, status e campos personalizados', listas_campos()),
                                      ('4 · Identidade e padrões', 'logo, nome, aviso geral, padrões e travas, formato de dados e sessão', identidade()),
                                      ('5 · Modelos e envio · transferência', 'destinatários, cópias, anexos padrão, link da filial, assunto e texto', modelos_email('Transferência'))], CSS),
        '4-auditoria-e-emails.html': board('Auditoria e e-mails', 'Rodada 3c · Administração. Auditoria com valor antes e depois, e histórico de e-mails com falhas e agendados.',
                                           [('1 · Auditoria', 'acessos, exportações e alterações', auditoria()),
                                            ('2 · Histórico de e-mails', 'enviados, falhou (com motivo e reenvio) e agendados', historico_emails())], CSS),
    }
    for n, h in pags.items():
        open(f'{OUT}/{n}', 'w', encoding='utf-8').write(h)
    print('ok')
