import { and, asc, eq, gte, inArray, isNull, lt, notInArray } from 'drizzle-orm';
import { horarioDeHoje, naJanelaDoHorario } from '@/shared/alertas-config';
import { AVISOS_LISTA_SOMA, type TipoAvisoConfiguravel } from '@/shared/avisos-sininho';
import type { EntidadeComentario } from '@/shared/comentarios';
import { montarEmailNotificacoes } from '@/shared/emails/modelo-alertas';
import { rotuloNotaEmail } from '@/shared/emails/modelo-nfd';
import { diasDesde, prazoDaNota } from '@/shared/lista-notas';
import { canalDoTipo, type TipoNotificacao } from '@/shared/notificacoes';
import { cargoTemPermissao, type Permissao } from '@/shared/permissoes';
import { resolverPreferencias } from '@/shared/preferencias';
import { inicioDoPrazo } from '@/shared/retencao';
import { codigoTransferencia, diaCurto } from '@/shared/transferencias';
import { criarDb, type Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import {
  cargos,
  emails,
  emailsNotas,
  filiais,
  fornecedores,
  notas,
  notificacoes,
  transferencias,
  usuarios,
} from '../db/schema';
import { registrarErro } from '../erros';
import type { AppEnv } from '../tipos';
import { enviarEmailDoSistema, TIPOS_EMAIL_DO_SISTEMA, transferenciasVencidas } from './alertas';

/**
 * Central de notificações (requisitos §11.3; `docs/fase-3-contratos.md`, tabela `notificacoes`).
 * Grava o aviso para cada pessoa que quer o tipo, no sininho ou por e-mail (preferências de cada
 * usuário). O e-mail sai pela tarefa agendada: "na hora" na execução seguinte (até 5 minutos) e
 * "resumo diário" no horário escolhido.
 */

type Bindings = AppEnv['Bindings'];

const DIA = 86_400_000;

export type NovaNotificacao = {
  tipo: TipoNotificacao;
  texto: string;
  link?: string | null;
  entidade?: string | null;
  entidadeId?: number | null;
  /** Quem causou o aviso (não recebe o próprio aviso); null = o sistema. */
  autorId?: number | null;
  dados?: Record<string, unknown>;
};

/**
 * Usuários e cargos escolhidos no Painel Admin para o tipo (`avisosSininho`), ou null quando o
 * tipo segue a regra padrão de quem chama.
 */
async function destinatariosEscolhidos(db: Db, tipo: TipoAvisoConfiguravel) {
  const lista = (await lerConfiguracao(db, 'avisosSininho'))[tipo];
  if (!lista) return null;
  const cargoIds = lista.flatMap((d) => (d.tipo === 'cargo' ? [d.id] : []));
  const doCargo = cargoIds.length
    ? await db
        .select({ id: usuarios.id })
        .from(usuarios)
        .where(and(inArray(usuarios.cargoId, cargoIds), eq(usuarios.ativo, true)))
        .all()
    : [];
  return [
    ...lista.flatMap((d) => (d.tipo === 'usuario' ? [d.id] : [])),
    ...doCargo.map((u) => u.id),
  ];
}

/**
 * Grava o aviso para quem quer o tipo. `usuarioIds` é a regra padrão; o Admin pode trocá-la por
 * tipo (`avisosSininho`), menos na menção. Devolve quantos foram gravados.
 */
export async function gravarNotificacoes(
  db: Db,
  usuarioIds: readonly number[],
  n: NovaNotificacao,
): Promise<number> {
  const escolhidos = n.tipo === 'mencao' ? null : await destinatariosEscolhidos(db, n.tipo);
  const soma = escolhidos && (AVISOS_LISTA_SOMA as readonly string[]).includes(n.tipo);
  const ids = [
    ...new Set(soma ? [...usuarioIds, ...escolhidos] : (escolhidos ?? usuarioIds)),
  ].filter((id) => id !== n.autorId);
  if (!ids.length) return 0;
  const pessoas = [];
  // O D1 aceita até 100 parâmetros por comando: busca em lotes de 90.
  for (let i = 0; i < ids.length; i += 90) {
    pessoas.push(
      ...(await db
        .select({ id: usuarios.id, preferencias: usuarios.preferencias })
        .from(usuarios)
        .where(and(inArray(usuarios.id, ids.slice(i, i + 90)), eq(usuarios.ativo, true)))
        .all()),
    );
  }
  const destino = pessoas.filter((p) => {
    const canal = canalDoTipo(resolverPreferencias(p.preferencias).notificacoes, n.tipo);
    return canal.sistema || canal.email !== 'nao';
  });
  // O D1 aceita até 100 parâmetros por comando (9 colunas por linha).
  for (let i = 0; i < destino.length; i += 10) {
    await db.insert(notificacoes).values(
      destino.slice(i, i + 10).map((p) => ({
        usuarioId: p.id,
        tipo: n.tipo,
        texto: n.texto,
        link: n.link ?? null,
        entidade: n.entidade ?? null,
        entidadeId: n.entidadeId ?? null,
        autorId: n.autorId ?? null,
        dados: n.dados ?? {},
      })),
    );
  }
  return destino.length;
}

/**
 * Para os pontos de origem (comentário, lançamento, filial): o aviso nunca atrapalha a ação que
 * o causou; a falha vai para o registro de erros.
 */
async function semAtrapalhar(env: Bindings, onde: string, acao: (db: Db) => Promise<unknown>) {
  try {
    await acao(criarDb(env.DB));
  } catch (erro) {
    void registrarErro(env, null, {
      origem: 'tarefa',
      mensagem: erro instanceof Error ? `${erro.name}: ${erro.message}` : String(erro),
      pilha: erro instanceof Error ? erro.stack : undefined,
      onde: `notificações: ${onde}`,
    }).envio.catch(() => null);
  }
}

/** Usuários ativos cujo cargo tem alguma das permissões. */
export async function usuariosComPermissao(db: Db, permissoes: readonly Permissao[]) {
  const lista = await db
    .select({ id: usuarios.id, protegido: cargos.protegido, permissoes: cargos.permissoes })
    .from(usuarios)
    .innerJoin(cargos, eq(cargos.id, usuarios.cargoId))
    .where(eq(usuarios.ativo, true))
    .all();
  return lista.filter((u) => permissoes.some((p) => cargoTemPermissao(u, p))).map((u) => u.id);
}

function trecho(texto: string, tamanho = 120) {
  const limpo = texto.replace(/\s+/g, ' ').trim();
  return limpo.length > tamanho ? `${limpo.slice(0, tamanho - 1)}…` : limpo;
}

// --- Pontos de origem ---------------------------------------------------------------------------

/** Menção em comentário: avisa cada pessoa mencionada. */
export function notificarMencao(
  env: Bindings,
  c: {
    entidade: EntidadeComentario;
    id: number;
    texto: string;
    mencoes: readonly number[];
    autor: { id: number; nome: string; email: string };
  },
) {
  if (!c.mencoes.length) return Promise.resolve();
  return semAtrapalhar(env, 'menção', async (db) => {
    let rotulo = codigoTransferencia(c.id);
    if (c.entidade === 'nota') {
      const nota = await db
        .select({ numero: notas.numero, documento: notas.documento })
        .from(notas)
        .where(eq(notas.id, c.id))
        .get();
      rotulo = nota ? rotuloNotaEmail(nota) : 'uma nota';
    }
    await gravarNotificacoes(db, c.mencoes, {
      tipo: 'mencao',
      texto: `${c.autor.nome || c.autor.email} mencionou você em ${rotulo}: “${trecho(c.texto)}”`,
      link: c.entidade === 'nota' ? `/notas/${c.id}` : `/transferencias/${c.id}`,
      entidade: c.entidade,
      entidadeId: c.id,
      autorId: c.autor.id,
    });
  });
}

/** NFDs lançadas: uma notificação por lançamento e usuário. */
export function notificarNfdNova(
  env: Bindings,
  l: {
    lancamentoId: number;
    quantidade: number;
    autor: { id: number; nome: string; email: string };
  },
) {
  return semAtrapalhar(env, 'NFD nova', async (db) => {
    const quem = l.autor.nome || l.autor.email;
    await gravarNotificacoes(db, await usuariosComPermissao(db, ['consultar']), {
      tipo: 'nfd-nova',
      texto:
        l.quantidade === 1
          ? `1 NFD lançada por ${quem}.`
          : `${l.quantidade.toLocaleString('pt-BR')} NFDs lançadas por ${quem}.`,
      link: '/notas',
      entidade: 'lancamento',
      entidadeId: l.lancamentoId,
      autorId: l.autor.id,
      dados: { quantidade: l.quantidade },
    });
  });
}

/** A filial confirmou a entrega pelo link: avisa quem criou e quem registra entregas. */
export function notificarEntregaConfirmada(
  env: Bindings,
  transferenciaId: number,
  situacao: string,
) {
  return semAtrapalhar(env, 'entrega confirmada', async (db) => {
    const t = await db
      .select({ criadoPor: transferencias.criadoPor, filial: filiais.nome })
      .from(transferencias)
      .leftJoin(filiais, eq(filiais.id, transferencias.filialId))
      .where(eq(transferencias.id, transferenciaId))
      .get();
    if (!t) return;
    const codigo = codigoTransferencia(transferenciaId);
    const quem = t.filial ?? 'A filial';
    await gravarNotificacoes(
      db,
      [t.criadoPor, ...(await usuariosComPermissao(db, ['registrarEntrega']))],
      {
        tipo: 'entrega-confirmada',
        texto:
          situacao === 'validada'
            ? `${quem} confirmou a entrega da ${codigo}.`
            : `${quem} confirmou a entrega da ${codigo}. Falta validar.`,
        link: `/transferencias/${transferenciaId}`,
        entidade: 'transferencia',
        entidadeId: transferenciaId,
      },
    );
  });
}

// --- Tarefa agendada ----------------------------------------------------------------------------

/** E-mails que falharam no último dia: avisa quem enviou (uma vez por e-mail). */
export async function notificarEmailsComFalha(db: Db, agora: number) {
  const falhos = await db
    .select({
      id: emails.id,
      assunto: emails.assunto,
      erro: emails.erro,
      criadoPor: emails.criadoPor,
      transferenciaId: emails.transferenciaId,
    })
    .from(emails)
    .where(
      and(
        eq(emails.situacao, 'falhou'),
        gte(emails.atualizadoEm, new Date(agora - DIA)),
        notInArray(emails.tipo, [...TIPOS_EMAIL_DO_SISTEMA]),
      ),
    )
    .limit(50)
    .all();
  if (!falhos.length) return 0;
  const avisados = await db
    .select({ id: notificacoes.entidadeId })
    .from(notificacoes)
    .where(
      and(
        eq(notificacoes.entidade, 'email'),
        inArray(
          notificacoes.entidadeId,
          falhos.map((f) => f.id),
        ),
      ),
    )
    .all();
  let gravadas = 0;
  for (const f of falhos.filter((f) => !avisados.some((a) => a.id === f.id))) {
    const nota = f.transferenciaId
      ? null
      : await db
          .select({ notaId: emailsNotas.notaId })
          .from(emailsNotas)
          .where(eq(emailsNotas.emailId, f.id))
          .get();
    gravadas += await gravarNotificacoes(db, [f.criadoPor], {
      tipo: 'email-falha',
      texto: `O e-mail “${trecho(f.assunto, 80)}” não saiu: ${f.erro ?? 'motivo não registrado.'}`,
      link: f.transferenciaId
        ? `/transferencias/${f.transferenciaId}`
        : nota
          ? `/notas/${nota.notaId}`
          : null,
      entidade: 'email',
      entidadeId: f.id,
    });
  }
  return gravadas;
}

/**
 * Prazo vencendo e transferências vencidas: uma vez por dia, na execução do cron que cai no
 * horário da configuração `alertas.notificacoes`.
 */
export async function notificarPrazos(db: Db, agora: number) {
  const config = await lerConfiguracao(db, 'alertas');
  if (!naJanelaDoHorario(config.notificacoes.horario, agora)) return 0;
  let gravadas = 0;

  const { prazoDias } = await lerConfiguracao(db, 'alertaNotaParada');
  const pendentes = await db
    .select({ tipo: notas.tipo, criadoEm: notas.criadoEm, alerta: fornecedores.alerta })
    .from(notas)
    .innerJoin(fornecedores, eq(fornecedores.id, notas.fornecedorId))
    .where(and(eq(notas.status, 'pendente'), isNull(notas.excluidoEm)))
    .all();
  const dias = config.notificacoes.prazoVencendoDias;
  // Uma vez por dia: se o horário mudar depois do aviso de hoje, não repete.
  const jaAvisado = await db
    .select({ id: notificacoes.id })
    .from(notificacoes)
    .where(
      and(
        eq(notificacoes.tipo, 'prazo-vencendo'),
        gte(notificacoes.criadoEm, new Date(horarioDeHoje('00:00', agora))),
      ),
    )
    .get();
  const vencendo = jaAvisado
    ? 0
    : pendentes.filter((n) => {
        if (n.alerta.desligado) return false;
        const faltam =
          prazoDaNota(n.alerta, n.tipo, prazoDias) - diasDesde(n.criadoEm.getTime(), agora);
        return faltam >= 0 && faltam < dias;
      }).length;
  if (vencendo) {
    gravadas += await gravarNotificacoes(db, await usuariosComPermissao(db, ['consultar']), {
      tipo: 'prazo-vencendo',
      texto:
        vencendo === 1
          ? `1 nota vence o prazo nos próximos ${dias} dias.`
          : `${vencendo.toLocaleString('pt-BR')} notas vencem o prazo nos próximos ${dias} dias.`,
      link: '/notas?aba=pendentes&ordem=parada',
      dados: { quantidade: vencendo, dias },
    });
  }

  const vencidas = await transferenciasVencidas(db, agora);
  if (vencidas.length) {
    const avisadas = await db
      .selectDistinct({ id: notificacoes.entidadeId })
      .from(notificacoes)
      .where(
        and(
          eq(notificacoes.tipo, 'transferencia-vencida'),
          inArray(notificacoes.entidadeId, vencidas.map((t) => t.id).slice(0, 90)),
        ),
      )
      .all();
    for (const t of vencidas.slice(0, 90).filter((t) => !avisadas.some((a) => a.id === t.id))) {
      gravadas += await gravarNotificacoes(db, [t.criadoPor], {
        tipo: 'transferencia-vencida',
        texto: `${codigoTransferencia(t.id)} (${t.razaoSocial}) passou da data agendada, ${diaCurto(t.dia)}, sem a entrega registrada.`,
        link: `/transferencias/${t.id}`,
        entidade: 'transferencia',
        entidadeId: t.id,
      });
    }
  }
  return gravadas;
}

/**
 * E-mail das notificações: "na hora" (as ainda não enviadas) e o resumo diário (as criadas antes
 * do horário de hoje da pessoa, já passado). Um e-mail por pessoa por execução; marca
 * `enviada_por_email_em` antes de enviar, para nunca repetir.
 */
export async function enviarNotificacoesPorEmail(db: Db, env: Bindings, agora: number) {
  const pendentes = await db
    .select({
      id: notificacoes.id,
      usuarioId: notificacoes.usuarioId,
      tipo: notificacoes.tipo,
      texto: notificacoes.texto,
      criadoEm: notificacoes.criadoEm,
    })
    .from(notificacoes)
    .where(
      and(
        isNull(notificacoes.enviadaPorEmailEm),
        gte(notificacoes.criadoEm, new Date(agora - 2 * DIA)),
      ),
    )
    .orderBy(asc(notificacoes.id))
    .limit(1000)
    .all();
  if (!pendentes.length) return 0;
  const pessoas = await db
    .select({
      id: usuarios.id,
      email: usuarios.email,
      nome: usuarios.nome,
      preferencias: usuarios.preferencias,
    })
    .from(usuarios)
    .where(
      and(
        inArray(usuarios.id, [...new Set(pendentes.map((p) => p.usuarioId))].slice(0, 90)),
        eq(usuarios.ativo, true),
      ),
    )
    .all();
  let enviados = 0;
  for (const pessoa of pessoas) {
    const prefs = resolverPreferencias(pessoa.preferencias);
    const horario = horarioDeHoje(prefs.resumoHorario, agora);
    let resumo = false;
    const itens = pendentes.filter((p) => {
      if (p.usuarioId !== pessoa.id) return false;
      const { email } = canalDoTipo(prefs.notificacoes, p.tipo);
      if (email === 'na-hora') return true;
      const noResumo = email === 'resumo' && agora >= horario && p.criadoEm.getTime() < horario;
      resumo ||= noResumo;
      return noResumo;
    });
    if (!itens.length) continue;
    await db
      .update(notificacoes)
      .set({ enviadaPorEmailEm: new Date(agora) })
      .where(
        inArray(
          notificacoes.id,
          itens.map((i) => i.id),
        ),
      );
    await enviarEmailDoSistema(db, env, 'notificacao', pessoa, [pessoa.email], (comum) =>
      montarEmailNotificacoes({
        ...comum,
        momento: agora,
        resumo,
        itens: itens.map((i) => ({ texto: i.texto, criadoEm: i.criadoEm.getTime() })),
      }),
    );
    enviados++;
  }
  return enviados;
}

/** Retenção (`retencao.notificacoes`): apaga as antigas, em lote. */
export async function apagarNotificacoesVencidas(db: Db, agora: number) {
  const { notificacoes: prazo } = await lerConfiguracao(db, 'retencao');
  const limite = inicioDoPrazo(agora, prazo);
  const apagadas = await db
    .delete(notificacoes)
    .where(
      inArray(
        notificacoes.id,
        db
          .select({ id: notificacoes.id })
          .from(notificacoes)
          .where(lt(notificacoes.criadoEm, limite))
          .limit(1000),
      ),
    )
    .returning({ id: notificacoes.id })
    .all();
  return { apagadas: apagadas.length };
}
