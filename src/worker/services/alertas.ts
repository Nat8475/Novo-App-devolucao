import { and, desc, eq, gte, inArray, isNull, lt, ne, notInArray, sql } from 'drizzle-orm';
import {
  ALERTAS_CONFIGURAVEIS,
  ALERTAS_COM_FORNECEDOR,
  fornecedorNaVez,
  periodoDoAlerta,
  periodoNaHora,
  TIPOS_ALERTA,
  type AlertaConfiguravel,
  type DestinatarioAlerta,
} from '@/shared/alertas-config';
import { ROTULOS_TIPO_NOTA } from '@/shared/alertas';
import { usoArmazenamento } from '@/shared/armazenamento';
import { formatarCnpj } from '@/shared/cnpj';
import type { EmailMontado } from '@/shared/emails/modelo-nfd';
import { montarEmailAlerta } from '@/shared/emails/modelo-alertas';
import type { AmbienteTestesEmail } from '@/shared/emails/pecas';
import { formatarNumeroNota } from '@/shared/formatacao';
import { cadastroIncompleto } from '@/shared/fornecedores';
import { diasDesde, prazoDaNota } from '@/shared/lista-notas';
import { inicioDoPrazo } from '@/shared/retencao';
import { codigoTransferencia, diaCurto, hojeEmBrasilia, msParaDia } from '@/shared/transferencias';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import {
  alertasEnvios,
  cargos,
  comerciais,
  consultasMeuDanfe,
  emails,
  filiais,
  fornecedores,
  fornecedoresComerciais,
  notas,
  transferencias,
  usuarios,
} from '../db/schema';
import type { AppEnv } from '../tipos';
import { medirArquivos } from './armazenamento';
import { LOGO, receberAnexos } from './emails-nfd';
import {
  destinos,
  falhaInicial,
  gravarMensagens,
  prepararContas,
  type Usuario,
} from './emails-mensagens';

/**
 * Alertas por tipo (requisitos §11.1 e §11.2): o cron (a cada 5 minutos) confere cada tipo ligado;
 * chegado o horário, grava a linha do período em `alertas_envios` (o índice único impede repetir)
 * e envia um e-mail pela tabela `emails`. Os `relatorio-*` são dos relatórios agendados.
 */

type Bindings = AppEnv['Bindings'];

const DIA = 86_400_000;

/** Tipos de e-mail que não entram nas falhas nem nos avisos de falha (evita repetir em ciclo). */
export const TIPOS_EMAIL_DO_SISTEMA = ['alerta', 'notificacao'] as const;

/** Quem assina os e-mails do sistema: o administrador inicial ou o primeiro Administrador. */
export async function autorDoSistema(db: Db, env: Bindings): Promise<Usuario | null> {
  const email = env.ADMIN_INICIAL_EMAIL?.trim().toLowerCase();
  const inicial = email
    ? await db
        .select({ id: usuarios.id, email: usuarios.email, nome: usuarios.nome })
        .from(usuarios)
        .where(eq(usuarios.email, email))
        .get()
    : undefined;
  if (inicial) return inicial;
  return (
    (await db
      .select({ id: usuarios.id, email: usuarios.email, nome: usuarios.nome })
      .from(usuarios)
      .innerJoin(cargos, eq(cargos.id, usuarios.cargoId))
      .where(eq(cargos.protegido, true))
      .orderBy(usuarios.id)
      .get()) ?? null
  );
}

export type ResultadoEmailSistema = {
  emailId: number;
  situacao: 'enviado' | 'falhou';
  erro: string | null;
};

/**
 * Grava e envia um e-mail sem anexos montado pelo Worker (alertas, notificações e acesso
 * liberado). `local` = pedido feito no computador local (sem Gmail, o envio é simulado).
 */
export async function enviarEmailDoSistema(
  db: Db,
  env: Bindings,
  tipo: (typeof TIPOS_EMAIL_DO_SISTEMA)[number] | 'acesso',
  autor: Usuario,
  para: string[],
  montar: (comum: {
    ambienteTestes: AmbienteTestesEmail | null;
    rodape: string;
    logo: string;
  }) => EmailMontado,
  fetcher: typeof fetch = fetch,
  local = false,
): Promise<ResultadoEmailSistema> {
  const contas = await prepararContas(db, env, local, fetcher);
  const ida = destinos(contas, [...new Set(para)], []);
  const falha = falhaInicial(contas, ida.para, 'Sem destinatários com e-mail.');
  const montado = montar({
    ambienteTestes: contas.testes
      ? { destinatariosReais: ida.reais, redirecionadoPara: ida.para }
      : null,
    rodape: contas.rodape,
    logo: 'cid:logo',
  });
  const [criado] = await gravarMensagens(
    db,
    env,
    {
      tipo,
      notaIds: [],
      conversa: null,
      partes: [{ montado, anexos: { fotos: 0, comunicados: 0, danfes: 0, xmls: 0 } }],
      para: ida.para,
      copia: ida.copia,
      reais: ida.reais,
      modo: ida.modo,
      agendadoPara: null,
      falhaInicial: falha,
    },
    contas,
    [LOGO],
    autor,
  );
  if (falha) return { emailId: criado.id, situacao: 'falhou', erro: falha };
  const r = await receberAnexos(db, env, criado.id, null, 0, autor, fetcher);
  if (!r.ok) return { emailId: criado.id, situacao: 'falhou', erro: r.erro };
  return r.envio.situacao === 'falhou'
    ? { emailId: criado.id, situacao: 'falhou', erro: r.envio.erro }
    : { emailId: criado.id, situacao: 'enviado', erro: null };
}

/** E-mails dos destinatários do alerta (usuários e cargos só os ativos). */
export async function enderecosDoAlerta(
  db: Db,
  lista: readonly DestinatarioAlerta[],
  fornecedorIds: readonly number[],
): Promise<string[]> {
  const enderecos: string[] = [];
  const usuarioIds = lista.flatMap((d) => (d.tipo === 'usuario' ? [d.id] : []));
  const cargoIds = lista.flatMap((d) => (d.tipo === 'cargo' ? [d.id] : []));
  enderecos.push(
    ...lista.flatMap((d) => (d.tipo === 'fixo' || d.tipo === 'avulso' ? [d.email] : [])),
  );
  if (usuarioIds.length || cargoIds.length) {
    const pessoas = await db
      .select({ id: usuarios.id, cargoId: usuarios.cargoId, email: usuarios.email })
      .from(usuarios)
      .where(eq(usuarios.ativo, true))
      .all();
    enderecos.push(
      ...pessoas
        .filter((p) => usuarioIds.includes(p.id) || cargoIds.includes(p.cargoId))
        .map((p) => p.email),
    );
  }
  const ids = [...new Set(fornecedorIds)].slice(0, 90);
  if (ids.length && lista.some((d) => d.tipo === 'comerciais')) {
    const lista2 = await db
      .selectDistinct({ email: comerciais.email })
      .from(fornecedoresComerciais)
      .innerJoin(comerciais, eq(comerciais.id, fornecedoresComerciais.comercialId))
      .where(and(inArray(fornecedoresComerciais.fornecedorId, ids), eq(comerciais.ativo, true)))
      .all();
    enderecos.push(...lista2.map((c) => c.email));
  }
  if (ids.length && lista.some((d) => d.tipo === 'filial')) {
    const lista3 = await db
      .selectDistinct({ emails: filiais.emails })
      .from(fornecedores)
      .innerJoin(filiais, eq(filiais.id, fornecedores.filialId))
      .where(inArray(fornecedores.id, ids))
      .all();
    enderecos.push(...lista3.flatMap((f) => f.emails));
  }
  return [...new Set(enderecos.map((e) => e.toLowerCase()))];
}

type Itens = {
  colunas: string[];
  linhas: string[][];
  fornecedorIds: number[];
  detalhes: Record<string, unknown>;
};

/** Máximo de linhas na tabela do e-mail (a quantidade total vai no assunto). */
const LINHAS_NO_EMAIL = 300;

async function notasParadas(db: Db, agora: number): Promise<Itens> {
  const [padrao, pendentes, anteriores] = await Promise.all([
    lerConfiguracao(db, 'alertaNotaParada'),
    db
      .select({
        numero: notas.numero,
        tipo: notas.tipo,
        criadoEm: notas.criadoEm,
        fornecedorId: fornecedores.id,
        razaoSocial: fornecedores.razaoSocial,
        alerta: fornecedores.alerta,
      })
      .from(notas)
      .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
      .where(and(eq(notas.status, 'pendente'), isNull(notas.excluidoEm)))
      .all(),
    db
      .select({ detalhes: alertasEnvios.detalhes, executadoEm: alertasEnvios.executadoEm })
      .from(alertasEnvios)
      .where(
        and(
          eq(alertasEnvios.tipo, 'nota-parada'),
          eq(alertasEnvios.situacao, 'enviado'),
          gte(alertasEnvios.executadoEm, new Date(agora - 32 * DIA)),
        ),
      )
      .all(),
  ]);
  const vezes = new Map<number, number[]>();
  for (const a of anteriores) {
    const ids = (a.detalhes as { fornecedores?: number[] }).fornecedores ?? [];
    for (const id of ids) vezes.set(id, [...(vezes.get(id) ?? []), a.executadoEm.getTime()]);
  }
  const paradas = pendentes
    .map((n) => ({
      ...n,
      dias: diasDesde(n.criadoEm.getTime(), agora),
      prazo: prazoDaNota(n.alerta, n.tipo, padrao.prazoDias),
    }))
    .filter(
      (n) =>
        !n.alerta.desligado &&
        n.dias > n.prazo &&
        fornecedorNaVez(
          n.alerta.frequencia ?? padrao.frequencia,
          vezes.get(n.fornecedorId) ?? [],
          agora,
        ),
    )
    .sort((a, b) => b.dias - a.dias);
  const fornecedorIds = [...new Set(paradas.map((n) => n.fornecedorId))];
  return {
    colunas: ['Fornecedor', 'NFD', 'Tipo', 'Parada há'],
    linhas: paradas.map((n) => [
      n.razaoSocial,
      formatarNumeroNota(n.numero),
      ROTULOS_TIPO_NOTA[n.tipo],
      `${n.dias} dias (prazo ${n.prazo})`,
    ]),
    fornecedorIds,
    detalhes: { fornecedores: fornecedorIds },
  };
}

/** Transferências em andamento com a data agendada vencida (prazo único `alertas`). */
export async function transferenciasVencidas(db: Db, agora: number) {
  const { transferenciaVencidaDias } = await lerConfiguracao(db, 'alertas');
  const limite = hojeEmBrasilia(agora - transferenciaVencidaDias * DIA);
  const lista = await db
    .select({
      id: transferencias.id,
      agendadaPara: transferencias.agendadaPara,
      criadoPor: transferencias.criadoPor,
      fornecedorId: fornecedores.id,
      razaoSocial: fornecedores.razaoSocial,
    })
    .from(transferencias)
    .innerJoin(fornecedores, eq(fornecedores.id, transferencias.fornecedorId))
    .where(and(eq(transferencias.status, 'em-transferencia'), isNull(transferencias.excluidoEm)))
    .all();
  return lista
    .map((t) => ({ ...t, dia: msParaDia(t.agendadaPara.getTime()) }))
    .filter((t) => t.dia < limite)
    .sort((a, b) => a.dia.localeCompare(b.dia));
}

async function itensTransferencias(db: Db, agora: number): Promise<Itens> {
  const lista = await transferenciasVencidas(db, agora);
  return {
    colunas: ['Transferência', 'Fornecedor', 'Agendada para'],
    linhas: lista.map((t) => [codigoTransferencia(t.id), t.razaoSocial, diaCurto(t.dia)]),
    fornecedorIds: [...new Set(lista.map((t) => t.fornecedorId))],
    detalhes: { transferencias: lista.map((t) => t.id).slice(0, 500) },
  };
}

async function itensCadastro(db: Db): Promise<Itens> {
  const lista = await db
    .select({
      id: fornecedores.id,
      razaoSocial: fornecedores.razaoSocial,
      cnpj: fornecedores.cnpj,
      filialId: fornecedores.filialId,
      emails: fornecedores.emails,
    })
    .from(fornecedores)
    .where(and(eq(fornecedores.origem, 'nfd'), eq(fornecedores.ativo, true)))
    .all();
  const incompletos = lista.filter(cadastroIncompleto);
  return {
    colunas: ['Fornecedor', 'CNPJ', 'Falta'],
    linhas: incompletos.map((f) => [
      f.razaoSocial,
      formatarCnpj(f.cnpj),
      [f.filialId == null && 'filial', !f.emails.length && 'e-mails'].filter(Boolean).join(' e '),
    ]),
    fornecedorIds: [],
    detalhes: { fornecedores: incompletos.map((f) => f.id).slice(0, 500) },
  };
}

const GERADORES: Record<
  Exclude<AlertaConfiguravel, 'falhas-sistema'>,
  (db: Db, agora: number) => Promise<Itens>
> = {
  'nota-parada': notasParadas,
  'transferencia-vencida': itensTransferencias,
  'cadastro-incompleto': (db) => itensCadastro(db),
};

/** Executa um alerta periódico, se chegou a hora. Devolve o resumo para o log. */
async function executarAlertaPeriodico(
  db: Db,
  env: Bindings,
  tipo: Exclude<AlertaConfiguravel, 'falhas-sistema'>,
  agora: number,
  fetcher: typeof fetch,
): Promise<string | null> {
  const cfg = (await lerConfiguracao(db, 'alertas'))[tipo];
  if (!cfg.ligado || !cfg.destinatarios.length) return null;
  // A nota parada roda todo dia; a frequência é de cada fornecedor.
  const periodo = periodoNaHora(
    tipo === 'nota-parada' ? { ...cfg, frequencia: 'diario' } : cfg,
    agora,
  );
  if (!periodo) return null;
  const ja = await db
    .select({ id: alertasEnvios.id })
    .from(alertasEnvios)
    .where(
      and(
        eq(alertasEnvios.tipo, tipo),
        eq(alertasEnvios.referencia, ''),
        eq(alertasEnvios.periodo, periodo),
      ),
    )
    .get();
  if (ja) return null;
  const itens = await GERADORES[tipo](db, agora);
  // Grava antes de enviar: outra execução ao mesmo tempo não manda de novo.
  const linha = await db
    .insert(alertasEnvios)
    .values({
      tipo,
      periodo,
      situacao: 'falhou',
      quantidade: itens.linhas.length,
      detalhes: itens.detalhes,
      erro: 'O envio não terminou.',
      executadoEm: new Date(agora),
    })
    .onConflictDoNothing()
    .returning({ id: alertasEnvios.id })
    .get();
  if (!linha) return null;
  if (!itens.linhas.length && !cfg.enviarVazio) {
    await db
      .update(alertasEnvios)
      .set({ situacao: 'vazio', erro: null })
      .where(eq(alertasEnvios.id, linha.id));
    return null;
  }
  const resultado = await enviarAlerta(
    db,
    env,
    tipo,
    cfg,
    itens,
    ALERTAS_COM_FORNECEDOR.includes(tipo) ? itens.fornecedorIds : [],
    agora,
    fetcher,
  );
  await db
    .update(alertasEnvios)
    .set({ situacao: resultado.situacao, emailId: resultado.emailId, erro: resultado.erro })
    .where(eq(alertasEnvios.id, linha.id));
  return `Alerta ${TIPOS_ALERTA[tipo]}: ${resultado.situacao} (${itens.linhas.length} itens).`;
}

async function enviarAlerta(
  db: Db,
  env: Bindings,
  tipo: AlertaConfiguravel,
  cfg: { destinatarios: DestinatarioAlerta[]; modelo: { assunto: string; abertura: string } },
  itens: Pick<Itens, 'colunas' | 'linhas'>,
  fornecedorIds: number[],
  agora: number,
  fetcher: typeof fetch,
): Promise<{ situacao: 'enviado' | 'falhou'; emailId: number | null; erro: string | null }> {
  const autor = await autorDoSistema(db, env);
  if (!autor) {
    return {
      situacao: 'falhou',
      emailId: null,
      erro: 'Nenhum administrador para assinar o e-mail.',
    };
  }
  const para = await enderecosDoAlerta(db, cfg.destinatarios, fornecedorIds);
  return enviarEmailDoSistema(
    db,
    env,
    'alerta',
    autor,
    para,
    (comum) =>
      montarEmailAlerta({
        ...comum,
        momento: agora,
        rotulo: TIPOS_ALERTA[tipo],
        modelo: cfg.modelo,
        colunas: itens.colunas,
        linhas: itens.linhas.slice(0, LINHAS_NO_EMAIL),
      }),
    fetcher,
  );
}

/**
 * Falhas do sistema (na hora): e-mail que não saiu, Meu DANFE sem saldo, chave do Meu DANFE
 * recusada e, na hora da limpeza diária, armazenamento acima de 80%. Cada falha sai uma vez
 * (referência + período no índice único).
 */
async function executarFalhasDoSistema(
  db: Db,
  env: Bindings,
  agora: number,
  medirArmazenamento: boolean,
  fetcher: typeof fetch,
): Promise<string | null> {
  const cfg = (await lerConfiguracao(db, 'alertas'))['falhas-sistema'];
  if (!cfg.ligado || !cfg.destinatarios.length) return null;
  const hoje = periodoDoAlerta('diario', agora);
  const desde = new Date(agora - DIA);
  const candidatas: { referencia: string; periodo: string; linha: string[] }[] = [];

  const falhos = await db
    .select({ id: emails.id, assunto: emails.assunto, erro: emails.erro })
    .from(emails)
    .where(
      and(
        eq(emails.situacao, 'falhou'),
        gte(emails.atualizadoEm, desde),
        notInArray(emails.tipo, [...TIPOS_EMAIL_DO_SISTEMA]),
      ),
    )
    .orderBy(desc(emails.id))
    .limit(100)
    .all();
  for (const e of falhos) {
    candidatas.push({
      referencia: `email:${e.id}`,
      periodo: hoje,
      linha: ['E-mail não saiu', `${e.assunto}: ${e.erro ?? 'sem motivo registrado'}`],
    });
  }
  const meuDanfe = await db
    .selectDistinct({ resultado: consultasMeuDanfe.resultado })
    .from(consultasMeuDanfe)
    .where(
      and(
        inArray(consultasMeuDanfe.resultado, ['sem-saldo', 'chave-api']),
        gte(consultasMeuDanfe.realizadaEm, desde),
      ),
    )
    .all();
  for (const { resultado } of meuDanfe) {
    candidatas.push(
      resultado === 'sem-saldo'
        ? {
            referencia: 'meu-danfe-sem-saldo',
            periodo: hoje,
            linha: [
              'Meu DANFE sem saldo',
              'Recarregue o saldo da conta para buscar notas na SEFAZ.',
            ],
          }
        : {
            referencia: 'meu-danfe-chave',
            periodo: hoje,
            linha: [
              'Erro de integração',
              'O Meu DANFE recusou a chave da API. Confira em Painel Admin › Integrações.',
            ],
          },
    );
  }
  if (medirArmazenamento) {
    const { bytes } = await medirArquivos(env.ARQUIVOS);
    const uso = usoArmazenamento(bytes);
    if (uso.aviso) {
      candidatas.push({
        referencia: 'armazenamento-80',
        periodo: periodoDoAlerta('mensal', agora),
        linha: [
          'Armazenamento acima de 80%',
          `${Math.round(uso.fracao * 100)}% do espaço de arquivos usado. Revise os prazos de retenção.`,
        ],
      });
    }
  }

  const novas: { id: number; linha: string[] }[] = [];
  for (const c of candidatas) {
    const gravada = await db
      .insert(alertasEnvios)
      .values({
        tipo: 'falhas-sistema',
        referencia: c.referencia,
        periodo: c.periodo,
        situacao: 'falhou',
        quantidade: 1,
        erro: 'O envio não terminou.',
        executadoEm: new Date(agora),
      })
      .onConflictDoNothing()
      .returning({ id: alertasEnvios.id })
      .get();
    if (gravada) novas.push({ id: gravada.id, linha: c.linha });
  }
  if (!novas.length) return null;
  const resultado = await enviarAlerta(
    db,
    env,
    'falhas-sistema',
    cfg,
    { colunas: ['Falha', 'Detalhe'], linhas: novas.map((n) => n.linha) },
    [],
    agora,
    fetcher,
  );
  await db
    .update(alertasEnvios)
    .set({ situacao: resultado.situacao, emailId: resultado.emailId, erro: resultado.erro })
    .where(
      inArray(
        alertasEnvios.id,
        novas.map((n) => n.id),
      ),
    );
  return `Alerta Falhas do sistema: ${resultado.situacao} (${novas.length} falhas).`;
}

/** Todos os alertas do momento, cada tipo isolado (a falha de um não impede os outros). */
export async function executarAlertas(
  db: Db,
  env: Bindings,
  agora: number,
  opcoes: { medirArmazenamento?: boolean; fetcher?: typeof fetch } = {},
): Promise<string[]> {
  const fetcher = opcoes.fetcher ?? fetch;
  const resultados = await Promise.allSettled(
    ALERTAS_CONFIGURAVEIS.map((tipo) =>
      tipo === 'falhas-sistema'
        ? executarFalhasDoSistema(db, env, agora, opcoes.medirArmazenamento ?? false, fetcher)
        : executarAlertaPeriodico(db, env, tipo, agora, fetcher),
    ),
  );
  const falhas = resultados.filter((r) => r.status === 'rejected');
  if (falhas.length) throw falhas[0].reason;
  return resultados.flatMap((r) => (r.status === 'fulfilled' && r.value ? [r.value] : []));
}

/** Último envio de cada tipo (Painel Admin › Prazos e alertas). */
export async function ultimosEnvios(db: Db) {
  const linhas = await db
    .select({
      tipo: alertasEnvios.tipo,
      executadoEm: sql<number>`max(${alertasEnvios.executadoEm})`,
    })
    .from(alertasEnvios)
    // Envio único de relatório ainda por sair não é "último envio".
    .where(ne(alertasEnvios.situacao, 'agendado'))
    .groupBy(alertasEnvios.tipo)
    .all();
  const detalhes = await Promise.all(
    linhas.map((l) =>
      db
        .select({
          tipo: alertasEnvios.tipo,
          executadoEm: alertasEnvios.executadoEm,
          situacao: alertasEnvios.situacao,
          quantidade: alertasEnvios.quantidade,
          erro: alertasEnvios.erro,
        })
        .from(alertasEnvios)
        .where(
          and(
            eq(alertasEnvios.tipo, l.tipo),
            eq(alertasEnvios.executadoEm, new Date(Number(l.executadoEm))),
            ne(alertasEnvios.situacao, 'agendado'),
          ),
        )
        .orderBy(desc(alertasEnvios.id))
        .get(),
    ),
  );
  return detalhes.flatMap((d) => (d ? [{ ...d, executadoEm: d.executadoEm.getTime() }] : []));
}

/** Retenção (`retencao.alertasEnvios`): apaga os envios antigos, em lote. */
export async function apagarEnviosVencidos(db: Db, agora: number) {
  const { alertasEnvios: prazo } = await lerConfiguracao(db, 'retencao');
  const limite = inicioDoPrazo(agora, prazo);
  const apagados = await db
    .delete(alertasEnvios)
    .where(
      inArray(
        alertasEnvios.id,
        db
          .select({ id: alertasEnvios.id })
          .from(alertasEnvios)
          .where(lt(alertasEnvios.executadoEm, limite))
          .limit(1000),
      ),
    )
    .returning({ id: alertasEnvios.id })
    .all();
  return { apagados: apagados.length };
}
