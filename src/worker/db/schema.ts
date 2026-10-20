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
  type AnySQLiteColumn,
} from 'drizzle-orm/sqlite-core';
import { TIPOS_NOTA } from '../../shared/alertas';
import { CATEGORIAS_ARQUIVO } from '../../shared/arquivos';
import { ENTIDADES_COMENTARIO } from '../../shared/comentarios';
import { STATUS_CONFERENCIA } from '../../shared/conferencia';
import { SITUACOES_EMAIL, TIPOS_EMAIL } from '../../shared/emails/envio';
import type { TipoEmailFixo } from '@/shared/emails-fixos';
import type { AlertaFornecedor } from '@/shared/fornecedores';
import type { ItemNota } from '@/shared/nfe/ler-xml';
import { STATUS_NOTA } from '../../shared/notas';
import type { Permissao } from '@/shared/permissoes';
import {
  SITUACOES_CONFIRMACAO,
  STATUS_TRANSFERENCIA,
  TIPOS_COMPROVANTE,
} from '../../shared/transferencias';
import { ALCANCES_VISAO, LAYOUTS_VISAO, TELAS_VISAO, type FiltrosVisao } from '../../shared/visoes';
import { SITUACOES_ENTREGA } from '../../shared/webhooks';

const agora = sql`(unixepoch('subsec') * 1000)`;

/**
 * Valores dos campos personalizados de um registro, pela chave do id do campo (texto). Lista
 * guarda a opção escolhida; sim/não, boolean; data, `AAAA-MM-DD`; número, number.
 */
export type ValoresCamposPersonalizados = Record<string, string | number | boolean | null>;

const criadoEm = () => integer('criado_em', { mode: 'timestamp_ms' }).notNull().default(agora);
const atualizadoEm = () =>
  integer('atualizado_em', { mode: 'timestamp_ms' }).notNull().default(agora);

/**
 * Lixeira (requisitos §14; rodada 4, "Lixeira"): o registro excluído fica com a data, quem
 * excluiu e o motivo, some das telas e volta ao restaurar. A limpeza diária apaga de vez depois
 * do prazo `retencao.lixeira`. Toda consulta das telas filtra `excluido_em is null`.
 */
const colunasLixeira = () => ({
  excluidoEm: integer('excluido_em', { mode: 'timestamp_ms' }),
  excluidoPor: integer('excluido_por').references((): AnySQLiteColumn => usuarios.id),
  motivoExclusao: text('motivo_exclusao').notNull().default(''),
});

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
    /**
     * Movimento do período no dashboard e nos relatórios (Fase 3): conta ações como
     * `nota.devolvida`, `nota.vendida`, `nota.arquivada` e `nota.reaberta` num intervalo de datas.
     */
    index('auditoria_acao_data').on(t.acao, t.ocorridoEm),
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
    /** Valores dos campos personalizados (requisitos §17), pelo id do campo. */
    camposPersonalizados: text('campos_personalizados', { mode: 'json' })
      .$type<ValoresCamposPersonalizados>()
      .notNull()
      .default({}),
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
    /** Baixa para venda (requisitos §8.2): a venda em que a nota saiu. Limpa na reabertura. */
    vendaId: integer('venda_id').references((): AnySQLiteColumn => vendas.id),
    /**
     * Saída da nota (devolvida ou vendida): fim dos dias em armazenagem (requisitos §8).
     * Limpa na reabertura.
     */
    saidaEm: integer('saida_em', { mode: 'timestamp_ms' }),
    ...colunasLixeira(),
    /** Nota manual já conferida com o XML ("Completar com o XML"; rodada 3a, tela 6). */
    xmlConferidoEm: integer('xml_conferido_em', { mode: 'timestamp_ms' }),
    /** Valores dos campos personalizados (requisitos §17), pelo id do campo. */
    camposPersonalizados: text('campos_personalizados', { mode: 'json' })
      .$type<ValoresCamposPersonalizados>()
      .notNull()
      .default({}),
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
    index('notas_venda').on(t.vendaId),
    index('notas_excluido').on(t.excluidoEm),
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
    ...colunasLixeira(),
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
    /**
     * Transferência do e-mail (transferência, reagendamento, cancelamento e entrega, todos na
     * mesma conversa; requisitos §9.2 e §9.3).
     */
    transferenciaId: integer('transferencia_id').references(
      (): AnySQLiteColumn => transferencias.id,
    ),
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
    index('emails_transferencia').on(t.transferenciaId),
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

/**
 * Transferências (requisitos §9; rodada 4): notas de um fornecedor que saem da Matriz para a
 * filial entregar. Reagendamentos, cancelamento, entrega, protocolo e conferência ficam na
 * linha do tempo (auditoria com `entidade = 'transferencia'`).
 */
export const transferencias = sqliteTable(
  'transferencias',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    fornecedorId: integer('fornecedor_id')
      .notNull()
      .references(() => fornecedores.id),
    status: text('status', { enum: STATUS_TRANSFERENCIA }).notNull().default('em-transferencia'),
    /** Nome do tipo de frete escolhido (lista `tiposFrete` do Admin), como estava na criação. */
    tipoFrete: text('tipo_frete').notNull(),
    /** Digitado quando o tipo de frete exige (calculado em outro sistema). */
    freteCentavos: integer('frete_centavos'),
    /** Data agendada (meio-dia UTC do dia, em ms; ver `src/shared/transferencias.ts`). */
    agendadaPara: integer('agendada_para', { mode: 'timestamp_ms' }).notNull(),
    transportadora: text('transportadora').notNull().default(''),
    pedido: text('pedido').notNull().default(''),
    motorista: text('motorista').notNull().default(''),
    /** Cavalo + até 3 reboques, cada um um número de frota (exibida "2856/1365"). */
    frota: text('frota', { mode: 'json' }).$type<string[]>().notNull().default([]),
    pallets: integer('pallets'),
    /** Filial que entrega; null = "Nenhuma". */
    filialId: integer('filial_id').references(() => filiais.id),
    observacoes: text('observacoes').notNull().default(''),
    /** Entrega registrada (pela Matriz ou validada da confirmação da filial). */
    entregueEm: integer('entregue_em', { mode: 'timestamp_ms' }),
    recebedor: text('recebedor').notNull().default(''),
    canceladaEm: integer('cancelada_em', { mode: 'timestamp_ms' }),
    motivoCancelamento: text('motivo_cancelamento').notNull().default(''),
    /** Valores dos campos personalizados (requisitos §17), pelo id do campo. */
    camposPersonalizados: text('campos_personalizados', { mode: 'json' })
      .$type<ValoresCamposPersonalizados>()
      .notNull()
      .default({}),
    criadoPor: integer('criado_por')
      .notNull()
      .references(() => usuarios.id),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
    ...colunasLixeira(),
  },
  (t) => [
    index('transferencias_fornecedor').on(t.fornecedorId),
    index('transferencias_status').on(t.status, t.agendadaPara),
    index('transferencias_filial').on(t.filialId),
    index('transferencias_excluido').on(t.excluidoEm),
  ],
);

/**
 * Notas de cada transferência. A nota fica ligada mesmo depois de reaberta: a transferência
 * concluída continua no histórico como foi, com a anotação (requisitos §8.3).
 */
export const transferenciasNotas = sqliteTable(
  'transferencias_notas',
  {
    transferenciaId: integer('transferencia_id')
      .notNull()
      .references(() => transferencias.id, { onDelete: 'cascade' }),
    notaId: integer('nota_id')
      .notNull()
      .references(() => notas.id),
    /** A nota foi reaberta depois da entrega (anotação; requisitos §8.3). */
    reabertaEm: integer('reaberta_em', { mode: 'timestamp_ms' }),
  },
  (t) => [
    primaryKey({ columns: [t.transferenciaId, t.notaId] }),
    index('transferencias_notas_nota').on(t.notaId),
  ],
);

/**
 * Link exclusivo da transferência para a filial confirmar a entrega sem login (requisitos §9.4).
 * Quem tem o link guarda o token; aqui fica só o hash. Expira e pode ser revogado.
 */
export const linksFilial = sqliteTable(
  'links_filial',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    transferenciaId: integer('transferencia_id')
      .notNull()
      .references(() => transferencias.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    expiraEm: integer('expira_em', { mode: 'timestamp_ms' }).notNull(),
    revogadoEm: integer('revogado_em', { mode: 'timestamp_ms' }),
    revogadoPor: integer('revogado_por').references(() => usuarios.id),
    /** Última vez que a filial abriu o link (linha do tempo: "Link da filial aberto"). */
    abertoEm: integer('aberto_em', { mode: 'timestamp_ms' }),
    /** Último lembrete enviado à filial (configuração `confirmacaoFilial`). */
    lembreteEm: integer('lembrete_em', { mode: 'timestamp_ms' }),
    criadoPor: integer('criado_por').references(() => usuarios.id),
    criadoEm: criadoEm(),
  },
  (t) => [
    uniqueIndex('links_filial_token_unico').on(t.tokenHash),
    index('links_filial_transferencia').on(t.transferenciaId),
  ],
);

/**
 * Confirmação de entrega enviada pela filial pelo link (requisitos §9.4): registra a entrega
 * direto ou fica aguardando a validação de um usuário da Matriz (configuração `confirmacaoFilial`).
 */
export const confirmacoesFilial = sqliteTable(
  'confirmacoes_filial',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    transferenciaId: integer('transferencia_id')
      .notNull()
      .references(() => transferencias.id, { onDelete: 'cascade' }),
    linkId: integer('link_id')
      .notNull()
      .references(() => linksFilial.id),
    /** Data da entrega informada pela filial. */
    entregueEm: integer('entregue_em', { mode: 'timestamp_ms' }).notNull(),
    recebedor: text('recebedor').notNull(),
    observacoes: text('observacoes').notNull().default(''),
    situacao: text('situacao', { enum: SITUACOES_CONFIRMACAO }).notNull(),
    validadoPor: integer('validado_por').references(() => usuarios.id),
    validadoEm: integer('validado_em', { mode: 'timestamp_ms' }),
    motivoRecusa: text('motivo_recusa').notNull().default(''),
    criadoEm: criadoEm(),
  },
  (t) => [index('confirmacoes_filial_transferencia').on(t.transferenciaId, t.situacao)],
);

/**
 * Comprovantes de entrega (canhoto e comunicado assinados; requisitos §9.4), no R2. Enviados
 * pela Matriz ("Registrar entrega") ou pela filial (link, sem usuário). Guardados pelo prazo
 * `retencao.comprovantes` (mínimo legal de 5 anos), contado da entrega.
 */
export const comprovantes = sqliteTable(
  'comprovantes',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    transferenciaId: integer('transferencia_id')
      .notNull()
      .references(() => transferencias.id),
    /** Enviado pela filial: a confirmação a que pertence. */
    confirmacaoId: integer('confirmacao_id').references(() => confirmacoesFilial.id),
    tipo: text('tipo', { enum: TIPOS_COMPROVANTE }).notNull(),
    chaveR2: text('chave_r2').notNull(),
    nome: text('nome').notNull(),
    mime: text('mime').notNull(),
    tamanho: integer('tamanho').notNull(),
    /** null = enviado pela filial, pelo link. */
    enviadoPor: integer('enviado_por').references(() => usuarios.id),
    enviadoEm: integer('enviado_em', { mode: 'timestamp_ms' }).notNull().default(agora),
  },
  (t) => [
    uniqueIndex('comprovantes_chave_r2_unica').on(t.chaveR2),
    index('comprovantes_transferencia').on(t.transferenciaId),
    index('comprovantes_confirmacao').on(t.confirmacaoId),
  ],
);

/**
 * Catálogo de produtos de cada fornecedor (requisitos §6.6), usado na conferência por bipagem.
 * O código é o `cProd` das notas: código Havan + variação (ex.: `448866-2`).
 */
export const produtos = sqliteTable(
  'produtos',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    fornecedorId: integer('fornecedor_id')
      .notNull()
      .references(() => fornecedores.id),
    codigo: text('codigo').notNull(),
    descricao: text('descricao').notNull().default(''),
    /** Peças em cada caixa (impresso na etiqueta sorter, não codificado). */
    pecasPorEmbalagem: integer('pecas_por_embalagem'),
    /** Categoria da etiqueta sorter (ex.: Utilidades domésticas). */
    categoria: text('categoria').notNull().default(''),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [uniqueIndex('produtos_fornecedor_codigo').on(t.fornecedorId, t.codigo)],
);

/**
 * GTINs da caixa de cada produto (vários por produto). Aprendidos na conferência (GTIN
 * desconhecido → item da nota) ou editados no catálogo.
 */
export const produtosGtins = sqliteTable(
  'produtos_gtins',
  {
    produtoId: integer('produto_id')
      .notNull()
      .references(() => produtos.id, { onDelete: 'cascade' }),
    /** GTIN-14 da caixa, só dígitos. */
    gtin: text('gtin').notNull(),
    criadoPor: integer('criado_por').references(() => usuarios.id),
    criadoEm: criadoEm(),
  },
  (t) => [primaryKey({ columns: [t.produtoId, t.gtin] }), index('produtos_gtins_gtin').on(t.gtin)],
);

/**
 * Conferência por bipagem da carga de uma transferência (requisitos §9.5). Não é obrigatória;
 * divergência não bloqueia a saída, mas fica registrada.
 */
export const conferencias = sqliteTable(
  'conferencias',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    transferenciaId: integer('transferencia_id')
      .notNull()
      .references(() => transferencias.id),
    status: text('status', { enum: STATUS_CONFERENCIA }).notNull().default('em-andamento'),
    /** Resultado na conclusão: por item, esperado × conferido (peças). */
    resultado: text('resultado', { mode: 'json' }).$type<unknown>(),
    divergente: integer('divergente', { mode: 'boolean' }).notNull().default(false),
    iniciadaPor: integer('iniciada_por')
      .notNull()
      .references(() => usuarios.id),
    iniciadaEm: integer('iniciada_em', { mode: 'timestamp_ms' }).notNull().default(agora),
    concluidaPor: integer('concluida_por').references(() => usuarios.id),
    concluidaEm: integer('concluida_em', { mode: 'timestamp_ms' }),
  },
  (t) => [index('conferencias_transferencia').on(t.transferenciaId)],
);

/**
 * Cada leitura da conferência (ou quantidade digitada de peças fora da caixa). Pode chegar
 * depois, da fila do aparelho sem internet: `id_cliente` evita gravar a mesma leitura duas vezes.
 */
export const conferenciasLeituras = sqliteTable(
  'conferencias_leituras',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    conferenciaId: integer('conferencia_id')
      .notNull()
      .references(() => conferencias.id, { onDelete: 'cascade' }),
    /** Identificador gerado no aparelho. */
    idCliente: text('id_cliente').notNull(),
    /** Texto lido (QR SGTIN-96 em hexadecimal ou código de barras GTIN-14); vazio no manual. */
    codigo: text('codigo').notNull().default(''),
    gtin: text('gtin'),
    /** Número de série da caixa (do QR): a mesma caixa não conta duas vezes. */
    serie: text('serie'),
    produtoId: integer('produto_id').references(() => produtos.id),
    /** Nota e item (código `cProd`) a que a leitura foi ligada. */
    notaId: integer('nota_id').references(() => notas.id),
    codigoItem: text('codigo_item'),
    /** Peças contadas por esta leitura (caixa × peças por caixa, ou o número digitado). */
    pecas: integer('pecas').notNull().default(0),
    manual: integer('manual', { mode: 'boolean' }).notNull().default(false),
    /** Caixa já lida antes (avisada e não contada). */
    repetida: integer('repetida', { mode: 'boolean' }).notNull().default(false),
    lidaEm: integer('lida_em', { mode: 'timestamp_ms' }).notNull(),
    usuarioId: integer('usuario_id')
      .notNull()
      .references(() => usuarios.id),
    criadoEm: criadoEm(),
  },
  (t) => [
    uniqueIndex('conferencias_leituras_cliente').on(t.conferenciaId, t.idCliente),
    index('conferencias_leituras_caixa').on(t.conferenciaId, t.gtin, t.serie),
  ],
);

/**
 * Baixa para venda (requisitos §8.2): uma ou várias notas pendentes vendidas inteiras, com
 * motivo (lista `motivosVenda` do Admin), valor, data e número do documento de venda.
 */
export const vendas = sqliteTable(
  'vendas',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    motivo: text('motivo').notNull(),
    valorCentavos: integer('valor_centavos').notNull(),
    data: integer('data', { mode: 'timestamp_ms' }).notNull(),
    numeroDocumento: text('numero_documento').notNull(),
    observacoes: text('observacoes').notNull().default(''),
    criadoPor: integer('criado_por')
      .notNull()
      .references((): AnySQLiteColumn => usuarios.id),
    criadoEm: criadoEm(),
  },
  (t) => [index('vendas_data').on(t.data)],
);

/**
 * Comentários com menção (@usuário) nas notas e nas transferências (requisitos §14). As menções
 * avisam na central de notificações (Fase 3).
 */
export const comentarios = sqliteTable(
  'comentarios',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    entidade: text('entidade', { enum: ENTIDADES_COMENTARIO }).notNull(),
    entidadeId: integer('entidade_id').notNull(),
    texto: text('texto').notNull(),
    /** Ids dos usuários mencionados. */
    mencoes: text('mencoes', { mode: 'json' }).$type<number[]>().notNull().default([]),
    autorId: integer('autor_id')
      .notNull()
      .references(() => usuarios.id),
    criadoEm: criadoEm(),
    editadoEm: integer('editado_em', { mode: 'timestamp_ms' }),
    ...colunasLixeira(),
  },
  (t) => [index('comentarios_entidade').on(t.entidade, t.entidadeId, t.criadoEm)],
);

// ---------------------------------------------------------------------------------------------
// Fase 3 · Gestão (requisitos §11, §12, §13, §17 e §17.1). O contrato de cada tabela (quem
// grava, quem lê, retenção) está em docs/fase-3-contratos.md. As listas de valores (`enum`)
// ficam aqui até a tarefa de cada área movê-las para `src/shared`: em SQLite o `enum` do Drizzle
// não vira restrição no banco, então trocar a lista não gera migração.
// ---------------------------------------------------------------------------------------------

/**
 * Central de notificações (requisitos §11.3; rodada 5, tela 4): avisos de cada usuário no
 * sininho. Sobre o que cada um quer ser avisado e por qual canal fica nas preferências
 * (`usuarios.preferencias`). A limpeza diária apaga as antigas.
 */
export const notificacoes = sqliteTable(
  'notificacoes',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    usuarioId: integer('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    tipo: text('tipo', {
      enum: [
        'mencao',
        'nfd-nova',
        'email-falha',
        'prazo-vencendo',
        'entrega-confirmada',
        'transferencia-vencida',
      ] as const,
    }).notNull(),
    /** Texto pronto para a tela (ex.: "14 NFDs lançadas por Diego Prado."). */
    texto: text('texto').notNull(),
    /** Endereço da tela que a notificação abre (ex.: `/transferencias/124`). */
    link: text('link'),
    /** Registro de origem (ex.: `nota`, `transferencia`, `comentario`, `lancamento`). */
    entidade: text('entidade'),
    entidadeId: integer('entidade_id'),
    /** Quem causou o aviso (ex.: quem mencionou); null = o sistema. */
    autorId: integer('autor_id').references(() => usuarios.id, { onDelete: 'set null' }),
    /** Dados extras para a tela (ex.: trecho do comentário, quantidade de notas). */
    dados: text('dados', { mode: 'json' }).$type<Record<string, unknown>>().notNull().default({}),
    lidaEm: integer('lida_em', { mode: 'timestamp_ms' }),
    /** Já foi por e-mail (na hora ou no resumo diário): não entra de novo no resumo. */
    enviadaPorEmailEm: integer('enviada_por_email_em', { mode: 'timestamp_ms' }),
    criadoEm: criadoEm(),
  },
  (t) => [
    index('notificacoes_usuario').on(t.usuarioId, t.criadoEm),
    index('notificacoes_nao_lidas')
      .on(t.usuarioId)
      .where(sql`${t.lidaEm} is null`),
    index('notificacoes_data').on(t.criadoEm),
  ],
);

/**
 * PDFs de relatório (requisitos §12; rodada 5, tela 1): cada geração, manual ou agendada. O PDF
 * fica no R2 e baixar de novo não gera outra conversão. Passado o prazo `retencao.relatorios`, a
 * limpeza apaga o arquivo do R2 e marca `arquivo_apagado_em`; a linha fica (é pequena) para o
 * consumo do Painel Admin e o histórico.
 */
export const relatorios = sqliteTable(
  'relatorios',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    tipo: text('tipo', {
      enum: [
        'diario',
        'semanal',
        'mensal',
        'fornecedor',
        'tipo-nota',
        'tipo-frete',
        'pendentes',
        'faltas',
      ] as const,
    }).notNull(),
    /** Título exibido na lista (ex.: "Mensal · setembro/2026"). */
    titulo: text('titulo').notNull(),
    /** Filtros usados: fornecedor ou raiz do CNPJ, filial, tipo de nota… */
    filtros: text('filtros', { mode: 'json' })
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    /** Período coberto; null nos retratos (ex.: pendentes no momento). */
    periodoInicio: integer('periodo_inicio', { mode: 'timestamp_ms' }),
    periodoFim: integer('periodo_fim', { mode: 'timestamp_ms' }),
    /**
     * Hash de tipo + filtros + período: acha o PDF já gerado do mesmo relatório ("Já existe um
     * PDF deste período").
     */
    assinatura: text('assinatura').notNull(),
    situacao: text('situacao', { enum: ['gerando', 'pronto', 'falhou'] as const })
      .notNull()
      .default('gerando'),
    /** `principal` = Browser Rendering da Cloudflare; `reserva` = PDFShift. */
    gerador: text('gerador', { enum: ['principal', 'reserva'] as const }),
    origem: text('origem', { enum: ['manual', 'agendado'] as const }).notNull(),
    chaveR2: text('chave_r2'),
    /** Tamanho do PDF, em bytes. */
    tamanho: integer('tamanho'),
    paginas: integer('paginas'),
    /** Tempo de navegador gasto (base do consumo do Browser Rendering: 10 min/dia). */
    duracaoMs: integer('duracao_ms'),
    /** Motivo da falha, pronto para a tela. */
    erro: text('erro'),
    /** null = gerado pela tarefa agendada. */
    criadoPor: integer('criado_por').references(() => usuarios.id),
    criadoEm: criadoEm(),
    concluidoEm: integer('concluido_em', { mode: 'timestamp_ms' }),
    arquivoApagadoEm: integer('arquivo_apagado_em', { mode: 'timestamp_ms' }),
  },
  (t) => [
    index('relatorios_data').on(t.criadoEm),
    index('relatorios_assinatura').on(t.assinatura, t.situacao),
    uniqueIndex('relatorios_chave_r2_unica')
      .on(t.chaveR2)
      .where(sql`${t.chaveR2} is not null`),
  ],
);

/**
 * Cada execução de um alerta por tipo (requisitos §11.1 e §11.2): impede enviar o mesmo alerta
 * duas vezes no mesmo período (o cron roda a cada 5 minutos) e guarda o que saiu. A configuração
 * dos tipos fica em `alertas`; as regras de nota parada por fornecedor, em `fornecedores.alerta`.
 */
export const alertasEnvios = sqliteTable(
  'alertas_envios',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    tipo: text('tipo', {
      enum: [
        'nota-parada',
        'transferencia-vencida',
        'relatorio-diario',
        'relatorio-semanal',
        'relatorio-mensal',
        'relatorio-pendentes',
        'cadastro-incompleto',
        'falhas-sistema',
      ] as const,
    }).notNull(),
    /**
     * O que o envio cobre dentro do tipo: vazio no envio geral; nas falhas do sistema, a falha
     * (ex.: `email:123`, `armazenamento-80`), para avisar cada uma uma vez só.
     */
    referencia: text('referencia').notNull().default(''),
    /** Período do envio: `2026-10-19` (diário), `2026-W43` (semanal), `2026-10` (mensal). */
    periodo: text('periodo').notNull(),
    /** `vazio` = nada a avisar, e o tipo não envia nesse caso. */
    situacao: text('situacao', { enum: ['enviado', 'vazio', 'falhou'] as const }).notNull(),
    /** Quantos itens o alerta avisou (notas, transferências, fornecedores…). */
    quantidade: integer('quantidade').notNull().default(0),
    /** Ex.: ids dos fornecedores incluídos na nota parada (para a frequência de cada um). */
    detalhes: text('detalhes', { mode: 'json' })
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    emailId: integer('email_id').references(() => emails.id, { onDelete: 'set null' }),
    relatorioId: integer('relatorio_id').references(() => relatorios.id, { onDelete: 'set null' }),
    erro: text('erro'),
    executadoEm: integer('executado_em', { mode: 'timestamp_ms' }).notNull().default(agora),
  },
  (t) => [
    uniqueIndex('alertas_envios_periodo_unico').on(t.tipo, t.referencia, t.periodo),
    index('alertas_envios_data').on(t.executadoEm),
  ],
);

/**
 * Seleções de campos salvas para a exportação (requisitos §12, "Exportação para outros setores";
 * rodada 4, tela 6). Mesmo modelo de dono e alcance das visões salvas.
 */
export const selecoesExportacao = sqliteTable(
  'selecoes_exportacao',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    nome: text('nome').notNull(),
    /** Lista de onde se exporta (por enquanto só a de notas). */
    tela: text('tela', { enum: ['notas'] as const })
      .notNull()
      .default('notas'),
    /** Uma linha por nota ou por item da nota. */
    linhaPor: text('linha_por', { enum: ['nota', 'item'] as const })
      .notNull()
      .default('nota'),
    /** Campos na ordem das colunas (os personalizados como `campo:<id>`). */
    campos: text('campos', { mode: 'json' }).$type<string[]>().notNull().default([]),
    /** null = formato padrão do usuário (preferências). */
    formato: text('formato', { enum: ['xlsx', 'csv', 'pdf'] as const }),
    donoId: integer('dono_id')
      .notNull()
      .references(() => usuarios.id),
    alcance: text('alcance', { enum: ALCANCES_VISAO }).notNull().default('eu'),
    /** Cargo que vê, quando o alcance é "cargo". Se o cargo for excluído, só o dono vê. */
    cargoId: integer('cargo_id').references(() => cargos.id, { onDelete: 'set null' }),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [
    index('selecoes_exportacao_dono').on(t.donoId),
    index('selecoes_exportacao_alcance').on(t.alcance),
  ],
);

/**
 * Links do Modo TV (requisitos §13.6; rodada 5, `3-modo-tv.html`): mostram só o Modo TV, sem
 * login. O Admin gera e revoga; gerar outro revoga o atual. O token fica em hash (para conferir
 * o acesso) e cifrado com `CHAVE_CRIPTOGRAFIA` (para o Admin copiar o link de novo).
 */
export const linksTv = sqliteTable(
  'links_tv',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    tokenHash: text('token_hash').notNull(),
    tokenCifrado: text('token_cifrado').notNull(),
    /** Última vez que a TV abriu ou atualizou ("aberto hoje 07:02"). */
    abertoEm: integer('aberto_em', { mode: 'timestamp_ms' }),
    revogadoEm: integer('revogado_em', { mode: 'timestamp_ms' }),
    revogadoPor: integer('revogado_por').references(() => usuarios.id),
    criadoPor: integer('criado_por')
      .notNull()
      .references(() => usuarios.id),
    criadoEm: criadoEm(),
  },
  (t) => [uniqueIndex('links_tv_token_unico').on(t.tokenHash)],
);

/**
 * Webhooks de saída (requisitos §17.1; rodada 5, `4-admin-metas-consumo-e-webhooks.html`):
 * endereços externos avisados dos eventos escolhidos. A chave secreta assina as mensagens; fica
 * cifrada com `CHAVE_CRIPTOGRAFIA` e a tela mostra só os 4 últimos caracteres.
 */
export const webhooks = sqliteTable('webhooks', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  nome: text('nome').notNull(),
  url: text('url').notNull(),
  ligado: integer('ligado', { mode: 'boolean' }).notNull().default(true),
  /** Eventos enviados a este endereço (ex.: `nfd.lancada`, `entrega.registrada`). */
  eventos: text('eventos', { mode: 'json' }).$type<string[]>().notNull().default([]),
  segredoCifrado: text('segredo_cifrado').notNull(),
  segredoUltimos4: text('segredo_ultimos4').notNull(),
  criadoPor: integer('criado_por').references(() => usuarios.id),
  criadoEm: criadoEm(),
  atualizadoEm: atualizadoEm(),
});

/**
 * Entregas dos webhooks (requisitos §17.1): uma linha por evento e endereço, gravada junto com a
 * ação que gerou o evento (`db.batch()`) e enviada pelo cron. É também o histórico da tela: as
 * novas tentativas automáticas (intervalos crescentes) e o reenvio manual voltam a linha para
 * `pendente`. A limpeza diária apaga as antigas.
 */
export const webhooksEntregas = sqliteTable(
  'webhooks_entregas',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    webhookId: integer('webhook_id')
      .notNull()
      .references(() => webhooks.id, { onDelete: 'cascade' }),
    /** Nome do evento (ex.: `entrega.registrada`; `teste` no envio de teste). */
    evento: text('evento').notNull(),
    /** Identificador único do evento (ex.: `evt_01J9ZQ…`), o mesmo em todos os endereços. */
    eventoId: text('evento_id').notNull(),
    /** Mensagem JSON exatamente como é enviada (versão, evento, id, quando, por, dados). */
    mensagem: text('mensagem').notNull(),
    situacao: text('situacao', { enum: SITUACOES_ENTREGA }).notNull().default('pendente'),
    /** Tentativas feitas até agora. */
    tentativas: integer('tentativas').notNull().default(0),
    /**
     * Quando tentar (de novo), enquanto pendente; enquanto `enviando`, até quando a tentativa vale
     * (passado esse prazo, o cron retoma a linha, caso a execução anterior tenha caído).
     */
    proximaTentativaEm: integer('proxima_tentativa_em', { mode: 'timestamp_ms' }).default(agora),
    ultimaTentativaEm: integer('ultima_tentativa_em', { mode: 'timestamp_ms' }),
    /** Código HTTP da última resposta (null = sem resposta). */
    statusHttp: integer('status_http'),
    /** Começo do corpo da última resposta (até 500 caracteres). */
    resposta: text('resposta'),
    /** Motivo da falha, pronto para a tela (ex.: "Sem resposta em 10 s"). */
    erro: text('erro'),
    duracaoMs: integer('duracao_ms'),
    /** Quem pediu o último reenvio manual. */
    reenviadoPor: integer('reenviado_por').references(() => usuarios.id),
    criadoEm: criadoEm(),
  },
  (t) => [
    uniqueIndex('webhooks_entregas_evento_unico').on(t.webhookId, t.eventoId),
    index('webhooks_entregas_historico').on(t.webhookId, t.criadoEm),
    index('webhooks_entregas_fila')
      .on(t.proximaTentativaEm)
      .where(sql`${t.situacao} in ('pendente', 'enviando')`),
    index('webhooks_entregas_data').on(t.criadoEm),
  ],
);

/**
 * Campos personalizados (requisitos §17; rodada 3c, "Listas e campos"): campos novos em NFDs,
 * fornecedores e transferências, sem alterar o sistema. Os valores ficam na coluna
 * `campos_personalizados` de cada registro, pela chave do id do campo. Campo que não se usa mais
 * é desativado (não excluído), para os valores antigos continuarem legíveis.
 */
export const camposPersonalizados = sqliteTable(
  'campos_personalizados',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    entidade: text('entidade', {
      enum: ['nota', 'fornecedor', 'transferencia'] as const,
    }).notNull(),
    nome: text('nome').notNull(),
    tipo: text('tipo', {
      enum: ['texto', 'numero', 'data', 'lista', 'sim-nao'] as const,
    }).notNull(),
    /** Opções do tipo `lista`. */
    opcoes: text('opcoes', { mode: 'json' }).$type<string[]>().notNull().default([]),
    obrigatorio: integer('obrigatorio', { mode: 'boolean' }).notNull().default(false),
    /** Texto de ajuda exibido junto do campo. */
    ajuda: text('ajuda').notNull().default(''),
    ordem: integer('ordem').notNull().default(0),
    ativo: integer('ativo', { mode: 'boolean' }).notNull().default(true),
    criadoEm: criadoEm(),
    atualizadoEm: atualizadoEm(),
  },
  (t) => [
    uniqueIndex('campos_personalizados_nome_unico').on(t.entidade, sql`lower(${t.nome})`),
    index('campos_personalizados_entidade').on(t.entidade, t.ativo, t.ordem),
  ],
);
