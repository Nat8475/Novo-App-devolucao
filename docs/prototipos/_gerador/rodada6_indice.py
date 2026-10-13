"""Rodada 6 · Catálogo de todos os e-mails e PDFs do sistema (index.html), com links para cada protótipo.

Uso: python3 rodada6_indice.py <pkgs> <logo.png> <pasta rodada-6-emails-e-pdfs>
"""
import os
import sys

import rodada2 as r2
from rodada2 import icon

OUT = sys.argv[3]
AP, R4, NV = ('ok', 'Aprovado'), ('pend', 'Pendente · rodada 4'), ('novo', 'Novo · rodada 6')
R5 = ('pend', 'Pendente · rodada 5')

EMAILS = [
    ('Lançamento', [
        ('NFD · 1 nota', 'Lançamento de NFD', 'E-mails fixos + comerciais (+ contatos do fornecedor, se ligado)', '../email-nfd-1-nota.html', AP),
        ('NFD · várias notas (parte 1/2)', 'Lançamento com várias notas; acima de 5 vira tabela', 'Idem', '../email-nfd-20-notas.html', AP),
        ('NFD · parte 2/2', 'Quando os anexos passam de 25 MB', 'Mesmos da parte 1, na mesma conversa', 'emails/email-nfd-parte-2.html', NV),
        ('NFD de falta', 'Lançamento de falta (a nota é arquivada depois)', 'Como o de NFD', 'emails/email-nfd-falta.html', NV),
        ('NF rejeitada', 'Havan recusou a NF de venda inteira', 'Como o de NFD', 'emails/email-nf-rejeitada.html', NV),
        ('Ambiente de testes', 'Qualquer e-mail do ambiente de testes', 'Redirecionado para o e-mail de testes', 'emails/email-nfd-ambiente-de-testes.html', NV)]),
    ('Transferência', [
        ('Transferência', 'Criação da transferência', 'E-mails fixos; cópia: comerciais e filial', '../rodada-4/emails/email-transferencia.html', R4),
        ('Reagendamento', 'Nova data', 'Mesmos, na mesma conversa', '../rodada-4/emails/email-reagendamento.html', R4),
        ('Cancelamento', 'Transferência cancelada', 'Mesmos, na mesma conversa', 'emails/email-transferencia-cancelada.html', NV),
        ('Entrega', 'Entrega registrada ou validada', 'Mesmos, na mesma conversa', '../rodada-4/emails/email-entrega.html', R4)]),
    ('Venda e reabertura', [
        ('Venda', 'Baixa para venda', 'Configuráveis no Admin', '../rodada-4/emails/email-venda.html', R4),
        ('Reabertura', 'Nota reaberta', 'Configuráveis no Admin', '../rodada-4/emails/email-reabertura.html', R4)]),
    ('Alertas e falhas', [
        ('Nota parada', 'Diário (padrão 08:00)', 'Destinatários do alerta', '../rodada-4/emails/email-alerta.html', R4),
        ('Transferência vencida', 'Diário', 'Destinatários do alerta', 'emails/email-alerta-transferencia-vencida.html', NV),
        ('Cadastro incompleto', 'Diário', 'Destinatários do alerta', 'emails/email-alerta-cadastro-incompleto.html', NV),
        ('Falha · e-mail não enviado', 'Na hora', 'Destinatários de “Falhas do sistema”', 'emails/email-falha-email-nao-enviado.html', NV),
        ('Falha · Meu DANFE sem saldo', 'Na hora', 'Destinatários de “Falhas do sistema”', 'emails/email-falha-meu-danfe-sem-saldo.html', NV),
        ('Falha · conta do Gmail desconectada', 'Na hora', 'Destinatários de “Falhas do sistema”', 'emails/email-falha-integracao.html', NV),
        ('Aviso · armazenamento acima de 80%', 'Uma vez por dia enquanto durar', 'Destinatários de “Falhas do sistema”', 'emails/email-aviso-armazenamento.html', NV)]),
    ('Relatórios agendados', [
        ('Relatório diário', 'Todo dia, no horário definido', 'Destinatários do relatório · PDF anexo', 'emails/email-relatorio-diario.html', NV),
        ('Relatório semanal', 'Dia e horário definidos', 'Idem', 'emails/email-relatorio-semanal.html', NV),
        ('Relatório mensal', 'Dia do mês definido', 'Idem', 'emails/email-relatorio-mensal.html', NV),
        ('Relatório de pendentes', 'Configurável', 'Idem', 'emails/email-relatorio-pendentes.html', NV)]),
    ('Usuários e notificações', [
        ('Acesso liberado', 'Admin cadastra um usuário', 'O usuário novo', 'emails/email-acesso-liberado.html', NV),
        ('Menção em comentário', 'Alguém usa @nome (se o usuário quiser por e-mail)', 'O usuário mencionado', 'emails/email-notificacao-mencao.html', NV),
        ('Resumo diário de notificações', 'No horário escolhido pelo usuário', 'O próprio usuário', 'emails/email-resumo-diario-notificacoes.html', NV)]),
]

# Aprovados pelo usuário: todos os e-mails e todos os PDFs
EMAILS = [(g, [(n, q, p, h, AP) for n, q, p, h, _ in itens]) for g, itens in EMAILS]

NAV, NUVEM = 'No navegador', 'Cloudflare (reserva: PDFShift)'
PDFS = [
    ('Documentos', [
        ('Comunicado de retorno de produtos', 'Toda transferência; volta assinado e carimbado', NAV, 'comunicado-de-retorno', 1, R4),
        ('Protocolo de notas entregues', 'Uma ou várias transferências, por frota', NAV, 'protocolo-notas-entregues', 1, R4),
        ('Ficha 002 – Depósito · devolução', 'No lançamento, uma por NFD (paisagem)', NAV, 'ficha-002-devolucao', 1, R4),
        ('Ficha 002 – Depósito · venda', 'Na baixa para venda', NAV, 'ficha-002-venda', 1, NV),
        ('Documento de carga · transferência', 'Acompanha a carga até a filial', NAV, 'documento-de-carga-transferencia', 1, R4),
        ('Documento de carga · venda', 'Acompanha a mercadoria vendida', NAV, 'documento-de-carga-venda', 1, R4),
        ('Relação de notas', 'Lista filtrada ou selecionada (também a exportação em PDF)', NAV, 'relacao-de-notas', 1, R4),
        ('Etiquetas de caixa e da NF (QR)', 'Zebra ZT230 · rolo 100 × 50 mm · só preto · uma por página', NAV, 'etiquetas', 3, R4),
        ('Etiquetas · folha A4', 'Mesmas etiquetas para impressora comum: 10 por folha, com linhas de corte', NAV, 'etiquetas-a4', 1, NV)]),
    ('Relatórios', [
        ('Relatório diário', 'Agendado ou pela tela de relatórios', NUVEM, 'relatorio-diario', 1, NV),
        ('Relatório semanal', 'Idem', NUVEM, 'relatorio-semanal', 2, NV),
        ('Relatório mensal', 'Idem', NUVEM, 'relatorio-mensal', 4, ('pend', 'Pág. 1–2 rodada 5 · 3–4 novas')),
        ('Relatório por fornecedor', 'Por CNPJ ou agrupado por empresa', NUVEM, 'relatorio-por-fornecedor', 2, NV),
        ('Relatório por tipo de nota', 'Falta, avaria e rejeição', NUVEM, 'relatorio-por-tipo-de-nota', 1, NV),
        ('Relatório por tipo de frete', 'Cobrados × cortesia, com valores', NUVEM, 'relatorio-por-tipo-de-frete', 1, NV),
        ('Relatório de pendentes', 'Retrato das notas pendentes', NUVEM, 'relatorio-de-pendentes', 2, NV),
        ('Relatório de faltas', 'Arquivadas e localizadas no CD', NUVEM, 'relatorio-de-faltas', 1, NV)]),
]

PDFS = [(g, [(n, q, gr, arq, pg, AP) for n, q, gr, arq, pg, st in itens]) for g, itens in PDFS]

CSS = '''
.wrap{max-width:1180px}
.cat{margin-top:30px}
.cat h2{margin:0 0 10px;color:var(--title)}
.grp-n{font-family:var(--display);font-weight:600;font-size:.9rem;letter-spacing:.1em;text-transform:uppercase;color:var(--ink3);margin:18px 0 6px}
.lst{width:100%;border-collapse:collapse;background:var(--surface);border:var(--border_w) solid var(--line);border-radius:var(--r-l);overflow:hidden;font-size:.9rem}
.lst td{padding:10px 14px;border-bottom:1px solid var(--line2);vertical-align:top}
.lst tr:last-child td{border-bottom:0}
.lst{table-layout:fixed}
.lst td:nth-child(1){width:28%}.lst td:nth-child(2){width:46%}.lst td:nth-child(3){width:15%}.lst td:nth-child(4){width:11%}
.lst b{display:block}
.lst small{display:block;color:var(--ink3);font-size:.8rem;margin-top:2px}
.lst a{color:var(--info);font-weight:600;text-decoration:none;white-space:nowrap;margin-right:12px}
.lst a:hover{text-decoration:underline}
.st{display:inline-block;font-size:.75rem;font-weight:600;padding:3px 8px;border-radius:6px;white-space:nowrap}
.st.ok{background:var(--ok-bg);color:var(--ok)}.st.pend{background:var(--warn-bg);color:var(--warn)}.st.novo{background:var(--info-bg);color:var(--info)}
.fora{margin-top:12px;font-size:.875rem;color:var(--ink2)}
'''


def linhas_email(itens):
    return ''.join(f'<tr><td><b>{n}</b></td><td>{q}<small>{p}</small></td><td><span class="st {s[0]}">{s[1]}</span></td><td><a href="{h}">Abrir</a></td></tr>' for n, q, p, h, s in itens)


def linhas_pdf(itens):
    return ''.join(f'<tr><td><b>{n}</b></td><td>{q}<small>Gerado: {g} · {pg} página{"s" if pg > 1 else ""}</small></td><td><span class="st {s[0]}">{s[1]}</span></td>'
                   f'<td><a href="pdf/{a}.pdf">PDF</a><a href="html/{a}.html">HTML</a></td></tr>' for n, q, g, a, pg, s in itens)


ne = sum(len(i) for _, i in EMAILS)
np_ = sum(len(i) for _, i in PDFS)
corpo = f'''<div class="wrap"><div class="ph"><div><div class="t-display">E-mails e PDFs</div>
<p>Rodada 6 · catálogo de <b>tudo</b> o que o sistema envia por e-mail ({ne}) e gera em PDF ({np_}). Cada linha abre o protótipo; os PDFs são arquivos A4 de verdade, gerados a partir do mesmo HTML que o sistema vai usar.</p></div>{r2.controles()}</div>
<section class="cat"><h2 class="t-h1">E-mails</h2>{"".join(f'<div class="grp-n">{g}</div><table class="lst"><tbody>{linhas_email(i)}</tbody></table>' for g, i in EMAILS)}</section>
<section class="cat"><h2 class="t-h1">PDFs</h2>{"".join(f'<div class="grp-n">{g}</div><table class="lst"><tbody>{linhas_pdf(i)}</tbody></table>' for g, i in PDFS)}
<p class="fora"><b>Fora desta lista:</b> o PDF do DANFE vem pronto do Meu DANFE (o sistema só repassa) · a etiqueta de pallet fica para quando a regra de pallets for definida.</p></section></div>'''

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    open(f'{OUT}/index.html', 'w', encoding='utf-8').write(r2.page('Rodada 6 · E-mails e PDFs', corpo, r2.CTRL_CSS + CSS))
    print('ok', ne, np_)
