import { z } from 'zod';
import { formatarNumeroNota } from './formatacao';
import { codigoTransferencia } from './transferencias';

/**
 * Auditoria (requisitos §14 e §19.4, rodada 3c): nomes legíveis das ações e dos campos, tipo de
 * cada registro (acesso, exportação ou alteração), o "antes e depois" campo a campo e a regra que
 * esconde segredos. Regras puras: valem na tela, na API e na exportação.
 */

export const TIPOS_AUDITORIA = ['acessos', 'exportacoes', 'alteracoes'] as const;
export type TipoAuditoria = (typeof TIPOS_AUDITORIA)[number];

export const ROTULOS_TIPO_AUDITORIA: Record<TipoAuditoria, string> = {
  acessos: 'Acessos',
  exportacoes: 'Exportações',
  alteracoes: 'Alterações',
};

/**
 * Ações que são acesso (entradas, saídas, tentativas negadas, visualizações e downloads; ver
 * `middleware/rastro.ts`) e a abertura do link pela filial.
 */
export const ACOES_ACESSO = [
  'acesso.entrada',
  'acesso.saida',
  'acesso.negado',
  'acesso.visualizou',
  'acesso.baixou',
  'link-filial.aberto',
] as const;

/** Exportação de dados: toda ação terminada em `.exportou` (ex.: `dados.exportou`). */
export const SUFIXO_EXPORTACAO = '.exportou';

export function tipoDaAcao(acao: string): TipoAuditoria {
  if ((ACOES_ACESSO as readonly string[]).includes(acao)) return 'acessos';
  if (acao.endsWith(SUFIXO_EXPORTACAO)) return 'exportacoes';
  return 'alteracoes';
}

/** Nome de cada ação, no passado e dizendo o que aconteceu (design §16). */
export const ROTULOS_ACAO: Record<string, string> = {
  'acesso.entrada': 'Entrou no sistema',
  'acesso.saida': 'Saiu do sistema',
  'acesso.negado': 'Tentativa negada',
  'acesso.visualizou': 'Visualizou',
  'acesso.baixou': 'Baixou arquivo',
  'dados.exportou': 'Exportou dados',

  'cargo.criado': 'Criou cargo',
  'cargo.alterado': 'Alterou cargo',
  'cargo.excluido': 'Excluiu cargo',
  'usuario.criado': 'Cadastrou usuário',
  'usuario.alterado': 'Alterou usuário',
  'usuario.desativado': 'Desativou usuário',
  'usuario.reativado': 'Reativou usuário',
  'usuario.tour-reapresentado': 'Reapresentou o tour',
  'ajuda.mensagem-admin': 'Escreveu ao administrador',
  'perfil.assinatura-alterada': 'Alterou a assinatura',

  'configuracao.alterada': 'Alterou configuração',
  'integracao.alterada': 'Alterou integração',
  'integracao.removida': 'Removeu integração',

  'filial.criada': 'Cadastrou filial',
  'filial.alterada': 'Alterou filial',
  'comercial.criado': 'Cadastrou comercial',
  'comercial.alterado': 'Alterou comercial',
  'fornecedor.criado': 'Cadastrou fornecedor',
  'fornecedor.alterado': 'Alterou fornecedor',
  'fornecedor.dados-do-xml': 'Atualizou fornecedor pelo XML',
  'email-fixo.criado': 'Cadastrou e-mail fixo',
  'email-fixo.alterado': 'Alterou e-mail fixo',
  'email-fixo.excluido': 'Excluiu e-mail fixo',
  'empresa-emissora.criada': 'Cadastrou empresa emissora',
  'empresa-emissora.alterada': 'Alterou empresa emissora',
  'empresa-emissora.excluida': 'Excluiu empresa emissora',
  'produto.criado': 'Cadastrou produto',
  'produto.alterado': 'Alterou produto',
  'produto.excluido': 'Excluiu produto',
  'produto.gtin-ligado': 'Ligou GTIN a produto',
  'visao.publicada': 'Publicou visão',
  'visao.alterada': 'Alterou visão',
  'visao.renomeada': 'Renomeou visão',
  'visao.excluida': 'Excluiu visão',
  'campo-personalizado.criado': 'Criou campo personalizado',
  'campo-personalizado.alterado': 'Alterou campo personalizado',
  'campo-personalizado.desativado': 'Desativou campo personalizado',
  'campo-personalizado.reativado': 'Reativou campo personalizado',
  'campo-personalizado.reordenado': 'Reordenou campos personalizados',
  'nota.campos-alterados': 'Alterou campos personalizados da NFD',
  'fornecedor.campos-alterados': 'Alterou campos personalizados do fornecedor',
  'transferencia.campos-alterados': 'Alterou campos personalizados da transferência',

  'lancamento.criado': 'Lançou NFD',
  'lancamento.manual': 'Lançou NFD manual',
  'nota.lancada': 'Lançou NFD',
  'nota.completada': 'Completou NFD pelo XML',
  'nota.fotos-adicionadas': 'Adicionou fotos',
  'nota.arquivo-excluido': 'Excluiu arquivo da NFD',
  'nota.arquivo-restaurado': 'Restaurou arquivo da NFD',
  'nota.arquivada': 'Arquivou NFD',
  'nota.em-transferencia': 'Colocou NFD em transferência',
  'nota.devolvida': 'Devolveu NFD',
  'nota.vendida': 'Baixou NFD para venda',
  'nota.reaberta': 'Reabriu NFD',
  'nota.localizada-no-cd': 'Localizou NFD no CD',
  'nota.excluida': 'Excluiu NFD',
  'nota.restaurada': 'Restaurou NFD',
  'nota.transferencia-reagendada': 'Reagendou a transferência da NFD',
  'nota.transferencia-cancelada': 'Cancelou a transferência da NFD',
  'nota.transferencia-excluida': 'Excluiu a transferência da NFD',
  'nota.transferencia-restaurada': 'Restaurou a transferência da NFD',

  'transferencia.criada': 'Criou transferência',
  'transferencia.reagendada': 'Reagendou transferência',
  'transferencia.entregue': 'Confirmou a entrega',
  'transferencia.cancelada': 'Cancelou transferência',
  'transferencia.excluida': 'Excluiu transferência',
  'transferencia.restaurada': 'Restaurou transferência',
  'pessoa.anonimizada': 'Anonimizou motorista ou recebedor',
  'transferencia.protocolo': 'Emitiu protocolo',
  'transferencia.nota-reaberta': 'Reabriu NFD da transferência',

  'link-filial.criado': 'Gerou link da filial',
  'link-filial.revogado': 'Revogou link da filial',
  'link-filial.aberto': 'Filial abriu o link',
  'link-tv.criado': 'Gerou link do Modo TV',
  'link-tv.revogado': 'Revogou link do Modo TV',
  'filial.confirmou': 'Filial confirmou a entrega',
  'filial.confirmacao-validada': 'Validou a confirmação da filial',
  'filial.confirmacao-recusada': 'Recusou a confirmação da filial',

  'conferencia.iniciada': 'Iniciou conferência',
  'conferencia.leituras': 'Registrou leituras da conferência',
  'conferencia.concluida': 'Concluiu conferência',
  'conferencia.divergente': 'Concluiu conferência com divergência',

  'comentario.criado': 'Comentou',
  'comentario.excluido': 'Excluiu comentário',
  'comentario.restaurado': 'Restaurou comentário',
  'lixeira.apagado': 'Apagou da lixeira',
  'email.enviado': 'Enviou e-mail',
  'email.agendamento-cancelado': 'Cancelou e-mail agendado',
  'relatorio.agendamento-cancelado': 'Cancelou relatório agendado',
  'sessao.encerrada': 'Encerrou sessão em outro aparelho',

  'retencao.fotos-apagadas': 'Apagou fotos vencidas',
  'retencao.comprovantes-apagados': 'Apagou comprovantes vencidos',
  'retencao.xmls-apagados': 'Apagou XMLs vencidos',
  'retencao.xmls-nao-lancados-apagados': 'Apagou XMLs não lançados',
  'retencao.arquivos-nao-lancados-apagados': 'Apagou arquivos não lançados',
  'retencao.acessos-apagados': 'Apagou registros de acesso vencidos',
  'retencao.webhooks-apagados': 'Apagou histórico antigo dos webhooks',

  'webhook.criado': 'Cadastrou webhook',
  'webhook.alterado': 'Alterou webhook',
  'webhook.excluido': 'Excluiu webhook',
  'webhook.reenviado': 'Reenviou entrega de webhook',

  'requisicao.post': 'Registrou alteração',
  'requisicao.put': 'Registrou alteração',
  'requisicao.patch': 'Registrou alteração',
  'requisicao.delete': 'Registrou exclusão',
};

/** Verbo da ação desconhecida pelo fim do código (`x.criado` → "Criou x"). */
const VERBOS: [RegExp, string][] = [
  [/^criad[oa]$/, 'Criou'],
  [/^alterad[oa]$/, 'Alterou'],
  [/^excluid[oa]$/, 'Excluiu'],
  [/^removid[oa]$/, 'Removeu'],
  [/^restaurad[oa]$/, 'Restaurou'],
  [/^exportou$/, 'Exportou'],
];

/** "Alterou fornecedor"; ações sem nome no mapa ficam legíveis pelo próprio código. */
export function rotuloAcao(acao: string): string {
  const conhecido = ROTULOS_ACAO[acao];
  if (conhecido) return conhecido;
  const [area = '', fim = ''] = acao.split('.');
  const verbo = VERBOS.find(([padrao]) => padrao.test(fim))?.[1];
  const nomeArea = (ROTULOS_ENTIDADE[area] ?? area.replace(/-/g, ' ')).toLowerCase();
  if (verbo) return `${verbo} ${nomeArea}`;
  return capitalizar(`${nomeArea}: ${fim.replace(/-/g, ' ')}`.trim());
}

/** Nome do tipo de registro (coluna `entidade`). */
export const ROTULOS_ENTIDADE: Record<string, string> = {
  nota: 'NFD',
  'nota-xml': 'XML da NFD',
  'nota-danfe': 'DANFE da NFD',
  arquivo: 'Arquivo',
  comprovante: 'Comprovante',
  email: 'E-mail',
  emails: 'E-mails',
  fornecedor: 'Fornecedor',
  fornecedores: 'Fornecedores',
  filial: 'Filial',
  filiais: 'Filiais',
  comercial: 'Comercial',
  comerciais: 'Comerciais',
  usuario: 'Usuário',
  usuarios: 'Usuários',
  cargo: 'Cargo',
  cargos: 'Cargos',
  configuracao: 'Configuração',
  configuracoes: 'Configurações',
  integracao: 'Integração',
  integracoes: 'Integrações',
  'email-fixo': 'E-mail fixo',
  'emails-fixos': 'E-mails fixos',
  'empresa-emissora': 'Empresa emissora',
  'empresas-emissoras': 'Empresas emissoras',
  'campo-personalizado': 'Campo personalizado',
  'campos-personalizados': 'Campos personalizados',
  produto: 'Produto',
  produtos: 'Produtos',
  visao: 'Visão',
  visoes: 'Visões',
  transferencia: 'Transferência',
  transferencias: 'Transferências',
  lancamento: 'Lançamento',
  lancamentos: 'Lançamentos',
  conferencia: 'Conferência',
  conferencias: 'Conferências',
  comentario: 'Comentário',
  comentarios: 'Comentários',
  lixeira: 'Lixeira',
  'link-filial': 'Link da filial',
  'link-tv': 'Link do Modo TV',
  perfil: 'Perfil',
  auditoria: 'Auditoria',
  retencao: 'Retenção',
  notas: 'NFDs',
  arquivos: 'Arquivos',
  movimentacoes: 'Movimentações',
  documentos: 'Documentos',
  sessao: 'Sessão',
};

export function rotuloEntidade(entidade: string | null): string {
  if (!entidade) return '';
  return ROTULOS_ENTIDADE[entidade] ?? capitalizar(entidade.replace(/-/g, ' '));
}

/** Nome das configurações do Painel Admin (`entidadeId` de `configuracao.alterada`). */
export const ROTULOS_CONFIGURACAO: Record<string, string> = {
  sessao: 'Sessão',
  fornecedores: 'Padrões dos fornecedores',
  alertaNotaParada: 'Prazos e alertas',
  documentosEmpresas: 'Empresas nos documentos',
  classificacaoNotas: 'Classificação das notas',
  fotos: 'Fotos',
  meuDanfe: 'Meu DANFE',
  emailNfd: 'E-mail de NFD',
  emailTransferencia: 'E-mail de transferência',
  emailVenda: 'E-mail de venda',
  emailReabertura: 'E-mail de reabertura',
  gmail: 'Conta Gmail',
  retencao: 'Retenção',
  destaques: 'Destaques',
  tiposFrete: 'Tipos de frete',
  motivosVenda: 'Motivos de venda',
  confirmacaoFilial: 'Confirmação pela filial',
  documentos: 'Documentos',
  avisoGeral: 'Aviso geral',
  identidade: 'Identidade e padrões',
  organizacaoMenu: 'Organização do menu',
  padroesUsuarios: 'Padrões dos usuários',
  status: 'Nomes dos status',
  alertas: 'Alertas',
  metas: 'Metas e conquistas',
  modoTv: 'Modo TV',
  relatorios: 'Relatórios',
};

/**
 * Nome do registro afetado: "NFD 3.210.455", "Têxtil Vale Azul Ltda", "TR-000124". `nome` vem
 * do banco quando a API consegue achar o registro; senão, dos dados gravados ou do id.
 */
export function rotuloRegistro(r: {
  acao?: string;
  entidade: string | null;
  entidadeId: string | null;
  nome?: string | null;
  antes?: unknown;
  depois?: unknown;
}): string {
  const { entidade, entidadeId } = r;
  if (!entidade) {
    if (r.acao === 'acesso.negado') return 'Login';
    if (r.acao?.startsWith('acesso.')) return 'Sessão';
    return entidadeId ?? '—';
  }
  if (entidade === 'configuracao' && entidadeId)
    return ROTULOS_CONFIGURACAO[entidadeId] ?? entidadeId;
  if (entidade === 'integracao' && entidadeId)
    return (
      { 'meu-danfe': 'Meu DANFE', gmail: 'Conta Gmail', cloudflare: 'Cloudflare' }[entidadeId] ??
      entidadeId
    );
  if (entidade === 'transferencia' && entidadeId && /^\d+$/.test(entidadeId))
    return codigoTransferencia(Number(entidadeId));
  const tipo = rotuloEntidade(entidade);
  const nome = r.nome ?? nomeNosDados(r.depois) ?? nomeNosDados(r.antes);
  if (nome) return entidade.startsWith('nota') ? `${tipo} ${nome}` : nome;
  return entidadeId ? `${tipo} #${entidadeId}` : tipo;
}

function nomeNosDados(dados: unknown): string | null {
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return null;
  const d = dados as Record<string, unknown>;
  if (typeof d.numero === 'number') return formatarNumeroNota(d.numero);
  for (const campo of ['razaoSocial', 'nome', 'descricao', 'email']) {
    if (typeof d[campo] === 'string' && d[campo]) return d[campo] as string;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------
// Segredos

/**
 * Campo que guarda segredo (chave de API, token, senha, valor cifrado). A chave de acesso da NF-e
 * não é segredo e fica de fora.
 */
const CAMPO_SECRETO =
  /senha|password|token|segredo|secret|cifrad|credencial|api[-_]?key|^chave$|^chaveApi|^chaveCriptografia/i;

export const VALOR_OCULTO = '•••• (oculto)';

export function campoSecreto(nome: string): boolean {
  return CAMPO_SECRETO.test(nome);
}

/**
 * Cópia do valor com os segredos trocados por `VALOR_OCULTO`. Chave que já vem mascarada pela
 * rota (`…1234`) continua mascarada.
 */
export function ocultarSegredos(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(ocultarSegredos);
  if (valor && typeof valor === 'object') {
    return Object.fromEntries(
      Object.entries(valor as Record<string, unknown>).map(([campo, v]) => [
        campo,
        campoSecreto(campo) && v != null && !mascarado(v) ? VALOR_OCULTO : ocultarSegredos(v),
      ]),
    );
  }
  if (typeof valor === 'string' && pareceToken(valor)) return VALOR_OCULTO;
  return valor;
}

function mascarado(v: unknown) {
  return typeof v === 'string' && /^…\w{0,4}$/.test(v);
}

/** Tokens conhecidos em qualquer campo (OAuth do Google, GitHub, Bearer). */
function pareceToken(texto: string) {
  return /^(ya29\.|1\/\/|gh[pousr]_|github_pat_|Bearer\s)/.test(texto);
}

// ---------------------------------------------------------------------------------------------
// Antes e depois

export type Mudanca = { campo: string; de: string; para: string };

/**
 * Campos que mudaram entre `antes` e `depois`, com nomes e valores legíveis. Objetos entram
 * campo a campo (até 3 níveis); listas são comparadas inteiras. Registro sem antes (criação) traz
 * todos os campos do depois; sem depois (exclusão), todos os do antes.
 */
export function diferencas(antes: unknown, depois: unknown): Mudanca[] {
  const a = achatar(ocultarSegredos(antes));
  const d = achatar(ocultarSegredos(depois));
  const campos = [...new Set([...a.keys(), ...d.keys()])];
  const mudancas: Mudanca[] = [];
  for (const campo of campos) {
    const de = a.get(campo);
    const para = d.get(campo);
    if (JSON.stringify(de) === JSON.stringify(para)) continue;
    mudancas.push({ campo: rotuloCampo(campo), de: formatarValor(de), para: formatarValor(para) });
  }
  return mudancas;
}

function achatar(valor: unknown, prefixo = '', nivel = 0, saida = new Map<string, unknown>()) {
  if (valor === undefined || valor === null) {
    if (prefixo) saida.set(prefixo, valor);
    return saida;
  }
  if (typeof valor === 'object' && !Array.isArray(valor) && nivel < 3) {
    const entradas = Object.entries(valor as Record<string, unknown>);
    if (!entradas.length && prefixo) saida.set(prefixo, valor);
    for (const [campo, v] of entradas) {
      achatar(v, prefixo ? `${prefixo}.${campo}` : campo, nivel + 1, saida);
    }
    return saida;
  }
  saida.set(prefixo || 'valor', valor);
  return saida;
}

/** Nomes de campos frequentes, com acento; os demais saem do próprio nome (camelCase). */
const ROTULOS_CAMPO: Record<string, string> = {
  razaoSocial: 'Razão social',
  cnpj: 'CNPJ',
  inscricaoEstadual: 'Inscrição estadual',
  endereco: 'Endereço',
  uf: 'UF',
  codigoHavan: 'Código Havan',
  codigo: 'Código',
  filialId: 'Filial',
  comercialIds: 'Comerciais',
  fornecedorIds: 'Fornecedores',
  fornecedorId: 'Fornecedor',
  emails: 'E-mails',
  email: 'E-mail',
  copiaContatos: 'Cópia para os contatos',
  freetimeDias: 'Freetime (dias)',
  ativo: 'Ativo',
  permissoes: 'Permissões',
  cargoId: 'Cargo',
  descricao: 'Descrição',
  situacao: 'Situação',
  status: 'Status',
  motivo: 'Motivo',
  observacao: 'Observação',
  numero: 'Número',
  serie: 'Série',
  transferenciaId: 'Transferência',
  confirmacaoId: 'Confirmação',
  manterConectado: 'Manter conectado',
  metodo: 'Método',
  caminho: 'Endereço',
  formato: 'Formato',
  linhas: 'Linhas',
  filtros: 'Filtros',
  detalhe: 'Detalhe',
  chave: 'Chave',
  chaveAcesso: 'Chave de acesso',
  agendadaPara: 'Agendada para',
  dias: 'Dias',
  valor: 'Valor',
};

export function rotuloCampo(caminho: string): string {
  return caminho
    .split('.')
    .map((parte) => ROTULOS_CAMPO[parte] ?? capitalizar(separarPalavras(parte)))
    .join(' · ');
}

function separarPalavras(nome: string) {
  return nome
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[-_]/g, ' ')
    .toLowerCase();
}

function capitalizar(texto: string) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Valor curto para a tela: "—", "Sim", "Não", "a, b, c". */
export function formatarValor(valor: unknown): string {
  if (valor === undefined || valor === null || valor === '') return '—';
  if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não';
  if (typeof valor === 'number') return valor.toLocaleString('pt-BR');
  if (typeof valor === 'string') return valor;
  if (Array.isArray(valor)) {
    if (!valor.length) return '—';
    return valor
      .map((v) => (typeof v === 'object' ? JSON.stringify(v) : formatarValor(v)))
      .join(', ');
  }
  return JSON.stringify(valor);
}

// ---------------------------------------------------------------------------------------------
// Filtros da tela (ficam na URL) e da API

export const PERIODOS_AUDITORIA = [
  'hoje-e-ontem',
  '7-dias',
  '30-dias',
  'tudo',
  'escolher',
] as const;
export type PeriodoAuditoria = (typeof PERIODOS_AUDITORIA)[number];

export const ROTULOS_PERIODO: Record<PeriodoAuditoria, string> = {
  'hoje-e-ontem': 'Hoje e ontem',
  '7-dias': 'Últimos 7 dias',
  '30-dias': 'Últimos 30 dias',
  tudo: 'Todo o período',
  escolher: 'Escolher datas',
};

const dia = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .catch(undefined);

export const filtrosAuditoriaSchema = z.object({
  periodo: z.enum(PERIODOS_AUDITORIA).catch('hoje-e-ontem').default('hoje-e-ontem'),
  /** Com `periodo=escolher`: primeiro e último dia (AAAA-MM-DD, em Brasília). */
  de: dia,
  ate: dia,
  tipo: z.enum(TIPOS_AUDITORIA).optional().catch(undefined),
  /** Id do usuário, ou `sistema` para o que não tem usuário (tarefas e tentativas negadas). */
  usuario: z
    .string()
    .regex(/^(\d+|sistema)$/)
    .optional()
    .catch(undefined),
  /** Tipo de registro (coluna `entidade`). */
  registro: z.string().max(60).optional().catch(undefined),
  busca: z.string().trim().max(100).optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).catch(1).default(1),
});

export type FiltrosAuditoria = z.infer<typeof filtrosAuditoriaSchema>;

const DIA_MS = 86_400_000;
/** Brasília (UTC−3, sem horário de verão desde 2019). */
const FUSO_MS = 3 * 3_600_000;

function inicioDoDia(diaIso: string) {
  return Date.parse(`${diaIso}T00:00:00Z`) + FUSO_MS;
}

/** Intervalo `[desde, ate)` em ms do período escolhido; `null` nas pontas sem limite. */
export function intervaloDoPeriodo(
  f: Pick<FiltrosAuditoria, 'periodo' | 'de' | 'ate'>,
  agora = Date.now(),
): { desde: number | null; ate: number | null } {
  const hoje = new Date(agora - FUSO_MS).toISOString().slice(0, 10);
  const inicioHoje = inicioDoDia(hoje);
  switch (f.periodo) {
    case 'hoje-e-ontem':
      return { desde: inicioHoje - DIA_MS, ate: null };
    case '7-dias':
      return { desde: inicioHoje - 6 * DIA_MS, ate: null };
    case '30-dias':
      return { desde: inicioHoje - 29 * DIA_MS, ate: null };
    case 'tudo':
      return { desde: null, ate: null };
    case 'escolher':
      return {
        desde: f.de ? inicioDoDia(f.de) : null,
        ate: f.ate ? inicioDoDia(f.ate) + DIA_MS : null,
      };
  }
}

/** Códigos das ações cujo nome contém o texto buscado ("alterou forn" → `fornecedor.alterado`). */
export function acoesPeloNome(busca: string): string[] {
  const termo = semAcento(busca);
  if (!termo) return [];
  return Object.entries(ROTULOS_ACAO)
    .filter(([, nome]) => semAcento(nome).includes(termo))
    .map(([acao]) => acao);
}

function semAcento(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/** Linhas por página na tela e o máximo de linhas numa exportação (limite de CPU do Worker). */
export const AUDITORIA_POR_PAGINA = 50;
export const AUDITORIA_MAXIMO_EXPORTACAO = 5000;
