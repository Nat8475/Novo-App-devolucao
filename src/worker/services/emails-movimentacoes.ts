import { and, asc, desc, eq, gte, inArray, isNull } from 'drizzle-orm';
import type { TipoEmailFixo } from '@/shared/emails-fixos';
import {
  codigoVenda,
  montarEmailReabertura,
  montarEmailVenda,
  type FornecedorMovimentacao,
  type NotaReabertaEmail,
} from '@/shared/emails/modelo-movimentacoes';
import { codigoTransferencia, msParaDia } from '@/shared/transferencias';
import { nomesDosStatus } from '@/shared/status-config';
import type { Db } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import {
  auditoria,
  comerciais,
  emails,
  emailsFixos,
  emailsNotas,
  fornecedores,
  fornecedoresComerciais,
  notas,
  vendas,
} from '../db/schema';
import { receberAnexos, type EnvEmails, type ResultadoEnvio } from './emails-nfd';
import {
  destinos,
  falhaInicial,
  gravarMensagens,
  imagensDoUsuario,
  prepararContas,
  type Usuario,
} from './emails-mensagens';

/**
 * E-mails de baixa para venda e de reabertura (requisitos §8.2, §8.3 e §10.2): para os e-mails
 * fixos marcados com o tipo e os destinatários extras do Admin. Saem logo depois da ação, sem
 * anexos, montados inteiros pelo Worker.
 */

type Falha = { ok: false; status: 404 | 409 | 422 | 503; erro: string };

type Resultado = { ok: true; envio: ResultadoEnvio } | Falha;

/** Destinatários do tipo: e-mails fixos com o tipo marcado + os do Admin. */
export async function destinatariosMovimentacao(
  db: Db,
  tipo: Extract<TipoEmailFixo, 'venda' | 'reabertura'>,
) {
  const [fixos, config] = await Promise.all([
    db
      .select({ email: emailsFixos.email, tipos: emailsFixos.tipos })
      .from(emailsFixos)
      .where(eq(emailsFixos.ativo, true))
      .all(),
    lerConfiguracao(db, tipo === 'venda' ? 'emailVenda' : 'emailReabertura'),
  ]);
  return [
    ...new Set([
      ...fixos.filter((f) => f.tipos.includes(tipo)).map((f) => f.email),
      ...config.destinatarios,
    ]),
  ];
}

async function fornecedoresDe(
  db: Db,
  ids: number[],
): Promise<(FornecedorMovimentacao & { id: number })[]> {
  const unicos = [...new Set(ids)];
  const [lista, atendem] = await Promise.all([
    db
      .select({
        id: fornecedores.id,
        razaoSocial: fornecedores.razaoSocial,
        cnpj: fornecedores.cnpj,
      })
      .from(fornecedores)
      .where(inArray(fornecedores.id, unicos))
      .orderBy(asc(fornecedores.razaoSocial))
      .all(),
    db
      .select({ fornecedorId: fornecedoresComerciais.fornecedorId, nome: comerciais.nome })
      .from(fornecedoresComerciais)
      .innerJoin(comerciais, eq(comerciais.id, fornecedoresComerciais.comercialId))
      .where(and(inArray(fornecedoresComerciais.fornecedorId, unicos), eq(comerciais.ativo, true)))
      .all(),
  ]);
  return lista.map((f) => ({
    ...f,
    comerciais: atendem.filter((a) => a.fornecedorId === f.id).map((a) => a.nome),
  }));
}

/** Grava a mensagem (sem anexos) e já envia. */
async function gravarEEnviar(
  db: Db,
  env: EnvEmails,
  usuario: Usuario,
  local: boolean,
  fetcher: typeof fetch,
  tipo: 'venda' | 'reabertura',
  notaIds: number[],
  montar: (comum: {
    momento: number;
    usuario: string;
    ambienteTestes: { destinatariosReais: string[]; redirecionadoPara: string[] } | null;
    imagens: { logo: string; assinatura: string | null };
    rodape: string;
  }) => ReturnType<typeof montarEmailVenda>,
): Promise<Resultado> {
  const [contas, para, imagens] = await Promise.all([
    prepararContas(db, env, local, fetcher),
    destinatariosMovimentacao(db, tipo),
    imagensDoUsuario(db, env, usuario.id),
  ]);
  const ida = destinos(contas, para, []);
  const falha = falhaInicial(
    contas,
    ida.para,
    `Sem destinatários: marque o tipo "${tipo === 'venda' ? 'Venda' : 'Reabertura'}" num e-mail fixo ou cadastre em Painel Admin › Modelos e envio.`,
  );
  const montado = montar({
    momento: Date.now(),
    usuario: usuario.nome || usuario.email,
    ambienteTestes: contas.testes
      ? { destinatariosReais: ida.reais, redirecionadoPara: ida.para }
      : null,
    imagens: imagens.enderecos,
    rodape: contas.rodape,
  });
  const [criado] = await gravarMensagens(
    db,
    env,
    {
      tipo,
      notaIds,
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
    imagens.embutidas,
    usuario,
  );
  if (falha) return { ok: false, status: 503, erro: falha };
  const r = await receberAnexos(db, env, criado.id, null, 0, usuario, fetcher);
  if (!r.ok) return { ok: false, status: 409, erro: r.erro };
  return { ok: true, envio: r.envio };
}

/** E-mail da venda registrada agora por este usuário. */
export async function enviarEmailVenda(
  db: Db,
  env: EnvEmails,
  vendaId: number,
  usuario: Usuario,
  local: boolean,
  fetcher: typeof fetch = fetch,
): Promise<Resultado> {
  const venda = await db.select().from(vendas).where(eq(vendas.id, vendaId)).get();
  if (!venda || venda.criadoPor !== usuario.id) {
    return { ok: false, status: 404, erro: 'Venda não encontrada.' };
  }
  const lista = await db
    .select()
    .from(notas)
    .where(and(eq(notas.vendaId, vendaId), isNull(notas.excluidoEm)))
    .orderBy(asc(notas.numero))
    .all();
  if (!lista.length) return { ok: false, status: 404, erro: 'Venda não encontrada.' };
  const ja = await db
    .select({ id: emails.id })
    .from(emails)
    .innerJoin(emailsNotas, eq(emailsNotas.emailId, emails.id))
    .where(
      and(
        eq(emails.tipo, 'venda'),
        inArray(
          emailsNotas.notaId,
          lista.map((n) => n.id),
        ),
        gte(emails.criadoEm, venda.criadoEm),
      ),
    )
    .get();
  if (ja) return { ok: false, status: 409, erro: 'O e-mail desta venda já foi enviado.' };
  const [config, listaFornecedores] = await Promise.all([
    lerConfiguracao(db, 'emailVenda'),
    fornecedoresDe(
      db,
      lista.map((n) => n.fornecedorId),
    ),
  ]);
  return gravarEEnviar(
    db,
    env,
    usuario,
    local,
    fetcher,
    'venda',
    lista.map((n) => n.id),
    (comum) =>
      montarEmailVenda({
        ...comum,
        modelo: config.modelo,
        codigo: codigoVenda(venda.id),
        fornecedores: listaFornecedores,
        notas: lista.map((n) => ({
          numero: n.numero,
          documento: n.documento,
          tipo: n.tipo,
          volumes: n.volumes,
          valorCentavos: n.valorCentavos,
        })),
        venda: {
          motivo: venda.motivo,
          valorCentavos: venda.valorCentavos,
          data: msParaDia(venda.data.getTime()),
          numeroDocumento: venda.numeroDocumento,
          observacoes: venda.observacoes,
        },
      }),
  );
}

/**
 * E-mail das notas reabertas agora por este usuário (a última reabertura de cada uma, há no
 * máximo uma hora; o motivo vem dela).
 */
export async function enviarEmailReabertura(
  db: Db,
  env: EnvEmails,
  notaIds: number[],
  usuario: Usuario,
  local: boolean,
  fetcher: typeof fetch = fetch,
): Promise<Resultado> {
  const ids = [...new Set(notaIds)];
  const lista = await db
    .select()
    .from(notas)
    .where(and(inArray(notas.id, ids), isNull(notas.excluidoEm)))
    .orderBy(asc(notas.numero))
    .all();
  if (lista.length !== ids.length) return { ok: false, status: 404, erro: 'Nota não encontrada.' };
  const registros = await db
    .select({
      entidadeId: auditoria.entidadeId,
      usuarioId: auditoria.usuarioId,
      ocorridoEm: auditoria.ocorridoEm,
      antes: auditoria.antes,
      depois: auditoria.depois,
    })
    .from(auditoria)
    .where(
      and(
        eq(auditoria.entidade, 'nota'),
        eq(auditoria.acao, 'nota.reaberta'),
        inArray(
          auditoria.entidadeId,
          ids.map((id) => String(id)),
        ),
      ),
    )
    .orderBy(desc(auditoria.id))
    .all();
  const recente = Date.now() - 3_600_000;
  const reaberturas = new Map<number, (typeof registros)[number]>();
  for (const r of registros) {
    if (!reaberturas.has(Number(r.entidadeId))) reaberturas.set(Number(r.entidadeId), r);
  }
  if (
    lista.some((n) => {
      const r = reaberturas.get(n.id);
      return (
        n.status !== 'pendente' ||
        !r ||
        r.usuarioId !== usuario.id ||
        r.ocorridoEm.getTime() < recente
      );
    })
  ) {
    return {
      ok: false,
      status: 409,
      erro: 'Só dá para enviar o e-mail das notas que você acabou de reabrir.',
    };
  }
  const ja = await db
    .select({ id: emails.id, criadoEm: emails.criadoEm, notaId: emailsNotas.notaId })
    .from(emails)
    .innerJoin(emailsNotas, eq(emailsNotas.emailId, emails.id))
    .where(and(eq(emails.tipo, 'reabertura'), inArray(emailsNotas.notaId, ids)))
    .all();
  if (ja.some((e) => e.criadoEm.getTime() >= reaberturas.get(e.notaId)!.ocorridoEm.getTime())) {
    return { ok: false, status: 409, erro: 'O e-mail desta reabertura já foi enviado.' };
  }
  const [config, configStatus, listaFornecedores] = await Promise.all([
    lerConfiguracao(db, 'emailReabertura'),
    lerConfiguracao(db, 'status'),
    fornecedoresDe(
      db,
      lista.map((n) => n.fornecedorId),
    ),
  ]);
  const motivo = (reaberturas.get(lista[0].id)!.depois as { motivo?: string }).motivo ?? '';
  const notasEmail: NotaReabertaEmail[] = lista.map((n) => {
    const r = reaberturas.get(n.id)!;
    const antes = (r.antes ?? {}) as { status?: string };
    const depois = (r.depois ?? {}) as { transferenciaId?: number | null };
    return {
      numero: n.numero,
      documento: n.documento,
      tipo: n.tipo,
      volumes: n.volumes,
      valorCentavos: n.valorCentavos,
      fornecedor: listaFornecedores.find((f) => f.id === n.fornecedorId)?.razaoSocial ?? '',
      anterior: antes.status === 'venda' ? 'venda' : 'devolvido',
      saidaEm: null,
      transferencia: depois.transferenciaId ? codigoTransferencia(depois.transferenciaId) : null,
    };
  });
  return gravarEEnviar(db, env, usuario, local, fetcher, 'reabertura', ids, (comum) =>
    montarEmailReabertura({
      ...comum,
      modelo: config.modelo,
      fornecedores: listaFornecedores,
      notas: notasEmail,
      motivo,
      nomesStatus: nomesDosStatus(configStatus),
    }),
  );
}
