import { Hono, type Context } from 'hono';
import { validator } from 'hono/validator';
import { conferirTimbrado, PASTA_TIMBRADO, TIPOS_TIMBRADO } from '@/shared/documentos-config';
import { lerPedidoDocumento } from '@/shared/documentos-regras';
import type { Documento, PedidoDocumento } from '@/shared/documentos';
import { criarDb } from '../db/cliente';
import { lerConfiguracao } from '../db/configuracoes';
import { exigirPermissao } from '../middleware/sessao';
import {
  conferenciaDaTransferencia,
  empresasDoDocumento,
  notasPorId,
  transferenciasPorId,
  vendaPorId,
} from '../services/documentos';
import type { AppEnv } from '../tipos';

type PedidoDe<D extends Documento> = PedidoDocumento extends infer P
  ? P extends { documento: infer X }
    ? D extends X
      ? P
      : never
    : never
  : never;

/** O endereço da página é o mesmo da API: `?transferencia=`, `?notas=1,2`… */
const consulta = validator('query', (valor) => valor as Record<string, string>);

function lerPedido<D extends Documento>(c: Context<AppEnv>, documento: D) {
  const pedido = lerPedidoDocumento(documento, new URL(c.req.url).searchParams);
  return pedido as PedidoDe<D> | null;
}

const PEDIDO_INVALIDO = {
  erro: 'Endereço do documento incompleto. Abra o documento de novo pela tela.',
};

/** Quem emitiu e quando (cabeçalho dos documentos). */
function emissao(c: Context<AppEnv>) {
  return { emitidoEm: Date.now(), emitidoPor: c.get('usuario')!.nome };
}

const DE_TRANSFERENCIA = exigirPermissao(
  'consultar',
  'gerenciarTransferencias',
  'registrarEntrega',
);
const DE_NOTAS = exigirPermissao('consultar', 'lancarNfd', 'lancamentoManual');

/**
 * Dados dos documentos impressos no navegador (requisitos §12; rodada 4). Consulta com
 * "Consultar" ou a permissão da área; o papel timbrado é enviado pelo Painel Admin.
 */
export const rotasDocumentos = new Hono<AppEnv>()
  .get('/comunicado', DE_TRANSFERENCIA, consulta, async (c) => {
    const pedido = lerPedido(c, 'comunicado');
    if (!pedido) return c.json(PEDIDO_INVALIDO, 400);
    const db = criarDb(c.env.DB);
    const [transferencia] = await transferenciasPorId(db, [pedido.transferencia]);
    if (!transferencia) return c.json({ erro: 'Transferência não encontrada.' }, 404);
    const config = (await lerConfiguracao(db, 'documentos')).comunicado;
    return c.json({
      ...emissao(c),
      empresas: await empresasDoDocumento(db, 'comunicado'),
      comunicado: config,
      transferencia: {
        codigo: transferencia.codigo,
        fornecedor: transferencia.fornecedor,
        nfds: transferencia.notas.map((n) => n.numero),
      },
    });
  })

  .get('/carga-transferencia', DE_TRANSFERENCIA, consulta, async (c) => {
    const pedido = lerPedido(c, 'carga-transferencia');
    if (!pedido) return c.json(PEDIDO_INVALIDO, 400);
    const db = criarDb(c.env.DB);
    const [transferencia] = await transferenciasPorId(db, [pedido.transferencia]);
    if (!transferencia) return c.json({ erro: 'Transferência não encontrada.' }, 404);
    return c.json({
      ...emissao(c),
      empresas: await empresasDoDocumento(db, 'documentosCarga'),
      transferencia,
      conferencia: await conferenciaDaTransferencia(db, transferencia.id),
    });
  })

  .get('/carga-venda', exigirPermissao('consultar', 'baixaVenda'), consulta, async (c) => {
    const pedido = lerPedido(c, 'carga-venda');
    if (!pedido) return c.json(PEDIDO_INVALIDO, 400);
    const db = criarDb(c.env.DB);
    const venda = await vendaPorId(db, pedido.venda);
    if (!venda) return c.json({ erro: 'Venda não encontrada.' }, 404);
    return c.json({
      ...emissao(c),
      empresas: await empresasDoDocumento(db, 'documentosCarga'),
      venda,
    });
  })

  .get('/protocolo', DE_TRANSFERENCIA, consulta, async (c) => {
    const pedido = lerPedido(c, 'protocolo');
    if (!pedido) return c.json(PEDIDO_INVALIDO, 400);
    const db = criarDb(c.env.DB);
    const lista = await transferenciasPorId(db, pedido.transferencias);
    if (!lista.length) return c.json({ erro: 'Transferências não encontradas.' }, 404);
    return c.json({
      ...emissao(c),
      empresas: await empresasDoDocumento(db, 'protocolo'),
      transferencias: lista.map((t) => ({
        codigo: t.codigo,
        frota: t.frota,
        motorista: t.motorista,
        fornecedor: t.fornecedor,
        nfds: t.notas.map((n) => n.numero),
      })),
    });
  })

  .get('/ficha-002', DE_NOTAS, consulta, async (c) => {
    const pedido = lerPedido(c, 'ficha-002');
    if (!pedido) return c.json(PEDIDO_INVALIDO, 400);
    const db = criarDb(c.env.DB);
    const lista = await notasPorId(db, pedido.notas);
    if (!lista.length) return c.json({ erro: 'Notas não encontradas.' }, 404);
    return c.json({
      ...emissao(c),
      empresas: await empresasDoDocumento(db, 'ficha002'),
      notas: lista,
    });
  })

  .get('/relacao-notas', DE_NOTAS, consulta, async (c) => {
    const pedido = lerPedido(c, 'relacao-notas');
    if (!pedido) return c.json(PEDIDO_INVALIDO, 400);
    const db = criarDb(c.env.DB);
    const lista = await notasPorId(db, pedido.notas);
    if (!lista.length) return c.json({ erro: 'Notas não encontradas.' }, 404);
    return c.json({
      ...emissao(c),
      empresas: await empresasDoDocumento(db, 'relatorios'),
      notas: lista,
    });
  })

  .get('/etiquetas', DE_NOTAS, consulta, async (c) => {
    const pedido = lerPedido(c, 'etiquetas');
    if (!pedido) return c.json(PEDIDO_INVALIDO, 400);
    const db = criarDb(c.env.DB);
    const lista = await notasPorId(db, pedido.notas);
    if (!lista.length) return c.json({ erro: 'Notas não encontradas.' }, 404);
    return c.json({
      ...emissao(c),
      modelo: pedido.modelo,
      etiquetas: (await lerConfiguracao(db, 'documentos')).etiquetas,
      notas: lista,
    });
  })

  /** Imagem do papel timbrado (fundo do comunicado). */
  .get(
    '/timbrado',
    exigirPermissao('consultar', 'gerenciarTransferencias', 'registrarEntrega', 'painelAdmin'),
    async (c) => {
      const chave = (await lerConfiguracao(criarDb(c.env.DB), 'documentos')).comunicado.timbrado;
      const objeto = chave ? await c.env.ARQUIVOS.get(chave) : null;
      if (!objeto) return c.json({ erro: 'Papel timbrado não cadastrado.' }, 404);
      return new Response(objeto.body, {
        headers: {
          'content-type': objeto.httpMetadata?.contentType ?? 'application/octet-stream',
          'cache-control': 'private, max-age=300',
        },
      });
    },
  )

  /**
   * Envia a imagem do papel timbrado (Painel Admin › Visual dos documentos). Devolve o caminho
   * para gravar na configuração `documentos` ao salvar.
   */
  .post(
    '/timbrado',
    exigirPermissao('painelAdmin'),
    validator('form', (valor) => valor as { arquivo: File }),
    async (c) => {
      const { arquivo } = c.req.valid('form');
      if (!(arquivo instanceof File))
        return c.json({ erro: 'Escolha a imagem do papel timbrado.' }, 400);
      const problema = conferirTimbrado(arquivo);
      if (problema) return c.json({ erro: problema }, 422);
      const chave = `${PASTA_TIMBRADO}${crypto.randomUUID()}.${TIPOS_TIMBRADO[arquivo.type]}`;
      await c.env.ARQUIVOS.put(chave, await arquivo.arrayBuffer(), {
        httpMetadata: { contentType: arquivo.type },
      });
      return c.json({ chave }, 201);
    },
  );
