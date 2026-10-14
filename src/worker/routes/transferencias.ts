import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { validator } from 'hono/validator';
import {
  cancelarSchema,
  conferirComprovante,
  entregaSchema,
  filtrosTransferenciasSchema,
  LIMITE_COMPROVANTES,
  novaTransferenciaSchema,
  protocoloSchema,
  reagendarSchema,
  type TipoComprovante,
} from '@/shared/transferencias';
import { EXTENSOES } from '@/shared/arquivos';
import { registrarAuditoria } from '../db/auditoria';
import { criarDb } from '../db/cliente';
import { comprovantes } from '../db/schema';
import { exigirPermissao } from '../middleware/sessao';
import {
  cancelarTransferencia,
  criarTransferencia,
  detalharTransferencia,
  listarTransferencias,
  prepararTransferencia,
  reagendarTransferencia,
  registrarEntrega,
  registrarProtocolo,
  transferenciaDaNota,
  type Autor,
  type ComprovanteNovo,
} from '../services/transferencias';
import type { AppEnv } from '../tipos';
import { lerId, validarJson } from '../validacao';

/** Formulário do "Registrar entrega": campos e os arquivos de cada tipo. */
type FormEntrega = {
  entregueEm: string;
  recebedor: string;
  observacao?: string;
  canhoto?: File | File[];
  comunicado?: File | File[];
};

function lerIds(texto: string | undefined): number[] {
  return (texto ?? '')
    .split(',')
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 200);
}

function arquivosDe(valor: unknown): File[] {
  const lista = Array.isArray(valor) ? valor : valor === undefined ? [] : [valor];
  return lista.filter((v): v is File => v instanceof File && v.size > 0);
}

/** Quem fez, para a auditoria. */
function autorDe(c: {
  get: (k: 'usuario') => AppEnv['Variables']['usuario'];
  req: { header: (n: string) => string | undefined };
}): Autor & { usuarioId: number } {
  const usuario = c.get('usuario')!;
  return {
    usuarioId: usuario.id,
    usuarioEmail: usuario.email,
    usuarioNome: usuario.nome,
    ip: c.req.header('cf-connecting-ip') ?? null,
  };
}

const NAO_ENCONTRADA = { erro: 'Transferência não encontrada.' };

/** Transferências (requisitos §9; rodada 4). */
export const rotasTransferencias = new Hono<AppEnv>()
  .use(exigirPermissao('consultar', 'gerenciarTransferencias', 'registrarEntrega'))

  .get(
    '/',
    // Filtros da URL: valor inválido volta ao padrão, sem erro.
    validator('query', (valor) => filtrosTransferenciasSchema.parse(valor)),
    async (c) => c.json(await listarTransferencias(criarDb(c.env.DB), c.req.valid('query'))),
  )

  /** Dados da nova transferência: fornecedores com pendentes, pendentes, fretes e filiais. */
  .get(
    '/preparar',
    exigirPermissao('gerenciarTransferencias'),
    validator('query', (valor) => valor as { notas?: string; fornecedorId?: string }),
    async (c) => {
      const { notas, fornecedorId } = c.req.valid('query');
      const id = fornecedorId ? lerId(fornecedorId) : null;
      return c.json(
        await prepararTransferencia(criarDb(c.env.DB), {
          notas: lerIds(notas),
          fornecedorId: id ?? undefined,
        }),
      );
    },
  )

  /** Onde está a nota: a transferência atual ou a última (resumo do detalhe da nota). */
  .get('/da-nota/:notaId', async (c) => {
    const id = lerId(c.req.param('notaId'));
    if (!id) return c.json({ transferencia: null });
    return c.json(await transferenciaDaNota(criarDb(c.env.DB), id));
  })

  .get('/:id', async (c) => {
    const id = lerId(c.req.param('id'));
    const detalhe = id ? await detalharTransferencia(criarDb(c.env.DB), id) : null;
    if (!detalhe) return c.json(NAO_ENCONTRADA, 404);
    return c.json(detalhe);
  })

  /** Arquivo do comprovante (canhoto ou comunicado), para ver ou baixar. */
  .get('/:id/comprovantes/:comprovanteId', async (c) => {
    const id = lerId(c.req.param('id'));
    const comprovanteId = lerId(c.req.param('comprovanteId'));
    const db = criarDb(c.env.DB);
    const registro =
      id && comprovanteId
        ? await db
            .select()
            .from(comprovantes)
            .where(and(eq(comprovantes.id, comprovanteId), eq(comprovantes.transferenciaId, id)))
            .get()
        : undefined;
    const objeto = registro ? await c.env.ARQUIVOS.get(registro.chaveR2) : null;
    if (!registro || !objeto) {
      return c.json({ erro: 'Comprovante não encontrado. Ele pode ter passado do prazo.' }, 404);
    }
    const usuario = c.get('usuario')!;
    await registrarAuditoria(db, {
      usuarioId: usuario.id,
      usuarioEmail: usuario.email,
      usuarioNome: usuario.nome,
      acao: 'acesso.baixou',
      entidade: 'comprovante',
      entidadeId: String(registro.id),
      ip: c.req.header('cf-connecting-ip') ?? null,
    });
    return new Response(objeto.body, {
      headers: {
        'content-type': registro.mime,
        'content-length': String(registro.tamanho),
        'content-disposition': `inline; filename*=UTF-8''${encodeURIComponent(registro.nome)}`,
        'cache-control': 'private, max-age=3600',
        'x-content-type-options': 'nosniff',
      },
    });
  })

  .post(
    '/',
    exigirPermissao('gerenciarTransferencias'),
    validarJson(novaTransferenciaSchema),
    async (c) => {
      const resultado = await criarTransferencia(
        criarDb(c.env.DB),
        c.req.valid('json'),
        autorDe(c),
      );
      if (!resultado.ok) return c.json({ erro: resultado.erro }, resultado.status);
      return c.json({ id: resultado.id }, 201);
    },
  )

  .post('/protocolo', validarJson(protocoloSchema), async (c) => {
    const resultado = await registrarProtocolo(
      criarDb(c.env.DB),
      c.req.valid('json').transferencias,
      autorDe(c),
    );
    if (!resultado.ok) return c.json({ erro: resultado.erro }, resultado.status);
    return c.json({ transferencias: resultado.transferencias });
  })

  .post(
    '/:id/reagendar',
    exigirPermissao('gerenciarTransferencias'),
    validarJson(reagendarSchema),
    async (c) => {
      const id = lerId(c.req.param('id'));
      if (!id) return c.json(NAO_ENCONTRADA, 404);
      const resultado = await reagendarTransferencia(
        criarDb(c.env.DB),
        id,
        c.req.valid('json'),
        autorDe(c),
      );
      if (!resultado.ok) return c.json({ erro: resultado.erro }, resultado.status);
      return c.json({ ok: true });
    },
  )

  .post(
    '/:id/cancelar',
    exigirPermissao('gerenciarTransferencias'),
    validarJson(cancelarSchema),
    async (c) => {
      const id = lerId(c.req.param('id'));
      if (!id) return c.json(NAO_ENCONTRADA, 404);
      const resultado = await cancelarTransferencia(
        criarDb(c.env.DB),
        id,
        c.req.valid('json').motivo,
        autorDe(c),
      );
      if (!resultado.ok) return c.json({ erro: resultado.erro }, resultado.status);
      return c.json({ notas: resultado.notas });
    },
  )

  /** Registrar entrega (rodada 4, tela 6): dados e comprovantes opcionais no mesmo envio. */
  .post(
    '/:id/entrega',
    exigirPermissao('registrarEntrega'),
    // Conferido abaixo; aqui só fica tipado para o cliente.
    validator('form', (valor) => valor as unknown as FormEntrega),
    async (c) => {
      const id = lerId(c.req.param('id'));
      if (!id) return c.json(NAO_ENCONTRADA, 404);
      const form = c.req.valid('form');
      const dados = entregaSchema.safeParse({
        entregueEm: form.entregueEm,
        recebedor: form.recebedor,
        observacao: typeof form.observacao === 'string' ? form.observacao : '',
      });
      if (!dados.success) {
        return c.json({ erro: dados.error.issues[0]?.message ?? 'Dados inválidos.' }, 400);
      }
      const arquivos: { tipo: TipoComprovante; arquivo: File }[] = [
        ...arquivosDe(form.canhoto).map((arquivo) => ({ tipo: 'canhoto' as const, arquivo })),
        ...arquivosDe(form.comunicado).map((arquivo) => ({ tipo: 'comunicado' as const, arquivo })),
      ];
      if (arquivos.length > LIMITE_COMPROVANTES) {
        return c.json({ erro: `Envie no máximo ${LIMITE_COMPROVANTES} comprovantes.` }, 422);
      }
      for (const { arquivo } of arquivos) {
        const problema = conferirComprovante(arquivo);
        if (problema) return c.json({ erro: `${arquivo.name}: ${problema}` }, 422);
      }

      // Guarda no R2 antes; se a entrega não for registrada, apaga de novo.
      const agora = new Date();
      const mes = `${agora.getUTCFullYear()}-${String(agora.getUTCMonth() + 1).padStart(2, '0')}`;
      const novos: ComprovanteNovo[] = [];
      for (const { tipo, arquivo } of arquivos) {
        const extensao = EXTENSOES[arquivo.type];
        const chaveR2 = `comprovante/${mes}/${crypto.randomUUID()}.${extensao}`;
        await c.env.ARQUIVOS.put(chaveR2, await arquivo.arrayBuffer(), {
          httpMetadata: { contentType: arquivo.type },
        });
        novos.push({
          tipo,
          chaveR2,
          nome: arquivo.name.trim().slice(-120) || `${tipo}.${extensao}`,
          mime: arquivo.type,
          tamanho: arquivo.size,
        });
      }
      const apagarEnviados = () =>
        novos.length ? c.env.ARQUIVOS.delete(novos.map((n) => n.chaveR2)) : Promise.resolve();

      try {
        const resultado = await registrarEntrega(criarDb(c.env.DB), {
          ...dados.data,
          transferenciaId: id,
          comprovantes: novos,
          autor: autorDe(c),
        });
        if (!resultado.ok) {
          await apagarEnviados();
          return c.json({ erro: resultado.erro }, resultado.status);
        }
        return c.json({ notas: resultado.notas, comprovantes: novos.length });
      } catch (erro) {
        await apagarEnviados();
        throw erro;
      }
    },
  );
