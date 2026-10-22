import { z } from 'zod';
import { FREQUENCIAS_ALERTA } from './alertas';
import { validarCnpj } from './cnpj';
import { destaquesSchema } from './destaques';
import { documentosConfigSchema } from './documentos-config';
import { avisoGeralSchema } from './aviso-geral';
import { identidadeSchema } from './identidade';
import { organizacaoMenuSchema } from './organizacao-menu';
import { padroesUsuariosSchema } from './padroes-usuarios';
import { statusConfigSchema } from './status-config';
import {
  MENSAGEM_PADRAO_CURTO as padraoCurto,
  MENSAGEM_PADRAO_LONGO as padraoLongo,
  repetidoNosPadroes,
} from './nfe/padroes-classificacao';
import { alertasSchema } from './alertas-config';
import { avisosSininhoSchema } from './avisos-sininho';
import { metasSchema } from './metas';
import { modoTvSchema } from './modo-tv';
import { relatoriosConfigSchema } from './relatorios-config';
import { listaEmailsSchema } from './emails';
import {
  VARIAVEIS_EMAIL_NFD,
  VARIAVEIS_EMAIL_REABERTURA,
  VARIAVEIS_EMAIL_TRANSFERENCIA,
  VARIAVEIS_EMAIL_VENDA,
  variaveisDesconhecidas,
  type ConjuntoVariaveis,
} from './emails/variaveis';
import { usoEmpresasSchema } from './empresas-emissoras';
import { MINIMOS_RETENCAO, prazoSchema } from './retencao';

/**
 * Modo de envio de cada tipo de e-mail (requisitos §10.4): sempre, ou opcional com a caixa
 * "Enviar e-mail" já marcada ou desmarcada.
 */
export const MODOS_ENVIO = ['sempre', 'opcional-marcado', 'opcional-desmarcado'] as const;

export type ModoEnvio = (typeof MODOS_ENVIO)[number];

/** Visuais do e-mail de NFD: "cartoes" (o aprovado nas rodadas de design) e "simples". */
export const VISUAIS_EMAIL_NFD = ['cartoes', 'simples'] as const;

export type VisualEmailNfd = (typeof VISUAIS_EMAIL_NFD)[number];

/** Texto com variáveis (`{fornecedor}`…) dos modelos de e-mail. */
const textoModelo = (padrao: string, conjunto: ConjuntoVariaveis = VARIAVEIS_EMAIL_NFD) =>
  z
    .string()
    .trim()
    .min(1, 'Preencha o texto.')
    .max(500, 'Use no máximo 500 caracteres.')
    .refine((texto) => !variaveisDesconhecidas(texto, conjunto).length, {
      error: (q) =>
        `Variável desconhecida: ${variaveisDesconhecidas(String(q.input), conjunto)
          .map((v) => `{${v}}`)
          .join(', ')}.`,
    })
    .default(padrao);

const modoEnvio = (padrao: ModoEnvio) => z.enum(MODOS_ENVIO).default(padrao);

/** Resposta na conversa da transferência (reagendamento, cancelamento, entrega). */
const respostaTransferencia = (abertura: string) =>
  z
    .object({
      modoEnvio: modoEnvio('opcional-marcado'),
      abertura: textoModelo(abertura, VARIAVEIS_EMAIL_TRANSFERENCIA),
    })
    .prefault({});

/** Venda e reabertura: modo, destinatários além dos e-mails fixos, assunto e abertura. */
const emailMovimentacao = (
  conjunto: ConjuntoVariaveis,
  padrao: { assunto: string; abertura: string },
) =>
  z.object({
    modoEnvio: modoEnvio('opcional-marcado'),
    /** Recebem além dos e-mails fixos marcados com este tipo (Cadastros › E-mails fixos). */
    destinatarios: listaEmailsSchema.default([]),
    modelo: z
      .object({
        assunto: textoModelo(padrao.assunto, conjunto),
        abertura: textoModelo(padrao.abertura, conjunto),
      })
      .prefault({}),
  });

/**
 * Configurações do Painel Admin: cada chave tem valor padrão e validação (requisitos §2).
 * O banco (tabela `configuracoes`) guarda só o que o Admin alterou.
 */
export const configuracoesSchema = {
  /** Sessão (requisitos §5.1 e §17). */
  sessao: z.object({
    /** Minutos sem uso até desconectar (quando "manter conectado" não foi marcado). */
    inatividadeMinutos: z
      .number()
      .int()
      .min(5)
      .max(24 * 60)
      .default(12 * 60),
    /** Se a tela de login oferece "manter conectado". */
    permitirManterConectado: z.boolean().default(true),
    /** Dias que a sessão dura com "manter conectado". */
    manterConectadoDias: z.number().int().min(1).max(90).default(30),
  }),
  /** Padrões dos fornecedores (requisitos §6.3 e §15; valores iniciais da rodada 3b). */
  fornecedores: z.object({
    /** "Incluir contatos do fornecedor em cópia" já marcado nos novos (decidido: desligado). */
    copiaContatosPadrao: z.boolean().default(false),
    /** Freetime: dias de armazenagem sem cobrança. */
    freetimeDias: z.number().int().min(0).max(365).default(15),
  }),
  /** Alerta de nota parada: padrão geral (requisitos §11.2; valores iniciais da rodada 3b). */
  alertaNotaParada: z.object({
    prazoDias: z.number().int().min(1).max(365).default(30),
    frequencia: z.enum(FREQUENCIAS_ALERTA).default('diario'),
  }),
  /**
   * Qual empresa emissora aparece no timbrado, no carimbo e no "local e data" de cada
   * documento (requisitos §6.7; rodada 3b). Valores iniciais na migração das empresas.
   */
  documentosEmpresas: usoEmpresasSchema,
  /**
   * Classificação das notas lidas (requisitos §3.1): a NFD é da Havan (raiz do CNPJ) e o tipo
   * sai do texto das informações complementares. Padrões sem diferenciar maiúsculas e acentos.
   */
  classificacaoNotas: z
    .object({
      raizCnpjHavan: z
        .string()
        .regex(/^\d{8}$/, 'A raiz do CNPJ tem 8 números.')
        .default('79379491'),
      /**
       * CNPJ que emite as NFDs (decidido: a Havan emite sempre pelo mesmo). Emitente das NFDs
       * lançadas à mão sem a chave e base do bloqueio de repetição por nº + série.
       */
      cnpjEmissorNfd: z
        .string()
        .refine(validarCnpj, 'CNPJ inválido. Confira os números.')
        .default('79379491002399'),
      padroesFalta: z
        .array(z.string().trim().min(3, padraoCurto).max(80, padraoLongo))
        .min(1, 'Informe pelo menos um texto para falta.')
        .max(20, 'Use até 20 textos para falta.')
        .default(['acerto de faltas']),
      padroesAvaria: z
        .array(z.string().trim().min(3, padraoCurto).max(80, padraoLongo))
        .min(1, 'Informe pelo menos um texto para avaria.')
        .max(20, 'Use até 20 textos para avaria.')
        .default(['acerto de avarias']),
    })
    .superRefine((valor, ctx) => {
      // Um texto que vale para os dois tipos deixaria a nota sem tipo (o usuário escolheria).
      const repetido = repetidoNosPadroes(valor.padroesFalta, valor.padroesAvaria);
      if (repetido) ctx.addIssue({ code: 'custom', path: ['padroesAvaria'], message: repetido });
    }),
  /**
   * Fotos das notas (requisitos §7 e §17; rodada 7, "Retenção e carimbo das fotos"): o que vai
   * escrito no carimbo e o tamanho de cada foto depois de comprimida no navegador.
   */
  fotos: z.object({
    carimbo: z
      .object({
        dataHora: z.boolean().default(true),
        numeroNota: z.boolean().default(true),
        usuario: z.boolean().default(true),
        fornecedor: z.boolean().default(false),
        filial: z.boolean().default(false),
      })
      .prefault({}),
    tamanhoKb: z.number().int().min(100).max(1000).default(300),
  }),
  /** Meu DANFE (requisitos §4 e §13.5): preço de cada busca na SEFAZ, para o consumo do mês. */
  meuDanfe: z.object({
    custoConsultaCentavos: z.number().int().min(0).max(1000).default(3),
    /**
     * Até quantos dias depois do lançamento manual a tarefa diária ainda busca o XML da nota
     * (requisitos §7.1, "Completar depois"). Decisão do usuário: 10 dias.
     */
    diasBuscandoXmlManual: z
      .number({ error: 'Informe os dias de busca do XML.' })
      .int('Use um número inteiro de dias.')
      .min(1, 'A busca do XML vai de 1 a 60 dias.')
      .max(60, 'A busca do XML vai de 1 a 60 dias.')
      .default(10),
  }),
  /**
   * E-mail de NFD (requisitos §10; rodada 3c, "Modelos e envio"): modo de envio, anexos, limites
   * e os textos do modelo. A tela do Admin para editar entra com "Modelos e envio".
   */
  emailNfd: z.object({
    modoEnvio: z.enum(MODOS_ENVIO).default('sempre'),
    /** Visual do e-mail (requisitos §10.3); os textos do modelo valem para os dois. */
    visual: z.enum(VISUAIS_EMAIL_NFD).default('cartoes'),
    /** Cada tipo de anexo pode ser desligado (requisitos §10.3). */
    anexos: z
      .object({
        fotos: z.boolean().default(true),
        danfe: z.boolean().default(true),
        xml: z.boolean().default(true),
      })
      .prefault({}),
    /** Até quantas notas o e-mail mostra um bloco por nota; acima, a tabela compacta. */
    notasDetalhadas: z.number().int().min(1).max(20).default(5),
    /**
     * Arquivos por mensagem, em MB. O Gmail aceita 25 MB por mensagem e os anexos crescem
     * cerca de um terço ao entrar no e-mail; acima disso o e-mail é dividido em partes.
     */
    limiteAnexosMb: z.number().int().min(1).max(18).default(18),
    modelo: z
      .object({
        /** Variáveis: {tipo}, {fornecedor}, {cnpj}, {qtd_notas}, {notas}, {nf}, {valor_total}, {usuario}, {filial}, {comercial}. */
        assuntoFalta: textoModelo('NFD Falta · {fornecedor} · {notas} · {valor_total}'),
        assuntoAvaria: textoModelo('NFD Avaria · {fornecedor} · {notas} · {valor_total}'),
        assuntoRejeicao: textoModelo('NF rejeitada · {fornecedor} · {nf} · {valor_total}'),
        /** Notas de tipos diferentes no mesmo e-mail. */
        assuntoMisto: textoModelo('Devoluções · {fornecedor} · {notas} · {valor_total}'),
        aberturaUmaNota: textoModelo(
          'Segue a nota de devolução de {fornecedor} lançada hoje. Os arquivos estão em anexo.',
        ),
        aberturaVariasNotas: textoModelo(
          'Seguem as {qtd_notas} notas de devolução de {fornecedor} lançadas hoje. Os arquivos estão em anexo.',
        ),
        /** E-mail enviado depois do lançamento (escolhendo as notas na lista ou no detalhe). */
        aberturaUmaNotaPosterior: textoModelo(
          'Segue a nota de devolução de {fornecedor}. Os arquivos estão em anexo.',
        ),
        aberturaVariasNotasPosterior: textoModelo(
          'Seguem as {qtd_notas} notas de devolução de {fornecedor}. Os arquivos estão em anexo.',
        ),
        /** Vai nas observações quando o e-mail tem NFD de falta (requisitos §8.1). */
        observacaoFalta: textoModelo(
          'Falta: a mercadoria não chegou ao CD da Transben. A nota fica arquivada; se for localizada no depósito, ela volta para o fluxo de devolução e avisamos.',
        ),
        rodape: textoModelo(
          'Enviado pelo RMS · Controle de Devoluções Transben. Em caso de dúvidas, responda este e-mail.',
        ),
      })
      .prefault({}),
  }),
  /**
   * E-mail de transferência (requisitos §9.2, §9.3 e §10.4; rodada 4): modo de envio, cópia aos
   * comerciais e à filial, anexos que já vêm marcados, link da filial e os textos. Reagendamento,
   * cancelamento e entrega respondem na mesma conversa, cada um com seu modo e abertura.
   */
  emailTransferencia: z.object({
    modoEnvio: modoEnvio('opcional-marcado'),
    /** Com filial escolhida, os comerciais do fornecedor vão em cópia. */
    copiaComerciais: z.boolean().default(true),
    /** Com filial escolhida, os e-mails da filial vão em cópia. */
    copiaFilial: z.boolean().default(true),
    /** Anexos que já vêm marcados (o usuário pode desmarcar antes de enviar). */
    anexos: z
      .object({
        danfe: z.boolean().default(true),
        xml: z.boolean().default(true),
        fotos: z.boolean().default(false),
        comunicados: z.boolean().default(true),
      })
      .prefault({}),
    /** O e-mail leva o link para a filial confirmar a entrega (prazo em `confirmacaoFilial`). */
    linkFilial: z.boolean().default(true),
    modelo: z
      .object({
        assunto: textoModelo(
          'Transferência {codigo} · {fornecedor} · {nfds} · {data}',
          VARIAVEIS_EMAIL_TRANSFERENCIA,
        ),
        abertura: textoModelo(
          'Programamos a devolução das notas abaixo. A {filial} fará a entrega ao fornecedor.',
          VARIAVEIS_EMAIL_TRANSFERENCIA,
        ),
        aberturaSemFilial: textoModelo(
          'Programamos a devolução das notas abaixo. A entrega ao fornecedor sai direto da Matriz.',
          VARIAVEIS_EMAIL_TRANSFERENCIA,
        ),
      })
      .prefault({}),
    reagendamento: respostaTransferencia(
      'A entrega desta transferência foi reagendada. Os demais dados continuam iguais.',
    ),
    cancelamento: respostaTransferencia(
      'Esta transferência foi cancelada. As notas voltaram para Pendente e não saem nesta data.',
    ),
    entrega: respostaTransferencia(
      'As notas desta transferência foram entregues ao fornecedor e passaram para Devolvido.',
    ),
  }),
  /** E-mail de baixa para venda (requisitos §8.2 e §10.2). */
  emailVenda: emailMovimentacao(VARIAVEIS_EMAIL_VENDA, {
    assunto: 'Venda · {fornecedor} · {notas} · {valor_venda}',
    abertura: 'As notas abaixo não voltam ao fornecedor: a mercadoria foi vendida.',
  }),
  /** E-mail de reabertura (requisitos §8.3 e §10.2). */
  emailReabertura: emailMovimentacao(VARIAVEIS_EMAIL_REABERTURA, {
    assunto: 'Reabertura · {nf} · {fornecedor}',
    abertura: 'As notas abaixo voltaram para Pendente.',
  }),
  /** Conta do Gmail que envia os e-mails (requisitos §10.1 e §19.2). */
  gmail: z.object({
    /** Nome que aparece como remetente. */
    nomeRemetente: z.string().trim().min(1).max(80).default('Logistica Reversa Transben'),
    /** Limite de e-mails por dia da conta (requisitos §18.2). */
    limiteDiario: z.number().int().min(1).max(2000).default(500),
    /**
     * Dias que a mensagem montada de um e-mail que falhou fica guardada para "Tentar de novo".
     * Depois, a tarefa agendada apaga o arquivo e o reenvio é feito pela nota.
     */
    diasGuardarFalhas: z.number().int().min(1).max(365).default(30),
    /**
     * Ambiente de testes: os e-mails vão só para estes endereços (requisitos §19.2). Sem
     * nenhum, não saem (ficam como simulados).
     */
    destinosAmbienteTestes: listaEmailsSchema.default([]),
  }),
  /**
   * Retenção (requisitos §17 e §19.4; rodada 7, "Retenção e carimbo das fotos"): prazos de guarda
   * em dias, meses ou anos, com os mínimos legais. A limpeza diária apaga as fotos das notas que
   * saíram (devolvidas ou vendidas) há mais que o prazo; os outros prazos entram em uso com as
   * telas deles (comprovantes, relatórios, lixeira).
   */
  retencao: z.object({
    fotos: prazoSchema('Fotos das NFDs', { quantidade: 12, unidade: 'meses' }),
    comprovantes: prazoSchema(
      'Comprovantes de entrega',
      { quantidade: 5, unidade: 'anos' },
      MINIMOS_RETENCAO.comprovantes,
    ),
    xmls: prazoSchema('XMLs das notas', { quantidade: 5, unidade: 'anos' }, MINIMOS_RETENCAO.xmls),
    relatorios: prazoSchema('PDFs de relatórios', { quantidade: 90, unidade: 'dias' }),
    acessos: prazoSchema(
      'Registros de acesso',
      { quantidade: 12, unidade: 'meses' },
      MINIMOS_RETENCAO.acessos,
    ),
    lixeira: prazoSchema('Lixeira', { quantidade: 30, unidade: 'dias' }),
    webhooksEntregas: prazoSchema('Histórico dos webhooks', { quantidade: 90, unidade: 'dias' }),
    /** Avisos do sininho (notificações), lidos ou não. */
    notificacoes: prazoSchema('Notificações', { quantidade: 90, unidade: 'dias' }),
    /** Histórico de envio dos alertas por tipo (último envio de cada tipo). */
    alertasEnvios: prazoSchema('Envios dos alertas', { quantidade: 12, unidade: 'meses' }),
    /**
     * Fotos e comunicados enviados num lançamento que não foi concluído (ficam sem nota): a
     * limpeza diária apaga depois destes dias.
     */
    arquivosNaoLancadosDias: z
      .number({ error: 'Arquivos não lançados: informe os dias.' })
      .int('Arquivos não lançados: use um número inteiro de dias.')
      .min(1, 'Arquivos não lançados: de 1 a 30 dias.')
      .max(30, 'Arquivos não lançados: de 1 a 30 dias.')
      .default(2),
    /**
     * XMLs de notas lidas (no lançamento) que nunca foram lançadas: a limpeza diária apaga depois
     * destes dias. Não são documentos da empresa; o prazo fiscal vale só para as notas lançadas.
     */
    xmlsNaoLancadosDias: z
      .number({ error: 'XMLs de notas não lançadas: informe os dias.' })
      .int('XMLs de notas não lançadas: use um número inteiro de dias.')
      .min(1, 'XMLs de notas não lançadas: de 1 a 30 dias.')
      .max(30, 'XMLs de notas não lançadas: de 1 a 30 dias.')
      .default(2),
  }),
  /**
   * Destaques globais (requisitos §17; rodada 7, "Visões e destaques"): regras de cor nas listas
   * de notas, iguais para todos. A primeira regra ativa que bater vale.
   */
  destaques: destaquesSchema,
  /**
   * Tipos de frete da transferência (requisitos §9.1, lista editável no Admin, §17): escolhido a
   * cada transferência. Os que exigem valor pedem o frete digitado (calculado em outro sistema).
   */
  tiposFrete: z.object({
    tipos: z
      .array(
        z.object({
          nome: z.string().trim().min(1, 'Dê um nome ao tipo de frete.').max(40),
          exigeValor: z.boolean().default(false),
          /** Conta como "cobrado" no relatório por tipo de frete (Cortesia não). */
          cobrado: z.boolean().default(true),
        }),
      )
      .min(1, 'Deixe pelo menos um tipo de frete.')
      .max(20)
      .refine((tipos) => new Set(tipos.map((t) => t.nome.toLowerCase())).size === tipos.length, {
        message: 'Há tipos de frete com o mesmo nome.',
      })
      .default([
        { nome: 'Tabela', exigeValor: false, cobrado: true },
        { nome: 'Valor + ICMS', exigeValor: true, cobrado: true },
        { nome: 'Valor', exigeValor: true, cobrado: true },
        { nome: 'Cortesia', exigeValor: false, cobrado: false },
      ]),
  }),

  /** Motivos da baixa para venda (requisitos §8.2, lista editável no Admin). */
  motivosVenda: z.object({
    motivos: z
      .array(z.string().trim().min(3, 'Escreva o motivo da venda.').max(80))
      .min(1, 'Deixe pelo menos um motivo de venda.')
      .max(30)
      .default([
        'Autorizada pelo fornecedor',
        'Não compensa devolver',
        'Fornecedor vai emitir débito',
      ]),
  }),

  /**
   * Confirmação de entrega pela filial, por link (requisitos §9.4 e §17): tudo configurável.
   */
  confirmacaoFilial: z.object({
    /** O e-mail da transferência leva o link. */
    ligado: z.boolean().default(true),
    /** Dias até o link expirar, contados da criação. */
    expiraDias: z.number().int().min(1).max(90).default(7),
    /** Lembrete à filial: dias depois da data agendada (0 = sem lembrete). */
    lembreteDiasDepois: z.number().int().min(0).max(30).default(2),
    /** Repete o lembrete a cada N dias enquanto não confirmar (0 = não repete). */
    repetirLembreteDias: z.number().int().min(0).max(30).default(0),
    /** Fotos exigidas na confirmação (canhoto e comunicado juntos). */
    minimoFotos: z.number().int().min(0).max(10).default(1),
    /** A confirmação fica aguardando a validação de um usuário da Matriz. */
    exigeValidacao: z.boolean().default(true),
    /**
     * Cargos que validam a confirmação. Vazio = quem tem a permissão "Registrar entrega".
     */
    cargosValidam: z.array(z.number().int().positive()).max(50).default([]),
  }),

  /**
   * Visual dos documentos impressos (requisitos §12 e §17): papel timbrado e texto do comunicado,
   * e as etiquetas (Zebra ou A4, tamanho, resolução e conteúdo). Ver `documentos-config.ts`.
   */
  documentos: documentosConfigSchema,

  /** Aviso geral e manutenção agendada (requisitos §17; rodada 7). Ver `aviso-geral.ts`. */
  avisoGeral: avisoGeralSchema,

  /** Identidade do sistema e formato de dados (requisitos §17; rodada 3c). Ver `identidade.ts`. */
  identidade: identidadeSchema,

  /** Organização do menu para todos (requisitos §17; rodada 7). Ver `organizacao-menu.ts`. */
  organizacaoMenu: organizacaoMenuSchema,

  /** Padrões das preferências dos usuários novos e travas (requisitos §16 e §17). Ver `padroes-usuarios.ts`. */
  padroesUsuarios: padroesUsuariosSchema,

  /** Nomes exibidos e cores dos status (requisitos §17, "Listas editáveis"). Ver `status-config.ts`. */
  status: statusConfigSchema,

  /** Alertas por tipo (requisitos §11.1 e §11.2). Ver `alertas-config.ts`. */
  alertas: alertasSchema,

  /** Quem recebe cada aviso do sininho (padrão por permissão ou lista). Ver `avisos-sininho.ts`. */
  avisosSininho: avisosSininhoSchema,

  /** Metas e conquistas (requisitos §13.4). Ver `metas.ts`. */
  metas: metasSchema,

  /** Modo TV: painéis, intervalo e opções (requisitos §13.6). Ver `modo-tv.ts`. */
  modoTv: modoTvSchema,

  /** Relatórios em PDF: geradores e agendamentos (requisitos §12). Ver `relatorios-config.ts`. */
  relatorios: relatoriosConfigSchema,
} as const;

export type ChaveConfiguracao = keyof typeof configuracoesSchema;

export type Configuracao<C extends ChaveConfiguracao> = z.infer<(typeof configuracoesSchema)[C]>;

/**
 * Lê o valor gravado com os padrões preenchidos. Valor gravado inválido
 * (ex.: de uma versão antiga) volta ao padrão em vez de quebrar o sistema.
 */
export function resolverConfiguracao<C extends ChaveConfiguracao>(
  chave: C,
  gravado: unknown,
): Configuracao<C> {
  const schema = configuracoesSchema[chave];
  const resultado = schema.safeParse(gravado ?? {});
  return (resultado.success ? resultado.data : schema.parse({})) as Configuracao<C>;
}
