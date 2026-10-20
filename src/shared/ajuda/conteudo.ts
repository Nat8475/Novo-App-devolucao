/**
 * Ajuda dentro do sistema (requisitos §19.7): como usar cada tela e cada fluxo.
 * Texto em português do Brasil, com os termos do glossário e o tom de design.md §16.
 * A tela de ajuda mostra o conteúdo da tela atual e deixa abrir o de qualquer outra.
 */

export type ArtigoAjuda = {
  titulo: string;
  /** Passo a passo (lista numerada). */
  passos?: string[];
  /** Texto corrido, quando não é passo a passo. */
  texto?: string;
};

export type DicaTela = {
  /** Identificador guardado em `preferencias.tour.dicasFechadas` quando a pessoa fecha a dica. */
  id: string;
  texto: string;
};

export type TelaAjuda = {
  id: string;
  titulo: string;
  /** Grupo do menu, para organizar a lista de todas as telas. */
  grupo: 'Operação' | 'Gestão' | 'Cadastros' | 'Sistema' | 'Painel Admin' | 'Conta';
  /** Caminhos da tela no formato do react-router (`/notas/:id`). O primeiro que casar vence. */
  caminhos: string[];
  resumo: string;
  artigos: ArtigoAjuda[];
  /** Dicas que aparecem na tela até a pessoa fechar. */
  dicas?: DicaTela[];
};

const ADMIN_GERAL =
  'As configurações do Painel Admin valem para todos os usuários. Toda alteração fica registrada na auditoria.';

export const TELAS_AJUDA: TelaAjuda[] = [
  // ── Operação ──────────────────────────────────────────────────────────────
  {
    id: 'lancamento-manual',
    titulo: 'Lançamento manual',
    grupo: 'Operação',
    caminhos: ['/lancamento/manual'],
    resumo:
      'Para quando a leitura automática não funciona: Meu DANFE fora do ar, nota não encontrada na SEFAZ ou DANFE ilegível sem XML. Exige a permissão "Lançamento manual".',
    artigos: [
      {
        titulo: 'Como lançar uma nota à mão',
        passos: [
          'Informe a chave de acesso, se tiver. Com a chave, o sistema tenta buscar o XML depois, sozinho.',
          'Preencha nº da NFD, série, data de emissão e tipo (falta, avaria ou rejeição).',
          'Busque o fornecedor pelo CNPJ ou pelo nome do cadastro.',
          'Informe NF de origem, volumes, peso, valor total, motivo e observações.',
          'Os itens são opcionais: lance só os totais ou acrescente descrição, quantidade e valor de cada item.',
          'Continue como no lançamento normal: fotos, pallets, comunicado, assinatura e e-mail.',
        ],
      },
      {
        titulo: 'Completar com o XML depois',
        texto:
          'Se a chave foi informada, o sistema procura o XML uma vez por dia, de madrugada, por até 10 dias (prazo do Painel Admin). Quando encontra, mostra as diferenças e pede confirmação antes de atualizar. Depois do prazo, use "Completar com o XML" no detalhe da nota.',
      },
      {
        titulo: 'Nota repetida',
        texto:
          'A mesma NFD não entra duas vezes: o sistema confere pela chave ou, sem chave, por número, série e emitente.',
      },
    ],
    dicas: [
      {
        id: 'lancamento-manual.marca',
        texto: 'A nota lançada aqui fica marcada como "lançada manualmente" na lista e no detalhe.',
      },
    ],
  },
  {
    id: 'lancamento',
    titulo: 'Lançamento',
    grupo: 'Operação',
    caminhos: ['/lancamento'],
    resumo:
      'Comece lendo o código de barras do DANFE impresso. O sistema busca a nota, descobre o tipo (falta, avaria ou rejeição) e prepara o e-mail ao fornecedor.',
    artigos: [
      {
        titulo: 'Como lançar NFDs',
        passos: [
          'Leia o código de barras do DANFE com o leitor, ou digite a chave de 44 dígitos. Sem leitor, use o botão da câmera.',
          'Cada leitura entra na lista na hora, com fornecedor, tipo, NF de origem, itens, volumes, peso e valor.',
          'Já tem o arquivo? Envie o XML (aceita vários de uma vez).',
          'Em cada nota, acrescente fotos, quantidade de pallets, comunicado de retorno e observações, se houver.',
          'Escolha a assinatura, confira a prévia e envie: sai um e-mail por fornecedor, agora ou agendado.',
        ],
      },
      {
        titulo: 'Como lançar uma NFD de rejeição',
        texto:
          'Na rejeição não existe NFD: leia a NF de venda do fornecedor. O motivo da rejeição vem só no papel: digite como está escrito. O campo é obrigatório e sugere os textos já usados, para os iguais se agruparem nos relatórios.',
      },
      {
        titulo: 'O que fazer quando a SEFAZ não encontra a nota',
        texto:
          'Confira a chave e tente de novo em alguns minutos. Se continuar, envie o XML ou use o lançamento manual (exige permissão).',
      },
      {
        titulo: 'Nota já lançada ou e-mail já enviado',
        texto:
          'A mesma NFD não pode ser lançada duas vezes: o sistema mostra onde está a já lançada. Uma NF de venda pode ter mais de uma NFD (ex.: uma de falta e outra de avaria). Se já houver e-mail enviado para a nota, o sistema avisa antes.',
      },
      {
        titulo: 'Para onde a nota vai depois',
        texto:
          'Avaria e rejeição ficam Pendentes até a transferência ou a venda. A NFD de falta vai para Arquivada depois do e-mail; se a mercadoria aparecer, use "Localizada no CD" no detalhe.',
      },
      {
        titulo: 'No coletor e no celular',
        texto:
          'A mesma tela, adaptada: leia pelo gatilho do coletor ou pela câmera. O envio usa os modelos padrão; a prévia completa do e-mail fica no computador.',
      },
    ],
    dicas: [
      {
        id: 'lancamento.leitor',
        texto:
          'O leitor de código funciona como um teclado: deixe o cursor no campo de leitura e bipe uma nota atrás da outra.',
      },
    ],
  },
  {
    id: 'nota',
    titulo: 'Detalhe da nota',
    grupo: 'Operação',
    caminhos: ['/notas/:id'],
    resumo:
      'Tudo de uma nota: dados do XML, itens, fotos, documentos, e-mails, comentários e a linha do tempo.',
    artigos: [
      {
        titulo: 'O que dá para fazer aqui',
        passos: [
          'Acrescente fotos depois do lançamento (com a câmera no celular); elas recebem o mesmo carimbo de data, hora e NFD.',
          'Reenvie o e-mail ou veja o histórico dos e-mails da nota.',
          'Comente e mencione um colega com @nome: ele recebe o aviso no sininho.',
          'Gere os documentos da nota (comunicado, Ficha 002 e outros).',
        ],
      },
      {
        titulo: 'Baixa para venda',
        texto:
          'Quando a mercadoria não volta ao fornecedor e é vendida. Vale para notas Pendentes, sempre a nota inteira. Informe o motivo, o valor, a data e o número do documento de venda. A nota passa para Venda e o documento de carga da venda é gerado.',
      },
      {
        titulo: 'Reabertura',
        texto:
          'Corrige um erro operacional: notas Devolvido ou Venda voltam para Pendente. Escreva o motivo. Se a nota estava numa transferência concluída, a transferência fica no histórico como foi, com a anotação. Exige a permissão "Reabertura".',
      },
      {
        titulo: 'Falta localizada no CD',
        texto:
          'NFD de falta arquivada cuja mercadoria apareceu no depósito: use "Localizada no CD". A nota volta para Pendente e segue o fluxo normal de transferência.',
      },
      {
        titulo: 'Excluir',
        texto:
          'Uma nota excluída vai para a Lixeira e pode ser restaurada de lá enquanto estiver no prazo.',
      },
    ],
  },
  {
    id: 'notas',
    titulo: 'Notas',
    grupo: 'Operação',
    caminhos: ['/notas'],
    resumo:
      'Todas as notas de retorno, com filtros, visões salvas e ações em lote. Os filtros ficam no endereço da página: dá para mandar o link para um colega.',
    artigos: [
      {
        titulo: 'Encontrar notas',
        passos: [
          'Use as abas (Pendentes, Paradas, Em transferência, Arquivadas…) para as situações mais comuns.',
          'Combine os filtros de status, tipo, fornecedor, filial e período.',
          'Gostou do filtro? Use "Salvar visão" para ele virar uma aba sua.',
          'Troque entre Tabela e Quadro (colunas por status).',
        ],
      },
      {
        titulo: 'Ações em lote',
        texto:
          'Marque várias notas para programar uma transferência (do mesmo fornecedor), dar baixa para venda, reabrir ou reenviar e-mails. A barra de seleção mostra o total em R$ e os pallets.',
      },
      {
        titulo: 'Nota parada e cores',
        texto:
          'Nota parada é a pendente além do prazo do fornecedor (ou do padrão geral). As cores de destaque das linhas são regras do Painel Admin, iguais para todos.',
      },
      {
        titulo: 'Exportar',
        texto:
          'Use "Exportar" para levar a lista filtrada para uma planilha, escolhendo os campos.',
      },
    ],
    dicas: [
      {
        id: 'notas.visoes',
        texto:
          'Salve os filtros que você usa todo dia como visão: eles viram uma aba e podem ir para os favoritos do menu.',
      },
    ],
  },
  {
    id: 'transferencia-nova',
    titulo: 'Nova transferência',
    grupo: 'Operação',
    caminhos: ['/transferencias/nova'],
    resumo:
      'Programa a devolução: as notas saem da Matriz para a filial, que entrega ao fornecedor.',
    artigos: [
      {
        titulo: 'Programar uma transferência com várias notas',
        passos: [
          'Escolha o fornecedor e marque as notas pendentes dele (todas do mesmo fornecedor).',
          'Escolha o tipo de frete e, quando ele exigir, digite o valor.',
          'Informe data de agendamento, transportadora ou nº do pedido, motorista e frota (cavalo e até 3 reboques, ex.: 2856/1365).',
          'Confira a filial que entrega (já vem a do fornecedor; pode trocar ou escolher "Nenhuma") e os pallets.',
          'Revise o e-mail: destinatários, anexos, link da filial, assinatura, enviar agora ou agendar.',
        ],
      },
      {
        titulo: 'Quem recebe o e-mail',
        texto:
          'Sempre os e-mails fixos. Com filial escolhida, vão em cópia os comerciais do fornecedor e os e-mails da filial. Os fixos não podem ser retirados.',
      },
    ],
  },
  {
    id: 'transferencia',
    titulo: 'Transferência',
    grupo: 'Operação',
    caminhos: ['/transferencias/:id'],
    resumo:
      'Uma transferência com a linha do tempo completa: criação, e-mails, reagendamentos, conferência, entrega e comprovantes.',
    artigos: [
      {
        titulo: 'Reagendar, cancelar ou registrar a entrega',
        passos: [
          'Reagendamento, cancelamento e entrega respondem na mesma conversa de e-mail da transferência.',
          'Cancelar devolve as notas para Pendente.',
          'Na entrega, anexe o canhoto assinado e o comunicado, se tiver (opcional). As notas passam para Devolvido. Exige a permissão "Registrar entrega".',
        ],
      },
      {
        titulo: 'Confirmação pela filial, por link',
        texto:
          'O e-mail da transferência pode levar um link exclusivo. A filial abre sem login, envia as fotos do canhoto e do comunicado e confirma a entrega. Conforme o Painel Admin, a entrega é registrada direto ou fica aguardando validação da Matriz. O link expira e pode ser revogado aqui.',
      },
    ],
  },
  {
    id: 'transferencias',
    titulo: 'Transferências',
    grupo: 'Operação',
    caminhos: ['/transferencias'],
    resumo: 'As transferências programadas, em andamento e concluídas.',
    artigos: [
      {
        titulo: 'Gerar o protocolo de notas entregues',
        passos: [
          'Marque uma ou várias transferências.',
          'Clique em "Gerar protocolo". As do mesmo veículo ficam na mesma linha, com as NFDs de cada fornecedor.',
          'Se as frotas ou as datas forem diferentes, o sistema avisa antes de gerar.',
        ],
      },
      {
        titulo: 'Transferência vencida',
        texto:
          'Passou da data de agendamento sem entrega registrada. Reagende ou registre a entrega para ela sair dos alertas.',
      },
    ],
  },
  {
    id: 'conferencia',
    titulo: 'Conferência',
    grupo: 'Operação',
    caminhos: ['/conferencia'],
    resumo:
      'Confere a carga de uma transferência antes de sair, bipando as caixas. Não é obrigatória. Funciona no celular, no coletor e no computador com leitor USB, e também sem internet.',
    artigos: [
      {
        titulo: 'Como conferir uma carga',
        passos: [
          'Escolha a transferência na lista "Para sair hoje e próximos dias".',
          'Bipe o QR da etiqueta sorter de cada caixa (o código de barras também serve).',
          'Na primeira vez que um produto aparece, escolha o item da NFD e confirme as peças por caixa. Nas próximas, é automático.',
          'Acompanhe falta e sobra item por item. Peças fora da caixa: informe a quantidade à mão no item.',
          'Divergência não impede a saída: o sistema avisa e registra na linha do tempo.',
        ],
      },
      {
        titulo: 'Caixa bipada duas vezes',
        texto: 'O QR é único por caixa: o sistema avisa e não conta de novo.',
      },
      {
        titulo: 'Sem internet',
        texto:
          'As leituras ficam guardadas no aparelho e são enviadas quando a conexão voltar. Não feche a tela antes de ver tudo enviado.',
      },
    ],
  },

  // ── Gestão (Fase 3) ───────────────────────────────────────────────────────
  {
    id: 'dashboard',
    titulo: 'Dashboard',
    grupo: 'Gestão',
    caminhos: ['/dashboard'],
    resumo:
      'A situação agora e a análise do período. Todo número é clicável: abre a lista das notas que formam aquele número, já filtrada.',
    artigos: [
      {
        titulo: 'Situação agora',
        texto:
          '"Precisa de atenção hoje" lista as tarefas com atalho para resolver (notas sem fotos, entregas sem comprovante, cadastros incompletos, e-mails com falha). Os demais blocos mostram pendentes, em transferência, notas paradas, prazo vencendo, tempo em armazenagem e a agenda de transferências.',
      },
      {
        titulo: 'Filtros e período',
        texto:
          'Filtre por período, fornecedor ou empresa (raiz do CNPJ), filial e tipo de nota. A análise do período compara com o período anterior equivalente.',
      },
      {
        titulo: 'Montar o seu dashboard',
        texto:
          'Escolha quais blocos aparecem, a ordem e o período padrão. Fica salvo na sua conta.',
      },
      {
        titulo: 'Metas',
        texto:
          'As metas são definidas no Painel Admin. O indicador fica verde ou vermelho, com barra de progresso.',
      },
    ],
  },
  {
    id: 'relatorios',
    titulo: 'Relatórios',
    grupo: 'Gestão',
    caminhos: ['/relatorios'],
    resumo:
      'Relatórios em PDF (diário, semanal, mensal, por fornecedor, por tipo de nota, por tipo de frete, pendentes e faltas) e exportação de dados para outros setores.',
    artigos: [
      {
        titulo: 'Gerar um relatório',
        passos: [
          'Escolha o relatório e o período.',
          'Por fornecedor: escolha um CNPJ ou a empresa inteira (todas as unidades com a mesma raiz de CNPJ).',
          'Gere o PDF. Os relatórios automáticos (diário, semanal, mensal) chegam por e-mail conforme os alertas do Painel Admin.',
        ],
      },
      {
        titulo: 'Exportar dados',
        texto:
          'Escolha os campos que vão na planilha. Toda exportação fica registrada na auditoria.',
      },
    ],
  },

  // ── Cadastros ─────────────────────────────────────────────────────────────
  {
    id: 'fornecedor',
    titulo: 'Fornecedor',
    grupo: 'Cadastros',
    caminhos: ['/fornecedores/:id'],
    resumo:
      'O cadastro de um fornecedor (um por CNPJ): dados do XML, atendimento Transben, prazos e a situação das notas dele.',
    artigos: [
      {
        titulo: 'Completar o cadastro',
        passos: [
          'Razão social, CNPJ, endereço e código Havan vêm do XML das NFDs e se atualizam sozinhos.',
          'Escolha a filial Transben responsável e os comerciais.',
          'Informe os e-mails de contato do fornecedor. Ligue "Incluir contatos em cópia" para eles receberem os e-mails de NFD.',
        ],
      },
      {
        titulo: 'Prazos próprios',
        texto:
          'Freetime é quantos dias a mercadoria pode ficar no depósito sem cobrança de armazenagem. O alerta de nota parada avisa as pendentes além do prazo. Vazio usa o padrão geral (Painel Admin › Prazos e alertas). Dá para ter prazo diferente por tipo (falta, avaria, rejeição), desligar o alerta ou mudar a frequência.',
      },
      {
        titulo: 'Outras unidades',
        texto:
          'Unidades com a mesma raiz de CNPJ (8 primeiros dígitos) aparecem juntas e são agrupadas como empresa nos relatórios.',
      },
    ],
  },
  {
    id: 'fornecedores',
    titulo: 'Fornecedores',
    grupo: 'Cadastros',
    caminhos: ['/fornecedores'],
    resumo:
      'Todos os fornecedores, com filial responsável, prazos e notas em aberto. Fornecedor de NFD nova é criado sozinho, com os dados do XML.',
    artigos: [
      {
        titulo: 'Cadastro incompleto',
        texto:
          'Fornecedor criado automaticamente fica "cadastro incompleto" até alguém informar a filial e os e-mails. Sem isso, os e-mails de NFD não chegam a ele.',
      },
      {
        titulo: 'Cadastrar à mão',
        texto:
          'Para fornecedor que ainda não teve NFD: informe CNPJ e razão social (inscrição estadual, endereço e código Havan são opcionais). Quando a primeira NFD chegar, os dados do XML substituem os digitados.',
      },
    ],
  },
  {
    id: 'filiais-e-comerciais',
    titulo: 'Filiais e comerciais',
    grupo: 'Cadastros',
    caminhos: ['/filiais-e-comerciais'],
    resumo:
      'As filiais Transben que entregam as devoluções e os comerciais que atendem os fornecedores.',
    artigos: [
      {
        titulo: 'Filiais',
        texto:
          'Cada filial tem código, nome, CNPJ, endereço e os e-mails que recebem as transferências. Uma é a Matriz. Para preservar o histórico, filial não é excluída: inative.',
      },
      {
        titulo: 'Comerciais',
        texto:
          'Nome e e-mail. São escolhidos no cadastro de cada fornecedor e vão em cópia no e-mail de transferência quando há filial.',
      },
    ],
  },
  {
    id: 'catalogo-de-produtos',
    titulo: 'Catálogo de produtos',
    grupo: 'Cadastros',
    caminhos: ['/catalogo-de-produtos'],
    resumo:
      'Produtos de cada fornecedor, usados na conferência: código Havan + variação, GTIN da caixa e peças por embalagem.',
    artigos: [
      {
        titulo: 'De onde vêm os produtos',
        texto:
          'As NFDs vêm sem código de barras, então o vínculo GTIN → produto é aprendido na conferência. Aqui você corrige, acrescenta GTINs e muda as peças por embalagem.',
      },
    ],
  },
  {
    id: 'lixeira',
    titulo: 'Lixeira',
    grupo: 'Sistema',
    caminhos: ['/lixeira'],
    resumo: 'Notas e outros registros excluídos. Restaure o que foi excluído por engano.',
    artigos: [
      {
        titulo: 'Restaurar',
        texto:
          'Encontre o registro e use "Restaurar": ele volta para onde estava, com o histórico. Depois do prazo de guarda, a exclusão é definitiva.',
      },
    ],
  },

  // ── Conta ─────────────────────────────────────────────────────────────────
  {
    id: 'perfil',
    titulo: 'Meu perfil',
    grupo: 'Conta',
    caminhos: ['/perfil'],
    resumo:
      'Suas preferências: aparência, menu, leitura de código, notificações, atalhos e a assinatura dos e-mails.',
    artigos: [
      {
        titulo: 'Assinatura dos e-mails',
        texto:
          'Envie a imagem da sua assinatura (PNG ou JPG, até 300 KB). Ela vai no corpo dos e-mails que você enviar.',
      },
      {
        titulo: 'Preferências',
        texto:
          'Tema, tamanho da letra, densidade, posição do menu, som e vibração da leitura e o que avisar no sininho ficam na sua conta e valem em qualquer aparelho.',
      },
    ],
  },
  {
    id: 'avisos',
    titulo: 'Avisos',
    grupo: 'Conta',
    caminhos: ['/avisos'],
    resumo:
      'Sua central de notificações: NFD nova, e-mail com falha, prazo vencendo, menções em comentários.',
    artigos: [
      {
        titulo: 'Escolher o que recebe',
        texto:
          'Em Meu perfil › Notificações, escolha cada tipo de aviso, se quer receber também por e-mail e o horário do resumo diário.',
      },
    ],
  },

  // ── Painel Admin ──────────────────────────────────────────────────────────
  {
    id: 'admin-usuarios',
    titulo: 'Usuários',
    grupo: 'Painel Admin',
    caminhos: ['/painel-admin/usuarios'],
    resumo: 'Quem pode entrar no sistema e com qual cargo.',
    artigos: [
      {
        titulo: 'Cadastrar um usuário',
        passos: [
          'Clique em "Novo usuário" e informe o e-mail da conta Google (da empresa ou Gmail pessoal).',
          'Escolha o cargo. Você só pode dar cargos com permissões que o seu cargo tem.',
          'Nome e foto vêm do Google no primeiro acesso. Até lá, a pessoa aparece como convite pendente.',
        ],
      },
      {
        titulo: 'Desativar',
        texto:
          'Desativar encerra as sessões da pessoa na hora. O sistema não deixa desativar nem rebaixar o último administrador ativo.',
      },
      {
        titulo: 'Reapresentar o tour',
        texto:
          'No painel do usuário, use "Reapresentar o tour no próximo acesso". Útil quando a pessoa muda de cargo ou quando uma tela muda bastante.',
      },
    ],
  },
  {
    id: 'admin-cargos',
    titulo: 'Cargos e permissões',
    grupo: 'Painel Admin',
    caminhos: ['/painel-admin/cargos'],
    resumo: 'Cada cargo é um conjunto de permissões. O usuário recebe as do cargo dele.',
    artigos: [
      {
        titulo: 'Criar ou alterar um cargo',
        texto:
          'Dê um nome e marque as permissões. Ninguém concede permissão que não tem. O cargo Administrador é protegido.',
      },
    ],
  },
  {
    id: 'admin-prazos',
    titulo: 'Prazos e alertas',
    grupo: 'Painel Admin',
    caminhos: ['/painel-admin/prazos-e-alertas'],
    resumo:
      'Padrão geral do freetime e da nota parada, prazo da transferência vencida e a configuração de cada alerta.',
    artigos: [
      {
        titulo: 'Configurar um alerta',
        texto:
          'Em cada tipo: ligado ou desligado, destinatários (usuários, cargos, e-mails fixos, comerciais, filial, avulsos), frequência e horário e o modelo do e-mail. Marque "não enviar quando não houver nada a avisar" para evitar e-mail vazio.',
      },
      {
        titulo: 'Padrão × fornecedor',
        texto:
          'O padrão vale para todos os fornecedores sem prazo próprio. O prazo próprio é definido no cadastro do fornecedor.',
      },
    ],
  },
  {
    id: 'admin-emails',
    titulo: 'E-mails',
    grupo: 'Painel Admin',
    caminhos: [
      '/painel-admin/emails-fixos',
      '/painel-admin/modelos-e-envio',
      '/painel-admin/historico-de-emails',
    ],
    resumo:
      'E-mails fixos que recebem as NFDs e as transferências, os modelos de cada e-mail, o modo de envio e o histórico de tudo o que saiu.',
    artigos: [
      {
        titulo: 'Modelos e envio',
        texto:
          'Cada tipo de e-mail tem assunto, texto e modo de envio. A prévia mostra o e-mail como vai sair. Na transferência, defina também os anexos padrão e o link da filial.',
      },
      {
        titulo: 'Reenviar um e-mail que falhou',
        texto:
          'No histórico, abra o e-mail com falha para ver o motivo e use "Reenviar". Também dá para reenviar pelo detalhe da nota.',
      },
    ],
  },
  {
    id: 'admin-integracoes',
    titulo: 'Integrações',
    grupo: 'Painel Admin',
    caminhos: ['/painel-admin/integracoes', '/painel-admin/cloudflare'],
    resumo:
      'Chaves e contas dos serviços externos: Meu DANFE, conta Gmail que envia os e-mails, PDFs e Cloudflare.',
    artigos: [
      {
        titulo: 'Conectar',
        texto:
          'As chaves ficam criptografadas. Sem a conta Gmail autorizada, os e-mails não saem; sem a chave do Meu DANFE, as notas não são lidas. Confira o saldo e o consumo aqui.',
      },
    ],
  },
  {
    id: 'admin-modo-tv',
    titulo: 'Modo TV',
    grupo: 'Painel Admin',
    caminhos: ['/painel-admin/modo-tv'],
    resumo:
      'Painéis em tela cheia para uma TV no depósito, acessados por um link exclusivo, sem login.',
    artigos: [
      {
        titulo: 'Configurar a TV',
        passos: [
          'Escolha os painéis que vão alternar e o intervalo entre eles.',
          'Gere o link e abra na TV. A tela atualiza sozinha e mostra relógio, aviso geral e as saídas de hoje.',
          'Se o link vazar ou a TV mudar de lugar, revogue e gere outro.',
        ],
      },
    ],
  },
  {
    id: 'admin-metas',
    titulo: 'Metas e conquistas',
    grupo: 'Painel Admin',
    caminhos: ['/painel-admin/metas-e-conquistas'],
    resumo:
      'Metas que aparecem no dashboard (ex.: tempo médio até a devolução de até 15 dias) e as conquistas do mês.',
    artigos: [
      {
        titulo: 'Criar uma meta',
        texto:
          'Escolha o indicador e o valor desejado. No dashboard, ele fica verde ou vermelho, com barra de progresso.',
      },
    ],
  },
  {
    id: 'admin-produtividade',
    titulo: 'Produtividade e consumo',
    grupo: 'Painel Admin',
    caminhos: ['/painel-admin/produtividade-e-consumo'],
    resumo:
      'Notas lançadas, transferidas e conferidas por pessoa, e o consumo dos serviços: Meu DANFE, e-mails por dia, armazenamento e PDFs.',
    artigos: [
      {
        titulo: 'Limites',
        texto:
          'Os e-mails têm limite de 500 por dia e o armazenamento avisa a partir de 80%. Acompanhe aqui para agir antes.',
      },
    ],
  },
  {
    id: 'admin-webhooks',
    titulo: 'Webhooks',
    grupo: 'Painel Admin',
    caminhos: ['/painel-admin/webhooks'],
    resumo:
      'Endereços externos avisados quando algo acontece no sistema (n8n, sistema de outro setor, ERP).',
    artigos: [
      {
        titulo: 'Cadastrar um webhook',
        texto:
          'Informe o endereço e escolha os eventos. Guarde o segredo mostrado na criação: ele assina cada envio para o outro sistema conferir.',
      },
    ],
  },
  {
    id: 'admin-campos',
    titulo: 'Campos personalizados',
    grupo: 'Painel Admin',
    caminhos: ['/painel-admin/campos-personalizados'],
    resumo: 'Campos novos em NFDs e fornecedores, sem alterar o sistema.',
    artigos: [
      {
        titulo: 'Criar um campo',
        texto:
          'Escolha onde o campo aparece, o nome e o tipo. Ele passa a aparecer no formulário e no detalhe.',
      },
    ],
  },
  {
    id: 'admin-auditoria',
    titulo: 'Auditoria',
    grupo: 'Painel Admin',
    caminhos: ['/painel-admin/auditoria'],
    resumo: 'Quem fez o quê e quando: entradas, alterações, exclusões e exportações.',
    artigos: [
      {
        titulo: 'Procurar uma alteração',
        texto: 'Filtre por pessoa, ação e período. Cada linha mostra como estava antes e depois.',
      },
    ],
  },
  {
    id: 'admin',
    titulo: 'Painel Admin',
    grupo: 'Painel Admin',
    caminhos: ['/painel-admin', '/painel-admin/:secao'],
    resumo: `${ADMIN_GERAL} Escolha a área no menu do painel.`,
    artigos: [
      {
        titulo: 'Áreas do painel',
        texto:
          'Geral (aviso geral, identidade, listas editáveis, campos personalizados, organização do menu, destaques, visões publicadas), E-mails (fixos, modelos e envio, empresas emissoras, documentos), Regras (prazos e alertas, retenção, confirmação pela filial), Acesso (usuários, cargos) e Sistema (integrações, auditoria, webhooks, Modo TV).',
      },
      {
        titulo: 'Listas editáveis',
        texto:
          'Motivos de venda, tipos de frete, nomes exibidos dos status e os padrões de texto que classificam a NFD. Mudar o nome de um status não muda o que ele significa.',
      },
    ],
  },
];

const regexDoCaminho = (caminho: string) =>
  new RegExp(`^${caminho.replace(/:[^/]+/g, '[^/]+')}/?$`);

/** Ajuda da tela aberta (pelo endereço), ou `null` se a tela não tem ajuda própria. */
export function ajudaDaTela(pathname: string): TelaAjuda | null {
  return (
    TELAS_AJUDA.find((tela) => tela.caminhos.some((c) => regexDoCaminho(c).test(pathname))) ?? null
  );
}
