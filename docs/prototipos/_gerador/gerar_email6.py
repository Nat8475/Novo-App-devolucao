"""Rodada 6 · Todos os e-mails que ainda não tinham desenho.

Variações do e-mail de NFD (falta, NF rejeitada, parte 2 de 2, ambiente de testes), cancelamento da
transferência, um e-mail por tipo de alerta, falhas do sistema, relatórios agendados, acesso liberado
e notificações (menção e resumo diário). Reaproveita os geradores aprovados (`gerar_email.py` e `gerar_email4.py`).

Uso: python3 gerar_email6.py <logo.png> <pasta_saida>
"""
import copy
import os
import sys

import gerar_email as e1
import gerar_email4 as e4
from gerar_email4 import brl, kpis, dados, tabela, caixa, botao, citacao, pill, TEXTO_2

SAIDA = sys.argv[2]
AUTO = dict(usuario='RMS', automatico=True)
emails = {}

# ═════════════════════════════ NFD: variações ═════════════════════════════
falta = [{
    'numero': 3000001, 'tipo': 'Falta', 'nf_origem': '1001', 'pdevol': '8', 'emissao': '15/09/2026', 'motivo': None,
    'obs': None, 'volumes': 2, 'especie': 'caixas', 'peso': 12.4, 'pallets': 0, 'fotos': 0, 'valor': 2916.00,
    'itens': [{'qtd': 24, 'un': 'PC', 'desc': 'PRODUTO TESTE A', 'var': 'COR TESTE', 'valor': 1944.00},
              {'qtd': 12, 'un': 'PC', 'desc': 'PRODUTO TESTE C', 'var': 'TAM M', 'valor': 972.00}]}]
cfg = dict(e1.cfg1, forn='FORNECEDOR TESTE LTDA', cnpj='11.222.333/0001-81', ref='LAN-000125', data='16/09/2026 · 10:12',
           assunto='NFD Falta · FORNECEDOR TESTE LTDA · 1 nota · R$ 2.916,00',
           preview='1 NFD de falta lançada por Ana Souza · 36 peças · 2 volumes · R$ 2.916,00',
           obs='Falta: a mercadoria não chegou ao CD da Transben. A nota fica arquivada; se for localizada no depósito, ela volta para o fluxo de devolução e avisamos.')
emails['email-nfd-falta.html'] = e1.email(cfg, falta)

rej = [{
    'numero': 7745, 'tipo': 'Rejeição', 'nf_origem': '7745', 'pdevol': '100', 'emissao': '21/08/2026', 'motivo': 'RECUSA NO RECEBIMENTO - MERCADORIA EM DESACORDO COM O PEDIDO, EMBALAGENS VIOLADAS',
    'obs': 'Havan recusou a carga inteira no recebimento.', 'volumes': 34, 'especie': 'caixas', 'peso': 296.0, 'pallets': 3, 'fotos': 6, 'valor': 41892.00,
    'itens': [{'qtd': 120, 'un': 'PC', 'desc': 'ESCORREDOR LOUCAS 41CM', 'var': 'BRANCO', 'valor': 21480.00},
              {'qtd': 96, 'un': 'PC', 'desc': 'PORTA-TALHERES INOX', 'var': 'INOX', 'valor': 13824.00},
              {'qtd': 48, 'un': 'PC', 'desc': 'LIXEIRA PEDAL 12L', 'var': 'PRETO', 'valor': 4800.00},
              {'qtd': 12, 'un': 'PC', 'desc': 'CESTO ROUPA 40L', 'var': 'CINZA', 'valor': 1788.00}]}]
cfg = dict(e1.cfg1, forn='FORNECEDOR TESTE AVARIA LTDA', ref='LAN-000126', data='21/08/2026 · 15:40',
           assunto='NF rejeitada · FORNECEDOR TESTE AVARIA LTDA · NF 7.745 · R$ 41.892,00',
           preview='NF de venda 7.745 rejeitada inteira pela Havan · 276 peças · 34 volumes · 3 pallets · R$ 41.892,00')
emails['email-nf-rejeitada.html'] = e1.email(cfg, rej)

# Parte 2 de 2: só a continuação dos anexos, na mesma conversa
cfg = dict(ref='LAN-000124', data='18/09/2026 · 16:06', rotulo='Devoluções · parte 2 de 2', cor_rotulo=e4.AZUL, titulo='FORNECEDOR TESTE LTDA',
           sub='CNPJ 11.222.333/0001-81 · continuação do e-mail anterior', usuario='Ana Souza', para='mesmos destinatários da parte 1 · enviada como resposta na mesma conversa',
           assunto='Re: ' + e1.cfg20['assunto'], preview='Parte 2 de 2 · continuação dos anexos das 20 notas de devolução',
           intro='Este e-mail traz <b>o restante dos anexos</b> das 20 notas enviadas na parte 1. O resumo das notas está no e-mail anterior desta conversa.')
corpo = (caixa('📎 <b>Nesta parte:</b> 10 DANFEs · 10 XMLs · 24 fotos (NFDs 4.100.370 a 4.100.703)<br>'
               f'<span style="color:{TEXTO_2}">Na parte 1: 10 DANFEs · 10 XMLs · 21 fotos (NFDs 4.100.000 a 4.100.333)</span>', 'cinza')
         + citacao('<b>Em 18/09/2026 16:05, Ana Souza escreveu:</b><br>Seguem as 20 notas de devolução de FORNECEDOR TESTE LTDA lançadas hoje…'))
emails['email-nfd-parte-2.html'] = e4.email(cfg, corpo)

# Ambiente de testes: mesmo e-mail com a faixa amarela e o redirecionamento
cfg = dict(e1.cfg1, assunto='[TESTE] ' + e1.cfg1['assunto'], para='testes-rms@transben.com.br (redirecionado)',
           teste='Seria para: 3 e-mails fixos, João Lima (comercial). Foi redirecionado para: testes-rms@transben.com.br')
emails['email-nfd-ambiente-de-testes.html'] = e1.email(cfg, copy.deepcopy(e1.uma))

# ═════════════════════════════ Transferência: cancelamento ═════════════════════════════
cfg = dict(e4.BASE, data='09/10/2026 · 11:20', rotulo='Transferência cancelada', cor_rotulo='#B91C1C', titulo='Transferência cancelada',
           sub='TR-000124 · Fiação Itajaí S.A. · 2 NFDs', assunto='Re: Transferência TR-000124 · Fiação Itajaí S.A. · 2 NFDs · 10/10',
           preview='Transferência cancelada · motivo: fornecedor pediu para juntar com a próxima devolução · notas voltam para Pendente',
           intro='Esta transferência foi <b>cancelada</b>. As notas voltam para <b>Pendente</b> no CD da Transben e serão programadas de novo.')
corpo = (dados([('Era agendada para', '10/10/2026 · Filial 2 – Itajaí'), ('Motivo', 'Fornecedor pediu para juntar com a próxima devolução'),
                ('Notas', '3.191.402 e 3.202.880 · voltam para Pendente'), ('Link da filial', 'desativado')])
         + caixa('<b>Filial 2:</b> desconsidere o comunicado e o documento de carga desta transferência.', 'amarelo')
         + citacao(e4.ORIGINAL))
emails['email-transferencia-cancelada.html'] = e4.email(cfg, corpo)

# ═════════════════════════════ Alertas (um e-mail por tipo) ═════════════════════════════
cfg = dict(AUTO, ref='ALERTA', data='10/10/2026 · 08:00', rotulo='Alerta · transferência vencida', titulo='Transferências vencidas', destaque='1 vencida', destaque_sub='TR-000126 · Têxtil Vale Azul Ltda · 2 dias de atraso',
           sub='Prazo geral: 1 dia depois do agendamento sem entrega registrada', para='destinatários do alerta “Transferência vencida” (Admin › Alertas)',
           assunto='Alerta · 1 transferência vencida · TR-000126', preview='TR-000126 · Têxtil Vale Azul Ltda · agendada para 08/10 · sem entrega registrada',
           intro='As transferências abaixo passaram da data de agendamento e ainda não têm entrega registrada.')
corpo = (tabela(['Transferência', 'Filial', 'Agendada', 'Atraso'],
                [('<b>TR-000126</b><div style="font-size:12px;color:#4B5563">Têxtil Vale Azul Ltda · 2 NFDs · frota 2856/1365</div>', 'F3 · Brusque', '08/10', '<b style="color:#B91C1C">2 dias</b>')],
                ['left', 'left', 'right', 'right'])
         + caixa('Se a entrega já aconteceu, registre a entrega ou peça para a filial confirmar pelo link do e-mail da transferência.', 'cinza'))
emails['email-alerta-transferencia-vencida.html'] = e4.email(cfg, corpo)

cfg = dict(AUTO, ref='ALERTA', data='10/10/2026 · 09:00', rotulo='Alerta · cadastro incompleto', titulo='Fornecedores sem filial ou e-mails', destaque='2 fornecedores', destaque_sub='criados automaticamente a partir de NFDs',
           sub='Criados automaticamente a partir de NFDs', para='destinatários do alerta “Cadastro incompleto”',
           assunto='Alerta · 2 fornecedores com cadastro incompleto', preview='Confecções Brisa Sul e Indústria Serrana de Vidros · e-mails deles vão só para os e-mails fixos',
           intro='Estes fornecedores foram criados automaticamente quando chegou a primeira NFD. Enquanto não tiverem filial e e-mails, os e-mails deles vão <b>só para os e-mails fixos</b>.')
corpo = tabela(['Fornecedor', 'Falta', 'Desde', 'NFDs'],
               [('<b>Confecções Brisa Sul</b><div style="font-size:12px;color:#4B5563">77.888.999/0001-81</div>', 'filial, e-mails', '16/09', '1'),
                ('<b>Indústria Serrana de Vidros</b><div style="font-size:12px;color:#4B5563">88.999.000/0001-81</div>', 'filial, e-mails', '02/10', '2')],
               ['left', 'left', 'right', 'right'])
emails['email-alerta-cadastro-incompleto.html'] = e4.email(cfg, corpo)

FALHA = dict(AUTO, ref='FALHA', rotulo='Falha do sistema', cor_rotulo='#B91C1C', para='destinatários do alerta “Falhas do sistema” (enviado na hora)')
cfg = dict(FALHA, data='09/10/2026 · 18:31', titulo='Um e-mail de NFD não saiu', sub='Gmail recusou a mensagem',
           assunto='Falha · e-mail de NFD não enviado · Cerâmica Alto Vale', preview='NFD 3.195.530 · anexo acima de 25 MB · o sistema vai dividir em partes ao reenviar',
           intro='O e-mail abaixo <b>não foi enviado</b>. Nada foi perdido: as notas estão lançadas e o e-mail aguarda reenvio.')
corpo = (dados([('E-mail', 'NFD Avaria · Cerâmica Alto Vale · 1 nota'), ('Lançado por', 'Diego Prado · 09/10 18:30'), ('Motivo', 'Anexos somam 31 MB (limite do Gmail: 25 MB)'),
                ('O que fazer', 'Reenviar pelo Histórico de e-mails: o sistema divide em 2 partes')])
         + botao('Abrir o histórico de e-mails'))
emails['email-falha-email-nao-enviado.html'] = e4.email(cfg, corpo)

cfg = dict(FALHA, data='10/10/2026 · 10:02', titulo='Meu DANFE sem saldo', sub='Consultas pagas recusadas', destaque='3 NFDs', destaque_sub='aguardando leitura',
           assunto='Falha · Meu DANFE sem saldo', preview='3 NFDs não puderam ser lidas · recarregue o saldo do Meu DANFE',
           intro='O Meu DANFE recusou as últimas consultas por <b>falta de saldo</b>. As NFDs abaixo ficaram aguardando no lançamento.')
corpo = (dados([('NFDs aguardando', '3.212.004 · 3.212.010 · 3.212.031'), ('Consultas no mês', '312 · R$ 9,36'), ('O que fazer', 'Recarregar o saldo no site do Meu DANFE; o sistema tenta de novo a cada 15 min')]))
emails['email-falha-meu-danfe-sem-saldo.html'] = e4.email(cfg, corpo)

cfg = dict(FALHA, ref='AVISO', data='10/10/2026 · 03:00', rotulo='Aviso do sistema', cor_rotulo='#B45309', titulo='Armazenamento de arquivos', destaque='82%', destaque_sub='8,2 GB de 10 GB',
           sub='Fotos, comprovantes e PDFs', assunto='Aviso · armazenamento de arquivos em 82%', preview='8,2 GB de 10 GB · fotos ocupam 7,4 GB',
           intro='O espaço de arquivos passou de <b>80%</b>. Quando chegar a 100%, novas fotos não poderão ser enviadas.')
corpo = (kpis([('Usado', '8,2 GB'), ('Limite', '10 GB'), ('Fotos', '7,4 GB'), ('Outros', '0,8 GB')])
         + caixa('Opções: reduzir o prazo de guarda das fotos (Admin › Retenção) ou ampliar o plano de armazenamento. Fotos com mais de 12 meses: 2,1 GB.', 'amarelo'))
emails['email-aviso-armazenamento.html'] = e4.email(cfg, corpo)

cfg = dict(FALHA, data='10/10/2026 · 07:31', titulo='Conta Gmail precisa ser autorizada de novo', sub='Integração · envio de e-mails',
           assunto='Falha · conta de envio do Gmail desconectada', preview='Nenhum e-mail sai até o Admin autorizar a conta de novo · 4 na fila',
           intro='O Google desconectou a conta que envia os e-mails do sistema. <b>Nenhum e-mail sai</b> até o Admin autorizar de novo. Os e-mails ficam na fila e saem depois.')
corpo = (dados([('Conta', 'devolucao@transben.com.br'), ('Desde', '10/10 07:30'), ('Na fila', '4 e-mails (2 de NFD, 1 de transferência, 1 relatório)')])
         + botao('Autorizar a conta no Painel Admin'))
emails['email-falha-integracao.html'] = e4.email(cfg, corpo)

# ═════════════════════════════ Relatórios agendados ═════════════════════════════
def rel(nome, arquivo, paginas, tamanho, cfg, corpo):
    corpo += caixa(f'📎 <b>Em anexo:</b> {arquivo} · {paginas} · {tamanho}', 'cinza')
    emails[nome] = e4.email(dict(AUTO, ref='RELATÓRIO', rotulo='Relatório agendado', cor_rotulo=e4.AZUL, **cfg), corpo)


rel('email-relatorio-diario.html', 'relatorio-diario-2026-10-10.pdf', '1 página', '210 KB',
    dict(data='10/10/2026 · 18:30', titulo='Resumo do dia · 10/10', sub='Quinta-feira', para='destinatários do “Relatório diário”',
         assunto='Relatório diário · 10/10/2026 · 14 lançadas · 5 devolvidas', preview='14 NFDs lançadas · 2 transferências saíram · 5 notas devolvidas · 17 paradas',
         intro='Resumo do dia. O relatório completo está em anexo.'),
    kpis([('Lançadas', '14'), ('Saíram', '2 transf.'), ('Devolvidas', '5'), ('Paradas', '17')]))
rel('email-relatorio-semanal.html', 'relatorio-semanal-2026-10-05.pdf', '2 páginas', '480 KB',
    dict(data='06/10/2026 · 07:30', titulo='Semana de 29/09 a 05/10', sub='Comparada à semana anterior', para='destinatários do “Relatório semanal”',
         assunto='Relatório semanal · 29/09 a 05/10 · 71 lançadas · 78 devolvidas', preview='71 lançadas (+6%) · 78 devolvidas (+11%) · tempo médio 18,9 dias',
         intro='Resumo da semana. O relatório completo está em anexo.'),
    kpis([('Lançadas', '71'), ('Devolvidas', '78'), ('Tempo médio', '18,9 d'), ('Paradas', '19')])
    + dados([('Destaque', 'Saídas superaram as entradas pela 3ª semana seguida'), ('Atenção', 'Metalúrgica Serra Leste com 5 notas além do prazo')]))
rel('email-relatorio-mensal.html', 'relatorio-mensal-2026-09.pdf', '4 páginas', '1,2 MB',
    dict(data='01/10/2026 · 07:30', titulo='Setembro de 2026', sub='Comparado a agosto', para='destinatários do “Relatório mensal”',
         assunto='Relatório mensal · setembro/2026 · 288 lançadas · 293 devolvidas', preview='288 lançadas · 293 devolvidas · tempo médio 20,5 dias · R$ 1,12 mi devolvidos',
         intro='Fechamento do mês. O relatório completo, com fornecedores, fretes e notas paradas, está em anexo.'),
    kpis([('Lançadas', '288'), ('Devolvidas', '293'), ('Tempo médio', '20,5 d'), ('Valor devolvido', 'R$ 1,12 mi')])
    + dados([('Metas', '3 de 4 atingidas (notas pendentes acima de 100)'), ('Fretes cobrados', f'46 transferências · {brl(58670.50)}'), ('Conquistas', 'Recorde de devoluções · 100% conferidas')]))
rel('email-relatorio-pendentes.html', 'relatorio-pendentes-2026-10-10.pdf', '2 páginas', '390 KB',
    dict(data='10/10/2026 · 16:00', titulo='128 notas pendentes', sub='Retrato de sexta-feira, 10/10', para='destinatários do “Relatório de pendentes”',
         assunto='Relatório de pendentes · 10/10 · 128 notas · R$ 486.312,40', preview='128 pendentes em 41 fornecedores · 17 além do prazo · 214 pallets no depósito',
         intro='Retrato das notas pendentes no CD. A lista completa, por fornecedor, está em anexo.'),
    kpis([('Pendentes', '128'), ('Valor', 'R$ 486 mil'), ('Pallets', '214'), ('Além do prazo', '17')]))

# ═════════════════════════════ Usuários e notificações ═════════════════════════════
cfg = dict(AUTO, ref='ACESSO', data='10/10/2026 · 14:12', rotulo='Acesso liberado', cor_rotulo='#166534', titulo='Olá, Lucas',
           sub='RMS · Controle de Devoluções Transben', para='lucas.gomes@transben.com.br',
           assunto='Seu acesso ao RMS Transben foi liberado', rodape='Mensagem automática do <b>RMS · Controle de Devoluções Transben</b>. Se você não esperava este acesso, avise o administrador.', preview='Entre com a sua conta Google lucas.gomes@transben.com.br',
           intro='Natã Barbosa liberou o seu acesso ao <b>controle de devoluções</b>. Entre com a sua conta Google; não há senha para criar.')
corpo = (dados([('Conta Google', 'lucas.gomes@transben.com.br'), ('Cargo', 'Conferência'), ('Endereço', 'rms.transben.com.br')])
         + botao('Entrar com Google')
         + caixa('No primeiro acesso, um tour rápido mostra as principais telas. No celular ou no coletor, o sistema pode ser instalado como aplicativo.', 'cinza'))
emails['email-acesso-liberado.html'] = e4.email(cfg, corpo)

cfg = dict(AUTO, ref='TR-000124', data='07/10/2026 · 16:40', rotulo='Você foi mencionado', cor_rotulo=e4.AZUL, titulo='Bruno Lima comentou na TR-000124',
           sub='Fiação Itajaí S.A. · 2 NFDs', para='carla.martins@transben.com.br (preferência: menções por e-mail)',
           assunto='Bruno Lima mencionou você na TR-000124', rodape='Mensagem automática do <b>RMS · Controle de Devoluções Transben</b>. Para mudar o que recebe por e-mail: Meu perfil › Notificações.', preview='“as 2 caixas que faltaram na conferência estão na doca 4?”',
           intro='')
corpo = (f'<tr><td style="padding:0 28px"><div style="border-left:3px solid {e4.AZUL};padding:8px 14px;background:#EFF6FF;border-radius:0 8px 8px 0;font-size:14px;line-height:22px;color:#1F2937">'
         '<b style="color:#1E3A8A">@Carla Martins</b> as 2 caixas que faltaram na conferência estão na doca 4?</div></td></tr>'
         + botao('Responder no sistema')
         + caixa('Você recebe este e-mail porque ativou “Menção em comentário · por e-mail” em Meu perfil › Notificações.', 'cinza'))
emails['email-notificacao-mencao.html'] = e4.email(cfg, corpo)

cfg = dict(AUTO, ref='RESUMO', data='10/10/2026 · 18:00', rotulo='Resumo do dia', cor_rotulo=e4.AZUL, titulo='Suas notificações de hoje',
           sub='Ana Souza · 6 avisos', para='ana.souza@transben.com.br', assunto='Resumo do dia · 6 avisos no RMS', rodape='Mensagem automática do <b>RMS · Controle de Devoluções Transben</b>. Horário e conteúdo do resumo: Meu perfil › Notificações.',
           preview='1 entrega para validar · 9 notas com prazo vencendo · 14 NFDs lançadas', intro='O que aconteceu hoje nos assuntos que você acompanha.')
corpo = (tabela(['Aviso', 'Quando'],
                [('🔗 <b>Filial 2 – Itajaí</b> confirmou a entrega da TR-000124 · <b>falta validar</b>', '08:41'),
                 ('⏰ <b>9 notas</b> vencem o prazo nos próximos 3 dias', '08:00'),
                 ('📥 <b>14 NFDs</b> lançadas (Diego Prado 9 · Ana Souza 5)', 'dia todo'),
                 ('✅ <b>TR-000125</b> conferida sem divergência', '09:12'),
                 ('🚚 <b>TR-000126</b> continua vencida', '08:00'),
                 ('↩️ <b>NFD 3.179.922</b> reaberta por Carla Martins', '11:20')], ['left', 'right'])
         + botao('Abrir a central de notificações'))
emails['email-resumo-diario-notificacoes.html'] = e4.email(cfg, corpo)

# o e-mail de menção não tem texto de abertura: remove a linha vazia
emails['email-notificacao-mencao.html'] = emails['email-notificacao-mencao.html'].replace(
    '<tr><td style="padding:18px 28px 0;font-size:14px;line-height:22px;color:#1F2937"></td></tr>', '<tr><td style="height:16px"></td></tr>')

if __name__ == '__main__':
    os.makedirs(SAIDA, exist_ok=True)
    for n, h in emails.items():
        open(os.path.join(SAIDA, n), 'w', encoding='utf-8').write(h)
    print('ok', len(emails))
