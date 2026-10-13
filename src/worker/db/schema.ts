// Schema do banco (Drizzle). Único lugar onde as tabelas são definidas (CLAUDE.md §6).
// As migrações em migrations/ são geradas a partir daqui com `npm run db:generate`.
//
// Convenções: id inteiro autoincremental; datas em milissegundos desde 1970 (UTC);
// listas e objetos guardados como JSON em colunas de texto.

import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';
import { TIPOS_NOTA } from '../../shared/alertas';
import { CATEGORIAS_ARQUIVO } from '../../shared/arquivos';
import { SITUACOES_EMAIL, TIPOS_EMAIL } from '../../shared/emails/envio';
import type { TipoEmailFixo } from '@/shared/emails-fixos';
import type { AlertaFornecedor } from '@/shared/fornecedores';
import type { ItemNota } from '@/shared/nfe/ler-xml';
import { STATUS_NOTA } from '../../shared/notas';
import type { Permissao } from '@/shared/permissoes';
import { ALCANCES_VISAO, LAYOUTS_VISAO, TELAS_VISAO, type FiltrosVisao } from '../../shared/visoes';

const agora = sql`(unixepoch('subsec') * 1000)`;

const criadoEm = () => integer('criado_em', { mode: 'timestamp_ms' }).notNull().default(agora);
const atualizadoEm = () =>
  integer('atualizado_em', { mode: 'timestamp_ms' }).notNull().default(agora);

/** Cargos criados pelo Admin, com as permissões marcadas (requisitos §5.2). */
export const cargos = sqliteTable(
  'cargos',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    nome: text('nome').notNull(),
    permissoes: text('permissoes', { mode: 'json' }).$type<Permissao[]>().notNull().default([]),
    /** Cargo Administrador: não pode ser excluído nem perder permissões. */
    protegido: integer('protegido', { mode: 'boolean' }).notNull().default(false),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [uniqueIndex('cargos_nome_unico').on(sql`lower(${t.nome})`)],
);

/** Usuários cadastrados pelo Admin. O login é só com Google (requisitos §5.1). */
export const usuarios = sqliteTable(
  'usuarios',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    /** Sempre gravado em minúsculas. */
    email: text('email').notNull(),
    nome: text('nome').notNull(),
    /** Foto do Google; apagada quando o usuário é desativado (requisitos §19.4). */
    fotoUrl: text('foto_url'),
    cargoId: integer('cargo_id')
      .notNull()
      .references(() => cargos.id),
    ativo: integer('ativo', { mode: 'boolean' }).notNull().default(true),
    /** Chave da imagem da assinatura no R2 (requisitos §6.5). */
    assinaturaArquivo: text('assinatura_arquivo'),
    /** Preferências pessoais (requisitos §16); o que faltar vem do padrão do Admin. */
    preferencias: text('preferencias', { mode: 'json' })
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    ultimoAcessoEm: integer('ultimo_acesso_em', { mode: 'timestamp_ms' }),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [
    uniqueIndex('usuarios_email_unico').on(t.email),
    index('usuarios_cargo').on(t.cargoId),
    check('usuarios_email_minusculo', sql`${t.email} = lower(${t.email})`),
  ],
);

/**
 * Sessões abertas. O navegador guarda o token; aqui fica só o hash (SHA-256).
 * Desativar o usuário apaga as sessões dele (requisitos §5.1).
 */
export const sessoes = sqliteTable(
  'sessoes',
  {
    tokenHash: text('token_hash').primaryKey(),
    usuarioId: integer('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    manterConectado: integer('manter_conectado', { mode: 'boolean' }).notNull().default(false),
    criadaEm: integer('criada_em', { mode: 'timestamp_ms' }).notNull().default(agora),
    ultimoUsoEm: integer('ultimo_uso_em', { mode: 'timestamp_ms' }).notNull().default(agora),
    expiraEm: integer('expira_em', { mode: 'timestamp_ms' }).notNull(),
    userAgent: text('user_agent'),
  },
  (t) => [index('sessoes_usuario').on(t.usuarioId), index('sessoes_expira').on(t.expiraEm)],
);

/**
 * Configurações do Painel Admin, uma linha por chave (requisitos §2 e §17).
 * Os valores padrão e a validação de cada chave ficam no código, não no banco.
 */
export const configuracoes = sqliteTable('configuracoes', {
  chave: text('chave').primaryKey(),
  valor: text('valor', { mode: 'json' }).$type<unknown>().notNull(),
  atualizadoEm: atualizadoEm(),
  atualizadoPor: integer('atualizado_por').references(() => usuarios.id),
});

/**
 * Auditoria: quem fez o quê e quando, com valor anterior e novo (requisitos §2, §14, §19.4).
 * Guarda e-mail e nome da pessoa no registro para o histórico continuar legível
 * mesmo depois de o usuário ser desativado, e para tentativas de acesso não autorizado.
 */
export const auditoria = sqliteTable(
  'auditoria',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    ocorridoEm: integer('ocorrido_em', { mode: 'timestamp_ms' }).notNull().default(agora),
    usuarioId: integer('usuario_id').references(() => usuarios.id),
    usuarioEmail: text('usuario_email'),
    usuarioNome: text('usuario_nome'),
    /** Ex.: `acesso.negado`, `configuracao.alterada`, `usuario.desativado`. */
    acao: text('acao').notNull(),
    /** Tipo do registro afetado (ex.: `usuario`, `cargo`, `configuracao`). */
    entidade: text('entidade'),
    entidadeId: text('entidade_id'),
    antes: text('antes', { mode: 'json' }).$type<unknown>(),
    depois: text('depois', { mode: 'json' }).$type<unknown>(),
    ip: text('ip'),
  },
  (t) => [
    index('auditoria_ocorrido').on(t.ocorridoEm),
    index('auditoria_usuario').on(t.usuarioId),
    index('auditoria_entidade').on(t.entidade, t.entidadeId),
    index('auditoria_acao').on(t.acao),
  ],
);

/**
 * Filiais da Transben (requisitos §6.1). Inativar em vez de excluir, para preservar o
 * histórico. Só uma filial pode ser a Matriz.
 */
export const filiais = sqliteTable(
  'filiais',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    /** Ex.: F3. */
    codigo: text('codigo').notNull(),
    nome: text('nome').notNull(),
    /** Só dígitos. */
    cnpj: text('cnpj').notNull(),
    endereco: text('endereco').notNull().default(''),
    cidade: text('cidade').notNull(),
    uf: text('uf').notNull(),
    /** Recebem em cópia os e-mails de transferência para esta filial. */
    emails: text('emails', { mode: 'json' }).$type<string[]>().notNull().default([]),
    matriz: integer('matriz', { mode: 'boolean' }).notNull().default(false),
    ativa: integer('ativa', { mode: 'boolean' }).notNull().default(true),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [
    uniqueIndex('filiais_codigo_unico').on(sql`lower(${t.codigo})`),
    uniqueIndex('filiais_cnpj_unico').on(t.cnpj),
    uniqueIndex('filiais_uma_matriz')
      .on(t.matriz)
      .where(sql`${t.matriz} = 1`),
  ],
);

/** Comerciais: pessoas da Transben que atendem fornecedores (requisitos §6.2). */
export const comerciais = sqliteTable(
  'comerciais',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    nome: text('nome').notNull(),
    /** Sempre em minúsculas. */
    email: text('email').notNull(),
    ativo: integer('ativo', { mode: 'boolean' }).notNull().default(true),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [
    uniqueIndex('comerciais_email_unico').on(t.email),
    check('comerciais_email_minusculo', sql`${t.email} = lower(${t.email})`),
  ],
);

/**
 * Fornecedores: um cadastro por CNPJ (requisitos §6.3). Nasce da primeira NFD (dados do XML)
 * ou no cadastro manual. Fica "cadastro incompleto" enquanto faltar filial ou e-mails.
 */
export const fornecedores = sqliteTable(
  'fornecedores',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    /** Só dígitos. */
    cnpj: text('cnpj').notNull(),
    /** 8 primeiros dígitos: agrupa as unidades da mesma empresa. */
    raizCnpj: text('raiz_cnpj').notNull(),
    razaoSocial: text('razao_social').notNull(),
    inscricaoEstadual: text('inscricao_estadual').notNull().default(''),
    endereco: text('endereco').notNull().default(''),
    cidade: text('cidade').notNull().default(''),
    uf: text('uf').notNull().default(''),
    /** Código do fornecedor na Havan (vem do infCpl da NFD). */
    codigoHavan: text('codigo_havan').notNull().default(''),
    filialId: integer('filial_id').references(() => filiais.id),
    /** Contatos do fornecedor, sem classificação por tipo. */
    emails: text('emails', { mode: 'json' }).$type<string[]>().notNull().default([]),
    copiaContatos: integer('copia_contatos', { mode: 'boolean' }).notNull().default(false),
    /** Freetime próprio; null = padrão geral. */
    freetimeDias: integer('freetime_dias'),
    /** Alerta de nota parada próprio; campos null herdam o padrão geral. */
    alerta: text('alerta', { mode: 'json' })
      .$type<AlertaFornecedor>()
      .notNull()
      .default({ desligado: false, prazoDias: null, prazoPorTipo: null, frequencia: null }),
    ativo: integer('ativo', { mode: 'boolean' }).notNull().default(true),
    /** `nfd`: criado automaticamente; `manual`: digitado (a 1ª NFD atualiza com o XML). */
    origem: text('origem', { enum: ['nfd', 'manual'] }).notNull(),
    /** Número da NFD que criou o cadastro (quando `origem = nfd`). */
    criadoPorNfd: text('criado_por_nfd'),
    /** Já recebeu dados de algum XML (trava os dados da nota fiscal). */
    dadosDoXml: integer('dados_do_xml', { mode: 'boolean' }).notNull().default(false),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [
    uniqueIndex('fornecedores_cnpj_unico').on(t.cnpj),
    index('fornecedores_raiz').on(t.raizCnpj),
    index('fornecedores_filial').on(t.filialId),
    index('fornecedores_codigo_havan').on(t.codigoHavan),
  ],
);

/** Comerciais que atendem cada fornecedor (vários para vários; requisitos §6.2). */
export const fornecedoresComerciais = sqliteTable(
  'fornecedores_comerciais',
  {
    fornecedorId: integer('fornecedor_id')
      .notNull()
      .references(() => fornecedores.id, { onDelete: 'cascade' }),
    comercialId: integer('comercial_id')
      .notNull()
      .references(() => comerciais.id),
  },
  (t) => [
    primaryKey({ columns: [t.fornecedorId, t.comercialId] }),
    index('fornecedores_comerciais_comercial').on(t.comercialId),
  ],
);

/** E-mails fixos: lista interna que recebe os e-mails do sistema (requisitos §6.4; rodada 3b). */
export const emailsFixos = sqliteTable(
  'emails_fixos',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    /** Sempre em minúsculas. */
    email: text('email').notNull(),
    descricao: text('descricao').notNull().default(''),
    /** Tipos de e-mail em que este endereço entra. */
    tipos: text('tipos', { mode: 'json' }).$type<TipoEmailFixo[]>().notNull().default([]),
    ativo: integer('ativo', { mode: 'boolean' }).notNull().default(true),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [
    uniqueIndex('emails_fixos_email_unico').on(t.email),
    check('emails_fixos_email_minusculo', sql`${t.email} = lower(${t.email})`),
  ],
);

/**
 * Empresas emissoras: dados que aparecem nos documentos (requisitos §6.7). Qual empresa vai
 * em cada parte de cada documento fica na configuração `documentosEmpresas`.
 */
export const empresasEmissoras = sqliteTable(
  'empresas_emissoras',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    razaoSocial: text('razao_social').notNull(),
    /** Ex.: "Matriz financeira". */
    papel: text('papel').notNull().default(''),
    /** Só dígitos. */
    cnpj: text('cnpj').notNull(),
    inscricaoEstadual: text('inscricao_estadual').notNull().default(''),
    endereco: text('endereco').notNull().default(''),
    cidade: text('cidade').notNull(),
    uf: text('uf').notNull(),
    telefone: text('telefone').notNull().default(''),
    email: text('email').notNull().default(''),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [uniqueIndex('empresas_emissoras_cnpj_unico').on(t.cnpj)],
);

/**
 * XML de cada nota lida, pela chave de acesso. Guardado para nunca consultar a mesma chave
 * duas vezes no Meu DANFE (requisitos §4).
 */
export const xmlsNotas = sqliteTable('xmls_notas', {
  chave: text('chave').primaryKey(),
  xml: text('xml').notNull(),
  origem: text('origem', { enum: ['meu-danfe', 'upload'] }).notNull(),
  obtidoEm: integer('obtido_em', { mode: 'timestamp_ms' }).notNull().default(agora),
  obtidoPor: integer('obtido_por').references(() => usuarios.id),
});

/**
 * Cada chamada ao Meu DANFE: base do consumo e do custo no Painel Admin (requisitos §13.5)
 * e do intervalo mínimo entre consultas da mesma chave (requisitos §4).
 */
export const consultasMeuDanfe = sqliteTable(
  'consultas_meu_danfe',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    chave: text('chave').notNull(),
    /** `obter-xml` (grátis) ou `buscar-sefaz` (paga). */
    operacao: text('operacao', { enum: ['obter-xml', 'buscar-sefaz'] }).notNull(),
    /** Ex.: `xml`, `nao-esta-na-conta`, `WAITING`, `OK`, `NOT_FOUND`, `sem-saldo`. */
    resultado: text('resultado').notNull(),
    /** Busca na SEFAZ cobrada (R$ 0,03; só a primeira de cada chave). */
    cobrada: integer('cobrada', { mode: 'boolean' }).notNull().default(false),
    realizadaEm: integer('realizada_em', { mode: 'timestamp_ms' }).notNull().default(agora),
    usuarioId: integer('usuario_id').references(() => usuarios.id),
  },
  (t) => [
    index('consultas_meu_danfe_chave').on(t.chave, t.realizadaEm),
    index('consultas_meu_danfe_data').on(t.realizadaEm),
  ],
);

/** Cada lançamento: as notas lidas juntas, com um e-mail por fornecedor (requisitos §7). */
export const lancamentos = sqliteTable(
  'lancamentos',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    usuarioId: integer('usuario_id')
      .notNull()
      .references(() => usuarios.id),
    criadoEm: criadoEm(),
  },
  (t) => [index('lancamentos_data').on(t.criadoEm)],
);

/**
 * Notas de retorno (requisitos §3 e §8): NFD de falta ou avaria, ou a própria NF de venda
 * na rejeição. Uma chave de acesso só é lançada uma vez.
 */
export const notas = sqliteTable(
  'notas',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    lancamentoId: integer('lancamento_id')
      .notNull()
      .references(() => lancamentos.id),
    /** null só no lançamento manual sem chave. */
    chave: text('chave'),
    /** `nfd` (falta, avaria) ou `nf-venda` (rejeição). */
    documento: text('documento', { enum: ['nfd', 'nf-venda'] }).notNull(),
    tipo: text('tipo', { enum: TIPOS_NOTA }).notNull(),
    status: text('status', { enum: STATUS_NOTA }).notNull(),
    numero: integer('numero').notNull(),
    serie: integer('serie').notNull(),
    emissao: integer('emissao', { mode: 'timestamp_ms' }).notNull(),
    /** Quem emitiu a nota (Havan na NFD; o fornecedor na rejeição). Só dígitos. */
    cnpjEmitente: text('cnpj_emitente').notNull(),
    fornecedorId: integer('fornecedor_id')
      .notNull()
      .references(() => fornecedores.id),
    /** NF de venda original (na rejeição, a própria nota). */
    /** No lançamento manual, chave e série podem faltar. */
    nfOrigem: text('nf_origem', { mode: 'json' }).$type<{
      chave: string | null;
      numero: number;
      serie: number | null;
      cnpjEmitente: string;
    } | null>(),
    /** O CNPJ da NF de origem bate com o fornecedor. */
    fornecedorConfere: integer('fornecedor_confere', { mode: 'boolean' }).notNull().default(true),
    /** Da NFD (XML) ou, na rejeição, digitado do papel como está escrito. */
    motivo: text('motivo').notNull().default(''),
    /** % devolvido da NF original (só informativo). */
    percentualDevolvido: real('percentual_devolvido'),
    itens: text('itens', { mode: 'json' }).$type<ItemNota[]>().notNull().default([]),
    volumes: integer('volumes').notNull().default(0),
    especie: text('especie').notNull().default(''),
    pesoBruto: real('peso_bruto').notNull().default(0),
    pesoLiquido: real('peso_liquido').notNull().default(0),
    modalidadeFrete: text('modalidade_frete').notNull().default(''),
    /** Valor total em centavos (sem erro de arredondamento nas somas). */
    valorCentavos: integer('valor_centavos').notNull(),
    pallets: integer('pallets'),
    observacoes: text('observacoes').notNull().default(''),
    /** Lançada sem XML (requisitos §7.1). */
    manual: integer('manual', { mode: 'boolean' }).notNull().default(false),
    /** Nota manual já conferida com o XML ("Completar com o XML"; rodada 3a, tela 6). */
    xmlConferidoEm: integer('xml_conferido_em', { mode: 'timestamp_ms' }),
    criadoPor: integer('criado_por')
      .notNull()
      .references(() => usuarios.id),
    /** Entrada da nota: base dos dias em armazenagem. */
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [
    uniqueIndex('notas_chave_unica')
      .on(t.chave)
      .where(sql`${t.chave} is not null`),
    index('notas_numero').on(t.cnpjEmitente, t.numero, t.serie),
    index('notas_status').on(t.status),
    index('notas_fornecedor').on(t.fornecedorId),
    index('notas_lancamento').on(t.lancamentoId),
    index('notas_data').on(t.criadoEm),
  ],
);

/**
 * Arquivos guardados no R2 (fotos e comunicado de retorno). São enviados antes do lançamento
 * (sem nota) e ligados à nota quando ela é lançada.
 */
export const arquivos = sqliteTable(
  'arquivos',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    /** Caminho do objeto no R2. */
    chaveR2: text('chave_r2').notNull(),
    categoria: text('categoria', { enum: CATEGORIAS_ARQUIVO }).notNull(),
    nome: text('nome').notNull(),
    tipo: text('tipo').notNull(),
    tamanho: integer('tamanho').notNull(),
    /** null até a nota ser lançada. */
    notaId: integer('nota_id').references(() => notas.id),
    enviadoPor: integer('enviado_por')
      .notNull()
      .references(() => usuarios.id),
    enviadoEm: integer('enviado_em', { mode: 'timestamp_ms' }).notNull().default(agora),
  },
  (t) => [
    uniqueIndex('arquivos_chave_r2_unica').on(t.chaveR2),
    index('arquivos_nota').on(t.notaId),
    index('arquivos_sem_nota').on(t.enviadoPor, t.notaId),
  ],
);

/**
 * Chaves das integrações (Meu DANFE; depois PDFShift, Gmail), cadastradas no Painel Admin
 * (requisitos §2 e §17): o valor fica criptografado e a tela mostra só os 4 últimos.
 */
export const integracoes = sqliteTable('integracoes', {
  /** Ex.: `meu-danfe`. */
  servico: text('servico').primaryKey(),
  valorCifrado: text('valor_cifrado').notNull(),
  ultimos4: text('ultimos4').notNull(),
  atualizadoEm: atualizadoEm(),
  atualizadoPor: integer('atualizado_por').references(() => usuarios.id),
});

/**
 * E-mails enviados pelo sistema (requisitos §10): uma linha por mensagem. O e-mail grande sai
 * em partes na mesma conversa; cada parte é uma linha, ligada à primeira por `principal_id`.
 * A mensagem montada fica no R2 até sair (ou até a limpeza, se falhou); o HTML fica guardado
 * para consulta.
 */
export const emails = sqliteTable(
  'emails',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    /** Tipo de e-mail (por enquanto, o de NFD). */
    tipo: text('tipo', { enum: TIPOS_EMAIL }).notNull(),
    lancamentoId: integer('lancamento_id').references(() => lancamentos.id),
    fornecedorId: integer('fornecedor_id').references(() => fornecedores.id),
    /**
     * Mensagem a que esta responde, na mesma conversa: nas partes 2 em diante, a parte 1; num
     * reenvio "na mesma conversa" (rodada 7), a parte 1 do e-mail anterior. null = conversa nova.
     * Só sai depois dela, com o mesmo `gmail_thread_id`.
     */
    principalId: integer('principal_id'),
    parte: integer('parte').notNull().default(1),
    totalPartes: integer('total_partes').notNull().default(1),
    assunto: text('assunto').notNull(),
    /** Destinatários de fato (no ambiente de testes, os do redirecionamento). */
    para: text('para', { mode: 'json' }).$type<string[]>().notNull().default([]),
    copia: text('copia', { mode: 'json' }).$type<string[]>().notNull().default([]),
    /** Ambiente de testes: para quem iria (não recebem). */
    destinatariosReais: text('destinatarios_reais', { mode: 'json' }).$type<string[] | null>(),
    /** `real`: pelo Gmail; `simulado`: registrado sem sair (testes e computador local). */
    modo: text('modo', { enum: ['real', 'simulado'] }).notNull(),
    situacao: text('situacao', { enum: SITUACOES_EMAIL }).notNull(),
    agendadoPara: integer('agendado_para', { mode: 'timestamp_ms' }),
    enviadoEm: integer('enviado_em', { mode: 'timestamp_ms' }),
    /** Quantos arquivos de cada tipo foram anexados. */
    anexos: text('anexos', { mode: 'json' })
      .$type<{ fotos: number; comunicados: number; danfes: number; xmls: number }>()
      .notNull()
      .default({ fotos: 0, comunicados: 0, danfes: 0, xmls: 0 }),
    /** Tamanho da mensagem montada, em bytes. */
    tamanho: integer('tamanho'),
    /** Separador MIME combinado com o navegador, que monta os anexos. */
    separador: text('separador').notNull(),
    /** Cabeçalho Message-ID (as partes seguintes respondem a ele). */
    messageId: text('message_id').notNull(),
    gmailId: text('gmail_id'),
    gmailThreadId: text('gmail_thread_id'),
    /** Motivo da falha, pronto para a tela. */
    erro: text('erro'),
    /**
     * Quando a tarefa agendada apagou do R2 a mensagem montada de um e-mail que falhou e não foi
     * reenviado (configuração `gmail.diasGuardarFalhas`). Depois disso, o reenvio é pela nota.
     */
    mensagemApagadaEm: integer('mensagem_apagada_em', { mode: 'timestamp_ms' }),
    criadoPor: integer('criado_por')
      .notNull()
      .references(() => usuarios.id),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [
    index('emails_lancamento').on(t.lancamentoId),
    index('emails_situacao').on(t.situacao, t.agendadoPara),
    index('emails_enviado').on(t.enviadoEm),
    index('emails_principal').on(t.principalId),
  ],
);

/** Notas de cada e-mail (o e-mail de NFD leva as notas de um fornecedor). */
export const emailsNotas = sqliteTable(
  'emails_notas',
  {
    emailId: integer('email_id')
      .notNull()
      .references(() => emails.id, { onDelete: 'cascade' }),
    notaId: integer('nota_id')
      .notNull()
      .references(() => notas.id),
  },
  (t) => [primaryKey({ columns: [t.emailId, t.notaId] }), index('emails_notas_nota').on(t.notaId)],
);

/**
 * Visões salvas (requisitos §16.2): filtros, colunas e ordenação com nome. Quem criou é o dono;
 * publicar para um cargo ou para todos exige a permissão "Publicar visões" (§5.2).
 */
export const visoes = sqliteTable(
  'visoes',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    nome: text('nome').notNull(),
    /** Tela da visão (por enquanto só a lista de notas). */
    tela: text('tela', { enum: TELAS_VISAO }).notNull().default('notas'),
    donoId: integer('dono_id')
      .notNull()
      .references(() => usuarios.id),
    filtros: text('filtros', { mode: 'json' }).$type<FiltrosVisao>().notNull(),
    layout: text('layout', { enum: LAYOUTS_VISAO }).notNull().default('tabela'),
    alcance: text('alcance', { enum: ALCANCES_VISAO }).notNull().default('eu'),
    /** Cargo que vê, quando o alcance é "cargo". Se o cargo for excluído, só o dono vê. */
    cargoId: integer('cargo_id').references(() => cargos.id, { onDelete: 'set null' }),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [index('visoes_dono').on(t.donoId), index('visoes_alcance').on(t.alcance)],
);

/**
 * Ajustes de cada pessoa nas visões que vê (dela ou publicadas): ordem das abas, se aparece
 * como aba, se fica nos favoritos do menu e se é a visão inicial da lista.
 * Sem linha, vale o padrão (aba visível, no fim, sem favorito, não inicial).
 */
export const visoesUsuarios = sqliteTable(
  'visoes_usuarios',
  {
    visaoId: integer('visao_id')
      .notNull()
      .references(() => visoes.id, { onDelete: 'cascade' }),
    usuarioId: integer('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    ordem: integer('ordem'),
    mostrarComoAba: integer('mostrar_como_aba', { mode: 'boolean' }).notNull().default(true),
    favorito: integer('favorito', { mode: 'boolean' }).notNull().default(false),
    inicial: integer('inicial', { mode: 'boolean' }).notNull().default(false),
  },
  (t) => [
    primaryKey({ columns: [t.usuarioId, t.visaoId] }),
    index('visoes_usuarios_visao').on(t.visaoId),
  ],
);
